import type {Revision} from './revisions'
import {openStudy} from '../../sdk/studies'
import {spec} from './model'
export type Data={file:string;history:Revision[]}
export type Job={local:string;key:string;owner:string;version:number;stamp:string;dirty:boolean;sync:boolean;data:Data}
export type Row={key:string;modified:number;version:number}
const storage=(id:string)=>'km-duct-job:'+id
export const link=(id:string)=>'/?app=kerfmesh.duct&offline=1#'+id
export function localJob(id:string):Job{
 const value=localStorage.getItem(storage(id))
 if(!value)throw Error('Device copy unavailable. Open your synced jobs online.')
 const job=JSON.parse(value)
 if(job.local!==id||!Array.isArray(job.data.history))throw Error('Invalid device copy.')
 return job
}
export function newJob(owner:string,data:Data,key:string=crypto.randomUUID(),version=0):Job{
 return {local:crypto.randomUUID(),key,owner,version,stamp:'',dirty:!version,sync:!!version,data}
}
export function persist(job:Job){
 const key=storage(job.local),old=localStorage.getItem(key)
 if((old?JSON.parse(old).stamp:'')!==job.stamp)throw Error('Another tab changed this copy. Save a separate copy.')
 const next={...job,stamp:crypto.randomUUID()}
 if(JSON.stringify(next.data).length>270000)throw Error('Job too large. Save a project file.')
 localStorage.setItem(key,JSON.stringify(next))
 return next
}
export function forget(job:Job){
 if(localJob(job.local).stamp!==job.stamp)throw Error('Another tab changed this copy.')
 localStorage.removeItem(storage(job.local))
}
export async function exchange(body:object){
 const r=await fetch('/api/duct-sync',{method:'POST',headers:{'Content-Type':'application/json','X-KerfMesh':'1'},
  cache:'no-store',mode:'same-origin',body:JSON.stringify(body),signal:AbortSignal.timeout(12000)})
 if(r.status===409)throw Error('Conflict')
 if(r.status===401||r.status===403)throw Error('Sign in with the original account to sync.')
 if(r.status===429)throw Error('Account limit of 50 jobs reached.')
 if(!r.ok)throw Error('Sync unavailable. Retry online.')
 return r.json()
}
export async function pull(owner:string,key:string){
 const {version,data}=await exchange({action:'get',owner,key})
 openStudy(spec,data.file)
 return newJob(owner,data,key,version)
}
export function push(job:Job){
 const {owner,key,version,data}=job
 return exchange({action:'put',owner,key,version,data})
}
export async function prepareOffline(){
 if(!navigator.serviceWorker)throw Error('Offline launch requires service worker support.')
 const registration=await navigator.serviceWorker.register('/duct-worker.js')
 if(registration.active)return
 const worker=registration.installing??registration.waiting
 if(!worker)throw Error('Offline installation failed.')
 await new Promise<void>((ok,fail)=>{
  const timer=setTimeout(()=>fail(Error('Offline setup timed out. Retry online.')),30000)
  function check(){
   if(worker!.state==='activated'){clearTimeout(timer);ok()}
   if(worker!.state==='redundant'){clearTimeout(timer);fail(Error('Offline setup failed. Retry online.'))}
  }
  worker!.addEventListener('statechange',check)
  check()
 })
}

export function deviceJobs(owner:string){
 const result=[]
 for(let i=0;i<localStorage.length;i++){
  const key=localStorage.key(i)
  if(!key?.startsWith('km-duct-job:'))continue
  try{
   const job=localJob(key.slice('km-duct-job:'.length))
   if(job.owner===owner)result.push({key:job.key,local:job.local,count:job.data.history.length,dirty:job.dirty})
  }catch{/* A damaged copy should not hide other jobs. */}
 }
 return result
}
