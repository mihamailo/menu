import type { Data } from "./model";

export type Snapshot = { body: Data; revision: number };
// Shopping ticks made on this device and not yet confirmed by the database.
export type Ticks = Record<string, boolean>;

export function applyTicks(body: Data, ticks: Ticks): Data {
  const checked = body.checked.filter((key) => ticks[key] !== false);
  for (const [key, on] of Object.entries(ticks))
    if (on && !checked.includes(key)) checked.push(key);
  return { ...body, checked };
}

// Forget the ticks that were sent, unless they were changed again meanwhile.
export function withoutSent(ticks: Ticks, sent: Ticks): Ticks {
  return Object.fromEntries(
    Object.entries(ticks).filter(([key, on]) => sent[key] !== on),
  );
}

// PostgreSQL jsonb does not preserve key order, so compare by content.
export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => key in right && same(left[key], right[key]))
  );
}

const storage = "menu-shared-v1";
export type Saved = { user: string; snap: Snapshot; ticks: Ticks };

export function readSaved(): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(storage) ?? "null");
  } catch {
    return null;
  }
}
export function writeSaved(saved: Saved) {
  try {
    localStorage.setItem(storage, JSON.stringify(saved));
  } catch {
    // The menu still works online when device storage is unavailable.
  }
}
export function clearSaved() {
  try {
    localStorage.removeItem(storage);
  } catch {
    // Nothing was stored.
  }
}
