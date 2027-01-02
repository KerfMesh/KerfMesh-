import {advance,increments,units} from './quantity-math'
import style from './adjust.css?inline'

function node<K extends keyof HTMLElementTagNameMap>(tag:K,text='',className=''){
 const item=document.createElement(tag)
 item.textContent=text
 item.className=className
 return item
}
function menu(name:string,choices:(string|number)[],initial:string){
 const select=node('select')
 select.setAttribute('aria-label',name)
 for(const choice of choices)select.add(new Option(String(choice),String(choice)))
 select.value=initial
 return select
}

function row(name:string,options:number[],step:(delta:number)=>void){
 const line=node('div','','steps')
 const select=menu(name+' step',options,String(options[0]))
 function button(direction:number){
  const b=node('button',direction>0?'+':'−')
  b.type='button'
  b.setAttribute('aria-label',(direction>0?'Increase ':'Decrease ')+name.toLowerCase())
  b.onclick=()=>step(direction*Number(select.value))
  return b
 }
 const minus=button(-1),plus=button(1)
 line.append(node('span',name),minus,select,plus)
 return {line,minus,plus,select}
}

export function adjust(source:HTMLInputElement,base:string,name:string,precision?:number){
 const low=source.min?Number(source.min):-Infinity,high=source.max?Number(source.max):Infinity
 const places=source.step==='1'?0:precision??(base.startsWith('₹')?2:3)
 const conversion=units(base)
 const popup=node('dialog','','km-adjust')
 popup.setAttribute('aria-label','Adjust '+name)
 const form=node('form'),amount=node('div','','amount'),hint=node('div','','hint')
 const field=node('input'),unit=menu('Entry unit',conversion.choices,base)
 field.type='number'
 field.inputMode=places?'decimal':'numeric'
 field.step='any'
 field.setAttribute('aria-label',name+' value')
 hint.setAttribute('role','status')
 const footer=node('div','','actions'),cancel=node('button','Cancel'),apply=node('button','Apply')
 cancel.type='button'
 cancel.onclick=()=>popup.close()
 const original=source.value
 let stored=source.valueAsNumber
 const steps=increments(places)
 const rows=[row('Whole',steps.filter(n=>n>=1),step)]
 if(places)rows.push(row('Decimal',steps.filter(n=>n<1),step))
 function show(){
  const valid=Number.isFinite(stored)&&stored>=low&&stored<=high&&(places>0||Number.isInteger(stored))
  apply.disabled=!valid
  hint.classList.toggle('error',!valid)
  hint.textContent=valid?'Applies '+stored+' '+base:(places?'Enter a value ':'Enter a whole number ')+range(low,high,base)
  for(const {minus,plus} of rows){
   minus.disabled=stored<=low
   plus.disabled=stored>=high
  }
 }
 // When a field only stores whole millimetres, offer only meaningful steps.
 function refreshSteps(){
  const fine=rows[1]
  if(!fine||precision===undefined)return
  const minimum=conversion.display(10**-precision,unit.value)
  const available=steps.filter(n=>n<1&&n>=minimum)
  fine.line.hidden=!available.length
  const last=fine.select.value
  fine.select.replaceChildren(...available.map(n=>new Option(String(n),String(n))))
  if(available.includes(Number(last)))fine.select.value=last
 }
 function display(){
  field.value=Number.isFinite(stored)?String(conversion.display(stored,unit.value)):''
  show()
 }
 function read(value:number){
  const n=conversion.read(value,unit.value)
  return precision!==undefined&&Number.isFinite(n)?+n.toFixed(places):n
 }
 function step(delta:number){
  const next=advance(stored,conversion.read(delta,unit.value),low,high)
  stored=precision===undefined?next:+next.toFixed(places)
  display()
 }
 field.oninput=()=>{stored=read(field.valueAsNumber);show()}
 unit.onchange=()=>{refreshSteps();display()}
 amount.append(field,conversion.choices.length>1&&places?unit:node('span',base))
 footer.append(cancel,apply)
 form.append(node('strong',name),amount,hint,...rows.map(r=>r.line),footer)
 popup.append(node('style',style),form)
 document.body.append(popup)
 popup.onclose=()=>popup.remove()
 form.onsubmit=e=>{
  e.preventDefault()
  if(apply.disabled)return
  popup.close()
  if(!source.isConnected||source.disabled||source.value!==original||stored===source.valueAsNumber)return
  source.value=String(stored)
  source.dispatchEvent(new Event('input',{bubbles:true}))
  source.dispatchEvent(new Event('change',{bubbles:true}))
 }
 display()
 apply.autofocus=true
 popup.showModal()
}

function range(min:number,max:number,unit:string){
 if(!isFinite(min))return isFinite(max)?'up to '+max+' '+unit:'in '+unit
 return (isFinite(max)?'between '+min+' and '+max:'of at least '+min)+' '+unit
}
