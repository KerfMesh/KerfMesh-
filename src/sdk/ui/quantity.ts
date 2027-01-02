import './quantity.css'
import {units} from './quantity-units'

export type Editor={
 field:HTMLInputElement
 amount:HTMLInputElement
 base:string
 unit:string
 name:string
 precision?:number
 delta?:number
 beforeStep?:()=>void
 scale:ReturnType<typeof units>
 show:()=>void
}

function updateLabel(field:HTMLInputElement,oldUnit:string,unit:string){
 const label=field.getAttribute('aria-label')
 const suffix=' ('+oldUnit+')'
 if(label?.endsWith(suffix))field.setAttribute('aria-label',label.slice(0,-suffix.length)+' ('+unit+')')
}

// The visible text field exposes a real caret on touch and desktop. The native
// number input holds the original descriptor value, bounds and validity.
export function editor(wrap:HTMLElement,field:HTMLInputElement,amount:HTMLInputElement,name:string,base:string,precision?:number){
 const ui=document.createElement('span')
 ui.className='km-tools'
 const spin=document.createElement('span')
 spin.className='km-spin'
 const makeButton=()=>{
  const button=document.createElement('button')
  button.type='button'
  return button
 }
 const up=makeButton(),down=makeButton(),chip=makeButton()
 chip.className='km-unit'
 spin.append(up,down)
 ui.append(spin,chip)
 wrap.append(ui)
 const state:Editor={field,amount,name,base,unit:base,precision,scale:units(base),show}
 const mode=field.inputMode
 function validity(){
  field.setCustomValidity(field.value&&!amount.value?'Enter a number.':amount.validationMessage)
  if(amount.value){
   field.setAttribute('aria-valuenow',String(Number(field.value.replace(',','.'))))
   field.setAttribute('aria-valuetext',field.value+' '+state.unit)
  }else{
   field.removeAttribute('aria-valuenow')
   field.removeAttribute('aria-valuetext')
  }
 }
 function show(){
  const {unit,base,scale}=state
  field.value=unit!==base&&amount.value?String(+scale.display(amount.valueAsNumber,unit).toPrecision(7)):amount.value
  field.inputMode=unit===base?mode:'decimal'
  if(base&&chip.textContent!==unit)updateLabel(field,chip.textContent||base,unit)
  chip.textContent=unit
  for(const edge of ['min','max'] as const){
   if(amount[edge])field.setAttribute('aria-value'+edge,String(scale.display(+amount[edge],unit)))
   else field.removeAttribute('aria-value'+edge)
  }
  validity()
 }
 function labels(nextBase=state.base){
  if(state.base!==nextBase){
   state.base=state.unit=nextBase
   state.scale=units(nextBase)
  }
  const {name,base}=state
  up.title='Increase '+name
  down.title='Decrease '+name
  chip.title='Unit for '+name
  chip.hidden=!base
  chip.disabled=state.scale.choices.length===1
 }
 labels()
 show()
 field.oninput=()=>{
  const raw=field.value.trim().replace(',','.')
  const n=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)?Number(raw):NaN
  let value=state.scale.read(n,state.unit)
  if(state.unit!==state.base&&precision!=null)value=+value.toFixed(precision)
  amount.value=Number.isFinite(value)?String(value):''
  validity()
  amount.dispatchEvent(new Event('input'))
 }
 // Plain typing remains synchronous even before the first adjustment.
 async function adjust(button:HTMLButtonElement,pointer?:number){
  const previous=field.value
  const module=await import('./adjust').catch(()=>{
   field.title='Controls unavailable. Type a value directly.'
  })
  if(module&&field.isConnected&&!field.disabled&&!field.readOnly&&field.value===previous){
   state.beforeStep?.()
   module.adjust(state,ui,button,button===chip?0:button===up?1:-1,pointer)
  }
 }
 for(const b of [up,down]){
  b.onpointerdown=e=>{
   if(e.button||!e.isPrimary)return
   e.preventDefault()
   b.setPointerCapture(e.pointerId)
   void adjust(b,e.pointerId)
  }
  b.oncontextmenu=e=>e.preventDefault()
  b.onclick=e=>{if(!e.detail)void adjust(b)}
 }
 field.onkeydown=e=>{
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
   e.preventDefault()
   void adjust(e.key==='ArrowUp'?up:down)
  }
 }
 chip.onclick=()=>void adjust(chip)
 return {state,labels}
}

export function quantity(amount:HTMLInputElement,base:string,name:string,precision?:number){
 const wrap=document.createElement('span')
 wrap.className='km-value'
 const field=amount.cloneNode(false) as HTMLInputElement
 field.type='text'
 field.setAttribute('role','spinbutton')
 field.setAttribute('aria-label',name+(base?' ('+base+')':''))
 wrap.append(field)
 return {wrap,...editor(wrap,field,amount,name,base,precision)}
}
