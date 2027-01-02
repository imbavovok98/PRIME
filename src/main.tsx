import {Update} from "./Update";
import {personal,newRecord,WeekGoal} from "./Results";
import {Body} from "./Body";
import {Tracker} from "./Tracker";
import { Club, unlink } from "./Club";
import { useState, useRef, useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Dumbbell,
  Utensils,
  ChartNoAxesCombined,
  UserRound,
  Trophy,
  Plus,
  ChevronRight,
  CloudOff,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "@fontsource-variable/space-grotesk";
import "./style.css";
import { type State, read, commit, day, id, parse } from "./model";
import { Context, Modal, tabs, Brand, useTime, type Page } from "./ui";
import { Setup, ProfilePage } from "./Profile";
import { Dashboard, LogForm, Recovery, EventForm } from "./Daily";
import { Nutrition, MealEditor } from "./Nutrition";
import { Workouts } from "./Workouts";
import { Progress } from "./Progress";
function App() {
  const [club,showClub]=useState(false);
  const [s, set] = useState<State | null>(),
    [page, show] = useState<Page>("Сегодня"),
    [modal, open] = useState<ReactNode>(),
    [toast, note] = useState(""),
    [err, fail] = useState(""),
    [offline, network] = useState(!navigator.onLine);
  const queue = useRef(Promise.resolve(true)),
    current = useRef<State | null>(null),
    timer = useRef(0);
  useTime(15000);
  useEffect(() => {
    read()
      .then((value) => {
        current.current = value;
        set(value);
      })
      .catch(() =>
        fail(
          "Не удалось открыть хранилище. Проверьте доступ к данным сайта и обновите страницу.",
        ),
      );
    const toggle = () => network(!navigator.onLine);
    window.addEventListener("offline", toggle);
    window.addEventListener("online", toggle);
    return () => {
      window.removeEventListener("offline", toggle);
      window.removeEventListener("online", toggle);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = s?.settings.theme ?? "dark";
  }, [s?.settings.theme]);
  const close = () => open(null);
  function go(p: Page) {
    showClub(false);
    show(p);
    close();
    window.scrollTo(0, 0);
  }
  function write(change: State | null | ((s: State) => void), msg?: string) {
    queue.current = queue.current.then(async () => {
      try {
        const previous = current.current;
        const next =
          typeof change === "function" ? structuredClone(previous) : change;
        if (typeof change === "function") {
          if (!next) return false;
          change(next);
        }
        const value = next ? parse({ ...next, revision: id() }) : null;
        await commit(previous, value);
        current.current = value;
        set(value);
        const record=typeof change==="function"&&previous&&value&&
          (previous.quick!==value.quick||previous.sessions!==value.sessions)
          ?newRecord(personal(previous),personal(value)):"";
        if (msg||record) {
          note(record?"🏆 Личный рекорд! "+record:msg??"");
          clearTimeout(timer.current);
          timer.current = window.setTimeout(() => note(""), record?4300:2200);
        }
        return true;
      } catch (e) {
        alert(
          e instanceof Error && e.message.startsWith("Данные изменились")
            ? e.message
            : "Не удалось сохранить. Проверьте значения и свободное место в браузере.",
        );
        return false;
      }
    });
    return queue.current;
  }
  async function replace(value: State | null) {
    if (!(await write(value))) return false;
    showClub(false);
    unlink();
    go("Сегодня");
    return true;
  }
  if (err) return <main role="alert">{err}</main>;
  if (s === undefined)
    return (
      <main>
        <Brand />
      </main>
    );
  if (!s) return <Setup replace={replace} />;
  async function save(edit: (d: State) => void, msg?: string) {
    return write(edit, msg);
  }
  const Component = [Dashboard, Workouts, Nutrition, Progress, ProfilePage][
    tabs.indexOf(page)
  ];
  return (
    <Context.Provider value={{ s, save, replace, go, open, close }}>
      <header>
        <div className="shell">
          <Brand />
          <nav>
            {tabs.map((name, i) => {
              const Icon = [
                LayoutDashboard,
                Dumbbell,
                Utensils,
                ChartNoAxesCombined,
                Trophy,
              ][i];
              return (
                <button
                  key={name}
                  aria-current={name==="Профиль" ? (club?"page":undefined) : page===name&&!club?"page":undefined}
                  onClick={() => name==="Профиль"?(showClub(true),window.scrollTo(0,0)):go(name)}
                >
                  <Icon />
                  {name==="Профиль"?"Команда":name}
                </button>
              );
            })}
          </nav>
          <button className="icon" aria-label="Профиль" onClick={()=>go("Профиль")}><UserRound/></button>
          <div className="sync">
            {offline ? (
              <>
                <CloudOff />
                Офлайн
              </>
            ) : (
              <>
                <i />
                На устройстве
              </>
            )}
          </div>
        </div>
      </header>
      <main className="shell">
        <Update/>
        {club?<div className="row title"><h1>Команда</h1><button aria-label="Закрыть" onClick={()=>showClub(false)}>Назад</button></div>:<div className="row title">
          <div>
            <p>
              {new Date().toLocaleDateString("ru", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </p>
            <h1>{page}</h1>
          </div>
          <button
            className="primary"
            onClick={() =>
              open(
                <>
                  <h2>Добавить</h2>
                  {(
                    [
                      "Приём пищи",
                      "Вода",
                      "Вес",
                      "Замеры тела",
                      "Сон",
                      "Самочувствие",
                      "Прогулка",
                      "Событие",
                      "Тренировка",
                    ] as const
                  ).map((k) => (
                    <button
                      className="row"
                      key={k}
                      onClick={() =>
                        k === "Тренировка"
                          ? go("Тренировки")
                          : open(
                              k === "Замеры тела" ? <Body /> : k === "Приём пищи" ? (
                                <MealEditor />
                              ) : k === "Самочувствие" ? (
                                <Recovery />
                              ) : k === "Событие" ? (
                                <EventForm date={day()} />
                              ) : (
                                <LogForm kind={k} />
                              ),
                            )
                      }
                    >
                      {k}
                      <ChevronRight />
                    </button>
                  ))}
                </>,
              )
            }
          >
            <Plus />
            Добавить
          </button>
        </div>}
        <Club visible={club} show={showClub} showToday={page==="Сегодня"} key={s.profile.id} />
        <div hidden={club} style={{display:club?"none":"contents"}}>
        <Tracker key={s.profile.id} />
        {page==="Сегодня"&&<WeekGoal/>}
        <div className="pageEnter" key={page}><Component /></div>
        </div>
      </main>
      {modal && <Modal close={close}>{modal}</Modal>}
      {toast && !modal && (
        <div role="status" key={toast} className={toast.startsWith("🏆")?"toast recordPop":"toast"}>
          {toast}
        </div>
      )}
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() =>
      alert(
        "Офлайн-режим недоступен. Проверьте соединение и обновите страницу.",
      ),
    );
