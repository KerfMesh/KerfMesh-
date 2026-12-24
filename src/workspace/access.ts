// Only the server-backed distribution sets this attribute.
export const hosted=typeof document!=='undefined'&&document.documentElement?.hasAttribute('data-km-service')
let member=false,opening=false,serial=0
async function status(count=false){
 const id=++serial
 try{
  const r=await fetch(count?'/api/visit':'/api/session',{
   method:count?'POST':'GET',headers:{'X-KerfMesh':'1'},mode:'same-origin',
   cache:'no-store',referrerPolicy:'origin',signal:AbortSignal.timeout(6000)
  })
  const data=r.ok?await r.json():null
  if(id===serial)member=data?.member===true
 }catch{if(id===serial)member=false}
 return member
}
export function visit(){
 if(!hosted)return
 const start=()=>void status(true)
 if('prerendering' in document&&document.prerendering)document.addEventListener('prerenderingchange',start,{once:true})
 else start()
 window.addEventListener('focus',()=>void status())
 window.addEventListener('pageshow',e=>{if(e.persisted)void status()})
}
export function offerAccount(save:()=>void,signal:AbortSignal){
 if(signal.aborted||opening)return
 if(!hosted||member){save();return}
 opening=true
 void import('./save-invite').then(({invite})=>{
  if(signal.aborted){opening=false;return}
  invite(save,signal,()=>status(),()=>{opening=false})
 }).catch(()=>{opening=false;if(!signal.aborted)save()})
}
