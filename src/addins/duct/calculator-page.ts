import {exhaustFlow,flowProblem} from './quick-air'
import {checkStudyField} from '../../sdk/studies'
// Standalone progressive enhancement. No studio, login, persistence or network requests.
import type {Field,Changes} from '../../sdk/studio'
import {displayFlow,toMetric} from './run-base'
import {activeField,quickEdit,quickFields,quickHash,tools} from './quick-inputs'
import {initialValues,reading} from './quick-result'

const labels:Record<string,string>={
 straightLength:'Length',ductWidth:'Width / side',seam:'Seam',flow:'Airflow',airUnit:'Flow unit',
 rho:'Air density',hoodLength:'Hood length',hoodRise:'Rise',hoodStyle:'Shape',hoodRate:'Sheet rate',pipeMetres:'Pipe length',sheetMetres:'Sheet length',
 pipeRate:'Pipe rate',areaRate:'Sheet rate',metal:'Metal rate',adapterPrice:'Adapter',fabrication:'Labour'
}
const headings:Record<string,string>={area:'Sheet & weight',sizing:'Round duct',hood:'Canopy sheets',
 exhaust:'Hood airflow',blower:'Blower duty','sheet-cost':'Material estimate',estimate:'Pipe + square duct'}
function element<K extends keyof HTMLElementTagNameMap>(tag:K,text=''){
 const el=document.createElement(tag)
 el.textContent=text
 return el
}
function control(f:Field,value:string,key:string){
 const label=element('label')
 const name=key==='estimate'&&f.id==='ductWidth'?'Square side':labels[f.id]??f.label
 const unit=element('span',f.unit)
 const input=f.choices?element('select'):element('input')
 if(input instanceof HTMLSelectElement){
  for(const c of f.choices!)input.add(new Option(c==='Rectangular sheet'?'Rectangle':c.replace(' sheet',''),c))
 }else{
  input.type='number'
  input.inputMode='decimal'
  input.min=String(f.min)
  input.max=String(f.max)
  input.step='any'
 }
 input.name=f.id
 input.id=f.target+'-'+f.id
 input.value=value
 input.required=true
 label.append(name,' ',unit,input)
 return {label,input,unit,f,name}
}
type Control=ReturnType<typeof control>

// Keep the full metric value when switching units. The rounded text is for display only.
function flowInput(controls:Control[]){
 const flow=controls.find(c=>c.f.id==='flow')
 const units=controls.find(c=>c.f.id==='airUnit')
 if(!flow||!units)return
 const input=flow.input as HTMLInputElement
 let value=input.valueAsNumber
 input.oninput=()=>{value=toMetric(input.valueAsNumber,units.input.value)}
 units.input.oninput=()=>{
  const unit=units.input.value
  flow.unit.textContent=unit
  input.min=String(displayFlow(flow.f.min!,unit))
  input.max=String(displayFlow(flow.f.max!,unit))
  if(Number.isFinite(value)){
   const shown=+displayFlow(value,unit).toFixed(6)
   input.value=String(value===flow.f.min||value===flow.f.max?displayFlow(value,unit):shown)
  }
 }
 return ()=>value
}
function collect(key:string,controls:Control[],metric?:()=>number){
 const values:Changes={}
 for(const {f,input,label} of controls){
  label.hidden=input.disabled=!activeField(key,f.id,values)
  if(!input.disabled)values[f.id]=input instanceof HTMLInputElement?input.valueAsNumber:input.value
 }
 if(metric)values.flow=metric()
 return values
}
function problem(controls:Control[],values:Changes){
 for(const {f,name,input} of controls){
  if(input.disabled||f.type!=='number')continue
  const n=Number(values[f.id])
  if(!Number.isFinite(n))return 'Enter '+name.toLowerCase()+'.'
  if(n<f.min!||n>f.max!){
   const unit=String(f.id==='flow'?values.airUnit:f.unit)
   const format=(v:number,round:(n:number)=>number)=>round(displayFlow(v,unit)*10000)/10000
   return name+' must be between '+format(f.min!,Math.ceil)+' and '+format(f.max!,Math.floor)+' '+unit+'.'
  }
 }
}
function calculator(key:string,prefill=false){
 const initial=initialValues(key)
 const fields=quickFields(key)
 if(prefill)prefillDemand(initial,fields)
 const controls=fields.map(f=>control(f,String(initial[f.id]),key))
 const metric=flowInput(controls)
 const card=element('section'),grid=element('div'),head=element('div')
 card.className='quick'
 card.setAttribute('aria-label',headings[key]+' calculator')
 const reset=element('button','Reset')
 reset.type='button'
 head.append(element('small',headings[key]),reset)
 grid.append(...controls.map(c=>c.label))
 const result=element('output')
 result.setAttribute('aria-live','polite')
 result.setAttribute('aria-atomic','true')
 const link=element('a','Continue in Duct Planner →')
 link.className='cta'
 const hint=element('p','No login needed. The link includes your inputs.')
 const compare=element('a','Check blower options →')
 compare.className='compare'
 card.append(head,grid,result,link,hint)
 if(key==='exhaust')card.append(compare)
 function update(){
  const values=collect(key,controls,metric)
  const error=problem(controls,values)??flowProblem(key,values)
  if(error){
   result.textContent=error
   result.classList.add('error')
   compare.hidden=true
   link.removeAttribute('href')
   link.setAttribute('aria-disabled','true')
   return
  }
  const edit=quickEdit(key,fields,values)
  const [title,value,detail]=reading(key,{...initial,...edit.changes})
  result.classList.remove('error')
  result.replaceChildren(element('span',title),element('strong',value),element('span',detail))
  link.href='/?app=kerfmesh.duct&feature='+key+quickHash(key,edit)
  link.removeAttribute('aria-disabled')
  if(key==='exhaust'){
   compare.hidden=false
   compare.href='/blower-selection-calculator/#flow='+exhaustFlow(values)
  }
 }
 card.oninput=update
 reset.onclick=()=>{
  const next=calculator(key)
  card.replaceWith(next)
  next.querySelector('button')!.focus()
 }
 update()
 return card
}

function prefillDemand(initial:Changes,fields:Field[]){
 const params=new URLSearchParams(location.hash.slice(1))
 if(params.size!==1||!params.has('flow'))return
 const flow=Number(params.get('flow'))
 try{
  checkStudyField(fields.find(f=>f.id==='flow')!,flow)
  initial.flow=flow
 }catch{/* An invalid incoming flow leaves the worked example intact. */}
}

const hero=document.querySelector<HTMLElement>('[data-quick]')
const key=hero?.dataset.quick
if(hero&&key&&tools.has(key)){
 const card=calculator(key,key==='blower')
 const original=hero.querySelector<HTMLAnchorElement>('.cta')!
 if(original.search.includes('feature='))original.hidden=true
 else original.textContent='Start a site drawing →'
 const figure=hero.querySelector('figure')!
 figure.prepend(element('small','Worked example'))
 hero.append(card)
 hero.classList.add('live')
}
