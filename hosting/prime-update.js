const button=document.querySelector("button");
const info=document.querySelector("small");
const wait=()=>new Promise(resolve=>setTimeout(resolve,200));
button.onclick=async()=>{
  button.disabled=true;
  info.textContent="Проверяем файлы…";
  try{
    if("serviceWorker" in navigator){
      const worker=await navigator.serviceWorker.getRegistration("/prime/index.html");
      if(worker&&worker.scope===new URL("/prime/",location.origin).href){
        await worker.update();
        for(let i=0;i<120&&worker.installing;i++)await wait();
        if(worker.installing)throw Error();
        const next=worker.waiting;
        if(next){
          next.postMessage("prime-activate");
          for(let i=0;i<60&&next.state!=="activated";i++)await wait();
          if(next.state!=="activated")throw Error();
        }
      }
    }
    location.replace("/prime/index.html");
  }catch{
    info.textContent="Закрой все вкладки PRIME, проверь соединение и повтори попытку. Данные сайта не очищай.";
    button.disabled=false;
  }
};