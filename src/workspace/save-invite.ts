import type {session} from './access'
import './save-invite.css'

export function invite(save:()=>void,signal:AbortSignal,status:typeof session,authorize:()=>Promise<boolean>,done:()=>void){
 const box=document.createElement('dialog')
 box.className='km-invite'
 box.setAttribute('aria-labelledby','km-invite-title')
 box.innerHTML=`<header><strong><i class="km-k3d" aria-hidden="true"></i>KerfMesh</strong><button type="button" aria-label="Cancel save">×</button></header>
 <h2 id="km-invite-title">Sign in to save</h2>
 <p role="status"></p>
 <a href="/account" rel="noopener noreferrer" target="_blank">Continue with Google <span aria-hidden="true">↗</span></a>
 <small>Return to this tab after signing in.</small>
 <button type="button" class="local" hidden>Continue</button>
 <small>Files save to your device. There is no cloud backup.</small>`
 const stop=new AbortController()
 const local=box.querySelector<HTMLButtonElement>('.local')!
 let finished=false
 function finish(){
  if(finished)return
  finished=true
  stop.abort()
  box.close()
  box.remove()
  done()
 }
 const heading=box.querySelector('h2')!
 const unwatch=status.subscribe(state=>{
  if(finished)return
  if(state?.blocked){
   heading.textContent='Account blocked'
   box.querySelector('p')!.textContent='This account cannot save. Your project is still open. Check your account or contact the site owner.'
   const link=box.querySelector('a')!
   link.hidden=false
   link.textContent='My account ↗'
   box.querySelector('small')!.hidden=true
   local.hidden=true
   return
  }
  box.querySelector('a')!.textContent='Continue with Google ↗'
  const guest=state?.provider===null
  heading.textContent=guest?'Sign in to save':state?.provider?'Ready to save':'Check your connection'
  box.querySelector('p')!.textContent=guest?'You can edit as a guest. Sign in in a new tab to save without losing your work.':
   state?.provider?'You’re signed in. Continue to finish saving.':'We couldn’t verify your sign-in. Your work is still open.'
  box.querySelector('a')!.hidden=!guest
  box.querySelector('small')!.hidden=!guest
  local.hidden=guest
  local.textContent=state?.provider?'Continue':'Try again'
  if(!guest)local.focus()
 })
 stop.signal.addEventListener('abort',unwatch,{once:true})
 signal.addEventListener('abort',finish,{once:true,signal:stop.signal})
 box.addEventListener('cancel',finish)
 box.querySelector('button')!.onclick=finish
 local.onclick=async()=>{
  if(finished||local.disabled)return
  local.disabled=true
  const allowed=await authorize()
  local.disabled=false
  if(!finished&&allowed){finish();save()}
 }
 document.body.append(box)
 box.showModal()
}
