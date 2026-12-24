import './save-invite.css'

export function invite(save:()=>void,signal:AbortSignal,check:()=>Promise<boolean>,done:()=>void){
 const box=document.createElement('dialog')
 box.className='km-invite'
 box.setAttribute('aria-labelledby','km-invite-title')
 box.innerHTML=`<header><strong>KerfMesh</strong><button type="button" aria-label="Cancel save">×</button></header>
 <h2 id="km-invite-title">Save your project</h2>
 <p role="status">Would you like to create an account or sign in? Your design stays open during signup in a new tab.</p>
 <a href="/account" rel="noopener noreferrer" target="_blank">Sign up or sign in <span aria-hidden="true">↗</span></a>
 <small>To use Google, choose Continue with Google on the ChatGPT sign-in page if available.</small>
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
 async function update(){
  if(await check()&&!finished){
   box.querySelector('p')!.textContent='Signed in. Your project is ready to save.'
   box.querySelector('a')!.hidden=true
   box.querySelector('small')!.hidden=true
   local.textContent='Save to device'
   local.focus()
  }
 }
 signal.addEventListener('abort',finish,{once:true,signal:stop.signal})
 window.addEventListener('focus',update,{signal:stop.signal})
 box.addEventListener('cancel',finish)
 box.querySelector('button')!.onclick=finish
 local.onclick=()=>{if(!finished){finish();save()}}
 document.body.append(box)
 box.showModal()
 void update()
}
