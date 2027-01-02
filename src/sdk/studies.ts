import type {Changes,Field,Manifest} from './studio'
import type {DocumentAdapter} from './documents'
import {readSpace,type SpaceFile} from './room-exchange'
export type StudyDoc={id:string;values:Changes;room?:SpaceFile}
export type Section={name:string;fields:Field[]}
export type Metric=[string,string]
export type Report={summary:Metric[];warnings:string[];rows:(number|string)[][];details:unknown}
export type StudySpec={
 manifest:Manifest;sections:Section[];defaults:Changes;calculate:(doc:StudyDoc)=>Report
 review?:(before:StudyDoc,after:Report)=>void
 presets:Record<string,Changes>
 modeField?:string
 select?:(id:string,choice:string,values:Changes)=>Changes
 version?:number
 migrateValues?:(values:Changes,from:number)=>Changes
 visible?:(id:string,values:Changes)=>boolean
 importRoom?:(room:SpaceFile)=>Changes
}
export function section(name:string,...items:([string,string,string,number,number,number?]|[string,string,string[]])[]):Section{
 const fields=items.map((row):Field=>{
  const [id,label]=row
  const common={id,label,path:[name],target:'study'}
  if(row.length===3)return {...common,type:'choice',unit:'',choices:row[2]}
  return {...common,type:'number',unit:row[2],min:row[3],max:row[4],step:row[5]}
 })
 return {name,fields}
}
export function registry(spec:Pick<StudySpec,'sections'|'manifest'>,id:string){
 return spec.sections.flatMap(s=>s.fields.map(f=>({...f,target:id,path:[spec.manifest.name,...f.path]})))
}
function numericValue(f:Field,v:unknown){
 return typeof v==='number'&&Number.isFinite(v)&&v>=f.min!&&v<=f.max!&&(f.step!==1||Number.isInteger(v))
}
function textValue(v:unknown){
 return typeof v==='string'&&v.trim()&&v.length<=160&&!/[\x00-\x1f\x7f]/.test(v)
}
export function checkStudyField(f:Field,v:unknown){
 if(f.type==='text'){
  if(textValue(v))return
 }else if(f.type==='choice'){
  if(typeof v==='string'&&f.choices!.includes(v))return
 }else if(numericValue(f,v))return
 throw Error('Check '+f.label+' '+f.unit)
}
export type Edit={changes:Changes}|{room:SpaceFile|null}
export function studyAdapter(spec:StudySpec):DocumentAdapter<StudyDoc,Edit>{
 return {format:spec.manifest.id,version:spec.version??1,
  validate(doc){
   if(typeof doc.id!=='string'||!/^[-a-z0-9]{3,60}$/.test(doc.id))throw Error('Invalid study identity.')
   // Validation needs the field constraints only. Leave the document-scoped
   // paths and targets to registry() when a consumer requests descriptors.
   const count=spec.sections.reduce((n,s)=>n+s.fields.length,0)
   if(!doc.values||Object.keys(doc.values).length!==count)throw Error('Incomplete parameters.')
   for(const section of spec.sections)for(const f of section.fields)checkStudyField(f,doc.values[f.id])
   if(doc.room){
    if(!spec.importRoom)throw Error('Unexpected room link.')
    readSpace(JSON.stringify(doc.room))
   }
   spec.calculate(doc)
  },
  apply(doc,c){
   if('changes' in c)doc.values={...doc.values,...c.changes}
   else if(c.room&&spec.importRoom){
    doc.room=readSpace(JSON.stringify(c.room))
    doc.values={...doc.values,...spec.importRoom(doc.room)}
   }else if(c.room===null)delete doc.room
   else throw Error('Unsupported room snapshot.')
  }
 }
}
export function openStudy(spec:StudySpec,text?:string):StudyDoc{
 const adapter=studyAdapter(spec)
 if(text&&text.length>spec.manifest.project!.maxBytes)throw Error('File too large.')
 const raw=text===undefined?{id:crypto.randomUUID(),version:adapter.version,application:adapter.format,values:{...spec.defaults}}:JSON.parse(text)
 if(raw.application!==adapter.format)throw Error('Unsupported study version.')
 const id=raw.id
 const values=raw.version===adapter.version?raw.values:upgrade(spec,raw.values,raw.version)
 const doc:StudyDoc={id,values}
 if(raw.room!==undefined)doc.room=readSpace(JSON.stringify(raw.room))
 adapter.validate(doc)
 return doc
}
function upgrade(spec:StudySpec,values:Changes,version:number){
 if(!spec.migrateValues||!spec.manifest.project?.versions.includes(version))throw Error('Unsupported study version.')
 return spec.migrateValues(values,version)
}
export function saveStudy(spec:StudySpec,doc:StudyDoc){
 return JSON.stringify({application:spec.manifest.id,version:spec.version??1,...doc})
}
export function tableCSV(rows:Report['rows']){
 return rows.map(row=>row.map(n=>typeof n==='number'?String(+n.toFixed(6)):
  '"'+(/^[=+@\-\s]/.test(n)?"'":'')+n.replaceAll('"','""')+'"').join(',')).join('\r\n')
}
