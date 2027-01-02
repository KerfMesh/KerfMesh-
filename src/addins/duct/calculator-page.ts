import {quantity} from '../../sdk/ui/quantity'
import {exhaustFlow,flowProblem} from './quick-air'
import {checkStudyField} from '../../sdk/studies'
// Standalone progressive enhancement. No studio, login, persistence or network requests.
import type {Field,Changes} from '../../sdk/studio'
import {displayFlow,toMetric} from './run-base'
import {activeField,quickEdit,quickFields,quickHash,tools} from './quick-inputs'
import {builtGuide,initialValues,preview} from './quick-result'

// The guide build snapshots the registered fields and defaults for this one page.
declare const __GUIDE_BUILD__:boolean
declare const __DUCT_INPUTS__:{fields:Field[];initial:Changes}
const hasFlowUnit=!builtGuide||builtGuide==='sizing'||builtGuide==='blower'
const labels:Record<string,string>={
 straightLength:'Length',ductWidth:'Width / side',seam:'Seam',flow:'Airflow',airUnit:'Flow unit',
 rateBasis:'Rate basis',rho:'Air density',hoodLength:'Hood length',hoodRise:'Rise',hoodStyle:'Shape',hoodRate:'Sheet rate',pipeMetres:'Pipe length',sheetMetres:'Sheet length',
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
 const label=element('div')
 label.className='quick-field'
 const name=key==='estimate'&&f.id==='ductWidth'?'Square side':labels[f.id]??f.label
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
 const title=element('label',name)
 title.htmlFor=input.id
 const numeric=input instanceof HTMLInputElement?quantity(input,f.unit,name):undefined
 label.append(title,numeric?.wrap??input)
 return {label,input,f,name,numeric}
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
  const state=flow.numeric!.state
  flow.numeric!.labels(unit)
  state.field.setAttribute('aria-label','Airflow ('+unit+')')
  input.min=String(displayFlow(flow.f.min!,unit))
  input.max=String(displayFlow(flow.f.max!,unit))
  if(Number.isFinite(value)){
   const shown=+displayFlow(value,unit).toFixed(6)
   input.value=String(value===flow.f.min||value===flow.f.max?displayFlow(value,unit):shown)
  }
  state.show()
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
const intro:Record<string,string>={
 area:'Check the sheet area and weight for a straight duct run.',
 hood:'Set the rim and rise to see the outlet and sheet cost.',
 sizing:'Compare your duct with the first stock size that meets your speed target.',
 exhaust:'Calculate airflow from hood length and your specified extraction rate.',
 blower:'Compare your airflow and pressure with three S&P fan curves.',
 'sheet-cost':'Price a straight duct by area or weight, including extra stock.',
 estimate:'Price pipe, square duct and an adapter. Add labour and delivery if needed.'
}

function drawing(){
 const figure=element('figure'),title=element('small'),diagram=element('div'),caption=element('figcaption')
 const heading=element('div'),state=element('span','Live')
 heading.append(title,state)
 figure.append(heading,diagram,caption)
 let shown=''
 function draw(view?:ReturnType<typeof preview>){
  figure.classList.toggle('paused',!view)
  state.textContent=view?'Live':'Paused'
  caption.textContent=view?.note??'Check your inputs to update the preview.'
  diagram.setAttribute('aria-hidden',String(!view))
  if(!view)return
  title.textContent=view.title
  if(view.art===shown)return
  shown=view.art
  diagram.innerHTML=shown
  const svg=diagram.querySelector('svg')!
  const readings=Array.from(svg.querySelectorAll('text'),node=>node.textContent).join(', ')
  svg.setAttribute('aria-label',view.title+' · '+readings)
 }
 return {figure,draw}
}

function arrange(card:HTMLElement,key:string,controls:Control[]){
 const grid=element('div'),secondary=element('div')
 const ids=key==='sheet-cost'?['gauge','seam','density','waste']:['fabrication','freight']
 grid.className=secondary.className='quick-fields'
 for(const {label,f} of controls)(ids.includes(f.id)?secondary:grid).append(label)
 card.append(grid)
 if(!secondary.childElementCount)return
 const details=element('details')
 const title=key==='estimate'?'Labour and delivery':'Thickness, seam and stock'
 details.append(element('summary',title),secondary)
 card.append(details)
}

function calculator(key:string,view:ReturnType<typeof drawing>,prefill=false){
 const guide=builtGuide??key
 const initial=typeof __GUIDE_BUILD__==='undefined'?initialValues(key):{...__DUCT_INPUTS__.initial}
 const fields=typeof __GUIDE_BUILD__==='undefined'?quickFields(key):__DUCT_INPUTS__.fields
 if(guide==='blower'&&prefill)prefillDemand(initial,fields)
 const controls=fields.map(f=>control(f,String(initial[f.id]),key))
 const metric=hasFlowUnit?flowInput(controls):undefined
 const card=element('section'),head=element('div')
 card.className='quick'
 card.setAttribute('aria-label',headings[key]+' calculator')
 const reset=element('button','Reset')
 reset.type='button'
 head.append(element('small',headings[key]),reset)
 card.append(head)
 arrange(card,key,controls)
 const result=element('output')
 result.setAttribute('aria-live','polite')
 result.setAttribute('aria-atomic','true')
 const link=element('a','Continue in Duct Planner')
 link.className='cta'
 const hint=element('p','No login needed. The link includes your inputs.')
 const compare=element('a','Check blower options')
 compare.className='compare'
 card.append(result,link,hint)
 if(guide==='exhaust')card.append(compare)
 function update(){
  const values=collect(key,controls,metric)
  const error=problem(controls,values)??flowProblem(key,values)
  if(error){
   view.draw()
   result.textContent=error
   result.classList.add('error')
   compare.hidden=true
   compare.removeAttribute('href')
   link.removeAttribute('href')
   link.setAttribute('aria-disabled','true')
   return
  }
  const edit=quickEdit(key,fields,values)
  const next=preview(key,{...initial,...edit.changes})
  const [title,value,detail]=next.summary
  view.draw(next)
  result.classList.remove('error')
  result.replaceChildren(element('span',title),element('strong',value),element('span',detail))
  link.href='/?app=kerfmesh.duct&feature='+key+quickHash(key,edit)
  link.removeAttribute('aria-disabled')
  if(guide==='exhaust'){
   compare.hidden=false
   compare.href='/blower-selection-calculator/#flow='+exhaustFlow(values)
  }
 }
 card.oninput=update
 reset.onclick=()=>{
  const next=calculator(key,view)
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
const key=builtGuide??hero?.dataset.quick
if(hero&&key&&(builtGuide||tools.has(key))){
 const view=drawing()
 const card=calculator(key,view,key==='blower')
 const original=hero.querySelector<HTMLAnchorElement>('.cta')!
 hero.querySelector('p')!.textContent=intro[key]
 hero.querySelector('figure')!.replaceWith(view.figure)
 if(original.search.includes('feature='))original.remove()
 else{
  original.className='compare'
  original.textContent='Start a blank site drawing'
  hero.append(original)
 }
 hero.querySelector('figure')!.after(card)
 hero.classList.add('live')
}
