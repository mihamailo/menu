import { createServer } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

// Use a disposable browser profile with local data only.
process.env.VITE_SUPABASE_URL = "";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "";
const server = await createServer({
  cacheDir: "node_modules/.vite-cook",
  server: { host: "127.0.0.1", port: 0 },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel: "msedge" });
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => {
    console.error(error);
    process.exitCode = 1;
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const fits = async () =>
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll("[role=dialog]")].every(
            (el) => el.scrollWidth <= el.clientWidth,
          ),
      ),
    );
  await page.clock.setFixedTime(new Date("2026-12-29T12:00:00"));
  await page.goto(server.resolvedUrls.local[0]);

  await page.locator(".meal").first().click();
  await page.getByText("Шагов пока нет").waitFor();
  await button("Изменить рецепт").click();
  await page.getByLabel("Количество").first().fill("150");
  await page
    .getByLabel(/Приготовление/)
    .fill("1. Отварить гречку\n2. Обжарить фрикадельки до румяной корочки");
  await button("Сохранить").click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await page.locator(".meal").first().click();
  const first = page.locator(".cook ul li").first();
  await first.getByText("150 г").waitFor();
  await button("Больше порций").click();
  await first.getByText("225 г").waitFor();
  const step = page.locator(".cook ol button").first();
  assert.match(await step.innerText(), /^1\s+Отварить гречку$/);
  await step.click();
  assert.equal(await step.getAttribute("aria-pressed"), "true");
  await fits();
  await page.screenshot({ path: "node_modules/.cook.png" });
  await button("Изменить план").click();
  await page.getByLabel("Порций в день").waitFor();
  await button("Закрыть").click();
  console.log("Recipe view: portions, steps and both editors work");

  await page.getByRole("link", { name: "Покупки", exact: true }).click();
  await page.locator(".department h3").first().waitFor();
  const headings = await page.locator(".department h3").allTextContents();
  assert.equal(headings[0], "Овощи и фрукты");
  assert.ok(!headings.includes("Прочее"), headings.join());
  const total = await page.locator(".tick").count();
  await button("Есть дома: морковь").click();
  await page.getByText("Есть дома · 1").waitFor();
  assert.equal(await page.locator(".tick").count(), total - 1);
  await page.getByText("Куплено 0 из " + (total - 1)).waitFor();
  await fits();
  await page.screenshot({ path: "node_modules/.shop.png", fullPage: true });
  await page.reload();
  await page.getByText("Есть дома · 1").click();
  await button("Вернуть в список: морковь").click();
  await page.getByText("Куплено 0 из " + total).waitFor();
  console.log("Shopping: departments and at-home marks work");
} finally {
  await browser?.close();
  await server.close();
}
