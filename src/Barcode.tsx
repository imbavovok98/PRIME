import {useState,useRef,useEffect} from "react";
import {fmt,type Food,type Portion} from "./model";

type Scanner=new(options:{formats:string[]})=>{detect:(video:HTMLVideoElement)=>Promise<{rawValue:string}[]>};
const valid=(code:string)=>/^(?:\d{8}|\d{12,14})$/.test(code);
export function product(value:unknown,code:string):Food|null{
  if(!value||typeof value!=="object"||!("product" in value))return null;
  const p=value.product as {product_name_ru?:string;product_name?:string;nutriments?:Record<string,unknown>};
  const n=p?.nutriments,name=p?.product_name_ru||p?.product_name;
  if(!n||typeof name!=="string"||!name.trim())return null;
  const fields=["energy-kcal","proteins","fat","carbohydrates"].map(k=>n[k+"_100g"]);
  if(!fields.every((x,i)=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=(i?100:1000)))return null;
  const [kcal,protein,fat,carb]=fields.map(Number);
  return {name:name.trim().slice(0,95),kcal,protein,fat,carb,source:"Open Food Facts · "+code};
}

export function Barcode({add}:{add:(p:Portion)=>void}){
  const [code,set]=useState(""),[food,result]=useState<Food|null>(null),[message,info]=useState("");
  const [busy,wait]=useState(false),[active,toggle]=useState(false);
  const video=useRef<HTMLVideoElement>(null),dispose=useRef(()=>{}),generation=useRef(0);
  const Detector=(window as Window & {BarcodeDetector?:Scanner}).BarcodeDetector;
  useEffect(()=>()=>{generation.current++;dispose.current()},[]);
  function stop(){
    generation.current++;dispose.current();dispose.current=()=>{};toggle(false);
  }
  async function scan(){
    if(!Detector)return;
    const id=++generation.current;
    toggle(true);info("");result(null);
    try{
      const detector=new Detector({formats:["ean_13","ean_8","upc_a"]});
      const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}}});
      const release=()=>stream.getTracks().forEach(t=>t.stop());
      if(id!==generation.current||!video.current){release();return}
      let timer=0;
      const timeout=window.setTimeout(()=>{stop();info("Время вышло. Введи цифры вручную.")},30000);
      dispose.current=()=>{window.clearTimeout(timer);window.clearTimeout(timeout);release()};
      video.current.srcObject=stream;
      await video.current.play();
      async function detect(){
        if(!video.current||generation.current!==id)return;
        const found=await detector.detect(video.current).catch(()=>[]);
        if(generation.current!==id)return;
        const hit=found.find(x=>valid(x.rawValue));
        if(hit){set(hit.rawValue);stop()}else timer=window.setTimeout(detect,350);
      }
      void detect();
    }catch{if(generation.current===id){stop();info("Камера недоступна. Введи цифры вручную.")}}
  }
  async function lookup(){
    wait(true);info("");result(null);
    try{
      const r=await fetch("https://world.openfoodfacts.org/api/v2/product/"+code+".json?fields=product_name_ru,product_name,nutriments&app_name=PRIME",{credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(9000)});
      if(!r.ok)throw Error();
      const f=product(await r.json(),code);
      if(!f)throw Error();
      result(f);
    }catch{info("Нет данных или связи. Внеси КБЖУ с упаковки через «Свой продукт».")}
    finally{wait(false)}
  }
  return <details onToggle={e=>{if(!e.currentTarget.open)stop()}}>
    <summary>Штрихкод продукта</summary>
    <div className="stack">
      <small>Камера читает код на устройстве. По нажатию «Найти по коду» цифры отправляются в <a href="https://world.openfoodfacts.org/" target="_blank" rel="noreferrer">Open Food Facts</a> (ODbL).</small>
      {Detector&&<button type="button" disabled={busy} onClick={()=>active?stop():void scan()}>{active?"Остановить камеру":"Сканировать"}</button>}
      {active&&<video style={{width:"100%",maxHeight:180}} ref={video} muted playsInline/>}
      <input aria-label="Цифры штрихкода" disabled={busy||active} inputMode="numeric" placeholder="Штрихкод с упаковки" maxLength={14}
        value={code} onKeyDown={e=>{if(e.key==="Enter")e.preventDefault()}} onChange={e=>{set(e.target.value.replace(/\D/g,""));result(null);info("")}}/>
      <button type="button" disabled={busy||active||!valid(code)} onClick={lookup}>{busy?"Поиск…":"Найти по коду"}</button>
      {message&&<small>{message}</small>}
      {food&&<><b>{food.name}</b><small>Сверь с этикеткой на 100 г · {fmt(food.kcal)} ккал · Б {fmt(food.protein)} / Ж {fmt(food.fat)} / У {fmt(food.carb)}</small>
        <button type="button" onClick={()=>{add({...food,grams:100});result(null);set("")}}>Добавить 100 г</button></>}
    </div>
  </details>;
}
