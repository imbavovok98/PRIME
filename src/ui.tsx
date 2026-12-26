import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type InputHTMLAttributes,
} from "react";
import { X, ArrowLeft, Check } from "lucide-react";
import { type State, week } from "./model";
export const tabs = [
  "Сегодня",
  "Тренировки",
  "Питание",
  "Прогресс",
  "Профиль",
] as const;
export type Page = (typeof tabs)[number];
type AppApi = {
  s: State;
  save: (edit: (s: State) => void, msg?: string) => Promise<boolean>;
  open: (view: ReactNode) => void;
  close: () => void;
  go: (page: Page) => void;
  replace: (s: State | null) => Promise<boolean>;
};
export const Context = createContext<AppApi | null>(null);
export const useApp = () => useContext(Context)!;
export function Brand() {
  return (
    <div className="brand">
      <svg aria-hidden viewBox="14 21 70 58" width="38">
        <path
          fill="currentColor"
          d="M17 76l21-52h34c20 0 9 33-10 33H45l6-14h11l2-5H48L33 76zM39 76l6-14h16L55 76z"
        />
      </svg>
      PRIME
    </div>
  );
}
export function Field({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label>
      {label}
      <input required {...props} />
    </label>
  );
}
export function Num(props: Parameters<typeof Field>[0]) {
  return (
    <Field type="number" step="0.1" min={0} inputMode="decimal" {...props} />
  );
}
export function Days({
  value,
  set,
}: {
  value: number[];
  set: (d: number[]) => void;
}) {
  return (
    <div className="days">
      {week.map((d, i) => (
        <button
          type="button"
          key={d}
          aria-pressed={value.includes(i)}
          onClick={() =>
            set(
              value.includes(i) ? value.filter((x) => x !== i) : [...value, i],
            )
          }
        >
          {d}
        </button>
      ))}
    </div>
  );
}
export function Bar({ n, max }: { n: number; max: number }) {
  return (
    <div className="bar">
      <i
        style={{
          width: Math.min(100, Math.max(0, (n / (max || 1)) * 100)) + "%",
        }}
      />
    </div>
  );
}
export function Tick({
  on,
  click,
  label,
}: {
  on: boolean;
  click: () => void;
  label: string;
}) {
  return (
    <button
      className="tick"
      aria-label={label}
      aria-pressed={on}
      onClick={click}
    >
      {on && <Check size={17} />}
    </button>
  );
}
export function Modal({
  children,
  close,
}: {
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <button className="icon cross" aria-label="Закрыть" onClick={close}>
        <X />
      </button>
      <div className="stack">{children}</div>
    </dialog>
  );
}
export function Back({ click }: { click: () => void }) {
  return (
    <button type="button" onClick={click} className="link">
      <ArrowLeft />
      Назад
    </button>
  );
}
export function useTime(interval = 1000) {
  const [t, set] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => set(Date.now()), interval);
    return () => clearInterval(timer);
  }, [interval]);
  return t;
}
export function download(name: string, content: string) {
  const url = URL.createObjectURL(
    new Blob([content], {
      type: name.endsWith("csv")
        ? "text/csv;charset=utf-8"
        : "application/json",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function fileData(file: File) {
  if (file.size > 50000000) throw Error();
  return JSON.parse(await file.text()) as unknown;
}
