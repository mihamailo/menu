import { useEffect, useState } from "react";
import { Check, Minus, Pencil, CalendarDays, Plus } from "lucide-react";
import { formatAmount, recipeSteps, type Dish, type Product } from "./model";

// Keep the screen on while the recipe is open, where the browser allows it.
function useAwakeScreen() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let open = true;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock?.request("screen");
        if (open) lock = next;
        else void next?.release();
      } catch {
        // Battery saver or an older browser: the recipe works without it.
      }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      open = false;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, []);
}

export function Cook({
  dish,
  products,
  planned,
  days,
  editRecipe,
  editPlan,
}: {
  dish: Dish;
  products: Product[];
  planned: number;
  days: number;
  editRecipe: () => void;
  editPlan?: () => void;
}) {
  useAwakeScreen();
  const [portions, setPortions] = useState(planned);
  const [ready, setReady] = useState<number[]>([]);
  const steps = recipeSteps(dish.steps);
  return (
    <div className="cook">
      <h2>{dish.name}</h2>
      {dish.description && <p>{dish.description}</p>}
      {dish.minutes && <p>{dish.minutes} мин</p>}
      <div className="line">
        <span>
          Порций
          {days > 1 && <small>Сразу на {days} дн.</small>}
        </span>
        <span className="stepper">
          <button
            type="button"
            aria-label="Меньше порций"
            disabled={portions <= 1}
            onClick={() => setPortions(portions - 1)}
          >
            <Minus />
          </button>
          <output aria-live="polite">{portions}</output>
          <button
            type="button"
            aria-label="Больше порций"
            onClick={() => setPortions(portions + 1)}
          >
            <Plus />
          </button>
        </span>
      </div>
      {dish.ingredients.length > 0 && (
        <>
          <h3>Ингредиенты</h3>
          <ul>
            {dish.ingredients.map((i) => {
              const product = products.find((p) => p.id === i.product);
              return (
                <li key={i.product}>
                  <span>{product?.name}</span>
                  {i.amount !== null && (
                    <b>
                      {formatAmount((i.amount * portions) / dish.servings)}{" "}
                      {product?.unit}
                    </b>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
      <h3>Приготовление</h3>
      {steps.length ? (
        <ol>
          {steps.map((step, n) => {
            const on = ready.includes(n);
            return (
              <li key={n}>
                <button
                  type="button"
                  aria-pressed={on}
                  className={on ? "done" : ""}
                  onClick={() =>
                    setReady(on ? ready.filter((x) => x !== n) : [...ready, n])
                  }
                >
                  <i>{on ? <Check size={16} /> : n + 1}</i>
                  <span>{step}</span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <p>Шагов пока нет. Добавьте их в рецепт, каждый с новой строки.</p>
      )}
      <div className="pair">
        <button type="button" className="link" onClick={editRecipe}>
          <Pencil />
          Изменить рецепт
        </button>
        {editPlan && (
          <button type="button" className="link" onClick={editPlan}>
            <CalendarDays />
            Изменить план
          </button>
        )}
      </div>
    </div>
  );
}
