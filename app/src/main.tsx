import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState } from "react";
import { MantineProvider } from "@mantine/core";
import { createClient } from "@supabase/supabase-js";
import { seed } from "./seed";
import type { Data } from "./model";
import { Chef } from "./Chef";
import { Planner } from "./Planner";
import { SharedMenu, type SharedState } from "./shared";
import { applyTicks, clearSaved, readSaved, type Snapshot } from "./sync";
import "@mantine/core/styles.css";
import "@fontsource-variable/nunito";
import "./style.css";

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
// A hung request on a weak connection must count as a failure.
const fetchWithTimeout: typeof fetch = (input, init) => {
  const timeout = AbortSignal.timeout(15000);
  return fetch(input, {
    ...init,
    signal: init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  });
};
const db =
  url && key
    ? createClient(url, key, { global: { fetch: fetchWithTimeout } })
    : null;
// Without a connection Supabase reports an expired session as missing, but
// leaves it in storage until the server rejects it.
function hasStoredSession() {
  const project = new URL(url).hostname.split(".")[0];
  return localStorage.getItem("sb-" + project + "-auth-token") !== null;
}
const storage = "menu-v1";
function local(): Snapshot {
  const json = localStorage.getItem(storage);
  if (json) return JSON.parse(json);
  const initial = { body: seed(), revision: 0 };
  localStorage.setItem(storage, JSON.stringify(initial));
  return initial;
}
function App() {
  const [user, setUser] = useState<string | null | undefined>(() =>
    db && hasStoredSession() ? readSaved()?.user : undefined,
  );
  const [error, warn] = useState("");
  const [snap, set] = useState<Snapshot | null>(null);
  const [shared, setShared] = useState<SharedState | null>(null);
  const menu = useRef<SharedMenu | null>(null);
  const [busy, lock] = useState(false);
  const data = db ? shared?.data : snap?.body;
  useEffect(() => {
    if (!db) {
      if (url || key) warn("Проверьте настройки Supabase.");
      else set(local());
      return;
    }
    const { data } = db.auth.onAuthStateChange((event, session) => {
      if (session) {
        setUser(session.user.id);
        // Supabase calls must not run inside this callback.
        setTimeout(() => void menu.current?.refresh());
      } else if (event === "SIGNED_OUT" || !hasStoredSession()) setUser(null);
      else if (!readSaved()) warn("Нет связи с базой. Обновите страницу.");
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
    const current = new SharedMenu(client, user, setShared, warn);
    menu.current = current;
    const refresh = () => void current.refresh();
    const channel = client
      .channel("menu")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "household_menu" },
        refresh,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") refresh();
      });
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    const timer = setInterval(refresh, 60000);
    return () => {
      current.stop();
      menu.current = null;
      setShared(null);
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      void client.removeChannel(channel);
    };
  }, [user]);
  async function save(body: Data) {
    if (!data || busy) return false;
    lock(true);
    warn("");
    try {
      if (db) return (await menu.current?.save(body, data)) ?? false;
      if (!snap) return false;
      const next = { body, revision: snap.revision + 1 };
      if (local().revision !== snap.revision) {
        set(local());
        warn("Меню изменилось в другой вкладке. Повторите правку.");
        return false;
      }
      localStorage.setItem(storage, JSON.stringify(next));
      set((old) => (old && old.revision > next.revision ? old : next));
      return true;
    } catch {
      warn("Не удалось сохранить. Проверьте подключение и повторите.");
      return false;
    } finally {
      lock(false);
    }
  }
  function tick(key: string, on: boolean) {
    if (db) menu.current?.tick(key, on);
    else if (data) void save(applyTicks(data, { [key]: on }));
  }
  const logout =
    db && user ? (
      <button
        onClick={() => {
          if (
            shared?.waiting &&
            !confirm("Есть неотправленные отметки покупок. Выйти без них?")
          )
            return;
          warn("");
          menu.current?.stop();
          clearSaved();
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
      {shared?.offline && (
        <div className="offline" role="status">
          {data
            ? "Нет связи. Показана сохранённая копия."
            : "Нет связи с базой. Повторим автоматически."}
          {shared.waiting > 0 &&
            " Ждут отправки отметки: " + shared.waiting + "."}
        </div>
      )}
      {data ? (
        <Planner
          data={data}
          save={save}
          tick={tick}
          busy={busy}
          account={logout ?? "На этом устройстве"}
        />
      ) : (
        <main className="login">
          <Chef />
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
