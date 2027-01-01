import test from "node:test";
import assert from "node:assert/strict";
import { byDepartment, department } from "../src/departments.ts";
import { groceries, recipeSteps } from "../src/model.ts";
import { seed } from "../src/seed.ts";
test("products land in the right department", () => {
  const expected = {
    "болгарский перец": "Овощи и фрукты",
    "перец чёрный": "Специи",
    "томаты в собственном соку": "Бакалея",
    "помидоры черри": "Овощи и фрукты",
    "сливочное масло": "Молочное и яйца",
    "оливковое масло": "Бакалея",
    "сосиски с сыром": "Мясо и птица",
    "фарш из индейки": "Мясо и птица",
    "филе трески": "Рыба и морепродукты",
    "куриная печень": "Мясо и птица",
    печенье: "Напитки и сладкое",
    сухарики: "Бакалея",
    кинза: "Овощи и фрукты",
    "хмели-сунели": "Специи",
    пельмени: "Заморозка",
    батарейки: "Прочее",
  };
  for (const [name, place] of Object.entries(expected))
    assert.equal(department(name, "Прочее"), place, name);
  assert.equal(department("молоко", "Рынок"), "Рынок");
  assert.equal(department("молоко", "бакалея"), "Бакалея");
});
test("every starting product has a department", () => {
  const unknown = seed()
    .products.map((p) => p.name)
    .filter((name) => department(name) === "Прочее");
  assert.deepEqual(unknown, []);
});
test("departments follow the store, custom ones before the rest", () => {
  const rows = ["Прочее", "Рынок", "Бакалея", "Хлеб", "Бакалея"].map(
    (department) => ({ department }),
  );
  assert.deepEqual(
    byDepartment(rows).map(([name, group]) => [name, group.length]),
    [
      ["Хлеб", 1],
      ["Бакалея", 2],
      ["Рынок", 1],
      ["Прочее", 1],
    ],
  );
  assert.ok(groceries(seed(), "2026-12-28").every((row) => row.department));
});
test("steps are split by line without typed numbers", () => {
  assert.deepEqual(
    recipeSteps("1. Нарезать\n\n2) Варить 10 минут\n200 г риса"),
    ["Нарезать", "Варить 10 минут", "200 г риса"],
  );
});
