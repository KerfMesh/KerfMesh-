// Only the server-backed distribution sets this attribute.
export const hosted=typeof document!=='undefined'&&document.documentElement?.hasAttribute('data-km-service')
export type Session={provider:'Google'|'ChatGPT'|null;member:boolean;owner:boolean}
type Notify=(value:Session|undefined)=>void
const listeners=new Set<Notify>()
let current:Session|undefined,latest:Promise<Session|undefined>,opening=false
export const session={
 subscribe(notify:Notify){
  listeners.add(notify)
  notify(current)
  return ()=>{listeners.delete(notify)}
 }
}
async function readSession(count:boolean):Promise<Session|undefined>{
 try{
  const r=await fetch(count?'/api/visit':'/api/session',{
   method:count?'POST':'GET',headers:{'X-KerfMesh':'1'},mode:'same-origin',
   cache:'no-store',referrerPolicy:'origin',signal:AbortSignal.timeout(3000)
  })
  const data=r.ok?await r.json():null
  if(data&&(data.provider===null||data.provider==='Google'||data.provider==='ChatGPT'))
   return {provider:data.provider,member:data.member===true,owner:data.owner===true}
 }catch{/* A local save must remain possible when the service is offline. */}
}
export function refreshSession(count=false):Promise<Session|undefined>{
 // An earlier workspace boot or save can finish after a tab returns from login.
 const request:Promise<Session|undefined>=readSession(count).then(value=>{
  if(latest!==request)return latest
  current=value
  for(const notify of listeners)notify(current)
  return value
 })
 latest=request
 return request
}
export function visit(){
 if(!hosted)return
 const start=()=>void refreshSession(true)
 if('prerendering' in document&&document.prerendering)document.addEventListener('prerenderingchange',start,{once:true})
 else start()
 window.addEventListener('focus',()=>void refreshSession())
 window.addEventListener('pageshow',e=>{if(e.persisted)void refreshSession()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshSession()})
}
export function offerAccount(save:()=>void,signal:AbortSignal){
 if(signal.aborted||opening)return
 if(!hosted){save();return}
 opening=true
 const done=()=>{opening=false}
 const proceed=()=>{done();if(!signal.aborted)save()}
 void refreshSession().then(async state=>{
  if(signal.aborted){done();return}
  if(!state||state.provider){proceed();return}
  try{
   const {invite}=await import('./save-invite')
   if(signal.aborted){done();return}
   if(current?.provider===null){invite(save,signal,session,done);return}
  }catch{/* Invitation unavailable. Keep local saving available. */}
  proceed()
 })
}

// A successful activation includes the initial app and a switch back to an open
// app. Neither a failed mount nor reselecting the current instance counts.
export function openedApp(app:string,previous:string,current:string){
 if(!hosted||previous===current)return
 const send=()=>void fetch('/api/open-app',{
  method:'POST',mode:'same-origin',cache:'no-store',credentials:'omit',
  headers:{'X-KerfMesh':'1','X-KerfMesh-App':app},referrerPolicy:'origin',keepalive:true
 }).catch(()=>{})
 if('prerendering' in document&&document.prerendering)document.addEventListener('prerenderingchange',send,{once:true})
 else send()
}
