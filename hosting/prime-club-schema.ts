import { z } from 'zod';
import { validActivity,activities } from '../../vendor/prime/src/library';

export const joinSchema = z.strictObject({
  nick: z.string().trim().regex(/^[\p{L}\d _.-]{1,22}$/u),
  code: z.string().regex(/^[a-f0-9]{24}$/).optional(),
});
export const entrySchema = z.strictObject({
  date:z.iso.date(), at:z.int().positive(), anchor:z.int().positive().optional(), complete:z.boolean(), quick:z.literal(true).optional(),
  blocks:z.array(z.strictObject({
    name:z.string().min(1).max(80),unit:z.string().max(8).optional(),
    reps:z.array(z.int().min(1).max(9999)).min(1).max(12),
  }).refine(b=>validActivity(b.name,b.unit))).min(1).max(50),
}).refine(r=>r.quick?!r.complete&&r.blocks.length===1:r.blocks.every(b=>!b.unit));
const totals=z.strictObject({days:z.int().min(0).max(100000),sets:z.int().min(0).max(100000000)});
const extras=z.strictObject({
  career:z.strictObject({
    days:z.int().min(0).max(100000),credit:z.int().min(0).max(1500000),
    chain:z.int().min(0),best:z.int().min(0),
    records:z.array(z.strictObject({name:z.string().min(1).max(80),unit:z.string().min(1).max(8),
      best:z.int().min(1).max(9999),volume:z.int().min(1).max(1000000000)})
      .refine(r=>validActivity(r.name,r.unit)&&r.volume>=r.best)).max(300)
      .refine(arr=>new Set(arr.map(r=>r.name+" · "+r.unit)).size===arr.length)
  }).refine(c=>c.chain<=c.best&&c.best<=c.days&&c.credit>=c.days&&c.credit<=c.days*15).optional(),
  seasons:z.array(z.strictObject({month:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),days:z.int().min(0).max(31),sets:z.int().min(0).max(100000000)})
    .refine(s=>s.days<=s.sets&&Boolean(s.days)===Boolean(s.sets))).max(13)
    .refine(a=>new Set(a.map(s=>s.month)).size===a.length).optional(),
  totals:z.strictObject({month:z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),current:totals,all:totals}).optional(),
  challenge:z.strictObject({id:z.uuid(),week:z.iso.date(),to:z.string().regex(/^[\p{L}\d _.-]{1,22}$/u),target:z.int().min(1).max(1000000),exercise:z.string().max(80).refine(n=>activities.some(a=>a.name===n)).optional(),
    steps:z.boolean().optional(),start:z.iso.date().optional(),end:z.iso.date().optional()
  }).refine(c=>!(c.steps&&c.exercise)&&((!c.start&&!c.end)||!!(c.start&&c.end&&c.start>=c.week&&c.end>=c.start&&Date.parse(c.end)-Date.parse(c.week)<=6*86400000))).optional(),
  accepted:z.uuid().optional(),
  vote:z.string().regex(/^[a-f0-9]{32}$/).optional(),
  stepProof:z.string().regex(/^[0-9a-f]{64}$/).optional(),
  steps:z.array(z.strictObject({date:z.iso.date(),count:z.int().min(0).max(250000),source:z.enum(["Apple XML","Вручную"]),updated:z.int().positive()})).max(7).refine(a=>new Set(a.map(x=>x.date)).size===a.length).optional(),
  comments:z.array(z.strictObject({id:z.uuid(),to:z.string().min(1).max(22),at:z.int().positive(),
    date:z.iso.date(),sent:z.int().positive(),text:z.string().trim().min(1).max(160)})).max(40).optional(),
  reactions:z.array(z.strictObject({to:z.string().min(1).max(22),at:z.int().positive(),emoji:z.enum(["🔥","💪","👏"])})).max(100).optional(),
});
export const syncSchema = z.strictObject({rows:z.array(entrySchema).max(350),extras:extras.optional(),version:z.int().positive()});
export function validDates(rows:z.infer<typeof entrySchema>[], now:number) {
  return rows.every(r=>Math.abs(Date.parse(r.date+'T12:00Z')-now)<=8*86400000 &&
    Math.abs(r.at-Date.parse(r.date+'T12:00Z'))<=86400000 && r.at<=now+300000);
}