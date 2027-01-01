// Node 24, run with "node scripts/restart-check.mjs". Generated documents only.
// This tests abrupt process exit with file-backed Web Storage. Physical device
// suspension, hosted sign-in and browser storage policies need separate trials.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

async function worker(mode,i){
 const {RecoveryStore,Checkpoint}=await import('../src/sdk/recovery.ts')
 const {readProject}=await import('../src/sdk/addin-project.ts')
 const {sample,serialize,decode,quote}=await import('../src/addins/interior/design.ts')
 const {default:meta}=await import('../src/addins/interior/manifest.ts')
 const {spec}=await import('../src/addins/duct/model.ts')
 const {openStudy,saveStudy}=await import('../src/sdk/studies.ts')
 const {launchDuct}=await import('../src/addins/duct/pipe-edit.ts')
 const {ratings}=await import('../src/addins/duct/selection.ts')
 const disk=new RecoveryStore(localStorage)
 const adapters=[
  {app:meta,create:sample,encode:serialize,decode,result:quote,
   edit:d=>{d.parts[0].mass=18+i;d.budget=200000+i}},
  {app:spec.manifest,create:()=>openStudy(spec),encode:d=>saveStudy(spec,d),
   decode:t=>openStudy(spec,t),result:spec.calculate,
   edit:d=>Object.assign(d.values,{task:'By length',straightLength:3+i,profile:'Round pipe'})},
  {app:spec.manifest,create:()=>launchDuct('?site=blower'),encode:d=>saveStudy(spec,d),
   decode:t=>openStudy(spec,t),result:spec.calculate,
   edit:d=>Object.assign(d.values,{fanChoice:ratings[0].name,fan10Low:8900+i,outdoorRate:125.5,standRate:1500})}
 ]
 // Two separate Duct workspaces must survive in the same store. Match by
 // document identity, independent of the order in which slots are listed.
 const evidence=(a,d)=>[d.id,a.encode(d),JSON.stringify(a.result(d))]
 const ordered=items=>items.sort(([a],[b])=>a.localeCompare(b))
 if(mode==='write'){
  assert.equal(localStorage.length,0)
  const docs=adapters.map(a=>{
   const d=a.create(),point=new Checkpoint(disk,a.app,()=>true)
   point.bind(d.id,()=>a.encode(d));point.start();a.edit(d)
   return {point,expected:evidence(a,d)}
  })
  for(const {point} of docs){point.changed();assert.ok(point.active&&point.lastUpdate)}
  // No explicit flush, shutdown or disk reads before interruption.
  process.send(ordered(docs.map(d=>d.expected)))
  process.on('message',()=>{}) // keep the writer alive until the parent terminates it
 }else{
  const rows=disk.list(),reopened=[]
  assert.equal(rows.length,adapters.length)
  assert.equal(new Set(rows.map(r=>r.document)).size,rows.length)
  for(const row of rows){
   const a=adapters.find(a=>a.app.id===row.app)
   assert.ok(a)
   const file=disk.file(row,a.app)
   const project=await readProject(file,[a.app],()=>'Enabled',new AbortController().signal)
   const doc=a.decode(project.text)
   assert.equal(doc.id,row.document)
   assert.equal(a.encode(doc),project.text)
   reopened.push(evidence(a,doc))
  }
  process.send(ordered(reopened))
 }
}
function trial(mode,path,i){
 return new Promise((resolve,reject)=>{
  const child=fork(new URL(import.meta.url),[mode,String(i)],{
   execArgv:['--experimental-webstorage','--localstorage-file='+path,'--import','tsx'],
   timeout:30000
  })
  let data
  child.on('error',reject)
  child.once('message',payload=>{
   data=payload
   if(mode==='write')child.kill('SIGKILL')
  })
  child.once('exit',(code,signal)=>{
   if(!data||(mode==='write'?signal!=='SIGKILL':code!==0))reject(Error(mode+' failed in cycle '+i))
   else resolve(data)
  })
 })
}
if(process.send&&['write','read'].includes(process.argv[2]))await worker(process.argv[2],Number(process.argv[3]))
else{
 const dir=await mkdtemp(join(tmpdir(),'km-restart-'))
 try{
  for(let i=1;i<=10;i++){
   const path=join(dir,'cycle-'+i)
   const expected=await trial('write',path,i)
   assert.deepEqual(await trial('read',path,i),expected)
   console.log('Restart '+i+'/10 passed for both planners')
  }
 }finally{await rm(dir,{force:true,recursive:true})}
}
