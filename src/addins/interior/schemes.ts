import {change,quote,fields,type Design,type Item} from './design'
import {finishes,type Finish} from './finish-colors'

type Target={part:Item;label:string;options:Finish[]}
type Recipe={name:string;pick:(t:Target)=>Finish}
function targets(doc:Design){
 const protectedLinks=new Set(doc.parts.filter(p=>p.existing&&p.link).map(p=>p.link))
 const schema=new Map(fields(doc).map(f=>[f.id,f]))
 const results:Target[]=[]
 doc.parts.forEach((part,i)=>{
  if(part.existing||part.kind==='Object'||protectedLinks.has(part.link))return
  const field=schema.get(part.id+'.finish')
  const options=field?.choices?.filter((s):s is Finish=>Object.hasOwn(finishes,s))
  if(options?.length)results.push({part,label:part.kind+' '+(i+1),options})
 })
 return results
}
function preset(name:string,wood:Finish,fabric:Finish,accent:Finish):Recipe{
 return {name,pick:({part,options})=>options.includes('Linen')?fabric:part.kind==='Planter'?accent:wood}
}
function distance(a:number,b:number){
 const diff=(shift:number)=>((a>>shift)&255)-((b>>shift)&255)
 return diff(16)**2+diff(8)**2+diff(0)**2
}
function best(t:Target,score:(k:Finish)=>number){
 // Keep the current finish when tied.
 const initial=t.options.find(k=>k===t.part.finish)??t.options[0]
 return t.options.reduce((pick,k)=>score(k)<score(pick)?k:pick,initial)
}
function scanned(doc:Design):Recipe|undefined{
 const {useColours,wallTone,floorTone}=doc.room
 if(!useColours||!(wallTone||floorTone))return
 return {name:'Scan colours',pick:t=>{
  const wall=t.options.includes('Linen')||t.part.kind==='Planter'
  const tone=wall?wallTone||floorTone:floorTone||wallTone
  const rgb=parseInt(tone.slice(1),16)
  return best(t,k=>distance(rgb,finishes[k]))
 }}
}
function price(doc:Design,base:number|null,items:Target[],recipe:Recipe){
 const changes:Record<string,Finish>={}
 const rows=items.map(t=>{
  const next=recipe.pick(t)
  if(!t.options.includes(next))throw Error('Unsupported finish for '+t.label)
  if(t.part.finish!==next)changes[t.part.id+'.finish']=next
  return {label:t.label,from:t.part.finish,next}
 })
 const copy=structuredClone(doc)
 change(copy,changes)
 const {total,variance,missing}=quote(copy)
 const delta=total===null||base===null?null:total-base
 return {name:recipe.name,changes,rows,total,variance,missing,delta,count:Object.keys(changes).length}
}
export function compareSchemes(doc:Design){
 const items=targets(doc),base=quote(doc).total
 const list:Recipe[]=[
  preset('Light oak','Oak','Linen','Stone'),preset('Walnut and sage','Walnut','Sage','Sage'),
  preset('Warm leather','Walnut','Leather','Stone'),preset('Soft stone','Stone','Linen','Sage'),
  {name:'Lowest listed rates',pick:t=>best(t,k=>doc.prices[k]??Infinity)}
 ]
 const match=scanned(doc)
 if(match)list.unshift(match)
 const options=items.length?list.map(recipe=>price(doc,base,items,recipe)):[]
 return {options,base,eligible:items.length,kept:doc.parts.length-items.length}
}
export function schemesCsv(report:ReturnType<typeof compareSchemes>){
 const inr=(value:number|null)=>value===null?'Incomplete':(value/100).toFixed(2)
 const rows=[['Scheme','Component','Current finish','Proposed finish','Room INR','Change INR','Remaining INR']]
 for(const option of report.options)for(const item of option.rows)
  rows.push([option.name,item.label,item.from,item.next,inr(option.total),inr(option.delta),inr(option.variance)])
 return '\uFEFF'+rows.map(row=>row.join(',')).join('\r\n')
}
