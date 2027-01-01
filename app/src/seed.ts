import a from "./dec21.json" with { type: "json" };
import b from "./dec28.json" with { type: "json" };
import { add, type Data, uid } from "./model.ts";
export function seed() {
  const data: Data = {
    products: [],
    dishes: [],
    batches: [],
    extras: [],
    checked: [],
  };
  for (const week of [a, b])
    week.days.forEach(({ dish, products }, index) => {
      const name = dish.replace(/\.$/, "").replace("сосисками(", "сосисками (");
      let recipe = data.dishes.find((d) => d.name === name);
      if (!recipe) {
        const ingredients = products.map((raw) => {
          const name = raw
            .toLowerCase()
            .replace("картошка", "картофель")
            .replace("сисиски", "сосиски");
          let p = data.products.find((p) => p.name === name);
          if (!p) {
            p = { id: uid(), name, category: "Прочее", unit: "г" };
            data.products.push(p);
          }
          return { product: p.id, amount: null };
        });
        recipe = {
          id: uid(),
          name,
          ingredients,
          slots: ["Обед", "Ужин"],
          minutes: null,
          servings: 2,
          description: "",
          steps: "",
          tags: "",
          favorite: false,
        };
        data.dishes.push(recipe);
      }
      data.batches.push({
        id: uid(),
        dish: recipe.id,
        date: add(week.weekStart, index),
        days: 1,
        portions: 2,
      });
    });
  return data;
}
