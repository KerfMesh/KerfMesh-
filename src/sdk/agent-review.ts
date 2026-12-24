import type {Field,Inputs,Value} from './studio'

type Snapshot=ReturnType<typeof describe>
type Log={sequence:number;actor:string;session:string;revision:number;outcome:'rejected'|'preview';ids:string[]}
export type ProposalAdapter={propose:(snapshot:Snapshot,signal:AbortSignal)=>Promise<string>}
const limits={commands:32,fields:512,bytes:32768,requests:20,windowMs:60000}
const tuple=(...prefixItems:unknown[])=>({type:'array',prefixItems,items:false,minItems:prefixItems.length,maxItems:prefixItems.length})
function valueRule(f:Field){
 switch(f.type){
  case 'number':return {type:'number',minimum:f.min,maximum:f.max}
  case 'choice':return {type:'string',enum:f.choices}
  case 'boolean':return {type:'boolean'}
  case 'text':return {type:'string',maxLength:200}
 }
}
function rule(f:Field){
 return tuple({const:'set'},{const:f.id},{const:f.target},{const:f.unit},valueRule(f))
}
const eligible=(f:Field)=>(f.scope??'document')==='document'&&!f.sensitive&&f.permitted!==false
function describe(inputs:Inputs,actor:string,session:string,allowed:Set<string>){
 const d=inputs.describe()
 const selected=d.fields.filter(f=>allowed.has(f.id)&&eligible(f))
 const visible=new Set(selected.map(f=>f.id))
 const fields=selected.map(f=>({
  id:f.id,target:f.target,path:f.path,label:f.label,unit:f.unit,type:f.type,value:inputs.read(f.id),
  constraints:valueRule(f),step:f.step,editable:!f.readonly,dependencies:f.dependencies?.filter(id=>visible.has(id))
 }))
 const choices=selected.filter(f=>!f.readonly).map(rule)
 const batch={type:'array',minItems:1,maxItems:limits.commands,items:choices.length?{oneOf:choices}:false}
 const header=[1,actor,session,d.namespace,d.document,d.revision]
 const schema={$schema:'https://json-schema.org/draft/2020-12/schema',...tuple(...header.map(v=>({const:v})),batch)}
 return structuredClone({version:1,actor,session,namespace:d.namespace,document:d.document,revision:d.revision,
  operations:['discover','read','preview'],fields,header,schema,limits})
}
function readBatch(text:string,s:Snapshot){
 if(typeof text!=='string'||text.length>limits.bytes||new TextEncoder().encode(text).length>limits.bytes)throw Error()
 const request=JSON.parse(text)
 if(!Array.isArray(request)||request.length!==7||s.header.some((v,i)=>request[i]!==v))throw Error()
 const batch:unknown=request[6]
 if(!Array.isArray(batch)||!batch.length||batch.length>limits.commands)throw Error()
 return batch
}
function validateCommand(row:unknown,s:Snapshot){
 if(!Array.isArray(row)||row.length!==5||row[0]!=='set')throw Error()
 const [,id,target,unit,value]=row
 const f=s.fields.find(f=>f.id===id)
 if(!f?.editable||target!==f.target||unit!==f.unit)throw Error()
 if(!['number','boolean','string'].includes(typeof value))throw Error()
 return {id:f.id,unit:f.unit,value:value as Value}
}
// One host-created capability per caller and document. Nothing passed to an
// optional provider includes the registry, a binding token or an apply method.
export function reviewSession(inputs:Inputs,actor:string,ids:readonly string[]){
 if(!/^[\w.-]{1,80}$/.test(actor)||!ids.length||ids.length>limits.fields||new Set(ids).size!==ids.length)
  throw Error('Invalid review scope.')
 const allowed=new Set(ids),session=crypto.randomUUID(),life=new AbortController()
 const log:Log[]=[],times:number[]=[]
 let sequence=0
 function check(){
  if(life.signal.aborted)throw Error('Review closed.')
 }
 function snapshot(){
  check()
  return describe(inputs,actor,session,allowed)
 }
 function debit(){
  check()
  const now=performance.now()
  while(times.length&&times[0]<=now-limits.windowMs)times.shift()
  if(times.length>=limits.requests)throw Error('Review rate limit.')
  times.push(now)
 }
 function preview(text:string){
  check()
  const event:Log={sequence:++sequence,actor,session,revision:-1,outcome:'rejected',ids:[]}
  log.push(event)
  if(log.length>64)log.shift()
  try{
   const s=snapshot()
   event.revision=s.revision
   const commands=readBatch(text,s).map(row=>validateCommand(row,s))
   const proposal=inputs.proposeMeasured(commands)
   const rows=inputs.preview(proposal)
   if(rows.length>limits.commands||rows.some(r=>!allowed.has(r.field.id)||!eligible(r.field)))throw Error()
   if(proposal.revision!==s.revision||inputs.schema().revision!==s.revision)throw Error()
   event.ids=rows.map(r=>r.field.id)
   event.outcome='preview'
   return structuredClone({sequence:event.sequence,actor,document:s.document,revision:s.revision,
    changes:rows.map(({field:f,from,to})=>({id:f.id,target:f.target,unit:f.unit,from,to}))})
  }catch{throw Error('Proposal rejected. Check scope, revision, units and budget.')}
 }
 return Object.freeze({
  snapshot,review(text:string){debit();return preview(text)},
  async request(adapter:ProposalAdapter,signal:AbortSignal){
   debit()
   const stop=AbortSignal.any([signal,life.signal])
   stop.throwIfAborted()
   const before=snapshot(),rev=before.revision
   const text=await adapter.propose(before,stop)
   stop.throwIfAborted()
   if(rev!==inputs.schema().revision)throw Error('Document changed.')
   return preview(text)
  },
  audit:()=>structuredClone(log),
  close(){life.abort();allowed.clear()}
 })
}
