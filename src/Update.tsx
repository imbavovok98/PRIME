import {useState,useEffect} from "react";
import {RefreshCw} from "lucide-react";
export function Update(){
  const [message,set]=useState(""),[busy,wait]=useState(false);
  useEffect(()=>{
    if(!("serviceWorker" in navigator))return;
    let active=true;
    const check=()=>navigator.serviceWorker.getRegistration().then(r=>{
      if(active&&r?.waiting)set("Есть обновление");
    }).catch(()=>{});
    void check();
    const timer=setInterval(()=>{if(!document.hidden)void check()},30000);
    return ()=>{active=false;clearInterval(timer)};
  },[]);
  async function update(){
    wait(true);set("Проверяю…");
    try{
      const reg=await navigator.serviceWorker.getRegistration();
      if(!reg){set("Обнови вкладку");return}
      await reg.update();
      for(let i=0;i<80&&reg.installing;i++)await new Promise(r=>setTimeout(r,200));
      if(reg.installing){set("Загрузка продолжается");return}
      if(!reg.waiting&&reg.active===navigator.serviceWorker.controller){set("Обновлений нет");return}
      if(!confirm("Перезагрузить PRIME? Несохранённые поля будут закрыты.")){set("Есть обновление");return}
      const next=reg.waiting;
      next?.postMessage("prime-activate");
      for(let i=0;i<60&&next&&next.state!=="activated";i++)await new Promise(r=>setTimeout(r,150));
      if(next&&next.state!=="activated"){set("Закрой все вкладки PRIME и открой снова");return}
      location.reload();
    }catch{set("Проверка недоступна")}
    finally{wait(false)}
  }
  return <button className="version" disabled={busy} onClick={update} aria-label="Обновить PRIME"><RefreshCw size={14}/> PRIME 3.3 {message}</button>
}