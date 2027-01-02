import { test, expect, type Page } from "@playwright/test";
import { serve, publishUpdate } from "./serve";
import { readFile } from "node:fs/promises";
const server = serve();
test.beforeAll(async () => {
  await new Promise<void>((resolve) =>
    server.listen(4189, "127.0.0.1", resolve),
  );
});
test.afterAll(() => {
  server.close();
});
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const tab = (p: Page, name: string) =>
  name==="Профиль"?btn(p,name).click():p.locator("nav").getByText(name, { exact: true }).click();
const set = (p: Page, name: string, value: string) =>
  p.getByLabel(name, { exact: true }).fill(value);
async function setup(p: Page) {
  await p.goto("./");
  await p.getByText("Женский").click();
  await set(p, "Возраст, лет", "34");
  await set(p, "Рост, см", "172");
  await set(p, "Исходный вес, кг", "74");
  await set(p, "Цель, кг", "70");
  await btn(p, "Продолжить").click();
  await btn(p, "Открыть PRIME").click();
  await expect(p.locator("h1")).toHaveText("Сегодня");
}
test("validation, profile, habits, hydration, weight and theme", async ({
  page: p,
}) => {
  await p.goto("./");
  await btn(p, "Продолжить").click();
  await expect(p.locator("h1")).toHaveText("Начнём с вас");
  await setup(p);
  await btn(p, "Вода +250 мл").click();
  await expect(p.locator("main")).not.toContainText(/кофе/i);
  await tab(p,"Питание");
  await btn(p, "Контроль кофе").click();
  await expect(btn(p, "Контроль кофе")).toHaveAttribute("aria-pressed", "true");
  await tab(p,"Сегодня");
  await btn(p, "Вес").click();
  await set(p, "Вес, кг", "73.5");
  await btn(p, "Сохранить").click();
  await tab(p, "Профиль");
  await btn(p, "Тёмная").click();
  await btn(p, "Изменить").click();
  await set(p, "Цель, кг", "69");
  await btn(p, "Продолжить").click();
  await btn(p, "Сохранить").click();
  await expect(p.getByText(/→ 69 кг/)).toBeVisible();
  await p.reload();
  await expect(p.locator("html")).toHaveAttribute("data-theme", "dark");
  await tab(p,"Питание");
  await expect(btn(p, "Контроль кофе")).toHaveAttribute("aria-pressed", "true");
  await tab(p,"Сегодня");
  await expect(p.locator(".metrics")).toContainText("250");
  await tab(p, "Прогресс");
  await expect(p.locator("main")).toContainText("73,5 кг");
  await btn(p, "90 дней").click();
  await expect(p.getByText(/Пока мало данных/).first()).toBeVisible();
});
test("schedule conflict, edit, move and completion", async ({ page: p }) => {
  await setup(p);
  await btn(p, "Добавить событие").click();
  await set(p, "Название", "Чтение");
  await set(p, "Начало", "07:00");
  await set(p, "Конец", "07:05");
  await expect(p.getByText(/Пересечение/)).toBeVisible();
  await btn(p, "Сохранить").click();
  await p.getByRole("button", { name: /^Чтение/ }).click();
  await p.getByLabel(/Перенести только/).check();
  await set(p, "Начало", "07:20");
  await set(p, "Конец", "07:25");
  await btn(p, "Перенести").click();
  await btn(p, "Выполнено — Чтение").click();
  await expect(btn(p, "Выполнено — Чтение")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await p.reload();
  await expect(btn(p, "Выполнено — Чтение")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(p.getByText(/Чтение — перенос/)).toBeVisible();
});
test("meal, calculated portions, recipe, edit, favorites and delete", async ({
  page: p,
}) => {
  await setup(p);
  await tab(p, "Питание");
  await btn(p, "Добавить приём").click();
  await btn(p, "Избранное — Банан").click();
  await btn(p, "Избранное").click();
  await p.getByRole("button", { name: /^Банан/ }).click();
  await set(p, "Масса, г", "200");
  await btn(p, "Сохранить приём").click();
  await expect(p.locator(".entry .summary")).toContainText("178");
  await btn(p, "Изменить приём").click();
  await set(p, "Масса, г", "100");
  await btn(p, "Сохранить приём").click();
  await expect(p.locator(".entry .summary")).toContainText("89");
  await btn(p, "Добавить приём").click();
  await btn(p, "Рецепт").click();
  await set(p, "Название", "Яблочная смесь");
  await set(p, "Выход готового блюда, г", "200");
  await p.getByRole("button", { name: /^Яблоко/ }).click();
  await btn(p, "Создать и добавить").click();
  await btn(p, "Сохранить приём").click();
  await expect(p.locator(".entry .summary").last()).toContainText("26");
  p.once("dialog", (d) => d.accept());
  await btn(p, "Удалить приём").last().click();
  await expect(p.locator(".entry")).toHaveCount(1);
});
test("recovery, workout timer, pause, reopen and finish", async ({
  page: p,
}) => {
  await setup(p);
  await btn(p, "Самочувствие").click();
  await set(p, "Сон, часов", "6");
  await btn(p, "Сохранить").click();
  await tab(p, "Тренировки");
  await expect(p.locator(".notice")).toContainText("Облегчённая");
  await btn(p, "Начать тренировку").click();
  await btn(p, "Подход 1").click();
  await expect(p.getByRole("timer")).toContainText("Отдых ·");
  await btn(p, "Пауза").click();
  await expect(p.getByRole("timer")).toContainText("На паузе");
  await p.reload();
  await p.locator(".hero button").click();
  await expect(btn(p, "Подход 1")).toHaveAttribute("aria-pressed", "true");
  await btn(p, "Продолжить").click();
  await btn(p, "Далее").click();
  await btn(p, "Завершить тренировку").click();
  await btn(p, "Сохранить результат").click();
  await expect(p.locator("summary").filter({hasText:"сложность 3/5"})).toBeVisible();
  await expect(p.locator(".event small").filter({hasText:"сложность 3/5"}).first()).toBeVisible();
});
test("JSON preview, invalid input, replace, CSV and reset", async ({
  page: p,
}) => {
  await setup(p);
  await tab(p, "Профиль");
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    btn(p, "Полная копия JSON").click(),
  ]);
  const raw = await readFile(await file.path());
  const input = p.locator('input[type=file][accept*="json"]');
  await input.setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":123}'),
  });
  await expect(p.getByRole("alert")).toBeVisible();
  await input.setInputFiles({
    name: "prime.json",
    mimeType: "application/json",
    buffer: raw,
  });
  await expect(p.getByText(/будут полностью заменены/)).toBeVisible();
  p.on("dialog", (d) => d.accept(d.type() === "prompt" ? "PRIME" : undefined));
  await btn(p, "Восстановить копию").click();
  await expect(p.locator("h1")).toHaveText("Сегодня");
  await tab(p, "Профиль");
  const [csv] = await Promise.all([
    p.waitForEvent("download"),
    btn(p, "Журналы CSV").click(),
  ]);
  expect(await readFile(await csv.path(), "utf8")).toContain("Вес");
  await btn(p, "Удалить все данные").click();
  await expect(p.locator("h1")).toHaveText("Начнём с вас");
});
test("offline reload under /PRIME/ and persistent journal", async ({
  page: p,
  context,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "Offline test uses Chromium networking",
  );
  await setup(p);
  await tab(p,"Питание");
  await btn(p, "Кофе +1").click();
  await expect(p.getByRole("status")).toBeVisible();
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await p.reload();
  await tab(p, "Питание");
  await expect(p.getByText(/Кофе · 1/)).toBeVisible();
  await expect(btn(p, "Добавить приём")).toBeVisible();
  await context.setOffline(false);
});
test("activate updated worker without losing data", async ({
  page: p,
  context,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "Checks Chromium service worker lifecycle",
  );
  await setup(p);
  await btn(p, "Вода +250 мл").click();
  await expect(p.getByRole("status")).toBeVisible();
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  publishUpdate();
  await p.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    await reg.update();
  });
  await p.waitForFunction(
    async () => !!(await navigator.serviceWorker.ready).waiting,
  );
  await p.close();
  const next = await context.newPage();
  await next.goto("./");
  await next.waitForFunction(
    async () => !(await navigator.serviceWorker.ready).waiting,
  );
  await expect(next.locator(".metrics")).toContainText("250");
});
test("rapid entries are serialized and symptoms prevent starting", async ({
  page: p,
}) => {
  await setup(p);
  await p.locator(".quick").evaluate((el) => {
    const buttons = el.querySelectorAll("button");
    buttons[1].click();
    buttons[1].click();
    buttons[1].click();
  });
  await expect(p.locator(".metrics")).toContainText("750");
  await btn(p, "Самочувствие").click();
  await set(p, "Сон, часов", "8");
  await p.getByLabel(/Острая боль/).check();
  await btn(p, "Сохранить").click();
  await tab(p, "Тренировки");
  await expect(btn(p, "Начать тренировку")).toBeDisabled();
  await expect(p.locator(".notice")).toContainText("Прекратите");
});
test("custom food, repeat and copy to another date", async ({ page: p }) => {
  await setup(p);
  await tab(p, "Питание");
  await btn(p, "Добавить приём").click();
  await btn(p, "Свой продукт").click();
  await set(p, "Название", "Тестовый продукт");
  for (const [field, value] of Object.entries({
    Ккал: "120",
    Белки: "10",
    Жиры: "4",
    Углеводы: "11",
  }))
    await set(p, field, value);
  await btn(p, "Создать и добавить").click();
  await btn(p, "Сохранить приём").click();
  await p.getByText(/Повторить последний/).click();
  await expect(p.locator(".entry")).toHaveCount(2);
  await btn(p, "Предыдущий день").click();
  const max = await p.getByLabel("Из какого дня").getAttribute("max");
  await set(p, "Из какого дня", max!);
  p.once("dialog", (d) => d.accept());
  await p.getByRole("button", { name: /Добавить в .* · 2/ }).click();
  await expect(p.locator(".entry")).toHaveCount(2);
});
test("layout on five widths across every section", async ({ page: p }) => {
  const widths = [360, 390, 768, 1024, 1440];
  async function fits() {
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
  }
  await p.goto("./");
  for (const width of widths) {
    await p.setViewportSize({ width, height: 820 });
    await fits();
  }
  await setup(p);
  for (const name of [
    "Сегодня",
    "Питание",
    "Прогресс",
    "Тренировки",
    "Профиль",
  ]) {
    await tab(p, name);
    for (const width of widths) {
      await p.setViewportSize({ width, height: 820 });
      await fits();
    }
  }
});

test("Клуб • обмен между двумя телефонами и выход",async({page:a,browser})=>{
  const b=await browser.newPage({viewport:{width:360,height:800},timezoneId:"Europe/Berlin"});
  try {
    await setup(a);
    await setup(b);
    await btn(a,"Клуб").click();
    await set(a,"Имя в клубе","Альфа");
    await btn(a,"Создать клуб и делиться").click();
    await a.locator("summary").filter({hasText:"Пригласить товарища"}).click();
    const code=await a.locator(".teamPage code").innerText();
    await btn(b,"Клуб").click();
    await set(b,"Имя в клубе","Бета");
    await set(b,"Код приглашения",code);
    await btn(b,"Вступить и делиться").click();
    await expect(b.locator(".teamPage")).toContainText("Альфа");
    await expect(a.locator("h1")).toHaveText("Команда");
    await tab(a,"Сегодня");
    await expect(a.locator("h1")).toHaveText("Сегодня");
    await tab(a,"Команда");
    await btn(a,"Закрыть").click();
    await btn(a,"Отметить упражнение").click();
    await set(a,"За подход, повт.","17");
    await btn(a,"Выполнено · 17 повт.").click();
    await expect(a.locator(".extras")).toContainText("В клубе");
    await expect(b.locator(".teamPage .notice")).toContainText("Вне плана",{timeout:12000});
    await expect(b.locator(".teamPage .notice")).toContainText("Отжимания · 17",{timeout:12000});
    await btn(a,"Исправить Отжимания").click();
    await btn(a,"По подходам").click();
    for(const [i,n] of [20,15,12].entries()){
      if(i)await btn(a,"Добавить подход").click();
      await set(a,"Подход "+(i+1)+", повт.",String(n));
    }
    await btn(a,"Сохранить · 47 повт.").click();
    await expect(a.locator(".extras")).toContainText("20 + 15 + 12 = 47");
    await expect(b.locator(".teamPage .notice")).toContainText("20 + 15 + 12 = 47",{timeout:12000});
    await expect(b.locator(".teamPage .notice")).toHaveCount(1);
    await expect(b.locator(".race")).toContainText("До первого места ещё 48");
    await btn(b,"Ответить · Отжимания").click();
    await expect(b.locator("dialog select").last()).toHaveValue("Отжимания");
    await b.locator("dialog").getByRole("button",{name:"Закрыть",exact:true}).click();
    expect(await b.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
    await btn(a,"Клуб").click();
    for(const [sender,viewer,nick] of [[a,b,"Альфа"],[b,a,"Бета"]] as const){
      await btn(sender,"Закрыть").click();
      await tab(sender,"Тренировки");
      await btn(sender,"Начать тренировку").click();
      await btn(sender,"Подход 1").click();
      await expect(viewer.locator(".teamPage .notice").filter({hasText:nick}).filter({hasText:"Часть тренировки"})).toBeVisible({timeout:12000});
      await btn(sender,"Клуб").click();
    }
    await btn(a,"Закрыть").click();
    await btn(a,"Отметить упражнение").click();
    await btn(a,"Своё упражнение").click();
    await set(a,"Название упражнения","Тяга саней");
    await a.getByLabel("Единица измерения").selectOption("м");
    await set(a,"За подход, м","25");
    await btn(a,"Выполнено · 25 м").click();
    await expect(b.locator(".teamPage")).toContainText("Тяга саней · 25 м",{timeout:12000});
    await b.getByLabel("Зачёт клуба").selectOption({label:"Тяга саней · м"});
    await expect(b.locator(".standings .line").first()).toContainText("Альфа");
    await tab(a,"Команда");
    b.once("dialog",d=>d.accept());
    await btn(b,"Выйти из клуба").click();
    await expect(a.locator(".teamPage")).not.toContainText("Бета",{timeout:12000});
  }finally{await b.close()}
});

test("Замеры одним сохранением и исправление без дубля",async({page:p})=>{
  await setup(p);
  await tab(p,"Прогресс");
  await btn(p,"Замер").click();
  await set(p,"Талия, см","92.5");
  await set(p,"Шея, см","40");
  await btn(p,"Сохранить замеры").click();
  await btn(p,"Замер").click();
  await expect(p.getByLabel("Талия, см",{exact:true})).toHaveValue("92.5");
  await set(p,"Талия, см","93");
  await btn(p,"Сохранить замеры").click();
  await expect(p.locator("section").filter({has:p.getByRole("heading",{name:"Журнал",exact:true})}).locator(".line").filter({hasText:"Талия"})).toHaveCount(1);
  await expect(p.locator("section").filter({has:p.getByRole("heading",{name:"Журнал",exact:true})}).locator(".line").filter({hasText:"Талия"})).toContainText("93 см");
});

test("Вне плана · итог на главной, повтор только после подтверждения",async({page:p})=>{
  await setup(p);
  await btn(p,"Отметить упражнение").click();
  await set(p,"Подходов","3");
  await set(p,"За подход, повт.","15");
  await btn(p,"Выполнено · 45 повт.").click();
  const list=p.locator(".extras");
  await expect(list).toContainText("3 × 15 = 45 повт.");
  await expect(list).toContainText("Только у тебя");
  await p.reload();
  await expect(list).toContainText("Отжимания");
  for(const width of [360,390,768,1024,1440]){
    await p.setViewportSize({width,height:800});
    expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  }
  await btn(p,"Повторить").click();
  await expect(btn(p,"Выполнено · 45 повт.")).toBeVisible();
  await btn(p,"Закрыть").click();
  await expect(list.locator(".line")).toHaveCount(1);
  await tab(p,"Тренировки");
  await expect(btn(p,"Начать тренировку")).toBeVisible();
});

test("Поиск движения, цель и рекорды", async({page:p})=>{
  await setup(p);
  await p.getByLabel("Цель активных дней").selectOption("2");
  await btn(p,"Отметить упражнение").click();
  await set(p,"Поиск упражнения","боковая планка слева");
  await set(p,"За подход, сек","21");
  await btn(p,"Выполнено · 21 сек").click();
  await expect(p.locator(".weekGoal")).toContainText("1 из 2");
  await tab(p,"Прогресс");
  await expect(p.getByLabel("Упражнение для рекордов")).toContainText("Боковая планка слева");
});
test.describe("Получение данных продукта",()=>{
test.use({serviceWorkers:"block"});
test("Штрихкод с тестовым ответом и изменение порции",async({page:p})=>{
  await setup(p);
  await p.context().route("**/api/v2/product/12345678.json*",r=>r.fulfill({headers:{"access-control-allow-origin":"*"},json:{product:{product_name_ru:"Пример йогурта",nutriments:{"energy-kcal_100g":80,proteins_100g:4,fat_100g:4,carbohydrates_100g:7}}}}));
  await tab(p,"Питание");
  await btn(p,"Добавить приём").click();
  await p.getByText("Штрихкод продукта",{exact:true}).click();
  await set(p,"Цифры штрихкода","12345678");
  await btn(p,"Найти по коду").click();
  await btn(p,"Добавить 100 г").click();
  await set(p,"Масса, г","150");
  await btn(p,"Сохранить приём").click();
  await expect(p.locator(".entry")).toContainText("Пример йогурта");
  await expect(p.locator(".entry")).toContainText("120");
});
});

test("Расширенный каталог добавляет упражнение в план вручную",async({page:p})=>{
  await setup(p);
  await tab(p,"Тренировки");
  await p.getByText("Добавить из расширенного каталога",{exact:true}).click();
  await set(p,"Поиск для плана","Тяга верхнего блока");
  await btn(p,"В план · Тяга верхнего блока").click();
  await expect(btn(p,"Убрать Тяга верхнего блока")).toBeVisible();
  await btn(p,"Начать тренировку").click();
  await expect(btn(p,"Подход 1")).toBeVisible();
  await p.reload();
  await tab(p,"Тренировки");
  await expect(btn(p,"Подход 1")).toBeVisible();
});

test("Разные подходы после перезапуска, исправление и повтор",async({page:p})=>{
  await setup(p);
  await p.setViewportSize({width:360,height:800});
  await btn(p,"Отметить упражнение").click();
  await btn(p,"По подходам").click();
  await set(p,"Подход 1, повт.","24");
  await btn(p,"Добавить подход").click();
  await set(p,"Подход 2, повт.","16");
  await btn(p,"Выполнено · 40 повт.").click();
  await expect(p.locator(".extras")).toContainText("24 + 16 = 40");
  await p.reload();
  await btn(p,"Повторить").click();
  await expect(p.getByLabel("Подход 2, повт.",{exact:true})).toHaveValue("16");
  await btn(p,"Закрыть").click();
  await btn(p,"Исправить Отжимания").click();
  await btn(p,"Убрать подход 2").click();
  await btn(p,"Сохранить · 24 повт.").click();
  await expect(p.locator(".extras")).toContainText("24 повт.");
  await expect(p.locator(".extras .line")).toHaveCount(1);
});

test("Клуб • дуэль и добровольный рейтинг",async({page:a,browser})=>{
  test.setTimeout(80000);
  const b=await browser.newPage({viewport:{width:360,height:800},timezoneId:"Europe/Berlin"});
  try {
    await setup(a);
    await setup(b);
    await btn(a,"Отметить упражнение").click();
    await set(a,"За подход, повт.","17");
    await a.getByPlaceholder("Без веса").fill("12.5");
    await btn(a,"Выполнено · 17 повт.").click();
    await expect(a.locator(".extras")).toContainText("12.5 кг");
    await expect(a.locator(".careerStrip")).toContainText("Новичок · 22 XP");
    await btn(a,"Клуб").click();
    await set(a,"Имя в клубе","Альфа");
    await btn(a,"Создать клуб и делиться").click();
    await a.locator("summary").filter({hasText:"Пригласить товарища"}).click();
    const code=await a.locator(".teamPage code").innerText();
    await btn(b,"Клуб").click();
    await set(b,"Имя в клубе","Бета");
    await set(b,"Код приглашения",code);
    await btn(b,"Вступить и делиться").click();
    await expect(b.locator(".teamPage")).toContainText("Альфа");
    for(const p of [a,b])await p.locator("summary").filter({hasText:"Дуэли недели"}).click();
    await a.getByLabel("Соперник",{exact:true}).selectOption({label:"Бета"},{timeout:12000});
    await a.getByLabel("Упражнение дуэли",{exact:true}).selectOption("Отжимания");
    await a.getByLabel("Срок дуэли",{exact:true}).selectOption({label:"Только сегодня"});
    await btn(a,"Вызвать на дуэль").click();
    await btn(b,"Принять вызов").click({timeout:12000});
    await expect(a.locator(".teamPage")).toContainText("17 : 0",{timeout:12000});
    await expect(b.locator("#duels .matchResult")).toContainText("До лидерства ещё 18 повт.");
    await expect(a.locator("#career .careerCard")).toContainText("22 XP");
    await expect(b.locator("#records .recordList")).toContainText("Альфа");
    await b.locator("#records").getByRole("button",{name:"Вся история"}).click();
    await expect(b.locator("#records .recordList details")).toHaveCount(0);
    await a.getByLabel("Делиться карьерой и рекордами").check();
    await expect(b.locator("#records .recordList")).toContainText("Альфа",{timeout:15000});
    await b.getByLabel("Вид рекорда").selectOption("volume");
    await b.getByLabel("Найти рекорд").fill("отжим");
    await expect(b.locator("#records summary strong")).toHaveText("17");
    await b.locator("#records summary").click();
    for(const theme of ["light","dark"]){
      await b.evaluate(t=>{document.documentElement.dataset.theme=t},theme);
      for(const width of [360,390,768,1024,1440]){
        await b.setViewportSize({width,height:800});
        expect(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
      }
    }
    await b.setViewportSize({width:360,height:800});
    await a.getByLabel("Делиться карьерой и рекордами").uncheck();
    await expect(b.locator("#records .recordList details")).toHaveCount(0,{timeout:15000});
    for(const p of [a,b])await p.locator("summary").filter({hasText:"Рейтинг за месяц"}).click();
    const ranks=b.locator("details").filter({hasText:"Рейтинг за месяц"});
    await expect(ranks).toContainText("Пока никто");
    await a.getByLabel("Делиться итогами").check();
    await expect(ranks).toContainText("1 дн. · 1 подх.",{timeout:12000});
    await btn(b,"Всё время").click();
    await expect(ranks).toContainText("Альфа");
    await expect(b.locator(".teamPage")).not.toContainText("12.5 кг");
    await btn(b,"Реакция 🔥 · Альфа").click();
    await expect(btn(a,"Реакция 🔥 · Альфа")).toContainText("1",{timeout:12000});
    await btn(a,"Управление").click();
    await expect(a.locator("#management")).toContainText("Капитан · Альфа");
    await btn(b,"Управление").click();
    await expect(b.locator("#management")).toContainText("Капитан · Альфа");
    await expect(btn(b,"Исключить Альфа")).toHaveCount(0);
    a.once("dialog",d=>d.accept());
    await btn(a,"Исключить Бета").click();
    await expect(btn(b,"Вернуться ко входу")).toBeVisible({timeout:12000});
  }finally{await b.close()}
});

test("Блин · быстрый толчок и вращения в плане",async({page:p})=>{
  await setup(p);
  await btn(p,"Отметить упражнение").click();
  await p.getByRole("group",{name:"Цель быстрой отметки"}).getByText("Скорость").click();
  await p.getByLabel("Группа упражнений").selectOption({label:"Блин"});
  await set(p,"Поиск упражнения","толчок блина перед собой");
  await set(p,"За подход, повт.","12");
  await btn(p,"Выполнено · 12 повт.").click();
  await expect(p.locator(".extras")).toContainText("Толчок блина перед собой");
  await tab(p,"Тренировки");
  await p.getByText("Добавить из расширенного каталога",{exact:true}).click();
  await set(p,"Поиск для плана","вращения вокруг оси");
  await btn(p,"В план · Вращение блина вокруг своей оси").click();
  await expect(btn(p,"Убрать Вращение блина вокруг своей оси")).toBeVisible();
  await set(p,"Поиск для плана","приседания с блином");
  await expect(btn(p,"В план · Присед с блином")).toBeVisible();
});

test("Обновление PRIME по кнопке сохраняет записи",async({page:p,browserName})=>{
  test.skip(browserName!=="chromium","Проверка обновления service worker в Chromium");
  await setup(p);
  await btn(p,"Вода +250 мл").click();
  await expect(p.getByRole("status")).toBeVisible();
  await p.evaluate(async()=>{await navigator.serviceWorker.ready});
  publishUpdate();
  p.once("dialog",d=>d.accept());
  await Promise.all([p.waitForEvent("load",{timeout:20000}),btn(p,"Обновить PRIME").click()]);
  await expect(p.locator(".metrics")).toContainText("250");
});

test("Шаги, комментарии, пьедестал и ответ с главной",async({page:a,browser})=>{
  test.setTimeout(110000);
  const b=await browser.newPage({viewport:{width:360,height:800},timezoneId:"Europe/Berlin"});
  try{
    await setup(a);await setup(b);
    await btn(a,"Отметить упражнение").click();
    await set(a,"За подход, повт.","15");
    await btn(a,"Выполнено · 15 повт.").click();
    await btn(a,"Клуб").click();
    await set(a,"Имя в клубе","Спорт");
    await btn(a,"Создать клуб и делиться").click();
    await a.getByText("Пригласить товарища",{exact:true}).click();
    const code=await a.locator(".teamPage code").innerText();
    await btn(b,"Клуб").click();
    await set(b,"Имя в клубе","Ветер");
    await set(b,"Код приглашения",code);
    await btn(b,"Вступить и делиться").click();
    await expect(b.locator(".podium")).toContainText("Спорт");
    await a.getByLabel("Участвовать в сезонах").check();
    await expect(b.locator("#championship .line")).toContainText("Спорт",{timeout:15000});
    await expect(b.locator("#championship .line")).toContainText("1 дн. · 1 подх.");
    await expect(b.locator(".duelChart .bars")).toHaveCount(7);
    await b.locator(".thread summary").first().click();
    await b.getByLabel("Текст комментария").fill("Догоню!");
    await btn(b,"Отправить").click();
    await expect(a.locator(".thread summary").first()).toContainText("Комментарии · 1",{timeout:12000});
    await a.locator(".thread summary").first().click();
    await expect(a.locator(".reply")).toContainText("Догоню!");
    await btn(b,"Удалить комментарий").click();
    await expect(a.locator(".reply")).toHaveCount(0,{timeout:12000});
    await a.getByText("Подключить шаги",{exact:true}).click();
    await btn(a,"Разрешить передачу и создать ключ").click();
    await expect(a.locator(".deviceCheck")).toContainText("Ключ подтверждён",{timeout:12000});
    const token=await a.getByLabel("Личный ключ шагов").inputValue();
    expect(token).toHaveLength(72);
    const date=await a.evaluate(()=>new Date().toLocaleDateString("sv-SE"));
    const send=async(key:string,steps:number)=> (await a.request.post(new URL("/club/sync",a.url()).href,{headers:{Authorization:key},data:{date,steps}})).status();
    expect(await send("9".repeat(72),123)).toBe(401);
    await expect.poll(()=>send(token,6000)).toBe(200);
    expect(await send(token,6100)).toBe(200);
    const sport=b.locator("#steps .stepPerson").filter({hasText:"Спорт"});
    await expect(sport.locator("strong")).toHaveText(/6\s?100/,{timeout:15000});
    await expect(sport).toContainText("Health Connect");
    await expect(a.locator(".deviceCheck")).toContainText("Шаги за сегодня получены",{timeout:15000});
    for(const p of [a,b])await btn(p,"Дуэли").click();
    await a.getByLabel("Соперник",{exact:true}).selectOption({label:"Ветер"});
    await a.getByLabel("Упражнение дуэли",{exact:true}).selectOption({label:"Шаги"});
    await btn(a,"Вызвать на дуэль").click();
    await btn(b,"Принять вызов").click({timeout:15000});
    await expect(a.locator("#duels .matchResult")).toContainText("6100 : —",{timeout:15000});
    await expect(a.locator("#duels .matchResult")).toContainText("Нет данных для сравнения");
    await b.getByText("Подключить шаги",{exact:true}).click();
    await b.locator("#steps summary").filter({hasText:"Записать вручную"}).click();
    await set(b,"Шагов сегодня","6200");
    await btn(b,"Поделиться за сегодня").click();
    await expect(a.locator("#duels .matchResult")).toContainText("До лидерства ещё 101 шаг.",{timeout:15000});
    await btn(b,"Закрыть").click();
    await expect(b.locator(".chase")).toContainText("Спорт",{timeout:10000});
    await btn(b,"Ответить · Отжимания").click();
    await expect(b.locator("dialog select").last()).toHaveValue("Отжимания");
    a.once("dialog",d=>d.accept());
    await btn(a,"Отключить и убрать шаги").click();
    await expect.poll(()=>send(token,6200)).toBe(401);
  }finally{await b.close()}
});

test("Программа, сохранённый день и календарь выполненных подходов",async({page:p})=>{
  await setup(p);
  await btn(p,"Отметить упражнение").click();
  await set(p,"За подход, повт.","13");
  await btn(p,"Выполнено · 13 повт.").click();
  await expect(p.locator(".extras")).toContainText("13 повт.");
  await tab(p,"Тренировки");
  await p.getByText("Настроить программу",{exact:true}).click();
  await p.getByLabel("Цель программы").selectOption("Выносливость");
  await btn(p,"Сохранить программу").click();
  await expect(btn(p,"Сохранить программу")).toBeDisabled();
  await p.getByLabel("Просмотр дня").selectOption("0");
  await btn(p,"Взять этот список на сегодня").click();
  await btn(p,"Закрепить список · Пн").click();
  await expect(btn(p,"Вернуть автоподбор на Пн")).toBeVisible();
  await p.reload();
  await tab(p,"Тренировки");
  await expect(p.locator(".programPanel")).toContainText("Выносливость · Пн, Ср, Пт");
  await tab(p,"Прогресс");
  await expect(p.locator(".activityYear")).toContainText("1 подх. · 13 повт.");
  await expect(p.locator(".monthGrid button[data-volume='1']")).toHaveCount(1);
  await p.getByLabel("Год активности").selectOption({index:1});
  await expect(p.locator(".activityYear")).toContainText("Активных дней · 0");
});
