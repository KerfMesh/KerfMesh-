// This module is fetched only on a user-initiated check. The test never lists
// browser storage or writes to the real recovery namespace.
import {Checkpoint,RecoveryStore} from '../../src/sdk/recovery'
import {readProject} from '../../src/sdk/addin-project'
import {openStudy,saveStudy} from '../../src/sdk/studies'
import {stats} from './metrics'

function fixtures({design,meta,spec}){
 const {decode,quote,sample,serialize}=design
 const interior={
  meta,create:sample,encode:serialize,decode,
  edit:(doc,i)=>{doc.budget=180000+i;doc.parts[0].mass=12+i},
  result:quote
 }
 const duct={
  meta:spec.manifest,create:()=>openStudy(spec),encode:d=>saveStudy(spec,d),decode:t=>openStudy(spec,t),
  edit:(doc,i)=>Object.assign(doc.values,{task:'By length',straightLength:3+i,profile:'Round pipe'}),
  result:spec.calculate
 }
 return [interior,duct]
}
function isolated(storage){
 const prefix='km.device-test.'+crypto.randomUUID()+'.'
 let key
 return {
  get length(){return key?1:0},
  key:n=>n===0?key??null:null,
  getItem:k=>key===k?storage.getItem(prefix+k):null,
  setItem(k,text){
   if(key&&key!==k)throw Error('Unexpected second slot')
   key=k
   storage.setItem(prefix+k,text)
  },
  removeItem(k){
   if(key!==k)return
   storage.removeItem(prefix+k)
   key=undefined
  },
  close(){if(key)this.removeItem(key)}
 }
}
function same(a,b){
 if(a!==b)throw Error('Reopened project differs')
}
async function cycle(adapter,storage,i,signal){
 const {meta,create,encode,decode,edit,result}=adapter
 const doc=create()
 const temp=isolated(storage)
 const point=new Checkpoint(new RecoveryStore(temp),meta,()=>!signal.aborted)
 try{
  const start=performance.now()
  point.bind(doc.id,()=>encode(doc))
  point.start()
  edit(doc,i)
  point.changed()
  if(!point.active)throw Error('Update failed')
  point.stop()
  const saved=performance.now()
  const disk=new RecoveryStore(temp)
  const [row]=disk.list()
  const file=disk.file(row,meta)
  const project=await readProject(file,[meta],()=>'Enabled',signal)
  const reopened=decode(project.text)
  const done=performance.now()
  same(project.text,encode(doc))
  same(encode(reopened),encode(doc))
  same(JSON.stringify(result(reopened)),JSON.stringify(result(doc)))
  disk.remove(row)
  return {write:saved-start,open:done-saved,bytes:file.size}
 }finally{point.stop();temp.close()}
}
const heap=()=>performance.memory?.usedJSHeapSize??null
export async function projects(storage,signal,progress,providers){
 const rows=[],before=heap()
 for(const adapter of fixtures(providers)){
  const trials=[]
  for(let i=0;i<10;i++){
   signal.throwIfAborted()
   progress(adapter.meta.name,i+1)
   trials.push(await cycle(adapter,storage,i,signal))
   await new Promise(resolve=>setTimeout(resolve,0))
  }
  signal.throwIfAborted()
  rows.push({app:adapter.meta.name,write:stats(trials.map(t=>t.write)),open:stats(trials.map(t=>t.open)),
   maxBytes:Math.max(...trials.map(t=>t.bytes))})
 }
 return {passed:true,rows,heapBefore:before,heapAfter:heap()}
}
