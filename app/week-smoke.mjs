import { createServer } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

// Use a disposable browser profile with local data only.
process.env.VITE_SUPABASE_URL = "";
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = "";
const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel: "msedge" });
  const page = await browser.newPage({ viewport: { width: 320, height: 812 } });
  page.setDefaultTimeout(6000);
  const click = (name) =>
    page
      .getByRole("button", { name, exact: true })
      .or(page.getByRole("link", { name, exact: true }))
      .click();
  const switcher = page.getByRole("group", { name: "Выбор недели" });
  const range = (text) => switcher.getByText(text, { exact: true }).waitFor();
  await page.clock.setFixedTime(new Date("2026-12-23T12:00:00"));
  await page.goto(server.resolvedUrls.local[0]);
  await range("21–27 декабря");
  await switcher.getByText("Эта неделя").waitFor();
  assert.equal(await switcher.getByRole("button").count(), 2);
  const initialBounds = await switcher.boundingBox();
  await click("Предыдущая неделя");
  await range("14–20 декабря");
  await click("Предыдущая неделя");
  await range("7–13 декабря");
  await click("К текущей неделе");
  await range("21–27 декабря");
  await click("Следующая неделя");
  await click("Следующая неделя");
  await range("4–10 января 2027");
  const firstDay = page.locator("article").first();
  const meals = firstDay.locator(".meal");
  await firstDay.locator(".empty").click();
  for (let n = 1; n <= 4; n++) {
    if (n > 1) await click("Ещё блюдо");
    await page
      .getByRole("combobox", { name: "Блюдо " + n, exact: true })
      .selectOption({ index: n });
  }
  assert.ok(
    await page
      .getByRole("dialog")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await click("Сохранить");
  await meals.nth(3).waitFor();
  const names = await meals.locator("b").allTextContents();
  assert.deepEqual(names, ["Блюдо 1", "Блюдо 2", "Блюдо 3", "Блюдо 4"]);
  const last = await meals.last().innerText();
  await meals.first().click();
  await click("Изменить план");
  await page.getByLabel("Порций в день").fill("3");
  await click("Сохранить");
  await meals
    .first()
    .getByText(/3 порц/)
    .waitFor();
  assert.equal(await meals.last().innerText(), last);
  page.on("dialog", (dialog) => dialog.accept());
  for (let n = 4; n > 0; n--) {
    await meals.last().click();
    await click("Изменить план");
    await click("Удалить из меню");
    if (n > 1) await meals.nth(n - 1).waitFor({ state: "detached" });
  }
  await page
    .getByRole("alert")
    .filter({ hasText: /хотя бы одно/ })
    .waitFor();
  await click("Закрыть");
  assert.equal(await meals.count(), 1);
  await click("Покупки");
  await range("4–10 января 2027");
  await click("Предыдущая неделя");
  await range("28 декабря – 3 января");
  await click("Меню");
  await click("К текущей неделе");
  await click("Следующая неделя");
  await range("28 декабря – 3 января");
  assert.deepEqual(await switcher.boundingBox(), initialBounds);
  assert.equal(await page.locator("article").count(), 7);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await click("Заполнить");
  const date = page.locator("input[type=date]");
  assert.equal(await date.inputValue(), "2026-12-28");
  assert.equal(await date.getAttribute("max"), "2027-01-03");
  await page.getByLabel("Блюд в день").selectOption("2");
  await click("Заполнить меню");
  await page
    .locator("article .meal small")
    .filter({ hasText: "Блюдо 2" })
    .first()
    .waitFor();
  await click("Покупки");
  await range("28 декабря – 3 января");
  await page.getByPlaceholder("Добавить вручную").fill("Тест");
  await click("Добавить");
  await click("Тест");
  await click("К текущей неделе");
  assert.equal(await page.getByText("Тест").count(), 0);
  await click("Меню");
  assert.equal(
    await page
      .locator("article .meal small")
      .filter({ hasText: "Блюдо 2" })
      .count(),
    0,
  );
  await click("Следующая неделя");
  await page.locator("aside .done").filter({ hasText: "Тест" }).waitFor();
  await page.reload();
  await range("28 декабря – 3 января");
  assert.equal(page.url(), server.resolvedUrls.local[0] + "?week=2026-12-28");
  await click("Добавить покупку");
  await page.getByPlaceholder("Добавить вручную").waitFor();
  await click("Блюда");
  await page.getByRole("heading", { name: "Блюда" }).waitFor();
  await click("Продукты");
  await page.getByRole("heading", { name: "Продукты", exact: true }).waitFor();
  await page.goBack();
  await page.getByRole("heading", { name: "Блюда" }).waitFor();
  await page.goForward();
  await page.getByRole("heading", { name: "Продукты", exact: true }).waitFor();
  await page.goto(server.resolvedUrls.local[0] + "shopping?week=2026-12-28");
  await page.reload();
  await page.getByPlaceholder("Добавить вручную").waitFor();
  await range("28 декабря – 3 января");
  await page.clock.setFixedTime(new Date("2026-12-28T12:00:00"));
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await switcher.getByText("Эта неделя").waitFor();
  await range("28 декабря – 3 января");
  console.log(
    "Week switching, shopping, automatic planning, reload and Monday rollover passed",
  );
} finally {
  await browser?.close();
  await server.close();
}
