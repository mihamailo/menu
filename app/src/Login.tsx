import { useState, type FormEvent } from "react";
import type { AuthError, SupabaseClient } from "@supabase/supabase-js";

// What the link from a password recovery email left in the address. Read it
// before the router or Supabase gets to rewrite the address.
export type Recovery = "checking" | "ready" | "failed" | null;
export function readRecoveryLink(): Recovery {
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.get("type") === "recovery" && params.has("access_token"))
    return "checking";
  if (!params.has("error_code") && !params.has("error")) return null;
  clearLink();
  return "failed";
}
export function clearLink() {
  history.replaceState(history.state, "", location.pathname + location.search);
}

const messages: Record<string, string> = {
  invalid_credentials: "Не удалось войти. Проверьте почту и пароль.",
  over_email_send_rate_limit:
    "Слишком много писем подряд. Попробуйте через час.",
  over_request_rate_limit: "Слишком много попыток. Попробуйте позже.",
  email_address_not_authorized:
    "Supabase не может отправить письмо на эту почту: нужна настройка SMTP.",
  same_password: "Это старый пароль. Придумайте другой.",
  weak_password: "Пароль слишком простой. Придумайте длиннее или сложнее.",
};
function explain(error: AuthError, fallback: string) {
  return messages[error.code ?? ""] ?? fallback;
}

type Props = { db: SupabaseClient; warn: (message: string) => void };

// Runs one request at a time and keeps its button disabled meanwhile.
function useSubmit(warn: Props["warn"]) {
  const [busy, lock] = useState(false);
  const submit =
    (send: (form: FormData) => Promise<void>) =>
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (busy) return;
      const form = new FormData(e.currentTarget);
      warn("");
      lock(true);
      try {
        await send(form);
      } catch {
        warn("Что-то пошло не так. Проверьте подключение и повторите.");
      } finally {
        lock(false);
      }
    };
  return { busy, submit };
}

export function Login({ db, warn }: Props) {
  const [mode, setMode] = useState<"login" | "forgot" | "sent">("login");
  const [email, setEmail] = useState("");
  const { busy, submit } = useSubmit(warn);
  const go = (next: typeof mode) => {
    warn("");
    setMode(next);
  };
  const back = (
    <button type="button" className="link" onClick={() => go("login")}>
      Вернуться ко входу
    </button>
  );
  if (mode === "sent")
    return (
      <>
        <p role="status">
          Если аккаунт с почтой {email} есть, на неё придёт письмо. Откройте
          ссылку из него и задайте новый пароль. Проверьте и папку «Спам».
        </p>
        {back}
      </>
    );
  const address = (
    <label>
      Почта
      <input
        name="email"
        type="email"
        autoComplete="username"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
    </label>
  );
  if (mode === "forgot")
    return (
      <form
        key="forgot"
        onSubmit={submit(async () => {
          const { error } = await db.auth.resetPasswordForEmail(email, {
            redirectTo: location.origin + import.meta.env.BASE_URL,
          });
          if (error)
            warn(
              explain(
                error,
                "Не удалось отправить письмо. Проверьте подключение и повторите.",
              ),
            );
          else setMode("sent");
        })}
      >
        <p>Пришлём ссылку, по которой можно задать новый пароль.</p>
        {address}
        <button className="primary" disabled={busy}>
          Отправить письмо
        </button>
        {back}
      </form>
    );
  return (
    <form
      key="login"
      onSubmit={submit(async (form) => {
        const { error } = await db.auth.signInWithPassword({
          email,
          password: String(form.get("password")),
        });
        if (error)
          warn(
            explain(
              error,
              "Не удалось войти. Проверьте подключение и повторите.",
            ),
          );
      })}
    >
      {address}
      <label>
        Пароль
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      <button className="primary" disabled={busy}>
        Войти
      </button>
      <button type="button" className="link" onClick={() => go("forgot")}>
        Забыли пароль?
      </button>
    </form>
  );
}

export function NewPassword({
  db,
  warn,
  email,
  done,
}: Props & { email: string; done: () => void }) {
  const { busy, submit } = useSubmit(warn);
  return (
    <form
      onSubmit={submit(async (form) => {
        const password = String(form.get("password"));
        if (password !== form.get("repeat")) {
          warn("Пароли не совпадают.");
          return;
        }
        const { error } = await db.auth.updateUser({ password });
        if (error)
          warn(
            explain(
              error,
              "Не удалось сменить пароль. Проверьте подключение и повторите.",
            ),
          );
        else done();
      })}
    >
      <p>
        Задайте новый пароль. Потом войдите с ним на остальных устройствах и в
        приложении на экране «Домой».
      </p>
      <label>
        Почта
        <input type="email" autoComplete="username" value={email} readOnly />
      </label>
      <label>
        Новый пароль
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </label>
      <label>
        Повторите пароль
        <input
          name="repeat"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </label>
      <button className="primary" disabled={busy}>
        Сохранить пароль
      </button>
    </form>
  );
}
