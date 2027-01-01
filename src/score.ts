import { day, shift, weekday, type State } from "./model";
import { library } from "./library";

export type Member = {nick:string; rows: ReturnType<typeof snapshot>};
export const monday = (today:string) => shift(today,-weekday(today));

export function snapshot(s:State, today=day()){
  const start=monday(today);
  return s.sessions.filter(w=>w.date>=start&&w.date<=today).flatMap(w=>{
    const blocks=w.blocks.flatMap(b=>{
      const reps=b.sets.filter(t=>t.done).map(t=>t.reps);
      return reps.length && library.some(e=>e.name===b.name)?[{name:b.name,reps}]:[];
    });
    const at=Math.max(...w.blocks.flatMap(b=>b.sets.filter(t=>t.done).map(t=>t.updated)));
    const complete=!!w.finished && blocks.length===w.blocks.length &&
      w.blocks.every(b=>!b.skip && b.sets.every(t=>t.done));
    return blocks.length?[{date:w.date,at,blocks,complete}]:[];
  }).sort((a,b)=>b.at-a.at).slice(0,70);
}

export function ranking(members:Member[],today=day()){
  const start=monday(today);
  return members.map(m=>{
    const rows=m.rows.filter(r=>r.date>=start&&r.date<=today);
    const wins=new Set(rows.filter(r=>r.complete).map(r=>r.date));
    return {nick:m.nick,rows,points:10*Math.min(3,wins.size)};
  }).sort((a,b)=>b.points-a.points||a.nick.localeCompare(b.nick,"ru"));
}
