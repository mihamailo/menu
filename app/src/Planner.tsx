import { useEffect, useState, type ReactNode } from "react";
import { Modal } from "@mantine/core";
import { useRoute, routeHref, routes, navigate, followRoute } from "./routes";
import { Chef } from "./Chef";
import { Cook } from "./Cook";
import { byDepartment, department, departments } from "./departments";
import { same } from "./sync";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  ShoppingBasket,
  Carrot,
  Plus,
  Sparkles,
  Heart,
  Trash2,
  ArrowRight,
  Copy,
  Check,
  Users,
  House,
} from "lucide-react";
import {
  type Data,
  type Batch,
  type Dish,
  type Product,
  slots,
  units,
  uid,
  add,
  monday,
  iso,
  parse,
  covers,
  generate,
  uncoveredDay,
  groceries,
  atHome,
} from "./model";

const icons = {
  menu: CalendarDays,
  dishes: BookOpen,
  products: Carrot,
  shopping: ShoppingBasket,
};
const fmt = (
  date: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long" },
) => parse(date).toLocaleDateString("ru", options);
function replace<T extends { id: string }>(all: T[], item: T) {
  return [...all.filter((x) => x.id !== item.id), item];
}
// Shopping marks change often and never affect an open form.
const planned = ({ products, dishes, batches }: Data) => ({
  products,
  dishes,
  batches,
});
type Editor =
  | { kind: "cook"; dish: string; batch?: Batch }
  | { kind: "dish"; item: Dish }
  | { kind: "product"; item: Product }
  | { kind: "batch"; item: Batch; extra?: string[] }
  | { kind: "auto"; item: Batch; target: number };
export function Planner({
  data,
  save,
  tick,
  busy,
  account,
}: {
  data: Data;
  save: (d: Data) => Promise<boolean>;
  tick: (key: string, on: boolean) => void;
  busy: boolean;
  account: ReactNode;
}) {
  const [today, setToday] = useState(() => iso(new Date()));
  useEffect(() => {
    const refresh = () => setToday(iso(new Date()));
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const { tab, selectedWeek, name } = useRoute();
  const selectWeek = (date: string | null) => {
    navigate(routeHref(tab, date));
  };
  const currentWeek = monday(today);
  const week = selectedWeek ?? currentWeek;
  const moveWeek = (direction: -1 | 1) => {
    const target = add(week, direction * 7);
    selectWeek(target === currentWeek ? null : target);
  };
  const end = add(week, 6);
  const range =
    (week.slice(0, 7) === end.slice(0, 7)
      ? parse(week).getDate() + "–"
      : fmt(week) + " – ") +
    fmt(end) +
    (week.slice(0, 4) === today.slice(0, 4) ||
    end.slice(0, 4) === today.slice(0, 4)
      ? ""
      : " " + end.slice(0, 4));
  const [query, search] = useState("");
  const [filter, choose] = useState("");
  const [fav, star] = useState(false);
  const [editor, edit] = useState<Editor | null>(null);
  useEffect(() => {
    search("");
    edit(null);
    window.scrollTo(0, 0);
  }, [tab, selectedWeek]);
  const [base, setBase] = useState(data);
  const [message, tell] = useState("");
  const open = (e: Editor) => {
    setBase(data);
    tell("");
    edit(e);
  };
  const { products, dishes, batches, checked, extras } = data;
  const dish = (id: string) => dishes.find((d) => d.id === id)!;
  const product = (id: string) => products.find((p) => p.id === id)!;
  const uses = (id: string) =>
    dishes.filter((d) => d.ingredients.some((i) => i.product === id));
  const batch = (date: string, auto = false) =>
    open({
      ...(auto
        ? { kind: "auto" as const, target: 1 }
        : { kind: "batch" as const }),
      item: {
        id: uid(),
        date,
        dish: "",
        portions: 2,
        days: 1,
      },
    });
  const rows = groceries(data, week);
  const home = rows.filter((r) => checked.includes(atHome(r.key)));
  const toBuy = rows.filter((r) => !home.includes(r));
  const done = toBuy.filter((r) => checked.includes(r.key)).length;
  const match = (s: string) =>
    s.toLowerCase().includes(query.trim().toLowerCase());
  const recipes = dishes.filter(
    (d) =>
      (!fav || d.favorite) &&
      (!filter || d.slots.includes(filter)) &&
      match(
        [
          d.name,
          d.tags,
          ...d.ingredients.map((i) => product(i.product).name),
        ].join(" "),
      ),
  );
  const items = products
    .filter((p) => match(p.name + " " + department(p.name, p.category)))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));
  const shopping = () => (
    <>
      {byDepartment(toBuy).map(([name, group]) => (
        <div className="department" key={name}>
          <h3>{name}</h3>
          {group.map((r) => {
            const on = checked.includes(r.key);
            return (
              <div className="line" key={r.key}>
                <button
                  className={"grow tick " + (on ? "done" : "")}
                  onClick={() => tick(r.key, !on)}
                >
                  <i>{on && <Check size={15} />}</i>
                  {r.name}
                  <small>{r.amount}</small>
                </button>
                {!on && !r.extra && (
                  <button
                    className="home"
                    aria-label={"Есть дома: " + r.name}
                    title="Есть дома"
                    onClick={() => tick(atHome(r.key), true)}
                  >
                    <House />
                  </button>
                )}
                {r.extra && (
                  <button
                    aria-label="Удалить"
                    onClick={() =>
                      save({
                        ...data,
                        extras: extras.filter((x) => x.id !== r.extra),
                        checked: checked.filter((k) => k !== r.key),
                      })
                    }
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ))}
      {home.length > 0 && (
        <details className="department">
          <summary>Есть дома · {home.length}</summary>
          {home.map((r) => (
            <div className="line" key={r.key}>
              <span className="grow">{r.name}</span>
              <button
                aria-label={"Вернуть в список: " + r.name}
                onClick={() => tick(atHome(r.key), false)}
              >
                Вернуть
              </button>
            </div>
          ))}
        </details>
      )}
      {!rows.length && <p>Список пока пуст</p>}
    </>
  );
  async function commit(change: Partial<Data>) {
    if (!same(planned(base), planned(data))) {
      tell("Данные изменились. Закройте окно и откройте снова.");
      return;
    }
    if (await save({ ...data, ...change })) edit(null);
  }
  function dialog(e: Editor) {
    if (e.kind === "cook") {
      const d = dishes.find((x) => x.id === e.dish);
      if (!d) return <p>Этого блюда больше нет</p>;
      const b = e.batch;
      return (
        <Cook
          key={d.id + (b?.id ?? "")}
          dish={d}
          products={products}
          planned={b ? b.portions * b.days : d.servings}
          days={b?.days ?? 1}
          editRecipe={() => open({ kind: "dish", item: d })}
          editPlan={
            b &&
            (() =>
              open({
                kind: "batch",
                item: batches.find((x) => x.id === b.id) ?? b,
              }))
          }
        />
      );
    }
    if (e.kind === "product") {
      const p = e.item,
        links = uses(p.id);
      return (
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            if (
              !p.name.trim() ||
              products.some(
                (x) =>
                  x.id !== p.id &&
                  x.name.toLowerCase() === p.name.trim().toLowerCase(),
              )
            )
              return tell("Укажите уникальное название");
            void commit({
              products: replace(products, { ...p, name: p.name.trim() }),
            });
          }}
        >
          <label>
            Название
            <input
              required
              value={p.name}
              onChange={(ev) =>
                edit({ ...e, item: { ...p, name: ev.target.value } })
              }
            />
          </label>
          <label>
            Отдел магазина
            <input
              list="departments"
              placeholder={department(p.name)}
              value={p.category}
              onChange={(ev) =>
                edit({ ...e, item: { ...p, category: ev.target.value } })
              }
            />
          </label>
          <datalist id="departments">
            {departments.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
          {department(p.name, p.category) !== p.category && (
            <small>В покупках: {department(p.name, p.category)}</small>
          )}
          <label>
            Единица измерения
            <select
              disabled={links.some((d) =>
                d.ingredients.some(
                  (i) => i.product === p.id && i.amount !== null,
                ),
              )}
              value={p.unit}
              onChange={(ev) =>
                edit({ ...e, item: { ...p, unit: ev.target.value } })
              }
            >
              {units.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </label>
          {links.length > 0 && (
            <div>
              В блюдах
              {links.map((d) => (
                <button
                  type="button"
                  className="link"
                  key={d.id}
                  onClick={() => open({ kind: "dish", item: d })}
                >
                  {d.name}
                </button>
              ))}
            </div>
          )}
          <button className="primary">Сохранить</button>
          {products.some((x) => x.id === p.id) && !links.length && (
            <button
              type="button"
              onClick={() =>
                confirm("Удалить продукт?") &&
                commit({ products: products.filter((x) => x.id !== p.id) })
              }
            >
              Удалить
            </button>
          )}
        </form>
      );
    }
    if (e.kind === "dish") {
      const d = e.item;
      const patch = (change: Partial<Dish>) =>
        edit({ ...e, item: { ...d, ...change } });
      const used = batches.some((b) => b.dish === d.id);
      return (
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            if (!d.name.trim()) return tell("Укажите название");
            void commit({
              dishes: replace(dishes, { ...d, name: d.name.trim() }),
            });
          }}
        >
          <label>
            Название
            <input
              required
              value={d.name}
              onChange={(ev) => patch({ name: ev.target.value })}
            />
          </label>
          <label>
            Описание
            <textarea
              value={d.description}
              onChange={(ev) => patch({ description: ev.target.value })}
            />
          </label>
          <small>Категории для поиска · необязательно</small>
          <div className="flex">
            {slots.map((s) => (
              <button
                key={s}
                type="button"
                className={d.slots.includes(s) ? "active" : ""}
                onClick={() =>
                  patch({
                    slots: d.slots.includes(s)
                      ? d.slots.filter((x) => x !== s)
                      : [...d.slots, s],
                  })
                }
              >
                {s}
              </button>
            ))}
          </div>
          <div className="pair">
            <label>
              Порций
              <input
                type="number"
                min="1"
                required
                value={d.servings || ""}
                onChange={(ev) => patch({ servings: +ev.target.value })}
              />
            </label>
            <label>
              Время, мин
              <input
                type="number"
                min="1"
                value={d.minutes ?? ""}
                onChange={(ev) => patch({ minutes: +ev.target.value || null })}
              />
            </label>
          </div>
          <strong>Ингредиенты на всё блюдо</strong>
          {d.ingredients.map((i, n) => (
            <div className="line" key={i.product}>
              <span className="grow">{product(i.product).name}</span>
              <input
                aria-label="Количество"
                type="number"
                step="any"
                min="0.001"
                placeholder="—"
                value={i.amount ?? ""}
                onChange={(ev) =>
                  patch({
                    ingredients: d.ingredients.map((x, j) =>
                      j === n
                        ? {
                            ...i,
                            amount: ev.target.value ? +ev.target.value : null,
                          }
                        : x,
                    ),
                  })
                }
              />
              {product(i.product).unit}
              <button
                type="button"
                aria-label="Убрать"
                onClick={() =>
                  patch({ ingredients: d.ingredients.filter((x) => x !== i) })
                }
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <select
            aria-label="Добавить продукт"
            value=""
            onChange={(ev) =>
              patch({
                ingredients: [
                  ...d.ingredients,
                  { product: ev.target.value, amount: null },
                ],
              })
            }
          >
            <option disabled value="">
              Добавить из раздела «Продукты»
            </option>
            {itemsForSelect(products)
              .filter((p) => !d.ingredients.some((i) => i.product === p.id))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
          <label>
            Приготовление, каждый шаг с новой строки
            <textarea
              rows={4}
              value={d.steps}
              onChange={(ev) => patch({ steps: ev.target.value })}
            />
          </label>
          <label>
            Теги через запятую
            <input
              value={d.tags}
              onChange={(ev) => patch({ tags: ev.target.value })}
            />
          </label>
          {used && (
            <small>
              Изменения обновят покупки во всех неделях с этим блюдом.
            </small>
          )}
          <button className="primary">Сохранить</button>
          {dishes.some((x) => x.id === d.id) && !used && (
            <button
              type="button"
              onClick={() =>
                confirm("Удалить блюдо?") &&
                commit({ dishes: dishes.filter((x) => x.id !== d.id) })
              }
            >
              Удалить
            </button>
          )}
        </form>
      );
    }
    const b = e.item,
      auto = e.kind === "auto",
      existing = batches.find((x) => x.id === b.id);
    const selected = [b.dish, ...(!auto ? (e.extra ?? []) : [])];
    const offset = existing
      ? 0
      : batches.filter((x) => covers(x, b.date)).length;
    const savePlan = (next: Batch[]) => {
      const missing = existing && uncoveredDay(existing, next);
      if (missing)
        return tell(
          "На " +
            fmt(missing) +
            " нужно оставить хотя бы одно блюдо. Замените его или сначала добавьте другое.",
        );
      if (
        existing &&
        !next.some((x) => x.id === existing.id) &&
        !confirm("Убрать блюдо из меню на все дни этой готовки?")
      )
        return;
      void commit({ batches: next });
    };
    const change = (x: Partial<Batch>) => edit({ ...e, item: { ...b, ...x } });
    return (
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          if (auto) {
            const more = generate(
              data,
              b.date,
              end,
              e.target,
              b.days,
              b.portions,
            );
            if (!more.length)
              return tell(
                dishes.length
                  ? "На каждый день уже запланировано достаточно блюд."
                  : "Сначала добавьте рецепт в разделе «Блюда».",
              );
            void commit({ batches: [...batches, ...more] });
          } else if (existing) {
            savePlan(batches.map((x) => (x.id === b.id ? b : x)));
          } else {
            savePlan([
              ...batches,
              ...selected.map((dish, i) => ({
                ...b,
                dish,
                id: i ? uid() : b.id,
              })),
            ]);
          }
        }}
      >
        {auto && (
          <p>
            Дополним меню до {fmt(end)} включительно. Сохраним все выбранные
            блюда и учтём готовку на несколько дней.
          </p>
        )}
        <label>
          {auto ? "Начать с" : "Дата готовки"}
          <input
            type="date"
            required
            min={auto ? week : undefined}
            max={auto ? end : undefined}
            value={b.date}
            onChange={(ev) => change({ date: ev.target.value })}
          />
        </label>
        {auto ? (
          <label>
            Блюд в день
            <select
              value={e.target}
              onChange={(ev) => edit({ ...e, target: +ev.target.value })}
            >
              {Array.from({ length: Math.min(4, dishes.length) }, (_, i) => (
                <option key={i}>{i + 1}</option>
              ))}
            </select>
          </label>
        ) : (
          <div className="dish-list">
            {selected.map((id, i) => {
              const label = existing ? "Блюдо" : "Блюдо " + (offset + i + 1);
              return (
                <div key={i} className="dish-choice">
                  <label>
                    {label}
                    <select
                      required
                      value={id}
                      onChange={(ev) => {
                        const next = [...selected];
                        next[i] = ev.target.value;
                        edit({
                          ...e,
                          item: { ...b, dish: next[0] },
                          extra: next.slice(1),
                        });
                      }}
                    >
                      <option value="">Выберите блюдо</option>
                      {itemsForSelect(dishes).map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {i > 0 && (
                    <button
                      type="button"
                      aria-label={"Убрать блюдо " + (offset + i + 1)}
                      onClick={() =>
                        edit({
                          ...e,
                          extra: selected
                            .slice(1)
                            .filter((_, j) => j !== i - 1),
                        })
                      }
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              );
            })}
            {!existing && (
              <button
                className="link"
                type="button"
                onClick={() =>
                  edit({ ...e, extra: [...selected.slice(1), ""] })
                }
              >
                <Plus />
                Ещё блюдо
              </button>
            )}
          </div>
        )}
        <div className="pair">
          <label>
            {auto || selected.length > 1
              ? "Порций каждого в день"
              : "Порций в день"}
            <input
              required
              type="number"
              min="1"
              value={b.portions || ""}
              onChange={(ev) => change({ portions: +ev.target.value })}
            />
          </label>
          <label>
            На сколько дней
            <input
              required
              type="number"
              min="1"
              max="7"
              value={b.days || ""}
              onChange={(ev) => change({ days: +ev.target.value })}
            />
          </label>
        </div>
        {!auto && b.date && (
          <small>
            Всего порций — {b.days * b.portions * selected.length}. Покупки на
            неделю с {fmt(monday(b.date))}.
          </small>
        )}
        <button className="primary">
          {auto ? "Заполнить меню" : "Сохранить"}
        </button>
        {existing && (
          <>
            <button
              type="button"
              onClick={() => change({ id: uid(), date: add(b.date, b.days) })}
            >
              <Copy />
              Копировать на другую дату
            </button>
            <button
              type="button"
              onClick={() => savePlan(batches.filter((x) => x.id !== b.id))}
            >
              Удалить из меню
            </button>
          </>
        )}
      </form>
    );
  }
  return (
    <div className={busy ? "busy" : ""}>
      <header>
        <div className="wrap">
          <strong>
            <img width="38" src={import.meta.env.BASE_URL + "180.png"} />
            Наше меню
          </strong>
          <nav aria-label="Разделы">
            {routes.map(({ id, name }) => {
              const Icon = icons[id];
              return (
                <a
                  key={id}
                  onClick={followRoute}
                  href={routeHref(id, selectedWeek)}
                  aria-current={tab === id ? "page" : undefined}
                  className={tab === id ? "active" : ""}
                >
                  <Icon />
                  {name}
                </a>
              );
            })}
          </nav>
          <small>
            <Users />
            {account}
          </small>
        </div>
      </header>
      <main className="wrap">
        <div className="title">
          {tab === "menu" ? (
            <div className="menu-heading">
              <Chef />
              <h1>Меню на неделю</h1>
            </div>
          ) : (
            <h1>{name}</h1>
          )}
          {tab === "menu" && (
            <button
              className="primary"
              onClick={() => batch(week === currentWeek ? today : week, true)}
            >
              <Sparkles />
              Заполнить
            </button>
          )}
          {tab === "dishes" && (
            <button
              className="primary"
              onClick={() =>
                open({
                  kind: "dish",
                  item: {
                    id: uid(),
                    name: "",
                    description: "",
                    steps: "",
                    minutes: null,
                    tags: "",
                    slots: [],
                    ingredients: [],
                    favorite: false,
                    servings: 2,
                  },
                })
              }
            >
              <Plus />
              Блюдо
            </button>
          )}
          {tab === "products" && (
            <button
              className="primary"
              onClick={() =>
                open({
                  kind: "product",
                  item: { id: uid(), name: "", unit: "г", category: "Прочее" },
                })
              }
            >
              <Plus />
              Продукт
            </button>
          )}
        </div>
        {(tab === "menu" || tab === "shopping") && (
          <div className="week-switch" role="group" aria-label="Выбор недели">
            <button aria-label="Предыдущая неделя" onClick={() => moveWeek(-1)}>
              <ChevronLeft />
            </button>
            <div className="week-dates" aria-live="polite" aria-atomic="true">
              <span>{range}</span>
              {week === currentWeek ? (
                <small>Эта неделя</small>
              ) : (
                <button onClick={() => selectWeek(null)}>
                  К текущей неделе
                </button>
              )}
            </div>
            <button aria-label="Следующая неделя" onClick={() => moveWeek(1)}>
              <ChevronRight />
            </button>
          </div>
        )}
        {tab === "menu" && (
          <div className="grid">
            <section className="agenda" aria-label="Меню по дням">
              {Array.from({ length: 7 }, (_, i) => {
                const date = add(week, i);
                const scheduled = batches.filter((b) => covers(b, date));
                return (
                  <article
                    key={date}
                    aria-current={date === today ? "date" : undefined}
                  >
                    <div className="line">
                      <h2>{fmt(date, { weekday: "long" })}</h2>
                      <time dateTime={date}>{fmt(date)}</time>
                      {date === today && <span className="today">Сегодня</span>}
                      <button
                        aria-label={"Добавить блюдо на " + fmt(date)}
                        onClick={() => batch(date)}
                      >
                        <Plus />
                      </button>
                    </div>
                    {scheduled.length ? (
                      scheduled.map((b, index) => {
                        const recipe = dish(b.dish);
                        return (
                          <button
                            key={b.id}
                            className="meal"
                            onClick={() =>
                              open({ kind: "cook", dish: b.dish, batch: b })
                            }
                          >
                            <small>
                              <b>Блюдо {index + 1}</b> · {b.portions} порц.
                              {b.days > 1 &&
                                (b.date === date
                                  ? " · На " + b.days + " дн."
                                  : " · Приготовлено " + fmt(b.date))}
                            </small>
                            {recipe.name}
                            {recipe.ingredients.length > 0 && (
                              <span className="ingredients">
                                {recipe.ingredients.map((i) => (
                                  <span key={i.product}>
                                    {product(i.product).name}
                                  </span>
                                ))}
                              </span>
                            )}
                          </button>
                        );
                      })
                    ) : (
                      <button className="empty" onClick={() => batch(date)}>
                        Добавить блюдо
                      </button>
                    )}
                  </article>
                );
              })}
            </section>
            <aside>
              <div className="title">
                <h2>Покупки</h2>
                <small>
                  {done} из {toBuy.length}
                </small>
              </div>
              <progress max={toBuy.length || 1} value={done} />
              {shopping()}
              <a
                className="link"
                onClick={followRoute}
                href={routeHref("shopping", selectedWeek)}
              >
                Добавить покупку <ArrowRight />
              </a>
            </aside>
          </div>
        )}
        {tab === "shopping" && (
          <section>
            <h2>
              Куплено {done} из {toBuy.length}
            </h2>
            <p>
              По датам готовки. Знак «+ ?» означает, что часть количества не
              указана.
            </p>
            <form
              key={week}
              className="line"
              onSubmit={async (ev) => {
                ev.preventDefault();
                const form = ev.currentTarget,
                  name = String(new FormData(form).get("name")).trim();
                if (
                  name &&
                  (await save({
                    ...data,
                    extras: [...extras, { week, id: uid(), name }],
                  }))
                )
                  form.reset();
              }}
            >
              <input name="name" required placeholder="Добавить вручную" />
              <button className="primary" aria-label="Добавить">
                <Plus />
              </button>
            </form>
            {shopping()}
          </section>
        )}
        {(tab === "dishes" || tab === "products") && (
          <>
            <div className="flex">
              <input
                className="grow"
                placeholder={
                  tab === "dishes"
                    ? "Название, продукт или тег"
                    : "Название или категория"
                }
                value={query}
                onChange={(ev) => search(ev.target.value)}
              />
              {tab === "dishes" && (
                <>
                  <select
                    value={filter}
                    onChange={(ev) => choose(ev.target.value)}
                  >
                    <option value="">Все категории</option>
                    {slots.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <button
                    aria-label="Избранное"
                    className={fav ? "active" : ""}
                    onClick={() => star(!fav)}
                  >
                    <Heart />
                  </button>
                </>
              )}
            </div>
            <div className="cards">
              {tab === "dishes"
                ? recipes.map((d) => (
                    <section key={d.id}>
                      <button
                        className="grow"
                        onClick={() => open({ kind: "cook", dish: d.id })}
                      >
                        {d.name}
                        <small>
                          {d.servings} порц.{" "}
                          {d.minutes && " · " + d.minutes + " мин"} ·{" "}
                          {d.ingredients.length} прод.
                        </small>
                      </button>
                      <button
                        aria-label="Избранное"
                        onClick={() =>
                          save({
                            ...data,
                            dishes: dishes.map((x) =>
                              x === d ? { ...d, favorite: !d.favorite } : x,
                            ),
                          })
                        }
                      >
                        <Heart fill={d.favorite ? "currentColor" : "none"} />
                      </button>
                    </section>
                  ))
                : items.map((p) => (
                    <section key={p.id}>
                      <button
                        className="grow"
                        onClick={() => open({ kind: "product", item: p })}
                      >
                        {p.name} · {p.unit}
                        <small>
                          {department(p.name, p.category)} · Блюд —{" "}
                          {uses(p.id).length}
                        </small>
                      </button>
                    </section>
                  ))}
            </div>
            {!(tab === "dishes" ? recipes : items).length && (
              <p>Ничего не найдено</p>
            )}
          </>
        )}
      </main>
      <Modal
        opened={!!editor}
        onClose={() => edit(null)}
        title={
          editor?.kind === "auto"
            ? "Заполнить меню"
            : editor?.kind === "cook"
              ? "Готовим"
              : editor?.kind === "dish"
                ? "Блюдо"
                : editor?.kind === "product"
                  ? "Продукт"
                  : "План готовки"
        }
        radius="lg"
        size="lg"
        closeButtonProps={{ "aria-label": "Закрыть" }}
      >
        {editor && dialog(editor)}
        {message && <p role="alert">{message}</p>}
      </Modal>
    </div>
  );
}
function itemsForSelect<T extends { name: string }>(items: T[]) {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, "ru"));
}
