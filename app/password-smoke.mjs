import { createServer } from "node:http";
import { rm } from "node:fs/promises";
import assert from "node:assert/strict";
import { build, preview } from "vite";
import { chromium } from "playwright-core";

// A stand-in for Supabase, so no real email is sent and no password changes.
const row = { body: null, revision: 0 };
const people = {
  first: {
    id: "00000000-0000-4000-8000-000000000001",
    email: "a@example.test",
  },
  second: {
    id: "00000000-0000-4000-8000-000000000002",
    email: "b@example.test",
  },
};
const recovers = [];
const changes = [];
let recoverError = null;
const session = (who) => ({
  access_token: who + ".b.c",
  refresh_token: "r-" + who,
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { ...people[who], aud: "authenticated" },
});
const api = createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, {
      "access-control-allow-origin": "*",
      "access-control-allow-headers":
        req.headers["access-control-request-headers"] ?? "*",
      "access-control-allow-methods": "*",
      "content-type": "application/json",
    });
    res.end(JSON.stringify(body));
  };
  if (req.method === "OPTIONS") return send(200, {});
  let text = "";
  for await (const chunk of req) text += chunk;
  const url = new URL(req.url, "http://localhost");
  const who = req.headers.authorization?.slice("Bearer ".length).split(".")[0];
  if (url.pathname === "/auth/v1/token") return send(200, session("first"));
  if (url.pathname === "/auth/v1/recover") {
    if (recoverError) return send(429, { error_code: recoverError, msg: "no" });
    recovers.push({
      email: JSON.parse(text).email,
      redirect: url.searchParams.get("redirect_to"),
    });
    return send(200, {});
  }
  if (url.pathname === "/auth/v1/user") {
    if (!people[who]) return send(403, { error_code: "bad_jwt", msg: "no" });
    if (req.method === "PUT") {
      const { password } = JSON.parse(text);
      if (password === "old-password")
        return send(422, { error_code: "same_password", msg: "no" });
      changes.push({ who, password });
    }
    return send(200, session(who).user);
  }
  if (url.pathname !== "/rest/v1/household_menu") return send(200, {});
  if (req.method === "PATCH") Object.assign(row, JSON.parse(text));
  send(200, req.headers.accept?.includes("pgrst.object") ? row : [row]);
});
await new Promise((done) => api.listen(0, "127.0.0.1", done));

process.env.VITE_SUPABASE_URL = "http://127.0.0.1:" + api.address().port;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "test";
const outDir = "node_modules/.password-smoke";
let browser, server;
try {
  await build({ logLevel: "error", build: { outDir, emptyOutDir: true } });
  server = await preview({
    build: { outDir },
    preview: { host: "127.0.0.1", port: 0 },
  });
  const home = server.resolvedUrls.local[0];
  browser = await chromium.launch({ channel: "msedge" });
  const device = async () => {
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
    });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on("pageerror", (error) => {
      console.error(error);
      process.exitCode = 1;
    });
    return page;
  };
  const open = async (page, hash) => {
    // A changed hash alone would not reload the page.
    await page.goto("about:blank");
    await page.goto(home + hash);
  };
  const link = (who) =>
    "#access_token=" +
    who +
    ".b.c&expires_in=3600&refresh_token=r-" +
    who +
    "&token_type=bearer&type=recovery";
  const alert = (page, text) =>
    page.locator(".alert").filter({ hasText: text }).waitFor();
  const submit = (page) =>
    page.getByRole("button", { name: "Сохранить пароль" }).click();
  const fill = async (page, password, repeat = password) => {
    await page.getByLabel("Новый пароль").fill(password);
    await page.getByLabel("Повторите пароль").fill(repeat);
    await submit(page);
  };

  const page = await device();
  await open(page, "");
  await page.getByLabel("Почта").fill("b@example.test");
  await page.screenshot({ path: "node_modules/.password-login.png" });
  await page.getByRole("button", { name: "Забыли пароль?" }).click();
  assert.equal(await page.getByLabel("Почта").inputValue(), "b@example.test");
  await page.screenshot({ path: "node_modules/.password-forgot.png" });
  recoverError = "over_email_send_rate_limit";
  await page.getByRole("button", { name: "Отправить письмо" }).click();
  await alert(page, "Слишком много писем");
  recoverError = null;
  await page.getByRole("button", { name: "Отправить письмо" }).click();
  await page
    .getByRole("status")
    .filter({ hasText: "b@example.test" })
    .waitFor();
  assert.deepEqual(recovers, [{ email: "b@example.test", redirect: home }]);
  await page.screenshot({ path: "node_modules/.password-sent.png" });
  await page.getByRole("button", { name: "Вернуться ко входу" }).click();
  await page.getByLabel("Пароль").waitFor();
  console.log("Recovery email requested");

  await open(page, link("second"));
  await page.getByLabel("Новый пароль").waitFor();
  assert.equal(new URL(page.url()).hash, "");
  assert.equal(await page.getByLabel("Почта").inputValue(), "b@example.test");
  await page.screenshot({ path: "node_modules/.password-new.png" });
  await fill(page, "long-enough", "different-one");
  await alert(page, "не совпадают");
  await fill(page, "old-password");
  await alert(page, "старый пароль");
  assert.equal(changes.length, 0);
  await fill(page, "long-enough");
  await page.getByRole("button", { name: "Выйти" }).waitFor();
  assert.deepEqual(changes, [{ who: "second", password: "long-enough" }]);
  console.log("New password saved, menu opened");

  // The first person is signed in here and has a saved menu.
  const other = await device();
  await open(other, "");
  await other.getByLabel("Почта").fill("a@example.test");
  await other.getByLabel("Пароль").fill("test");
  await other.getByRole("button", { name: "Войти" }).click();
  await other.getByRole("button", { name: "Выйти" }).waitFor();
  await open(other, link("broken"));
  await alert(other, "Ссылка из письма");
  await other.getByRole("button", { name: "Выйти" }).waitFor();
  assert.equal(await other.getByLabel("Новый пароль").count(), 0);
  await open(other, "#error=access_denied&error_code=otp_expired");
  await alert(other, "Ссылка из письма");
  assert.equal(new URL(other.url()).hash, "");
  await open(other, link("second"));
  await other.getByLabel("Новый пароль").waitFor();
  assert.equal(await other.getByLabel("Почта").inputValue(), "b@example.test");
  await fill(other, "another-long");
  await other.getByRole("button", { name: "Выйти" }).waitFor();
  assert.deepEqual(changes[1], { who: "second", password: "another-long" });
  assert.equal(changes.length, 2);
  console.log("A bad link never touches the account already signed in");
} finally {
  await browser?.close();
  await server?.close();
  api.closeAllConnections();
  api.close();
  await rm(outDir, { recursive: true, force: true });
}
