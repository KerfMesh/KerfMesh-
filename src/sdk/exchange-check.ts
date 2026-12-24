import type {assemble} from './assembly'
import {formatFor} from '../lib/interchange/compatibility'

export type StepObservation={units:string[];occurrences:{
 path:string;definition:string;matrix:number[][];sizeMm:number[];volumeMm3:number
}[]}
type Observation=StepObservation['occurrences'][number]
type Occurrence=ReturnType<typeof assemble>['occurrences'][number]
function comparePart(part:Occurrence,step:Observation){
 const matrix=step.matrix
 if(matrix.length!==3||matrix.some(row=>row.length!==4)||step.sizeMm.length!==3)throw Error('Expected a 3×4 placement and three lengths.')
 const errors=matrix.map((row,i)=>row.map((v,j)=>Math.abs(v-part.world[j*4+i]*(j===3?1000:1))))
 const positionMm=Math.max(...errors.map(row=>row[3]))
 const orientation=Math.max(...errors.flatMap(row=>row.slice(0,3)))
 const dimensionMm=Math.max(...step.sizeMm.map((v,i)=>Math.abs(v-part.sizeM[i]*1000)))
 const volumeMm3=Math.abs(step.volumeMm3-part.sizeM.reduce((n,x)=>n*x*1000,1))
 const matches=positionMm<1e-6&&orientation<1e-9&&dimensionMm<1e-6&&volumeMm3<1e-4
 return {positionMm,orientation,dimensionMm,volumeMm3,matches}
}
// Paths are host supplied, never guess by leaf name. Aliases remain visible in the report.
export function exchangeCheck(native:ReturnType<typeof assemble>,paths:Record<string,string>,
 observed:StepObservation,aliases:ReadonlyMap<string,string>=new Map()){
 if(observed.units.length!==1||observed.units[0]!=='millimetre')throw Error('Verify STEP units.')
 const index=new Map(observed.occurrences.map(o=>[o.path,o]))
 if(index.size!==observed.occurrences.length)throw Error('Ambiguous STEP paths.')
 const rows=native.occurrences.map(item=>{
  const path=paths[item.id]
  if(!path)throw Error('Missing native occurrence path.')
  const exported=aliases.get(path)??path
  const actual=index.get(exported)
  index.delete(exported)
  return {id:item.id,path,exported,renamed:path!==exported,definition:item.definition,
   stepDefinition:actual?.definition,check:actual?comparePart(item,actual):null}
 })
 return {version:1,units:'STEP millimetres converted against SI',rows,extra:[...index.keys()],
  missing:rows.filter(r=>!r.check).map(r=>r.path),geometryMatches:!index.size&&rows.every(r=>r.check?.matches),
  limitations:'Snapshot only. Verify definition revisions, edit history, mates, link behavior and routes separately.'}
}

type Translator={id:string;licensedFor:(suffix:string)=>boolean;convert:(file:File,signal:AbortSignal)=>Promise<File>}
type Permission={file:File;adapter:string;purpose:'STEP';permitted:true}
// Only the trusted host has a translator and can record consent. There is no default provider.
function allowed(file:File,adapter:Translator,approval?:Permission){
 return approval?.permitted===true&&approval.file===file&&approval.adapter===adapter.id&&approval.purpose==='STEP'
}
function checkFile(file:File){
 if(!file.size||file.size>25*1024*1024)throw Error('Translation size limit.')
}
export function translationGate(adapter?:Translator){
 const used=new WeakSet<Permission>()
 return async(file:File,approval:Permission|undefined,signal:AbortSignal)=>{
  signal.throwIfAborted()
  const suffix=file.name.toLowerCase().replace(/\.(prt|asm|drw)\.\d+$/,'.$1').split('.').at(-1)!
  if(!adapter||formatFor(file.name)?.route!=='convert'||adapter.licensedFor(suffix)!==true)
   throw Error('No licensed translator. Request a self-contained STEP export.')
  if(!approval||!allowed(file,adapter,approval)||used.has(approval))throw Error('Confirm this file and translator before conversion.')
  checkFile(file)
  used.add(approval)
  const output=await adapter.convert(file,signal)
  signal.throwIfAborted()
  checkFile(output)
  if(formatFor(output.name)?.route!=='preview')throw Error('Expected a STEP file.')
  return output
 }
}
