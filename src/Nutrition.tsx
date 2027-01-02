import {CoffeePanel} from "./Daily";
import {Barcode} from "./Barcode";
import {categories} from "./catalog";
import { useState } from "react";
import {
  Star,
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Copy,
  Pencil,
  ChefHat,
} from "lucide-react";
import {
  day,
  shift,
  showDate,
  meals,
  fmt,
  stamp,
  type State,
  type Food,
  type Portion,
} from "./model";
import { baseFoods, journal, recipe, totals, energy, latest } from "./engine";
import { useApp, Bar, Num, Field, Back } from "./ui";
import { Target } from "./Profile";
type Meal = State["meals"][number];
const values = ["kcal", "protein", "fat", "carb"] as const;
const labels = ["Ккал", "Белки", "Жиры", "Углеводы"];
function Summary({ items }: { items: Portion[] }) {
  const t = totals(items);
  return (
    <div className="summary">
      {values.map((k, i) => (
        <div key={k}>
          <small>{labels[i]}</small>
          <b>{fmt(t[k])}</b>
        </div>
      ))}
    </div>
  );
}
function Picker({ add }: { add: (p: Portion) => void }) {
  const { s, save } = useApp();
  const [q, query] = useState(""),
    [filter, select] = useState("Все");
  const [category,choose]=useState("");
  const normalize=(v:string)=>v.toLowerCase().replaceAll("ё","е").replaceAll(",",".");
  const foods: Food[] = [...s.foods, ...baseFoods.filter(f=>!s.foods.some(x=>x.name===f.name))],
    stars = s.settings.stars;
  const recent = [
    ...new Set(
      [...s.meals].reverse().flatMap((m) => m.items.map((p) => p.name)),
    ),
  ];
  const list = (
    filter === "Недавние"
      ? recent.map((n) => foods.find((f) => f.name === n)!).filter(Boolean)
      : foods
  ).filter(
    (f) =>
      (filter !== "Избранное" || stars.includes(f.name)) &&
      (!category||categories.get(f.name)===category)&&
      normalize(q.trim()).split(/\s+/).every(word=>normalize(f.name).includes(word)),
  );
  return (
    <div className="stack">
      <Barcode add={add}/>
      <input
        type="search"
        aria-label="Поиск продукта"
        placeholder="Найти продукт или блюдо"
        value={q}
        onChange={(e) => query(e.target.value)}
      />
      <div className="wrap">
        {["Все", "Недавние", "Избранное"].map((k) => (
          <button
            type="button"
            aria-pressed={filter === k}
            key={k}
            onClick={() => select(k)}
          >
            {k}
          </button>
        ))}
      </div>
      <select aria-label="Категория еды" value={category} onChange={e=>choose(e.target.value)}>
        <option value="">Все категории · {foods.length}</option>
        {[...new Set(categories.values())].map(c=><option key={c}>{c}</option>)}
      </select>
      <small>Значения «≈ по БЖУ» ориентировочные. Для точного учёта добавь свой рецепт или данные с упаковки.</small>
      {!list.length&&<button type="button" onClick={()=>{choose("");query("");select("Все")}}>Ничего не найдено · сбросить фильтры</button>}
      <div className="scroll">
        {list.map((f) => (
          <div className="line" key={f.name}>
            <button
              className="plain grow event"
              type="button"
              onClick={() => add({ ...f, grams: 100 })}
            >
              <Plus />
              <span>
                {f.name}
                <small>
                  {fmt(f.kcal)} ккал / 100 г · {f.source}
                </small>
              </span>
            </button>
            <button
              type="button"
              className="icon"
              aria-label={"Избранное — " + f.name}
              aria-pressed={stars.includes(f.name)}
              onClick={() =>
                save((d) => {
                  d.settings.stars = stars.includes(f.name)
                    ? stars.filter((n) => n !== f.name)
                    : [...stars, f.name];
                  d.settings.updated = Date.now();
                })
              }
            >
              <Star />
            </button>
          </div>
        ))}
        {!list.length && (
          <p>
            Продуктов пока нет. Попробуйте другой запрос или создайте свой
            продукт.
          </p>
        )}
      </div>
    </div>
  );
}
function Basket({
  items,
  set,
}: {
  items: Portion[];
  set: (items: Portion[]) => void;
}) {
  return (
    <>
      {items.map((f, i) => (
        <div key={i} className="line">
          <span className="grow">
            {f.name}
            <small>{fmt((f.grams * f.kcal) / 100)} ккал</small>
          </span>
          <Num
            label="Масса, г"
            value={f.grams || ""}
            min={0.1}
            max={20000}
            onChange={(e) =>
              set(
                items.map((a, j) =>
                  j === i ? { ...a, grams: +e.target.value } : a,
                ),
              )
            }
          />
          <button
            type="button"
            aria-label="Убрать"
            className="icon"
            onClick={() => set(items.filter((_, j) => i !== j))}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {items.length > 0 && <Summary items={items} />}
      <Picker add={(p) => set([...items, p])} />
    </>
  );
}
export function MealEditor({
  meal,
  initial,
  date = day(),
}: {
  meal?: Meal;
  initial?: Pick<Meal,"items"|"group">;
  date?: string;
}) {
  const { s, save, close } = useApp(),
    [items, set] = useState<Portion[]>(meal?.items ?? initial?.items ?? []),
    [group, choose] = useState<Meal["group"]>(meal?.group ?? initial?.group ?? meals[0]),
    [mode, switchTo] = useState(""),
    [ingredients, mix] = useState<Portion[]>([]),
    [err, error] = useState("");
  if (mode) {
    const dish = mode === "Рецепт";
    return (
      <>
        <Back click={() => switchTo("")} />
        <h2>{mode}</h2>
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              name = String(f.get("name")).trim(),
              weight = Number(f.get("weight") ?? 100);
            if (
              !name ||
              [...s.foods, ...baseFoods].some(
                (a) => a.name.toLowerCase() === name.toLowerCase(),
              )
            )
              return error("Введите уникальное название.");
            const food = dish
              ? recipe(ingredients, weight, name)
              : {
                  name,
                  kcal: Number(f.get("kcal")),
                  protein: Number(f.get("protein")),
                  fat: Number(f.get("fat")),
                  carb: Number(f.get("carb")),
                  source: f.get("estimate") ? "≈ Ваша оценка" : "По этикетке",
                };
            if (food.kcal > 1000 || food.protein + food.fat + food.carb > 101)
              return error("Проверьте массу и пищевую ценность на 100 г.");
            if (
              await save((d) => {
                d.foods.unshift({
                  ...stamp(),
                  ...food,
                  ingredients,
                  yield: weight,
                });
              }, "Добавлено в библиотеку")
            ) {
              set([...items, { ...food, grams: 100 }]);
              switchTo("");
              mix([]);
            }
          }}
        >
          <Field label="Название" name="name" maxLength={70} />
          {dish ? (
            <>
              <Num
                min={0.1}
                max={30000}
                label="Выход готового блюда, г"
                name="weight"
              />
              <Basket items={ingredients} set={mix} />
            </>
          ) : (
            <>
              <p>Укажите значения на 100 г.</p>
              <div className="grid">
                {values.map((k, i) => (
                  <Num
                    key={k}
                    label={labels[i]}
                    name={k}
                    max={i === 0 ? 1000 : 100}
                    step={0.01}
                  />
                ))}
              </div>
              <label className="inline">
                <input name="estimate" type="checkbox" />
                Примерная оценка
              </label>
            </>
          )}
          {err && <p role="alert">{err}</p>}
          <button disabled={dish && !ingredients.length} className="primary">
            Создать и добавить
          </button>
        </form>
      </>
    );
  }
  return (
    <>
      <h2>{meal ? "Изменить приём" : "Приём пищи"}</h2>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await save((d) => {
              if (meal)
                Object.assign(
                  d.meals.find((m) => m.id === meal.id)!,
                  { items, group, updated: Date.now() },
                );
              else d.meals.push({ ...stamp(), date, items, group });
            }, "Питание сохранено")
          )
            close();
        }}
      >
        <div className="wrap">
          {meals.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={group === k}
              onClick={() => choose(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <div className="wrap">
          {["Свой продукт", "Рецепт"].map((k) => (
            <button
              type="button"
              key={k}
              onClick={() => {
                switchTo(k);
                mix([]);
                error("");
              }}
            >
              <Plus />
              {k}
            </button>
          ))}
        </div>
        <Basket items={items} set={set} />
        <button className="primary sticky" disabled={!items.length}>
          Сохранить приём
        </button>
      </form>
    </>
  );
}
export function Nutrition() {
  const { s, save, open } = useApp(),
    [selected, set] = useState<string>();
  const date = selected ?? day(),
    j = journal(s, date),
    p = s.profile.values,
    prev = s.meals.at(-1),
    [source, change] = useState(shift(day(), -1));
  const left=energy(p,latest(s)).target-j.kcal;
  const [grams,portion]=useState(200);
  const [group,selectGroup]=useState<Meal["group"]>("Обед");
  const ideas=[...s.foods,...baseFoods].filter(f=>f.kcal>0&&f.kcal*grams<=left*100&&
    (s.foods.includes(f as State["foods"][number])||["Завтраки","Супы","Горячее","Салаты"].includes(categories.get(f.name)??"")))
    .sort((a,b)=>Number(s.settings.stars.includes(b.name))-Number(s.settings.stars.includes(a.name))||
      (j.protein<p.protein?b.protein-a.protein:b.kcal-a.kcal)).slice(0,5);
  const from = s.meals.filter((m) => m.date === source);
  function copy(list: Meal[]) {
    void save((d) => {
      d.meals.push(...list.map((m) => ({ ...m, ...stamp(), date })));
    }, "Добавлено в дневник");
  }
  return (
    <div className="columns">
      <div className="stack">
        <section>
          <div className="row calendar">
            <button
              className="icon"
              aria-label="Предыдущий день"
              onClick={() => set(shift(date, -1))}
            >
              <ChevronLeft />
            </button>
            <button onClick={() => set(undefined)}>
              {date === day() ? "Сегодня" : showDate(date)}
            </button>
            <button
              className="icon"
              aria-label="Следующий день"
              disabled={date >= day()}
              onClick={() => set(shift(date, 1))}
            >
              <ChevronRight />
            </button>
          </div>
          <Summary items={j.meals.flatMap((m) => m.items)} />
          <Bar n={j.kcal} max={energy(p, latest(s)).target} />
          <Target p={p} kg={latest(s)} />
          <div className="stack">
            <button
              className="primary"
              onClick={() => open(<MealEditor date={date} />)}
            >
              <Plus />
              Добавить приём
            </button>
            {prev && (
              <button onClick={() => copy([prev])}>
                <Copy />
                Повторить последний · {prev.group}
              </button>
            )}
          </div>
        </section>
        <CoffeePanel date={date}/>
        <section>
          <h2>Подбор блюда</h2>
          <p>{left>=0?"Осталось по цели · "+fmt(left)+" ккал":"Сверх цели · "+fmt(-left)+" ккал"} · Белок {fmt(j.protein)} / {fmt(p.protein)} г</p>
          <div className="wrap">{meals.map(m=><button key={m} aria-pressed={m===group} onClick={()=>selectGroup(m)}>{m}</button>)}</div>
          <label>Порция для подбора<select value={grams} onChange={e=>portion(Number(e.target.value))}>
            {[100,150,200,250,300,350,400].map(g=><option value={g} key={g}>{g} г</option>)}
          </select></label>
          <small>Блюда в пределах остатка калорий. Сначала избранное, затем {j.protein<p.protein?"больше белка":"ближе к остатку"}. Открой для изменения порции.</small>
          {!ideas.length&&<p>Для этой порции вариантов в пределах цели нет.</p>}
          {ideas.map(f=><button className="plain line event" key={f.name} onClick={()=>open(<MealEditor date={date} initial={{group,items:[{...f,grams}]}}/>)}>
            <span>{f.name}<small>{fmt(f.kcal*grams/100)} ккал · белок {fmt(f.protein*grams/100)} г</small></span><Plus/>
          </button>)}
        </section>
        <section>
          <h2>Копировать рацион</h2>
          <div className="stack">
            <Field
              type="date"
              label="Из какого дня"
              max={day()}
              value={source}
              onChange={(e) => change(e.target.value)}
            />
            <button
              disabled={!from.length || source === date}
              onClick={() => {
                if (
                  confirm(
                    "Добавить все приёмы за " +
                      showDate(source) +
                      " в " +
                      showDate(date) +
                      "?",
                  )
                )
                  copy(from);
              }}
            >
              Добавить в {showDate(date)} · {from.length}
            </button>
          </div>
        </section>
      </div>
      <section>
        <h2>
          <ChefHat />
          Дневник
        </h2>
        {!j.meals.length && (
          <p>
            Запишите первый приём пищи. Порцию можно изменить после сохранения.
          </p>
        )}
        {j.meals.map((m) => (
          <div className="entry" key={m.id}>
            <div className="row">
              <b>{m.group}</b>
              <div className="inline">
                <button
                  aria-label="Изменить приём"
                  className="icon"
                  onClick={() => open(<MealEditor meal={m} />)}
                >
                  <Pencil />
                </button>
                <button
                  aria-label="Удалить приём"
                  className="icon"
                  onClick={() => {
                    if (confirm("Удалить приём пищи?"))
                      void save((d) => {
                        d.meals = d.meals.filter((a) => a.id !== m.id);
                      });
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            </div>
            {m.items.map((f, i) => (
              <p key={i}>
                {f.name} · {fmt(f.grams)} г · {f.source}
              </p>
            ))}
            <Summary items={m.items} />
            <button type="button" onClick={()=>open(<MealEditor date={day()} initial={m}/>)}>Повторить сегодня с изменениями</button>
          </div>
        ))}
        <p>
          ≈ Ориентировочная ценность на основе{" "}
          <a href="https://fdc.nal.usda.gov/" target="_blank" rel="noreferrer">
            USDA FoodData Central
          </a>
          . Для точного учёта используйте этикетку.
        </p>
      </section>
    </div>
  );
}
