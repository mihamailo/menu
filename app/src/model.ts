import { department } from "./departments.ts";

export const slots = ["Завтрак", "Обед", "Ужин", "Перекус"];
export const units = ["г", "кг", "мл", "л", "шт", "ст. л.", "ч. л.", "уп."];
export type Product = {
  id: string;
  name: string;
  category: string;
  unit: string;
};
export type Ingredient = { product: string; amount: number | null };
export type Dish = {
  id: string;
  name: string;
  description: string;
  steps: string;
  tags: string;
  minutes: number | null;
  servings: number;
  slots: string[];
  favorite: boolean;
  ingredients: Ingredient[];
};
export type Batch = {
  id: string;
  dish: string;
  date: string;
  slot?: string; // Older menus stored a meal category.
  days: number;
  portions: number;
};
export type Data = {
  products: Product[];
  dishes: Dish[];
  batches: Batch[];
  extras: { id: string; week: string; name: string }[];
  checked: string[];
};
export const uid = () => crypto.randomUUID();
export function iso(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export const parse = (day: string) => new Date(day + "T12:00:00");
export function add(day: string, n: number) {
  const d = parse(day);
  d.setDate(d.getDate() + n);
  return iso(d);
}
export const monday = (day: string) =>
  add(day, -((parse(day).getDay() + 6) % 7));
export const covers = (b: Batch, day: string) =>
  b.date <= day && add(b.date, b.days) > day;
// A move, shorter batch or deletion must keep every planned date covered.
export function uncoveredDay(previous: Batch, next: Batch[]) {
  for (let i = 0; i < previous.days; i++) {
    const date = add(previous.date, i);
    if (!next.some((b) => covers(b, date))) return date;
  }
}

export function generate(
  data: Data,
  start: string,
  end: string,
  target: number,
  days: number,
  portions: number,
) {
  const pool = data.dishes;
  const result: Batch[] = [];
  const scheduled = (date: string) =>
    [...data.batches, ...result].filter((b) => covers(b, date));
  let bag: Dish[] = [];
  for (let day = start; day <= end;) {
    const current = scheduled(day);
    const available = pool.filter((d) => !current.some((b) => b.dish === d.id));
    if (current.length >= target || !available.length) {
      day = add(day, 1);
      continue;
    }
    let choices = bag.filter((d) => available.includes(d));
    if (!choices.length) choices = bag = [...available];
    const dish = choices[Math.floor(Math.random() * choices.length)];
    bag.splice(bag.indexOf(dish), 1);
    let count = 1;
    while (count < days && add(day, count) <= end) {
      const next = scheduled(add(day, count));
      if (next.length >= target || next.some((b) => b.dish === dish.id)) break;
      count++;
    }
    result.push({
      id: uid(),
      dish: dish.id,
      date: day,
      days: count,
      portions,
    });
  }
  return result;
}
export const formatAmount = (amount: number) =>
  amount.toLocaleString("ru", { maximumFractionDigits: 3 });
// One step per line; numbers typed by hand are replaced by our own.
export const recipeSteps = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim().replace(/^\d+[.)]\s+/, ""))
    .filter(Boolean);
// Kept among the shopping ticks, so it also works offline.
export const atHome = (key: string) => "home:" + key;

export function groceries(data: Data, week: string) {
  const totals = new Map<string, { sum: number; unknown: boolean }>();
  for (const b of data.batches.filter((b) => monday(b.date) === week)) {
    const dish = data.dishes.find((d) => d.id === b.dish)!;
    for (const i of dish.ingredients) {
      const t = totals.get(i.product) ?? { sum: 0, unknown: false };
      if (i.amount == null) t.unknown = true;
      else t.sum += (i.amount * b.days * b.portions) / dish.servings;
      totals.set(i.product, t);
    }
  }
  const rows = data.products
    .filter((p) => totals.has(p.id))
    .map((p) => {
      const { sum, unknown } = totals.get(p.id)!;
      const amount = sum
        ? formatAmount(sum) + " " + p.unit + (unknown ? " + ?" : "")
        : "";
      return {
        key: [week, p.id, sum, unknown, p.unit].join("/"),
        name: p.name,
        department: department(p.name, p.category),
        amount,
        extra: "",
      };
    });
  return [
    ...rows,
    ...data.extras
      .filter((x) => x.week === week)
      .map((x) => ({
        key: x.id,
        name: x.name,
        department: department(x.name),
        amount: "",
        extra: x.id,
      })),
  ];
}
