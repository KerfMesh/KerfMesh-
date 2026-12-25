import type {AgentVocabulary,Inputs} from '../sdk/studio'
import {command,vocabulary,convert,numeric,available} from './agent'

type Lines=[string,string][]
export type Answer={title:string;lines:Lines;focus?:string}
export type Plan=ReturnType<typeof command>
export type Entry=Answer & {time:number;source:string;applied:boolean}
const journals=new WeakMap<Inputs,Entry[]>()

// Keep only the structured, reviewed results for this live binding. Never persist prompts.
export function journal(inputs:Inputs){
 if(!inputs.track)journals.delete(inputs)
 return journals.get(inputs)??[]
}
export function clearJournal(inputs:Inputs){journals.delete(inputs)}
export function record(inputs:Inputs,answer:Answer,source:string,applied=false){
 if(!inputs.track)return []
 const entries=[{...answer,source,applied,time:Date.now()},...journal(inputs)].slice(0,20)
 journals.set(inputs,entries)
 return entries
}
export function appliedPlan(plan:Plan):Answer{
 const updates=plan.rows.filter(r=>r.from!==r.to)
 const lines:Lines=updates.map(({field,from,to})=>[
  field.path.at(-1)+' · '+field.label,from+' → '+to+' '+field.unit])
 const numeric=updates.filter(r=>r.field.type==='number')
 return {title:updates.length===1?updates[0].field.label+' updated':updates.length+' inputs updated',
  focus:numeric.length===1?numeric[0].field.id:undefined,lines}
}
function clean(text:string){
 return text.trim().toLowerCase().replace(/[?.!]+$/,'').replace(/\s+/g,' ')
  .replace(/^(?:can you |could you |would you )?(?:please )?/,'')
}
function summary(inputs:Inputs):Answer{
 const lines:Lines=inputs.summary(inputs.propose({})).map(([key,value])=>[key,value.split(' → ').at(-1)!])
 if(!lines.length)throw Error('No report is available for this design.')
 return {title:'Design summary',lines}
}
function delta(text:string,unit:string,base:number){
 const amount=numeric(text)
 if(['%','percent'].includes(amount.unit)&&unit!=='%')return base*amount.number/100
 return convert(amount.number,amount.unit,unit)
}
function relative(text:string,aliases:Map<string,string>,inputs:Inputs,focus?:string){
 const match=text.match(/^(increase|decrease|reduce|raise|lower|extend|shorten) (?:the )?(.+?) by (.+)$/)
 if(!match)return
 const [,verb,field,quantity]=match
 const id=field==='it'?focus:aliases.get(field)
 const name=[...aliases].find(([,key])=>id===key)?.[0]
 if(!id||!name)throw Error('Name one input to adjust, including the object number if needed.')
 const f=inputs.schema().fields.find(f=>f.id===id&&available(f))
 if(f?.type!=='number')throw Error('Choose a numeric input to adjust.')
 const sign=['increase','raise','extend'].includes(verb)?1:-1
 const base=Number(inputs.read(id))
 const next=base+sign*delta(quantity,f.unit,base)
 if(!Number.isFinite(next)||next<0)throw Error('This adjustment is outside the allowed range.')
 return name+' '+Number(next.toFixed(6))
}
function instructions(text:string){
 return text.replace(/(₹|\b(?:rs\.?|inr)\s*)(\d[\d,]*)/g,(_,prefix:string,digits:string)=>{
  if(!/^\d+$|^\d{1,3}(,\d{2})*,\d{3}$|^\d{1,3}(,\d{3})+$/.test(digits))throw Error('Check the currency amount.')
  return '₹'+digits.replaceAll(',','')
 }).replace(/(\d+(?:\.\d+)?)\s*lakhs?\b/g,(_,value:string)=>String(Number(value)*100000))
 .replace(/\s+(?:with|and then|then) (?:a )?/g,' and ').replace(/,\s+(?:and )?/g,' and ')
 .replace(/\b(?:living room|room size|bedroom size)\b/g,'room').replace(/\bbudget (?:of |to )?/g,'budget ')
 .replace(/\b(?:a |the )?ceiling (\d)/g,'ceiling height $1')
 .replace(/\b(\d+(?:\.\d+)?\s*(?:mm|cm|m|ft)) long duct\b/g,'length $1')
 .replace(/\b(\d+(?:\.\d+)?\s*(?:mm|cm)) diameter\b/g,'diameter $1')
}
function readout(inputs:Inputs,id:string){
 const f=inputs.schema().fields.find(f=>f.id===id&&available(f))
 if(!f)return
 const lines:Lines=[[f.label,String(inputs.read(id))+' '+f.unit]]
 if(f.min!==undefined&&f.max!==undefined)lines.push(['Allowed range',f.min+' – '+f.max+' '+f.unit])
 if(f.choices)lines.push(['Options',f.choices.join(' · ')])
 return {title:f.path.join(' / '),focus:id,lines}
}
function dimensions(subject:string,profile:AgentVocabulary,inputs:Inputs):Answer|undefined{
 const name=subject.replace(/ (?:size|dimensions|measurements)$/,'')
 const ids=Object.hasOwn(profile.dimensions,name)?profile.dimensions[name]:undefined
 if(!ids)return
 const fields=inputs.schema().fields.filter(available)
 const lines:Lines=[]
 for(const id of ids){
  const f=fields.find(item=>item.id===id)
  if(!f)throw Error('These dimensions are unavailable.')
  lines.push([f.label,inputs.read(id)+' '+f.unit])
 }
 return {title:name[0].toUpperCase()+name.slice(1)+' dimensions',lines}
}
function absolute(part:string,aliases:Map<string,string>,focus?:string){
 const target=part.trim().match(/^(?:set|make|change) it (?:to )?(.+)$/)
 if(!target)return part
 const name=[...aliases].find(([,id])=>focus===id)?.[0]
 if(!name)throw Error('Name an input to change first.')
 return name+' '+target[1]
}
function lookup(line:string,profile:AgentVocabulary,aliases:Map<string,string>,inputs:Inputs,focus?:string):Answer|undefined{
 const request=line.match(/^(?:show me|tell me|what is|what's|what are|how much is|show|check|read) (?:the |my )?(?:current )?(.+)$/)
 const subject=(request?.[1]??line).replace(/^how (?:big|large) is (?:the |my )?/,'')
 const size=dimensions(subject,profile,inputs)
 if(size)return size
 if(/^(?:design summary|summary|summari[sz]e (?:my |the )?(?:room|design|project)|floor area|wall area|budget balance|room estimate|total cost|cost estimate|estimate summary|cost|report|how much does it cost|how much will it cost|am i (?:within|over) budget)$/.test(subject)
  ||request&&subject==='estimate')return summary(inputs)
 const id=subject==='it'?focus:aliases.get(subject)
 if(!id||![...aliases.values()].includes(id))return
 return readout(inputs,id)
}
export function advise(inputs:Inputs,profile:AgentVocabulary,text:string,focus?:string):Answer|Plan{
 if(!text.trim()||text.length>200)throw Error('Ask a question up to 200 characters.')
 const aliases=vocabulary(profile,inputs.schema().fields.filter(available))
 const line=clean(text)
 const answer=lookup(line,profile,aliases,inputs,focus)
 if(answer)return answer
 if(/^(?:what|how|why|is|can|which|where|should|tell me)\b/.test(line))
  throw Error('Ask about an input by name or try “Design summary”.')
 const parts=instructions(line).split(/\s+and\s+|;|\n/)
 const steps=parts.map(part=>relative(part.trim(),aliases,inputs,focus)??absolute(part,aliases,focus))
 return command(inputs,profile,steps.join(' and '),'agent')
}
