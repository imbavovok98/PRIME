import { day, shift, weekday, type State } from "./model";
import { library, activities, validActivity } from "./library";

export type Member = {nick:string; rows: ReturnType<typeof snapshot>};
export const monday = (today:string) => shift(today,-weekday(today));

export function snapshot(s:State, today=day()){
  const start=monday(today);
  const quick=(s.quick??[]).filter(q=>q.date>=start&&q.date<=today&&validActivity(q.name,q.unit))
    .map(q=>({date:q.date,at:q.updated,complete:false,quick:true as const,
      blocks:[{name:q.name,...(activities.some(a=>a.name===q.name)?{}:{unit:q.unit}),reps:Array<number>(q.count).fill(q.reps)}]}));
  const planned=s.sessions.filter(w=>w.date>=start&&w.date<=today).flatMap(w=>{
    const blocks=w.blocks.flatMap(b=>{
      const reps=b.sets.filter(t=>t.done).map(t=>t.reps);
      return reps.length && library.some(e=>e.name===b.name)?[{name:b.name,reps}]:[];
    });
    const at=Math.max(...w.blocks.flatMap(b=>b.sets.filter(t=>t.done).map(t=>t.updated)));
    const complete=!!w.finished && blocks.length===w.blocks.length &&
      w.blocks.every(b=>!b.skip && b.sets.every(t=>t.done));
    return blocks.length?[{date:w.date,at,blocks,complete}]:[];
  });
  const rows:{date:string;at:number;complete:boolean;quick?:true;blocks:{name:string;unit?:string;reps:number[]}[]}[]=[...planned,...quick];
  return rows.sort((a,b)=>b.at-a.at).slice(0,350);
}

export function ranking(members:Member[],today=day()){
  const start=monday(today);
  return members.map(m=>{
    const rows=m.rows.filter(r=>r.date>=start&&r.date<=today);
    const wins=new Set(rows.filter(r=>r.complete&&!r.quick).map(r=>r.date));
    const days=new Set(rows.filter(r=>r.blocks.some(b=>b.reps.length)).map(r=>r.date)).size;
    const sets=rows.reduce((n,r)=>n+r.blocks.reduce((v,b)=>v+b.reps.length,0),0);
    return {nick:m.nick,rows,days,sets,points:10*Math.min(3,wins.size)+days};
  }).sort((a,b)=>b.points-a.points||a.nick.localeCompare(b.nick,"ru"));
}
