// Only the server-backed distribution sets this attribute.
export const hosted=typeof document!=='undefined'&&document.documentElement?.hasAttribute('data-km-service')
export type Session={provider:'Google'|'ChatGPT'|null;member:boolean;owner:boolean;blocked?:boolean}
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
function validSession(data:Session|null):Session|undefined{
 if(data&&(data.provider===null||data.provider==='Google'||(data.provider==='ChatGPT'&&data.owner===true)))
  return {provider:data.provider,member:data.member===true,owner:data.owner===true,blocked:data.blocked===true}
}
async function readSession(count:boolean|'save'):Promise<Session|undefined>{
 try{
  const r=await fetch(count==='save'?'/api/save-check':count?'/api/visit':'/api/session',{
   method:count?'POST':'GET',headers:{'X-KerfMesh':'1'},mode:'same-origin',
   cache:'no-store',referrerPolicy:'origin',signal:AbortSignal.timeout(3000)
  })
  if(count==='save'&&r.status===403)return validSession(await r.json())
  if(count==='save'&&r.status===401)return {member:false,provider:null,owner:false}
  return r.ok?validSession(await r.json()):undefined
 }catch{/* Unknown status does not grant save access. */}
}
export function refreshSession(count=false):Promise<Session|undefined>{
 // An earlier workspace boot or save can finish after a tab returns from login.
 const request:Promise<Session|undefined>=readSession(count).then(value=>{
  if(latest!==request)return latest
  const resumed=!!value?.provider&&!value.blocked&&(!current?.provider||current.provider!==value.provider)
  current=value
  for(const notify of listeners)notify(current)
  if(resumed&&!count)signalPresence()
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
 // A visible, focused workspace sends only its allowlisted application key.
 window.setInterval(signalPresence,60000)
 window.addEventListener('focus',()=>void refreshSession().then(()=>signalPresence()))
 window.addEventListener('pageshow',e=>{if(e.persisted)void refreshSession()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshSession()})
}
export function offerAccount(save:()=>void,signal:AbortSignal){
 if(signal.aborted||opening)return
 if(!hosted){save();return}
 opening=true
 const done=()=>{opening=false}
 const proceed=()=>{done();if(!signal.aborted)save()}
 async function authorize(){
  const check=readSession('save')
  latest=check
  const state=await check
  if(latest===check){
   current=state
   for(const notify of listeners)notify(current)
  }else await latest
  return !!state?.provider&&!state.blocked&&!current?.blocked&&state.provider===current?.provider
 }
 void authorize().then(async allowed=>{
  if(signal.aborted){done();return}
  if(allowed){proceed();return}
  try{
   const {invite}=await import('./save-invite')
   if(signal.aborted){done();return}
   invite(save,signal,session,authorize,done)
  }catch{
   done()
   if(!signal.aborted)window.alert('Sign in to save. Check your connection and try again. Your work is still open.')
  }
 })
}

let activeApp='',lastPing=0
function signalPresence(){
 if(!activeApp||!current?.provider||current.blocked||document.hidden||!document.hasFocus()||Date.now()-lastPing<5000)return
 lastPing=Date.now()
 void fetch('/api/presence',{method:'POST',mode:'same-origin',credentials:'same-origin',cache:'no-store',
  headers:{'X-KerfMesh':'1','X-KerfMesh-App':activeApp},referrerPolicy:'origin'
 }).catch(()=>{})
}

// A successful activation includes the initial app and a switch back to an open
// app. Neither a failed mount nor reselecting the current instance counts.
export function openedApp(app:string,previous:string,current:string){
 if(!hosted||previous===current)return
 activeApp=app
 const send=()=>{
  if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent('km-app-open',{detail:app}))
  void fetch('/api/open-app',{
   method:'POST',mode:'same-origin',cache:'no-store',credentials:'same-origin',
   headers:{'X-KerfMesh':'1','X-KerfMesh-App':app},referrerPolicy:'origin',keepalive:true
  }).catch(()=>{})
 }
 if('prerendering' in document&&document.prerendering)document.addEventListener('prerenderingchange',send,{once:true})
 else send()
}
