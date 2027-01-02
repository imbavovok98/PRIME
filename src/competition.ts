import {day,shift,weekday} from "./model";
import {validActivity,unitOf} from "./library";
import {activityStats,duelScore,type Career,type Challenge,type Mark,type Member,type ranking} from "./score";

type Result={date:string;name:string;unit:string;count:number;total:number;best:number};
export const medals=[3,7,14,30,100];
export const tiers=[[0,"Новичок"],[150,"Атлет"],[750,"Элита"],[2500,"Легенда"],[6000,"PRIME"]] as const;
export function title(c:Pick<Career,"days"|"credit">){
  const xp=c.days*20+c.credit*2;
  const index=tiers.filter(([min])=>min<=xp).length-1;
  return {xp,index,name:tiers[index][1],next:tiers[index+1]};
}
export function credited(rows:{date:string;count:number}[],today=day()){
  const days=new Map<string,number>();
  for(const r of rows)if(r.date<=today&&r.count>0)
    days.set(r.date,Math.min(15,(days.get(r.date)??0)+r.count));
  return [...days.values()].reduce((a,b)=>a+b,0);
}
export function career(rows:Result[],today=day()):Career{
  const history=rows.filter(r=>r.date<=today&&r.count>0);
  const stats=activityStats(history,today);
  const marks=new Map<string,Mark>(),volumes=new Map<string,number>();
  for(const r of history){
    if(!r.unit||!validActivity(r.name,r.unit)||r.best<1||r.best>9999)continue;
    const k=r.name+" · "+r.unit;
    const mark=marks.get(k)??{name:r.name,unit:r.unit,best:0,volume:0};
    const key=k+"|"+r.date;
    const sum=(volumes.get(key)??0)+r.total;
    volumes.set(key,sum);
    mark.best=Math.max(mark.best,r.best);
    mark.volume=Math.max(mark.volume,sum);
    marks.set(k,mark);
  }
  return {days:stats.totals.all.days,credit:credited(history,today),
    chain:stats.streak,best:stats.best,records:[...marks.values()]};
}
export function weekMarks(m:Member,today=day()){
  const first=shift(today,-weekday(today));
  return career(m.rows.filter(r=>r.date>=first).flatMap(r=>r.blocks.map(b=>({date:r.date,name:b.name,unit:unitOf(b),
    count:b.reps.length,total:b.reps.reduce((a,n)=>a+n,0),best:Math.max(...b.reps)}))),today).records;
}
export function book(board:Member[],all:boolean,mode:"best"|"volume",today=day()){
  const scores=new Map<string,Map<string,number>>();
  for(const m of board){
    const marks=all?m.extras?.career?.records??[]:weekMarks(m,today);
    for(const mark of marks){
      const k=mark.name+" · "+mark.unit;
      const list=scores.get(k)??new Map<string,number>();
      list.set(m.nick,mark[mode]);scores.set(k,list);
    }
  }
  return [...scores].sort(([a],[b])=>a.localeCompare(b,"ru")).map(([key,list])=>{
    const sorted=[...list].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"ru"));
    const top=sorted[0][1];
    return {key,sorted,top,winners:sorted.filter(([,v])=>v===top).map(([name])=>name)};
  });
}
export function recordAlerts(before:Member[],after:Member[],me:string,today=day()){
  const old=new Map(book(before,false,"best",today).map(r=>[r.key,r]));
  return book(after,false,"best",today).flatMap(r=>{
    const prior=old.get(r.key);
    if(!prior?.winners.includes(me)||r.top<=prior.top||r.winners.includes(me))return [];
    return [r.winners.join(", ")+" · твой рекорд недели побит · "+r.key+" · "+prior.top+" → "+r.top];
  });
}
export function matchScore(m:ReturnType<typeof ranking>[number],c:Challenge,today=day()){
  const first=c.start??c.week,last=c.end??shift(c.week,6);
  const inRange=(date:string)=>date>=first&&date<=last&&date<=today;
  if(c.steps){
    const days=(m.extras?.steps??[]).filter(s=>inRange(s.date));
    return days.length?days.reduce((a,s)=>a+s.count,0):null;
  }
  const rows=m.rows.filter(r=>inRange(r.date));
  return duelScore({...m,rows,sets:rows.reduce((n,r)=>n+r.blocks.reduce((v,b)=>v+b.reps.length,0),0)},c.exercise);
}
