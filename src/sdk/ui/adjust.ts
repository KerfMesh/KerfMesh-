import type {Editor} from './quantity'
import {advance,caretPlace} from './quantity-math'

function cursor(state:Editor){
 const {field,amount,precision}=state
 const integer=amount.step==='1'&&state.unit===state.base
 const places=integer?0:precision??(state.unit.startsWith('₹')?2:8)
 const focused=document.activeElement===field
 const p=focused?caretPlace(field.value,field.selectionStart??0,field.selectionEnd??0,places):0
 return {focused,p}
}

function increment(state:Editor,focused:boolean,p:number){
 const {amount,precision}=state
 // Keep the pipe tool's existing 25 mm / 0.1 m shortcut until a digit is chosen.
 const unitDelta=focused||state.unit!==state.base?10**p:state.delta??1
 let delta=state.scale.read(unitDelta,state.unit)
 const grid=Number(amount.step)
 if(grid>0&&Number.isInteger(grid))delta=Math.max(1,Math.round(delta/grid))*grid
 if(precision!=null)delta=Math.max(delta,10**-precision)
 return delta
}

export function adjust(state:Editor,ui:HTMLElement,button:HTMLButtonElement,dir:number,pointer?:number){
 if(!dir)return chooseUnit(state,ui,button)
 const {field,amount,precision}=state
 const {focused,p}=cursor(state)
 const delta=increment(state,focused,p)
 const min=amount.min?+amount.min:-Infinity,max=amount.max?+amount.max:Infinity
 function step(){
  let n=advance(amount.valueAsNumber,dir*delta,min,max)
  if(precision!=null)n=+n.toFixed(precision)
  if(n===amount.valueAsNumber)return false
  amount.value=String(n)
  state.show()
  if(focused){
   if(p<0&&!field.value.includes('e')){
    const [whole,fraction='']=field.value.split('.')
    field.value=whole+'.'+fraction.padEnd(-p,'0')
   }
   const pos=field.value.split('.')[0].length-p+(p<0?1:0)
   field.setSelectionRange(pos,pos)
  }
  // Notify the model and the calculator without reading back the rounded display.
  amount.dispatchEvent(new Event('input'))
  ui.dispatchEvent(new Event('input',{bubbles:true}))
  field.dispatchEvent(new Event('change',{bubbles:true}))
  return true
 }
 if(step()&&pointer!==undefined&&button.hasPointerCapture(pointer))repeat(field,button,pointer,step)
}

function repeat(field:HTMLInputElement,button:HTMLButtonElement,id:number,step:()=>boolean){
 let timer=window.setTimeout(more,440)
 function more(){
  if(!field.isConnected||field.disabled||document.hidden||!button.hasPointerCapture(id))return
  if(step())timer=window.setTimeout(more,120)
 }
 button.onpointercancel=button.onlostpointercapture=button.onpointerup=()=>clearTimeout(timer)
}

function chooseUnit(state:Editor,ui:HTMLElement,chip:HTMLButtonElement){
 const {field,scale}=state
 if(scale.choices.length===1||ui.hidden)return
 const list=document.createElement('span')
 list.className='km-options'
 function close(){
  list.removeEventListener('focusout',outside)
  list.remove()
  ui.hidden=false
  field.style.visibility=''
 }
 function outside(e:FocusEvent){
  if(!list.contains(e.relatedTarget as Node))close()
 }
 for(const unit of scale.choices){
  const b=document.createElement('button')
  b.textContent=unit
  b.type='button'
  b.setAttribute('aria-pressed',String(state.unit===unit))
  b.onclick=()=>{
   state.unit=unit
   state.show()
   close()
   chip.focus({preventScroll:true})
  }
  list.append(b)
 }
 list.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();chip.focus()}
 }
 list.addEventListener('focusout',outside)
 ui.hidden=true
 field.style.visibility='hidden'
 ui.after(list)
 list.querySelector<HTMLButtonElement>('[aria-pressed=true]')!.focus({preventScroll:true})
}
