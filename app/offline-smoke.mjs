import { createServer } from "node:http";
import { rm } from "node:fs/promises";
import assert from "node:assert/strict";
import { build, preview } from "vite";
import { chromium } from "playwright-core";

// A stand-in for Supabase, so the real household menu is never touched.
const row = { body: null, revision: 0 };
let down = false;
let refreshes = 0;
const session = () => ({
  access_token: "a.b.c",
  refresh_token: "r" + refreshes,
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated" },
});
const api = createServer(async (req, res) => {
  if (down) return req.socket.destroy();
  const cors = {
    "access-control-allow-origin": "*",
    "access-control-allow-headers":
      req.headers["access-control-request-headers"] ?? "*",
    "access-control-allow-methods": "*",
  };
  const send = (status, body) => {
    res.writeHead(status, { ...cors, "content-type": "application/json" });
    res.end(body === undefined ? "" : JSON.stringify(body));
  };
  if (req.method === "OPTIONS") return send(200);
  let text = "";
  for await (const chunk of req) text += chunk;
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/auth/v1/token") {
    if (url.searchParams.get("grant_type") === "refresh_token") refreshes++;
    return send(200, session());
  }
  if (url.pathname !== "/rest/v1/household_menu") return send(200, {});
  let rows = [row];
  if (req.method === "PATCH") {
    if (url.searchParams.get("revision") === "eq." + row.revision)
      Object.assign(row, JSON.parse(text));
    else rows = [];
  }
  if (!req.headers.accept?.includes("pgrst.object")) return send(200, rows);
  if (rows.length) return send(200, row);
  send(406, { code: "PGRST116", details: "The result contains 0 rows" });
});
await new Promise((done) => api.listen(0, "127.0.0.1", done));

process.env.VITE_SUPABASE_URL = "http://127.0.0.1:" + api.address().port;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "test";
const outDir = "node_modules/.offline-smoke";
let browser, server;
try {
  await build({ logLevel: "error", build: { outDir, emptyOutDir: true } });
  server = await preview({
    build: { outDir },
    preview: { host: "127.0.0.1", port: 0 },
  });
  browser = await chromium.launch({ channel: "msedge" });
  const context = await browser.newContext({
    viewport: { width: 375, height: 812 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => {
    console.error(error);
    process.exitCode = 1;
  });
  await page.clock.setSystemTime(new Date("2026-12-29T12:00:00"));
  await page.goto(server.resolvedUrls.local[0] + "shopping");
  await page.getByLabel("Почта").fill("test@example.test");
  await page.getByLabel("Пароль").fill("test");
  await page.getByRole("button", { name: "Войти" }).click();
  const ticks = page.locator(".tick");
  const notice = page.locator(".offline");
  await ticks.nth(3).waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready);
  const until = async (check, label) => {
    for (let i = 0; i < 100; i++) {
      if (await check()) return;
      await page.waitForTimeout(100);
    }
    assert.fail(label);
  };
  await ticks.nth(0).click();
  await until(() => row.body.checked.length === 1, "online tick saved");
  console.log("Signed in, online tick saved");

  const offline = async (value) => {
    down = value;
    await context.setOffline(value);
  };
  await offline(true);
  await ticks.nth(1).click();
  await ticks.nth(2).click();
  await notice.filter({ hasText: "Ждут отправки отметки: 2" }).waitFor();
  assert.equal(await page.locator(".tick.done").count(), 3);
  await page.getByPlaceholder("Добавить вручную").fill("Тест");
  await page.getByRole("button", { name: "Добавить", exact: true }).click();
  await page.locator(".alert").filter({ hasText: "Не удалось" }).waitFor();
  assert.equal(
    await page.getByPlaceholder("Добавить вручную").inputValue(),
    "Тест",
  );
  console.log("Connection lost: menu visible, ticks queued, input kept");

  // Reopen with an expired session, as after a night away from the network.
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.endsWith("auth-token"));
    const saved = JSON.parse(localStorage.getItem(key));
    saved.expires_at = 1;
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await page.reload();
  await ticks.nth(3).waitFor();
  assert.equal(await page.locator(".tick.done").count(), 3);
  await notice.waitFor();
  await page.waitForTimeout(3000);
  assert.equal(await page.getByLabel("Пароль").count(), 0);
  assert.equal(await page.locator(".tick.done").count(), 3);
  await page.screenshot({ path: "node_modules/.offline-smoke.png" });
  console.log("Reopened offline with an expired session");

  // The other person saves before this device reconnects.
  row.body = {
    ...row.body,
    extras: [{ id: "other", week: "2026-12-28", name: "От другого" }],
  };
  row.revision++;
  await offline(false);
  await until(async () => {
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.waitForTimeout(400);
    return row.body.checked.length === 3;
  }, "queued ticks sent");
  assert.equal(row.body.extras.length, 1);
  await page.getByText("От другого").waitFor();
  await notice.waitFor({ state: "detached" });
  assert.equal(await page.locator(".tick.done").count(), 3);
  console.log("Reconnected: ticks merged with the other person's change");

  // A tick made by the other person must not invalidate an open recipe.
  await page.getByRole("link", { name: "Блюда", exact: true }).click();
  await page.locator(".cards .grow").first().click();
  await page.getByRole("button", { name: "Изменить рецепт" }).click();
  await page.getByLabel("Описание").fill("Моя правка");
  row.body = { ...row.body, checked: [...row.body.checked, "theirs"] };
  row.revision++;
  const seen = page.waitForResponse((r) => r.request().method() === "GET");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await seen;
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Сохранить" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  assert.ok(row.body.dishes.some((d) => d.description === "Моя правка"));
  assert.ok(row.body.checked.includes("theirs"));
  console.log("Recipe saved after the other person's tick");

  await page.getByRole("button", { name: "Выйти" }).click();
  await page.getByLabel("Пароль").waitFor();
  assert.equal(
    await page.evaluate(() => localStorage.getItem("menu-shared-v1")),
    null,
  );
  console.log("Signing out removes the device copy");
} finally {
  await browser?.close();
  await server?.close();
  api.closeAllConnections();
  api.close();
  await rm(outDir, { recursive: true, force: true });
}
