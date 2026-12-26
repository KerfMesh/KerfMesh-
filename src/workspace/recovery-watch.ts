import type {Checkpoint} from '../sdk/recovery'

// A browser can suspend a background tab and deliver old storage events later.
// Compare the live generation on disk, never the event payload.
export function watchRecovery(page:EventTarget,doc:EventTarget & {hidden:boolean},storage:Storage,
 signal:AbortSignal,points:()=>Iterable<Checkpoint|undefined>,notify:()=>void){
 function check(key:string|null){
  let changed=false
  for(const point of points())if(point?.verify(key))changed=true
  if(changed)notify()
 }
 page.addEventListener('storage',event=>{
  const {key,storageArea}=event as StorageEvent
  if(storageArea===storage)check(key)
 },{signal})
 page.addEventListener('pageshow',()=>check(null),{signal})
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)check(null)},{signal})
}
