import type {session} from './access'
import './save-invite.css'

export function invite(save:()=>void,signal:AbortSignal,status:typeof session,done:()=>void){
 const box=document.createElement('dialog')
 box.className='km-invite'
 box.setAttribute('aria-labelledby','km-invite-title')
 box.innerHTML=`<header><strong>KerfMesh</strong><button type="button" aria-label="Cancel save">×</button></header>
 <h2 id="km-invite-title">Save your project</h2>
 <p role="status"></p>
 <a href="/account" rel="noopener noreferrer" target="_blank">Sign up or sign in <span aria-hidden="true">↗</span></a>
 <small>Choose a sign-in method in the new tab, then return here to save.</small>
 <button type="button" class="local">Save without signing up</button>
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
 const unwatch=status.subscribe(state=>{
  if(finished)return
  const guest=state?.provider===null
  box.querySelector('p')!.textContent=guest?'Sign in or create an account in a new tab. Your design stays open.':
   state?.provider?'Signed in. Your project is ready to save.':'Account unavailable. You can save to your device.'
  box.querySelector('a')!.hidden=!guest
  box.querySelector('small')!.hidden=!guest
  local.textContent=guest?'Save without signing up':'Save to device'
  if(!guest)local.focus()
 })
 stop.signal.addEventListener('abort',unwatch,{once:true})
 signal.addEventListener('abort',finish,{once:true,signal:stop.signal})
 box.addEventListener('cancel',finish)
 box.querySelector('button')!.onclick=finish
 local.onclick=()=>{if(!finished){finish();save()}}
 document.body.append(box)
 box.showModal()
}
