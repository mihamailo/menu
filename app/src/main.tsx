import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { MantineProvider } from "@mantine/core";
import { createClient } from "@supabase/supabase-js";
import { seed } from "./seed";
import type { Data } from "./model";
import { Planner } from "./Planner";
import "@mantine/core/styles.css";
import "./style.css";

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
const db = url && key ? createClient(url, key) : null;
const storage = "menu-v1";
type Snapshot = { body: Data; revision: number };
function local(): Snapshot {
  const json = localStorage.getItem(storage);
  if (json) return JSON.parse(json);
  const initial = { body: seed(), revision: 0 };
  localStorage.setItem(storage, JSON.stringify(initial));
  return initial;
}
function App() {
  const [user, setUser] = useState<string | null | undefined>();
  const [error, warn] = useState("");
  const [snap, set] = useState<Snapshot | null>(null);
  const [busy, lock] = useState(false);
  useEffect(() => {
    if (!db) {
      if (url || key) warn("Проверьте настройки Supabase.");
      else set(local());
      return;
    }
    const { data } = db.auth.onAuthStateChange((_, session) => {
      setUser(session?.user.id ?? null);
      if (!session) set(null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!db) {
      const sync = () => set(local());
      window.addEventListener("storage", sync);
      return () => window.removeEventListener("storage", sync);
    }
    if (!user) return;
    const client = db;
    let active = true;
    async function refresh() {
      const { data, error } = await client
        .from("household_menu")
        .select()
        .eq("id", 1)
        .maybeSingle();
      if (!active) return;
      if (error || !data) {
        warn(
          error
            ? "Нет связи с базой. Обновите страницу."
            : "Нет доступа к семейному меню.",
        );
        set(null);
        return;
      }
      if (!data.body) {
        const { error } = await client
          .from("household_menu")
          .update({ body: seed(), revision: 1 })
          .eq("revision", 0)
          .eq("id", 1);
        if (error) {
          warn("Не удалось создать меню.");
          return;
        }
        return refresh();
      }
      set((old) => (!old || old.revision < data.revision ? data : old));
    }
    const channel = client
      .channel("menu")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "household_menu" },
        refresh,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void refresh();
      });
    void refresh();
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 60000);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      void client.removeChannel(channel);
    };
  }, [user]);
  async function save(body: Data) {
    if (!snap || busy) return false;
    lock(true);
    warn("");
    try {
      const next = { body, revision: snap.revision + 1 };
      if (db) {
        const { data, error } = await db
          .from("household_menu")
          .update(next)
          .eq("id", 1)
          .eq("revision", snap.revision)
          .select("revision")
          .maybeSingle();
        if (error) throw error;
        if (!data) {
          warn("Меню изменилось. Обновите страницу и повторите правку.");
          return false;
        }
      } else {
        if (local().revision !== snap.revision) {
          set(local());
          warn("Меню изменилось в другой вкладке. Повторите правку.");
          return false;
        }
        localStorage.setItem(storage, JSON.stringify(next));
      }
      set((old) => (old && old.revision > next.revision ? old : next));
      return true;
    } catch {
      warn("Не удалось сохранить. Проверьте подключение и повторите.");
      return false;
    } finally {
      lock(false);
    }
  }
  const logout =
    db && user ? (
      <button
        onClick={() => {
          warn("");
          void db!.auth.signOut({ scope: "local" });
        }}
      >
        Выйти
      </button>
    ) : null;
  return (
    <>
      {error && (
        <button className="alert" onClick={() => warn("")}>
          {error} ×
        </button>
      )}
      {snap ? (
        <Planner
          data={snap.body}
          save={save}
          busy={busy}
          account={logout ?? "На этом устройстве"}
        />
      ) : (
        <main className="login">
          <h1>Наше меню</h1>
          {user === null ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                warn("");
                const { error } = await db!.auth.signInWithPassword({
                  email: String(f.get("email")),
                  password: String(f.get("password")),
                });
                if (error) warn("Не удалось войти. Проверьте почту и пароль.");
              }}
            >
              <label>
                Почта
                <input
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                />
              </label>
              <label>
                Пароль
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </label>
              <button className="primary">Войти</button>
            </form>
          ) : (
            logout || "Загрузка…"
          )}
        </main>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <MantineProvider>
    <App />
  </MantineProvider>,
);
