import {reviewSession} from '../sdk/agent-review'
import {type Inputs,type Binding,type AgentVocabulary,type Changes,type Field,type Value} from '../sdk/studio'

const scale:Record<string,number>={mm:.001,cm:.01,m:1,ft:.3048,in:.0254}
const synonyms:Record<string,string>={feet:'ft',foot:'ft',inches:'in',inch:'in',metres:'m',meters:'m',metre:'m',meter:'m',
 degrees:'°',degree:'°',deg:'°',percent:'%',inr:'₹',rs:'₹',rupees:'₹','m3/h':'m³/h'}
export function convert(v:number,source:string,target:string){
 const u=synonyms[source]??source
 if(u===target.toLowerCase()||u==='nm'&&target==='N·m')return v
 if(!u||u===target)return v
 if(scale[u]&&scale[target])return Number((v*scale[u]/scale[target]).toFixed(6))
 throw Error('Use '+target+' for this field.')
}
export function numeric(v:string){
 const parts=v.match(/^(₹)?\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*([a-z°%³3/·²]+)?$/u)
 if(!parts||parts[1]&&parts[3])throw Error('Enter a number and its unit, for example 3 m.')
 return {number:Number(parts[2]),unit:parts[1]||parts[3]||''}
}
function parseValue(f:Field,text:string):Value{
 if(f.type==='choice'){
  const choice=f.choices?.find(c=>c.toLowerCase()===text)
  if(!choice)throw Error('Choose '+f.choices?.join(', ')+'.')
  return choice
 }
 const v=numeric(text)
 return convert(v.number,v.unit,f.unit)
}
export function available(f:Field){
 return !f.readonly&&!f.sensitive&&f.permitted!==false&&(f.scope??'document')==='document'
}
export function vocabulary(profile:AgentVocabulary,fields:Field[]){
 const aliases=new Map(Object.entries(profile.fields))
 const objects=new Map<string,string[]>()
 for(const f of fields){
  const key=f.id.slice(f.target.length+1)
  if(!profile.objects?.includes(key)||!f.id.startsWith(f.target+'.')||f.target==='room')continue
  const name=f.path.at(-1)!.toLowerCase()
  aliases.set(name+' '+key,f.id)
  const short=name.replace(/ \d+$/,'')+' '+key
  objects.set(short,[...objects.get(short)??[],f.id])
 }
 for(const [short,ids] of objects)if(ids.length===1)aliases.set(short,ids[0])
 return aliases
}
function dimensions(line:string,profile:AgentVocabulary,fields:Map<string,Field>){
 const key=Object.keys(profile.dimensions).find(k=>line.startsWith(k+' '))
 if(!key||!/[×x]|\sby\s/.test(line))return
 const ids=profile.dimensions[key]
 const values=line.slice(key.length).trim().split(/\s*(?:x|×| by )\s*/).map(numeric)
 if(values.length<2||values.length>ids.length)throw Error('Check the number of dimensions.')
 const common=values.at(-1)!.unit
 if(!common&&values.some(v=>v.unit))throw Error('Include a unit on the last dimension.')
 return Object.fromEntries(values.map((v,i)=>[ids[i],convert(v.number,v.unit||common,fields.get(ids[i])!.unit)]))
}
function normalize(text:string){
 return text.toLowerCase().trim().replace(/\s+/g,' ').replace(/^(?:please )?(?:set |change |make |create |resize )?(?:the |a )?/,'')
  .replace(/^([0-9].*?) (room|bedroom|hood)$/,'$2 $1')
  .replace(/^rotate (.+?) (?:by |to )?(\d+(?:\.\d+)?\s*(?:deg(?:ree)?s?|°)?)$/,'$1 rotation $2')
  .replace(/^(room|bedroom|hood|rectangular duct) (?:size |of )?to /,'$1 ').replace(/ (?:to|is|of) /,' ').replace(/\s*[:=]\s*/,' ')
}
function interpret(text:string,profile:AgentVocabulary,aliases:Map<string,string>,fields:Map<string,Field>){
 const line=normalize(text)
 if(profile.modes&&Object.hasOwn(profile.modes,line))return profile.modes[line]
 const size=dimensions(line,profile,fields)
 if(size)return size
 const key=[...aliases.keys()].filter(k=>line.startsWith(k+' ')).sort((a,b)=>b.length-a.length)[0]
 const f=fields.get(aliases.get(key)!)
 if(!f)throw Error('No matching input. Try an example or include the object number.')
 return {[f.id]:parseValue(f,line.slice(key.length+1))}
}
function scope(profile:AgentVocabulary,aliases:Map<string,string>){
 const ids=new Set([...aliases.values(),...profile.derivedFields??[]])
 for(const edit of Object.values(profile.modes??{}))for(const id of Object.keys(edit))ids.add(id)
 return ids
}
export function command(inputs:Inputs,profile:AgentVocabulary,text:string,actor='local'){
 if(!text.trim()||text.length>200)throw Error('Enter a command up to 200 characters.')
 const list=inputs.schema().fields.filter(available)
 const fields=new Map(list.map(f=>[f.id,f]))
 const aliases=vocabulary(profile,list)
 const allowed=scope(profile,aliases)
 const direct=profile.parse?.(text,id=>inputs.read(id))
 if(direct)return reviewed(inputs,direct,fields,allowed,actor)
 const expanded=profile.expand?.(text)??text
 const {edits,line}=profile.compile?.(expanded,id=>inputs.read(id))??{edits:{} as Changes,line:expanded}
 for(const part of line.split(/\s+and\s+|;|\n/i).filter(Boolean)){
  const parsed=interpret(part,profile,aliases,fields)
  if(Object.keys(parsed).some(k=>Object.hasOwn(edits,k)))throw Error('Specify each input just once.')
  Object.assign(edits,parsed)
 }
 const changes=profile.prepare?.(edits,id=>inputs.read(id),text)??edits
 return reviewed(inputs,changes,fields,allowed,actor)
}
function reviewed(inputs:Inputs,changes:Changes,fields:Map<string,Field>,allowed:Set<string>,actor:string){
 if(Object.keys(changes).length>32)throw Error('Review up to 32 settings at once. Split the request into smaller steps.')
 const p=inputs.propose(changes)
 const rows=inputs.preview(p)
 if(!rows.length||rows.some(r=>!allowed.has(r.field.id)))throw Error('This field is outside the active tool.')
 const session=reviewSession(inputs,'assistant.'+actor,rows.map(r=>r.field.id))
 try{
  const tuples=Object.entries(changes).map(([id,value])=>['set',id,fields.get(id)!.target,fields.get(id)!.unit,value])
  const preview=session.review(JSON.stringify([...session.snapshot().header,tuples]))
  const compare=inputs.summary(p)
  return {rows,compare,apply(){
   inputs.summary(p)
   const current=inputs.preview(p)
   if(!sameRows(current,preview.changes))throw Error('Design changed. Preview again.')
   inputs.apply(p)
  }}
 }finally{session.close()}
}
type Row=ReturnType<Inputs['preview']>[number]
function sameRows(rows:Row[],checked:ReturnType<ReturnType<typeof reviewSession>['review']>['changes']){
 return rows.length===checked.length&&rows.every(({field:f,from,to},i)=>{
  const r=checked[i]
  return f.id===r.id&&f.target===r.target&&f.unit===r.unit&&from===r.from&&to===r.to&&available(f)
 })
}
// Sensitive tool fields are local to this dialog, absent from discovery and history.
export function promptBinding(active:()=>boolean){
 let text='',revision=0
 const source:Binding={
  document:'assistant',revision:()=>revision,
  fields:()=>[{id:'assistant.prompt',label:'Command',target:'assistant',path:['KerfMesh','Assistant'],
   type:'text',unit:'',scope:'tool',sensitive:true,trackable:false}],
  read:()=>text,commit:values=>{
   const next=values['assistant.prompt']
   if(!active()||typeof next!=='string'||next.length>200)throw Error('Invalid command.')
   text=next;revision++
  },locate(){},undo(){},redo(){}
 }
 return {source,set(value:string){
  source.commit({'assistant.prompt':value})
  return text
 }}
}
