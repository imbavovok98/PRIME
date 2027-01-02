import {z} from "zod";
export const stepInput=z.strictObject({date:z.iso.date(),steps:z.int().min(0).max(250000)})
  .refine(x=>Math.abs(Date.parse(x.date+"T12:00Z")-Date.now())<=27*3600000);
export type StepRows={extras?:{stepProof?:string;steps?:{date:string;count:number;updated:number;source:string}[]}}[];
export function writeSteps(rows:StepRows,proof:string,update:z.infer<typeof stepInput>){
  const extras=rows[0]?.extras;
  if(!extras||extras.stepProof!==proof)return false;
  const previous=(extras.steps??[]).filter(s=>s.date!==update.date);
  extras.steps=[...previous,{date:update.date,count:update.steps,updated:Date.now(),source:"Health Connect"}]
    .sort((a,b)=>a.date.localeCompare(b.date)).slice(-7);
  return true;
}
export function preserveSteps(rows:StepRows,proof:string){
  const extras=rows[0]?.extras;
  return extras?.stepProof===proof?extras.steps??[]:[];
}
