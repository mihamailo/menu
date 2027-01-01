import test from "node:test";
import assert from "node:assert/strict";
import { generate, groceries, covers, uncoveredDay } from "../src/model.ts";
const data = {
  products: [{ id: "p", name: "рис", unit: "г", category: "" }],
  dishes: [
    {
      id: "d",
      servings: 2,
      slots: ["Обед"],
      ingredients: [{ product: "p", amount: 100 }],
      name: "Рис",
      tags: "",
      minutes: null,
      steps: "",
      description: "",
      favorite: false,
    },
  ],
  batches: [
    {
      date: "2027-01-03",
      slot: "Обед",
      days: 3,
      portions: 2,
      id: "b",
      dish: "d",
    },
  ],
  extras: [],
  checked: [],
};
test("batch counted once on cooking week", () => {
  assert.equal(groceries(data, "2026-12-28")[0].amount, "300 г");
  assert.equal(groceries(data, "2027-01-04").length, 0);
  assert.ok(covers(data.batches[0], "2027-01-05"));
});
test("fill gaps without overwriting leftovers or manual meals", () => {
  const batches = generate(
    {
      ...data,
      batches: [
        ...data.batches,
        { ...data.batches[0], date: "2027-01-08", days: 1 },
      ],
    },
    "2027-01-04",
    "2027-01-10",
    1,
    3,
    2,
  );
  assert.deepEqual(
    batches.map((b) => [b.date, b.days]),
    [
      ["2027-01-06", 2],
      ["2027-01-09", 2],
    ],
  );
  assert.equal(
    groceries({ ...data, batches }, "2027-01-04")[0].amount,
    "400 г",
  );
});
test("auto-fill tops up each date with distinct dishes across categories", () => {
  const dishes = [
    ...data.dishes,
    ...["a", "b", "c"].map((id) => ({ ...data.dishes[0], id, slots: [] })),
  ];
  const more = generate(
    { ...data, dishes },
    "2027-01-04",
    "2027-01-06",
    4,
    3,
    2,
  );
  const batches = [...data.batches, ...more];
  for (const date of ["2027-01-04", "2027-01-05", "2027-01-06"]) {
    const day = batches.filter((b) => covers(b, date));
    assert.equal(day.length, 4);
    assert.equal(new Set(day.map((b) => b.dish)).size, 4);
  }
  assert.equal(
    groceries({ ...data, dishes, batches }, "2027-01-04")[0].amount,
    (1000).toLocaleString("ru") + " г",
  );
  assert.deepEqual(
    generate({ ...data, dishes, batches }, "2027-01-04", "2027-01-06", 1, 1, 1),
    [],
  );
});
test("a shortened or removed batch must leave a dish on each date", () => {
  const batch = data.batches[0];
  assert.equal(uncoveredDay(batch, []), batch.date);
  assert.equal(uncoveredDay(batch, [{ ...batch, days: 2 }]), "2027-01-05");
  assert.equal(uncoveredDay(batch, [{ ...batch, id: "other" }]), undefined);
});
