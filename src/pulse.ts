export function bpm(v:DataView){
  if(v.byteLength<2)return null;
  const flags=v.getUint8(0);
  if((flags&6)===4||((flags&1)&&v.byteLength<3))return null;
  const value=flags&1?v.getUint16(1,true):v.getUint8(1);
  return value>0&&value<=300?value:null;
}
export type Reading={date:string;time:string;amount:number};
export async function applePulse(file:Blob,start:string,end:string){
  const reader=file.stream().getReader();
  const decoder=new TextDecoder();
  let buffer="";
  const result=new Map<string,Reading>();
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      buffer+=decoder.decode(value,{stream:true});
      const parts=buffer.split(">");
      buffer=parts.pop()!.slice(-8192);
      for(const row of parts){
        if(!row.includes("<Record ")||!row.includes('type="HKQuantityTypeIdentifierHeartRate"'))continue;
        const match=row.match(/\bstartDate="(\d{4}-\d\d-\d\d) ([01]\d|2[0-3]):([0-5]\d):/);
        const amount=Number(row.match(/\bvalue="([\d.]+)"/)?.[1]);
        if(!match||!(amount>0&&amount<=300))continue;
        const date=match[1],time=match[2]+":"+match[3];
        if(date<start||date>end||new Date(date+"T12:00Z").toJSON()?.slice(0,10)!==date)continue;
        if((result.get(date)?.time??"")<=time)result.set(date,{date,time,amount});
      }
    }
  }finally{reader.releaseLock()}
  return [...result.values()].sort((a,b)=>a.date.localeCompare(b.date));
}

export async function appleSteps(file:Blob,start:string,end:string){
  const reader=file.stream().getReader(),decoder=new TextDecoder();
  const sources=new Map<string,Map<string,number>>();
  let buffer="";
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      buffer+=decoder.decode(value,{stream:true});
      const parts=buffer.split(">");
      buffer=parts.pop()!.slice(-8192);
      for(const row of parts){
        if(!row.includes("<Record ")||!row.includes('type="HKQuantityTypeIdentifierStepCount"'))continue;
        const date=row.match(/\bstartDate="(\d{4}-\d\d-\d\d) /)?.[1];
        const source=row.match(/\bsourceName="([^"]+)"/)?.[1]??"Здоровье";
        const n=Number(row.match(/\bvalue="([\d.]+)"/)?.[1]);
        if(!date||date<start||date>end||new Date(date+"T12:00Z").toJSON()?.slice(0,10)!==date||!Number.isInteger(n)||n<0)continue;
        const dates=sources.get(source)??new Map<string,number>();
        dates.set(date,(dates.get(date)??0)+n);
        sources.set(source,dates);
      }
    }
  }finally{reader.releaseLock()}
  return sources;
}
