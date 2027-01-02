import { day, shift, weekday, quickValues, type State } from "./model";
import { activities, validActivity, unitOf } from "./library";

export type Totals={days:number;sets:number};
export type Challenge={id:string;week:string;to:string;target:number;exercise?:string;start?:string;end?:string;steps?:boolean};
export type Reaction={to:string;at:number;emoji:"🔥"|"💪"|"👏"};
export type CommentEntry={id:string;to:string;at:number;date:string;sent:number;text:string};
export type StepDay={date:string;count:number;source:"Health Connect"|"Apple XML"|"Вручную";updated:number};
export type SeasonTotal=Totals&{month:string};
export type Mark={name:string;unit:string;best:number;volume:number};
export type Career={days:number;credit:number;chain:number;best:number;records:Mark[]};
export type Extras={
  shareCareer?:boolean;career?:Career;
  entered?:string;
  seasons?:SeasonTotal[];
  steps?:StepDay[];stepProof?:string;
  comments?:CommentEntry[];
  vote?:string;
  reactions?:Reaction[];
  totals?:{month:string;current:Totals;all:Totals};
  challenge?:Challenge;
  accepted?:string;
};
export type Member = {nick:string;extras?:Extras; rows: ReturnType<typeof snapshot>};
export const monday = (today:string) => shift(today,-weekday(today));

export function snapshot(s:State, today=day()){
  const start=monday(today);
  const quick=(s.quick??[]).filter(q=>q.date>=start&&q.date<=today&&validActivity(q.name,q.unit))
    .map(q=>({date:q.date,at:q.created,complete:false,quick:true as const,
      blocks:[{name:q.name,...(activities.some(a=>a.name===q.name)?{}:{unit:q.unit}),reps:quickValues(q)}]}));
  const planned=s.sessions.filter(w=>w.date>=start&&w.date<=today).flatMap(w=>{
    const blocks=w.blocks.flatMap(b=>{
      const reps=b.sets.filter(t=>t.done).map(t=>t.reps);
      return reps.length && activities.some(e=>e.name===b.name)?[{name:b.name,reps}]:[];
    });
    const at=Math.max(...w.blocks.flatMap(b=>b.sets.filter(t=>t.done).map(t=>t.updated)));
    const complete=!!w.finished && blocks.length===w.blocks.length &&
      w.blocks.every(b=>!b.skip && b.sets.every(t=>t.done));
    return blocks.length?[{date:w.date,at,anchor:w.created,blocks,complete}]:[];
  });
  const rows:{date:string;at:number;anchor?:number;complete:boolean;quick?:true;blocks:{name:string;unit?:string;reps:number[]}[]}[]=[...planned,...quick];
  return rows.sort((a,b)=>b.at-a.at).slice(0,350);
}

export function ranking(members:Member[],today=day()){
  const start=monday(today);
  return members.map(m=>{
    const rows=m.rows.filter(r=>r.date>=start&&r.date<=today);
    const wins=new Set(rows.filter(r=>r.complete&&!r.quick).map(r=>r.date));
    const days=new Set(rows.filter(r=>r.blocks.some(b=>b.reps.length)).map(r=>r.date)).size;
    const sets=rows.reduce((n,r)=>n+r.blocks.reduce((v,b)=>v+b.reps.length,0),0);
    return {nick:m.nick,extras:m.extras,rows,days,sets,points:10*Math.min(3,wins.size)+days};
  }).sort((a,b)=>b.points-a.points||a.nick.localeCompare(b.nick,"ru"));
}

export function activityStats(rows:{date:string;count:number}[],today=day()){
  const dates=new Map<string,number>();
  for(const row of rows)if(row.count>0&&row.date<=today)
    dates.set(row.date,(dates.get(row.date)??0)+row.count);
  const month=today.slice(0,7);
  const current={days:0,sets:0},all={days:dates.size,sets:0};
  let best=0,chain=0,previous="";
  for(const date of [...dates.keys()].sort()){
    const n=dates.get(date)!;
    all.sets+=n;
    if(date.startsWith(month)){current.days++;current.sets+=n}
    chain=previous&&shift(previous,1)===date?chain+1:1;
    best=Math.max(best,chain);
    previous=date;
  }
  return {totals:{month,current,all},best,streak:previous>=shift(today,-1)?chain:0};
}

export function races(members:Member[],today=day()){
  const scores=new Map<string,Map<string,number>>();
  for(const m of members)for(const r of m.rows)if(r.date===today)for(const b of r.blocks){
    const key=b.name+" · "+unitOf(b);
    const totals=scores.get(key)??new Map<string,number>();
    totals.set(m.nick,(totals.get(m.nick)??0)+b.reps.reduce((a,n)=>a+n,0));
    scores.set(key,totals);
  }
  return scores;
}
export function duelGap(totals:Map<string,number>,me:string){
  const mine=totals.get(me)??0;
  const rival=[...totals].filter(([nick])=>nick!==me).sort((a,b)=>b[1]-a[1])[0];
  return {mine,rival,need:rival?Math.max(0,rival[1]-mine+1):0};
}

export type Win={date:string;key:string;nick:string;best:number};
export function collectWins(board:Member[],today=day()){
  const wins:Win[]=[];
  for(let date=monday(today);date<=today;date=shift(date,1)){
    for(const [key,totals] of races(board,date)){
      if(totals.size<2)continue;
      const best=Math.max(...totals.values());
      const leaders=[...totals].filter(([,n])=>n===best);
      if(leaders.length===1)wins.push({date,key,nick:leaders[0][0],best});
    }
  }
  return wins;
}

export function mergeWins(old:Win[],board:Member[],today=day()){
  const cutoff=shift(today,-90),start=monday(today);
  return old.filter(w=>w.date>=cutoff&&w.date<start).concat(collectWins(board,today));
}

export function victories(board:Member[],today=day()){
  const winners=new Map<string,string[]>();
  for(const {date,key,nick,best} of collectWins(board,today)){
    if(date===today)continue;
    const list=winners.get(nick)??[];
    list.push(date.slice(8)+"."+date.slice(5,7)+" · "+key+" · "+best);
    winners.set(nick,list);
  }
  return winners;
}

export function duelScore(member:ReturnType<typeof ranking>[number],exercise?:string){
  if(!exercise)return member.sets;
  const unit=activities.find(a=>a.name===exercise)?.unit;
  return member.rows.reduce((total,row)=>total+row.blocks.reduce((n,b)=>
    n+(b.name===exercise&&unitOf(b)===unit?b.reps.reduce((v,r)=>v+r,0):0),0),0);
}
export function level(days:number,sets:number){
  const xp=days*20+Math.min(sets,days*15)*2;
  const levels=[[0,"Новичок"],[30,"Боец"],[75,"Атлет"],[125,"Мастер"],[200,"Чемпион"],[300,"Легенда"]] as const;
  const index=levels.filter(([min])=>xp>=min).length-1;
  return {xp,title:levels[index][1],next:levels[index+1],number:index+1};
}

export function dailyRivals(board:Member[],me:string,today=day()){
  return [...races(board,today)].flatMap(([key,totals])=>{
    const {mine,rival,need}=duelGap(totals,me);
    return rival&&rival[1]>mine?[{key,mine,nick:rival[0],value:rival[1],need}]:[];
  }).sort((a,b)=>Number(b.mine>0)-Number(a.mine>0)||a.key.localeCompare(b.key,"ru"));
}

export function podium(board:ReturnType<typeof ranking>){
  const ranked=board.filter(m=>m.points>0).sort((a,b)=>b.points-a.points);
  return [1,2,3].map(place=>ranked.filter(m=>ranked.findIndex(r=>r.points===m.points)+1===place));
}

export function weekSeries(board:Member[],metric:string,today=day()){
  const start=monday(today);
  return Array.from({length:7},(_,i)=>{
    const date=shift(start,i);
    if(date>today)return null;
    if(metric)return races(board,date).get(metric)??new Map<string,number>();
    return new Map(board.map(m=>[m.nick,m.rows.filter(r=>r.date===date)
      .reduce((n,r)=>n+r.blocks.reduce((v,b)=>v+b.reps.length,0),0)]));
  });
}

export function monthKey(date:string,offset=0){
  const [y,m]=date.split("-").map(Number);
  const d=new Date(y,m-1+offset,1,12);
  return day(d).slice(0,7);
}
export function monthlyTotals(rows:{date:string;count:number}[],entered:string,today=day()):SeasonTotal[]{
  const buckets=new Map<string,Map<string,number>>();
  for(let i=-12;i<=0;i++){
    const month=monthKey(today,i);
    if(month>=entered.slice(0,7))buckets.set(month,new Map());
  }
  for(const row of rows){
    if(row.date<entered||row.date>today||row.count<1)continue;
    const days=buckets.get(row.date.slice(0,7));
    if(days)days.set(row.date,(days.get(row.date)??0)+row.count);
  }
  return [...buckets].map(([month,days])=>({month,days:days.size,sets:[...days.values()].reduce((a,b)=>a+b,0)}));
}
export function seasonRanks(board:Member[],month:string){
  const scores=board.flatMap(m=>{
    const entry=m.extras?.seasons?.find(t=>t.month===month);
    return entry?[{nick:m.nick,...entry}]:[];
  }).sort((a,b)=>b.days-a.days||b.sets-a.sets||a.nick.localeCompare(b.nick,"ru"));
  return scores.map(m=>({...m,place:m.days?scores.findIndex(n=>n.days===m.days&&n.sets===m.sets)+1:0}));
}
