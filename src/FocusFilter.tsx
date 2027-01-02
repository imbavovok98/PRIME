import {focuses,type Focus} from "./library";
export function FocusFilter({value,change,label}:{value:Focus|"";change:(f:Focus|"")=>void;label:string}){
  return <div className="wrap focusFilter" role="group" aria-label={label}>
    {(["",...focuses] as const).map(f=><button type="button" key={f} aria-pressed={value===f} onClick={()=>change(f)}>{f||"Все цели"}</button>)}
  </div>
}
