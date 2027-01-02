// Запустите из корня существующего проекта Lovable в чистой рабочей копии.
import {readFileSync,existsSync,copyFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const source=fileURLToPath(new URL('../',import.meta.url));
const inputs=[
  "src/library.ts",
  "src/score.ts",
  "src/Quick.tsx",
  "src/Results.tsx",
  "src/model.ts",
  "src/Progress.tsx",
  "src/Club.tsx",
  "src/League.tsx",
  "src/CareerPanel.tsx",
  "src/competition.ts",
  "src/Championship.tsx",
  "src/Program.tsx",
  "src/ActivityYear.tsx",
  "src/Steps.tsx",
  "src/Season.tsx",
  "src/Tracker.tsx",
  "src/pulse.ts",
  "src/Update.tsx",
  "src/Management.tsx",
  "src/engine.ts",
  "src/Daily.tsx",
  "sw.js",
  "src/Arena.tsx",
  "src/FocusFilter.tsx",
  "src/main.tsx",
  "src/style.css",
  "src/Barcode.tsx",
  "src/Nutrition.tsx",
  "src/training.ts",
  "src/Workouts.tsx"
];
const destinations=inputs.map(p=>[p,'vendor/prime/'+p]);
destinations.push(['hosting/prime-club-steps.ts','src/lib/prime-club-steps.ts']);
destinations.push(['hosting/prime-update.html','public/prime-update.html'],['hosting/prime-update.js','public/prime-update.js']);
destinations.push(['hosting/prime-club-admin.ts','src/lib/prime-club-admin.ts']);
destinations.push(['hosting/prime-club.server.ts','src/lib/prime-club.server.ts']);
destinations.push(['hosting/prime-club-schema.ts','src/lib/prime-club-schema.ts']);
for(const p of ['vendor/prime/src/Club.tsx','src/lib/prime-club-schema.ts','scripts/build-prime.ts']){
  if(!existsSync(p))throw Error('Запустите в корне проекта PRIME в Lovable. Нет '+p);
}
if(!readFileSync('scripts/build-prime.ts','utf8').includes("base: '/prime/'"))throw Error('Проверьте базовый путь /prime/');
for(const [src] of destinations)if(!existsSync(resolve(source,src)))throw Error('Нет файла '+src);
for(const [src,dest] of destinations)copyFileSync(resolve(source,src),dest);
execFileSync('bun',['scripts/build-prime.ts'],{stdio:'inherit'});
const html=readFileSync('public/prime/index.html','utf8');
const asset=html.match(/src="(\/prime\/assets\/[^"]+\.js)"/)?.[1];
if(!asset)throw Error('Не найден клиент PRIME');
const client=readFileSync('public'+asset,'utf8');
for(const label of ['/api/prime-club/','Своё упражнение','Личные рекорды']){
  if(!client.includes(label))throw Error('Проверьте сборку: '+label);
}
console.log('Клиент и схема готовы к проверке. Публикация не выполнялась.');
