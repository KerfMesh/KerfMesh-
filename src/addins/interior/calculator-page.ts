import {quantity} from '../../sdk/ui/quantity'
import {quickFields,plan} from './quick-plan'
import {preview} from './quick-preview'

const intros:Record<string,string>={
 room:'Enter your measurements to see the floor plan, then explore it in 3D.',
 'room-3d':'Check your floor area and see how the sample furniture fits.',
 'plan-2d':'Measure the floor and paintable walls of a rectangular room.',
 place:'See how much space a sofa leaves on each side before you buy.',
 wardrobe:'Size a wardrobe to your wall and check the space on either side.',
 kitchen:'Check the space around an island opposite four wall units.',
 budget:'Enter your room size and costs to see how much of your budget is left.'
}
function el<K extends keyof HTMLElementTagNameMap>(tag:K,text=''){
 const node=document.createElement(tag)
 node.textContent=text
 return node
}
function calculator(root:HTMLElement,key:string){
 const fields=quickFields(key),grid=el('div'),controls=el('div'),head=el('div')
 const inputs=fields.map(f=>{
  const label=el('label',f.label),input=el('input')
  input.id=f.target+'-'+f.id
  input.name=f.id
  input.type='number'
  input.inputMode='decimal'
  input.required=true
  input.min=String(f.min)
  input.max=String(f.max)
  input.step='any'
  input.defaultValue=String(f.initial)
  label.htmlFor=input.id
  const row=el('div')
  const {wrap,state}=quantity(input,f.unit,f.label,f.unit==='m'?3:2)
  row.append(label,wrap)
  grid.append(row)
  return state
 })
 const reset=el('button','Reset')
 reset.type='button'
 head.append(el('small',key==='budget'?'Room and costs':'Dimensions'),reset)
 const figure=el('figure'),title=el('small'),chart=el('div'),caption=el('figcaption')
 figure.append(title,chart,caption)
 const output=el('output')
 output.setAttribute('aria-live','polite')
 output.setAttribute('aria-atomic','true')
 const link=el('a','Open in Interior Designer')
 link.append(el('span','→'))
 link.className='cta'
 const hint=el('p','No login needed. The link includes your inputs.')
 controls.className='room-controls'
 controls.append(head,grid,output,link,hint)
 function update(){
  const values=Object.fromEntries(inputs.map(({amount})=>[amount.name,amount.valueAsNumber]))
  try{
   const next=plan(key,values,fields)
   const result=preview(key,next)
   title.textContent=result.title
   chart.innerHTML=result.chart
   caption.textContent=result.note
   output.replaceChildren(el('span',result.label),el('strong',result.value),el('b',result.detail))
   link.href='/?app=kerfmesh.interior&feature='+key+next.hash
   link.removeAttribute('aria-disabled')
   root.classList.remove('invalid')
  }catch(error){
   root.classList.add('invalid')
   caption.textContent='Check the values below to update this preview.'
   output.textContent=error instanceof Error?error.message:'Check your inputs.'
   link.removeAttribute('href')
   link.setAttribute('aria-disabled','true')
  }
 }
 grid.oninput=update
 reset.onclick=()=>{
  for(const input of inputs){input.amount.value=input.amount.defaultValue;input.show()}
  update()
 }
 update()
 if(!link.hasAttribute('href'))return
 root.querySelector('p')!.textContent=intros[key]
 root.querySelector('.cta')!.remove()
 root.querySelector('figure')!.replaceWith(figure)
 root.append(controls)
 root.classList.add('interactive')
}
const root=document.querySelector<HTMLElement>('[data-interior]')
if(root)calculator(root,root.dataset.interior!)
