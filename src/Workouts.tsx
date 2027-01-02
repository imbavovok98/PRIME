import {ProgramPanel} from "./Program";
import {FocusFilter} from "./FocusFilter";
import {exerciseFocus,type Focus} from "./library";
import {matchesExercise,library as catalog} from "./library";
import { useState } from "react";
import {
  Dumbbell,
  Play,
  Pause,
  Repeat,
  SkipForward,
  Check,
  Plus,
  ChevronRight,
  Timer,
  Trash2,
} from "lucide-react";
import { type Session, showDate, fmt, stamp, now } from "./model";
import { readiness, schedule, mark, warning } from "./engine";
import {
  manual,
  type Exercise,
  exercise,
  available,
  alternatives,
  suggestion,
  plan,
  start,
  remaining,
  pause,
} from "./training";
import { Num, useTime, useApp } from "./ui";
import { Recovery } from "./Daily";
function Info({ e, choose }: { e: Exercise; choose?: (e: Exercise) => void }) {
  const { s, open, close } = useApp();
  const { result: b, reason } = suggestion(s, e);
  return (
    <>
      <h2>{e.name}</h2>
      <p>
        {e.gear} · {e.muscle} ·{" "}
        {["Вручную", "Начальный", "Средний", "Сложный"][e.level]}
      </p>
      <b>
        {b.sets.length} × {b.sets[0].reps} {e.unit} · {fmt(b.sets[0].kg)} кг ·
        отдых {b.rest} с
      </b>
      <div>
        <b>Техника</b>
        <p>{e.form}</p>
        <b>Частая ошибка</b>
        <p>{e.error}</p>
      </div>
      <div className="notice">{reason}</div>
      {choose && (
        <button
          className="primary"
          onClick={() => {
            choose(e);
            close();
          }}
        >
          <Plus />
          Добавить в план
        </button>
      )}
      <b>Альтернативы</b>
      {alternatives(s, e)
        .slice(0, 3)
        .map((a) => (
          <button
            key={a.name}
            onClick={() => open(<Info e={a} choose={choose} />)}
          >
            {a.name}
          </button>
        ))}
    </>
  );
}
function Switch({
  current,
  select,
}: {
  current: Exercise;
  select: (a: Exercise) => void;
}) {
  const { s, close } = useApp();
  return (
    <>
      <h2>Заменить упражнение</h2>
      {alternatives(s, current).map((e) => (
        <button
          key={e.name}
          onClick={() => {
            select(e);
            close();
          }}
        >
          {e.name} · {e.gear}
        </button>
      ))}
    </>
  );
}
function Finish({ w }: { w: Session }) {
  const { save, close } = useApp(),
    [level, set] = useState(3);
  const count = w.blocks.flatMap((b) => b.sets).filter((t) => t.done).length;
  return (
    <>
      <h2>Завершить тренировку?</h2>
      <p>
        Выполнено подходов — {count}. Сохраним только фактический результат.
      </p>
      {count > 0 && (
        <>
          <b>
            Сложность ·{" "}
            {
              [
                "",
                "Очень легко",
                "Легко",
                "Умеренно",
                "Тяжело",
                "Очень тяжело",
              ][level]
            }
          </b>
          <div className="days">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} aria-pressed={level === n} onClick={() => set(n)}>
                {n}
              </button>
            ))}
          </div>
        </>
      )}
      <button
        className={count ? "primary" : "danger"}
        onClick={async () => {
          if (
            !count &&
            !confirm("Удалить тренировку без выполненных подходов?")
          )
            return;
          if (
            await save(
              (d) => {
                if (!count) {
                  d.sessions = d.sessions.filter((a) => a.id !== w.id);
                  return;
                }
                Object.assign(
                  d.sessions.find((a) => a.id === w.id)!,
                  {
                    finished: Date.now(),
                    updated: Date.now(),
                    difficulty: level,
                  },
                );
                const e = schedule(d, w.date).find(
                  (x) => x.kind === "Тренировка" && !x.state,
                );
                if (e) mark(d, e, w.date, "done");
              },
              count ? "Тренировка сохранена" : "Тренировка отменена",
            )
          )
            close();
        }}
      >
        {count ? "Сохранить результат" : "Отменить тренировку"}
      </button>
    </>
  );
}
function Active({ w }: { w: Session }) {
  const { s, save, open } = useApp(),
    t = useTime(500);
  const b = w.blocks[w.index],
    e = exercise(b.name),
    rest = Math.ceil(remaining(w, t) / 1000),
    r = readiness(s);
  const change = (edit: (a: Session) => void) =>
    save((d) => {
      const a = d.sessions.find((x) => x.id === w.id)!;
      edit(a);
      a.updated = Date.now();
    });
  const finish = () => open(<Finish w={w} />);
  return (
    <div className="columns">
      <section className="stack">
        <div className="row">
          <small>
            УПРАЖНЕНИЕ {w.index + 1} / {w.blocks.length}
          </small>
          <button onClick={() => change(pause)}>
            {w.paused ? (
              <>
                <Play />
                Продолжить
              </>
            ) : (
              <>
                <Pause />
                Пауза
              </>
            )}
          </button>
        </div>
        <h2>{b.name}</h2>
        <p>{e?.form}</p>
        {(r.alarm || now() >= s.profile.values.end) && (
          <p role="alert">
            {r.alarm
              ? warning
              : "Время нагрузки закончилось. Сохраните результат и отдохните."}
          </p>
        )}
        <div className="notice row" role="timer">
          <Timer />
          {w.paused
            ? "На паузе"
            : rest
              ? "Отдых · " + rest + " с"
              : "Отдых между подходами · " + b.rest + " с"}
          {rest > 0 && (
            <button
              aria-label="Пропустить отдых"
              onClick={() =>
                change((a) => {
                  a.until = 0;
                  a.left = 0;
                })
              }
            >
              <SkipForward />
            </button>
          )}
        </div>
        <fieldset disabled={w.paused || r.alarm}>
          {b.sets.map((set, i) => (
            <form
              key={set.id + "-" + set.updated}
              className="set"
              onSubmit={(ev) => {
                ev.preventDefault();
                const f = new FormData(ev.currentTarget);
                void change((a) => {
                  const block = a.blocks[a.index],
                    v = block.sets[i];
                  v.done = !v.done;
                  v.updated = Date.now();
                  v.kg = Number(f.get("kg"));
                  v.reps = Number(f.get("reps"));
                  block.skip = false;
                  a.until = v.done ? Date.now() + block.rest * 1000 : 0;
                });
              }}
            >
              <b>{i + 1}</b>
              <Num
                name="kg"
                label="Вес, кг"
                min={0}
                step={0.01}
                max={500}
                defaultValue={set.kg}
                readOnly={set.done}
              />
              <Num
                name="reps"
                label={e?.unit ?? "повт."}
                step={1}
                min={1}
                max={9999}
                defaultValue={set.reps}
                readOnly={set.done}
              />
              <button aria-pressed={set.done} aria-label={"Подход " + (i + 1)}>
                <Check />
              </button>
            </form>
          ))}
          <div className="wrap">
            <button
              disabled={b.sets.length >= 12}
              onClick={() =>
                change((a) => {
                  a.blocks[a.index].sets.push({
                    ...b.sets.at(-1)!,
                    ...stamp(),
                    done: false,
                  });
                })
              }
            >
              <Plus />
              Подход
            </button>
            {e && (
              <button
                disabled={b.sets.some((t) => t.done)}
                onClick={() =>
                  open(
                    <Switch
                      current={e}
                      select={(alt) =>
                        change((a) => {
                          a.blocks[a.index] = suggestion(s, alt).result;
                        })
                      }
                    />,
                  )
                }
              >
                <Repeat />
                Заменить
              </button>
            )}
            <button
              onClick={() =>
                change((a) => {
                  a.blocks[a.index].skip = true;
                  a.index = Math.min(a.blocks.length - 1, a.index + 1);
                  a.until = 0;
                })
              }
            >
              Пропустить
            </button>
          </div>
          {w.index < w.blocks.length - 1 && (
            <button
              className="primary"
              onClick={() => change((a) => a.index++)}
            >
              Далее
              <ChevronRight />
            </button>
          )}
        </fieldset>
        <button onClick={finish}>Завершить тренировку</button>
      </section>
      <section>
        <h2>План тренировки</h2>
        {w.blocks.map((a, i) => (
          <button
            key={i}
            className="line plain"
            aria-pressed={w.index === i}
            onClick={() => change((x) => (x.index = i))}
          >
            {a.name}
            <span>
              {a.skip
                ? "Пропуск"
                : a.sets.filter((v) => v.done).length + " / " + a.sets.length}
            </span>
          </button>
        ))}
        <button onClick={() => open(<Recovery />)}>
          Обновить самочувствие
        </button>
        <p>{warning}</p>
      </section>
    </div>
  );
}
export function Workouts() {
  const { s, save, open } = useApp();
  const w = s.sessions.find((x) => !x.finished),
    r = readiness(s);
  const [adapt, set] = useState(true),
    [filter, group] = useState("Все"),
    [custom, edit] = useState<Exercise[]>();
  const locked=adapt&&r.rank===2;
  const list = locked
      ? [exercise("Круги кистями")!, exercise("Повороты корпуса")!]
      : custom ?? plan(s);
  const all = available(s);
  const [term,search]=useState("");
  const [goal,chooseGoal]=useState<Focus|"">("");
  const [libraryGoal,setLibraryGoal]=useState<Focus|"">("");
  const extra=[...catalog,...manual].filter(a=>
    (!goal||exerciseFocus(a).includes(goal))&&
    !list.some(b=>b.name===a.name)&&matchesExercise(a.name,a.gear,term));
  const [extraName,selectExtra]=useState("");
  const chosen=extra.find(a=>a.name===extraName)??extra[0];
  if (w) return <Active w={w} />;
  function add(e: Exercise) {
    if (!list.includes(e)) edit([...list, e]);
  }
  return (
    <div className="columns">
      <div className="stack">
        <ProgramPanel list={list} apply={edit} reset={()=>edit(undefined)} rest={adapt&&r.rank===2} alarm={!!r.alarm} adapt={adapt}/>
        <section className="stack">
          <h2>
            <Dumbbell />
            {s.profile.values.office ? "В кабинете" : "Моя тренировка"}
          </h2>
          <div className="notice">
            {r.title} · {r.why}
          </div>
          {now() >= s.profile.values.end && (
            <p>
              По вашему расписанию сейчас время для отдыха. Вы можете посмотреть
              план на следующую тренировку.
            </p>
          )}
          <label className="inline">
            <input
              type="checkbox"
              checked={adapt}
              onChange={() => {
                set(!adapt);
                edit(undefined);
              }}
            />
            Учитывать рекомендации
          </label>
          {list.map((e, i) => {
            const { result: b, reason } = suggestion(s, e, adapt);
            return (
              <div key={i} className="line">
                <button
                  className="event plain grow"
                  onClick={() => open(<Info e={e} />)}
                >
                  <span>
                    {e.name}
                    <small>
                      {b.sets.length} × {b.sets[0].reps} {e.unit} ·{" "}
                      {fmt(b.sets[0].kg)} кг
                    </small>
                    <small>{reason}</small>
                  </span>
                </button>
                <button
                  className="plain"
                  disabled={locked}
                  aria-label={"Заменить " + e.name}
                  onClick={() =>
                    open(
                      <Switch
                        current={e}
                        select={(a) =>
                          edit(list.map((x, j) => (i === j ? a : x)))
                        }
                      />,
                    )
                  }
                >
                  <Repeat />
                </button>
                <button
                  className="plain"
                  disabled={locked}
                  aria-label={"Убрать " + e.name}
                  onClick={() => edit(list.filter((_, j) => i !== j))}
                >
                  <Trash2 />
                </button>
              </div>
            );
          })}
          <details className="compare">
            <summary>Добавить из расширенного каталога</summary>
            <p>Для ручного выбора доступны и упражнения вне профиля. Проверь свой инвентарь. Упражнения вне профиля в автоплан не попадают.</p>
            <FocusFilter label="Цель для плана" value={goal} change={f=>{chooseGoal(f);selectExtra("")}}/>
            <input type="search" aria-label="Поиск для плана" value={term} onChange={e=>search(e.target.value)} placeholder="Название или группа"/>
            {chosen?<><select aria-label="Упражнение для плана" value={chosen.name} onChange={e=>selectExtra(e.target.value)}>
              {extra.map(a=><option key={a.name}>{a.name}</option>)}
            </select>
            <button disabled={locked||list.length>=50} onClick={()=>{add(chosen);search("");selectExtra("")}}>В план · {chosen.name}</button></>:<small>Нет совпадений среди доступных упражнений.</small>}
          </details>
          {custom && (
            <button onClick={() => edit(undefined)}>Вернуть план</button>
          )}
          <button
            className="primary"
            disabled={!list.length || r.alarm || list.length > 50}
            onClick={async () => {
              if (
                await save((d) => {
                  d.sessions.push(start(d, list, adapt));
                })
              )
                edit(undefined);
            }}
          >
            <Play />
            Начать тренировку
          </button>
          <button onClick={() => open(<Recovery />)}>
            Оценить самочувствие
          </button>
          <p>{warning}</p>
        </section>
        <section>
          <h2>История</h2>
          {!s.sessions.length && <p>Здесь появятся результаты тренировок.</p>}
          {[...s.sessions].reverse().map((x) => (
            <details key={x.id}>
              <summary>
                {showDate(x.date)} · сложность {x.difficulty}/5
              </summary>
              {x.blocks.map((b, i) => (
                <p key={i}>
                  {b.name} —{" "}
                  {b.sets
                    .filter((t) => t.done)
                    .map((t) => t.reps + " × " + fmt(t.kg) + " кг")
                    .join(", ") || "Пропуск"}
                </p>
              ))}
            </details>
          ))}
        </section>
      </div>
      <section>
        <h2>Библиотека</h2>
        <p>
          Оборудование можно изменить в профиле. Откройте упражнение, чтобы
          добавить его в план.
        </p>
        <div className="wrap">
          {["Все", ...new Set(all.map((e) => e.gear))].map((k) => (
            <button
              key={k}
              aria-pressed={k === filter}
              onClick={() => group(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <FocusFilter label="Цель в библиотеке" value={libraryGoal} change={setLibraryGoal}/>
        {all
          .filter((e) => (filter === "Все" || filter === e.gear)&&(!libraryGoal||exerciseFocus(e).includes(libraryGoal)))
          .map((e) => (
            <button
              key={e.name}
              className="plain line event"
              onClick={() =>
                open(
                  <Info
                    e={e}
                    choose={
                      locked || list.includes(e) || list.length >= 50 ? undefined : add
                    }
                  />,
                )
              }
            >
              <span>
                {e.name}
                <small>
                  {e.muscle} · {e.gear} · {exerciseFocus(e).join(" / ")}
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
      </section>
    </div>
  );
}
