import test from "node:test";
import assert from "node:assert/strict";
import { applyTicks, same, withoutSent } from "../src/sync.ts";
const body = {
  products: [],
  dishes: [],
  batches: [],
  extras: [],
  checked: ["milk", "rice"],
};
test("offline ticks merge with purchases marked by the other person", () => {
  const ticks = { milk: false, bread: true, rice: true };
  assert.deepEqual(applyTicks(body, ticks).checked, ["rice", "bread"]);
  assert.deepEqual(body.checked, ["milk", "rice"]);
  const again = applyTicks(applyTicks(body, ticks), ticks);
  assert.deepEqual(again.checked, ["rice", "bread"]);
});
test("a tick changed while sending stays queued", () => {
  assert.deepEqual(
    withoutSent(
      { milk: true, rice: false, tea: true },
      { milk: true, rice: true },
    ),
    { rice: false, tea: true },
  );
});
test("comparison ignores key order but not content", () => {
  assert.ok(
    same(
      { a: [1, { b: 2, c: null }], d: 3 },
      { d: 3, a: [1, { c: null, b: 2 }] },
    ),
  );
  assert.ok(!same({ a: [1, 2] }, { a: [2, 1] }));
  assert.ok(!same({ a: undefined }, { b: undefined }));
  assert.ok(!same([], {}));
});
