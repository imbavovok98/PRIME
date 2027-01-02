import {useEffect,useRef,useState} from "react";
import {useApp} from "./ui";
import {day,now,shift,showDate,stamp} from "./model";
import {applePulse,bpm,type Reading} from "./pulse";

interface Sensor extends EventTarget {
  value?: DataView;
  startNotifications():Promise<unknown>;
}
interface Band extends EventTarget {
  gatt:{
    disconnect():void;
    connect():Promise<{getPrimaryService:(id:string)=>Promise<{getCharacteristic:(id:string)=>Promise<Sensor>}>}>;
  };
}
interface Radio {requestDevice(options:{filters:{services:string[]}[]}):Promise<Band>}

export function Tracker(){
  const {s,save}=useApp();
  const radio=(navigator as Navigator & {bluetooth?:Radio}).bluetooth;
  const release=useRef(()=>{}),generation=useRef(0);
  const [active,toggle]=useState(false),[status,message]=useState(""),[live,set]=useState<Reading|null>(null);
  const [pending,preview]=useState<Reading[]>([]),[loading,wait]=useState(false);
  useEffect(()=>()=>{generation.current++;release.current()},[]);
  function stop(reason:string){
    generation.current++;release.current();release.current=()=>{};
    toggle(false);set(null);message(reason);
  }
  async function connect(){
    if(!radio)return;
    const token=++generation.current;
    toggle(true);message("Выбери браслет");
    try{
      const device=await radio.requestDevice({filters:[{services:["heart_rate"]}]});
      if(token!==generation.current)return;
      let timer=0;
      const link:{sensor?:Sensor}={};
      const lost=()=>stop("Соединение прервано");
      const update=()=>{
        if(!link.sensor?.value||token!==generation.current)return;
        const amount=bpm(link.sensor.value);
        window.clearTimeout(timer);
        set(amount?{amount,date:day(),time:now()}:null);
        message(amount?"Пульс сейчас":"Нет сигнала");
        timer=window.setTimeout(()=>{set(null);message("Ждём свежий замер")},15000);
      };
      release.current=()=>{
        window.clearTimeout(timer);
        link.sensor?.removeEventListener("characteristicvaluechanged",update);
        device.removeEventListener("gattserverdisconnected",lost);
        device.gatt.disconnect();
      };
      device.addEventListener("gattserverdisconnected",lost);
      message("Подключаемся…");
      const server=await device.gatt.connect();
      if(token!==generation.current){device.gatt.disconnect();return}
      const service=await server.getPrimaryService("heart_rate");
      const sensor=link.sensor=await service.getCharacteristic("heart_rate_measurement");
      if(token!==generation.current)return;
      sensor.addEventListener("characteristicvaluechanged",update);
      message("Ждём сигнал браслета");
      await sensor.startNotifications();
    }catch{if(generation.current===token)stop("Браслет не подключён. Проверь трансляцию пульса и разрешения Bluetooth.")}
  }
  const fresh=(items:Reading[])=>items.filter(x=>!s.logs.some(l=>l.kind==="Пульс"&&l.date===x.date&&l.time===x.time));
  async function add(items:Reading[]){
    if(await save(d=>{
      for(const x of items)if(!d.logs.some(l=>l.kind==="Пульс"&&l.date===x.date&&l.time===x.time))
        d.logs.push({...stamp(),...x,kind:"Пульс"});
    },"Пульс сохранён"))preview([]);
  }
  return <details className="tracker">
    <summary>Браслет · {live?live.amount+" уд/мин":"Пульс"}</summary>
    <div className="stack">
      <small>Здесь подключается только пульс. Для шагов открой «Команда → Шаги». Пульс остаётся в личном журнале.</small>
      {radio?<><small>Включи трансляцию пульса по Bluetooth на браслете. Оставь PRIME открытым.</small>
        <button onClick={()=>active?stop("Отключено"):void connect()}>{active?"Отключить":"Подключить браслет"}</button></>:<small>Для прямой связи нужен браузер с Web Bluetooth и HTTPS. На iPhone доступен импорт ниже.</small>}
      {status&&<small>{status}</small>}
      {live&&<button disabled={!fresh([live]).length} onClick={()=>add([live])}>Записать пульс · {live.amount}</button>}
      <details><summary>Импорт из «Здоровья» на iPhone</summary>
        <p>В «Здоровье» открой профиль и экспортируй данные. Распакуй ZIP в «Файлах» и выбери основной XML. Читаем локально последний замер пульса за каждый из последних 30 дней.</p>
        <input aria-label="XML из Здоровья" type="file" accept=".xml" disabled={loading} onChange={async e=>{
          const file=e.target.files?.[0];e.target.value="";
          if(!file)return;
          wait(true);preview([]);
          try{
            const items=fresh(await applePulse(file,shift(day(),-29),day()));
            if(!items.length)alert("Новых замеров пульса за 30 дней нет.");
            preview(items);
          }catch{alert("Не удалось прочитать XML. Выбери распакованный файл.")}
          finally{wait(false)}
        }}/>
        {loading&&<p>Читаем файл…</p>}
        {pending.length>0&&<>
          {pending.map(x=><small key={x.date}>{showDate(x.date)} · {x.time} · {x.amount} уд/мин</small>)}
          <button onClick={()=>add(pending)}>Добавить замеры ({pending.length})</button>
          <button onClick={()=>preview([])}>Отмена</button>
        </>}
      </details>
    </div>
  </details>;
}
