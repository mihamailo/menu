import { loadEnv, preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  page.setDefaultTimeout(4500);
  page.on("pageerror", console.error);
  await page.goto(server.resolvedUrls.local[0]);
  const env = loadEnv("production", process.cwd());
  if (env.VITE_SUPABASE_URL) {
    await page.getByRole("button", { name: "Войти" }).waitFor();
    console.log("Mobile sign-in form loaded");
    const headers = { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY };
    const auth = await page.request.get(
      env.VITE_SUPABASE_URL + "/auth/v1/settings",
      { headers },
    );
    assert.equal(auth.status(), 200);
    assert.equal((await auth.json()).external.email, true);
    const menu = await page.request.get(
      env.VITE_SUPABASE_URL + "/rest/v1/household_menu?select=id",
      { headers },
    );
    assert.ok([401, 403].includes(menu.status()));
    console.log("Email auth enabled, anonymous menu access denied");
    process.exitCode = 0;
  } else {
    const click = (name) =>
      page
        .getByRole("button", { name, exact: true })
        .or(page.getByRole("link", { name, exact: true }))
        .click();
    await click("Заполнить");
    await page.getByLabel("Блюд в день").selectOption("2");
    await page.getByLabel("На сколько дней").fill("3");
    await click("Заполнить меню");
    await page.locator(".meal").first().waitFor();
    await click("Покупки");
    await page.getByPlaceholder("Добавить вручную").fill("Тест");
    await click("Добавить");
    await click("Тест");
    await page.reload();
    await click("Покупки");
    await page
      .locator(".done")
      .getByText("Тест", { exact: true })
      .or(page.locator(".done").filter({ hasText: "Тест" }))
      .first()
      .waitFor();
    for (const name of ["Меню", "Покупки", "Блюда", "Продукты"]) {
      await click(name);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name,
      );
    }
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.context().setOffline(true);
    await page.reload();
    await click("Меню");
    console.log("Mobile planning, purchases, layout and offline reload passed");
  }
} finally {
  await browser?.close();
  await server.close();
}
