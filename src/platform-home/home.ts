import {visit,hosted} from '../workspace/access'
import {icon} from './icons'

visit()
const root=document.querySelector<HTMLElement>('#app')!
if(!hosted)root.querySelectorAll('[data-service]').forEach(a=>a.remove())
const modes=root.querySelectorAll<HTMLButtonElement>('[data-view]')
for(const button of modes)button.onclick=()=>{
 const mode=button.dataset.view!
 root.querySelector<HTMLElement>('.flange')!.dataset.mode=mode
 modes.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
 root.querySelectorAll<HTMLElement>('[data-note]').forEach(p=>p.hidden=p.dataset.note!==mode)
}
const menus=[...root.querySelectorAll<HTMLDetailsElement>('.menus details')]
function dismiss(keep?:HTMLDetailsElement){for(const menu of menus)if(menu!==keep)menu.open=false}
document.addEventListener('click',e=>{
 const target=e.target as Element
 dismiss(target.closest('summary')?.closest('details')??undefined)
})
document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss()})
const dialog=document.querySelector('dialog')!
root.querySelectorAll<HTMLButtonElement>('[data-features]').forEach(btn=>btn.onclick=()=>{
 const key=btn.dataset.features||'motion'
 dialog.querySelectorAll('details').forEach(panel=>panel.open=panel.id==='features-'+key)
 dialog.showModal()
 dialog.scrollTop=0
})
document.getElementById('close')!.onclick=()=>dialog.close()
dialog.onclick=e=>{
 const r=dialog.getBoundingClientRect()
 if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()
}
const themes=[...root.querySelectorAll<HTMLButtonElement>('[data-theme]')]
function applyTheme(key:string,save=false){
 document.documentElement.dataset.scheme=key
 themes.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.theme===key)))
 if(save)try{localStorage.setItem('km.platform.theme',key);localStorage.setItem('km',key==='1'?'light':'dark')}catch{}
}
let saved='0'
try{saved=localStorage.getItem('km.platform.theme')??'0'}catch{}
applyTheme(['0','1','2'].includes(saved)?saved:'0')
themes.forEach(b=>b.onclick=()=>applyTheme(b.dataset.theme!,true))
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const rotor=document.querySelector<HTMLImageElement>('#rotor')!
const toggle=document.getElementById('toggle')!
let paused=reduced.matches||!!(navigator as Navigator&{connection?:{saveData:boolean}}).connection?.saveData
let inView=true
function animate(){
 const run=!paused&&!document.hidden&&inView
 rotor.src='/showcase/'+(run?'kestrel.gif':'poster.webp')
 toggle.innerHTML=icon(paused?'play':'pause',17)
 toggle.setAttribute('aria-label',(paused?'Play':'Pause')+' rotor animation')
}
toggle.onclick=()=>{paused=!paused;animate()}
reduced.onchange=()=>{paused=reduced.matches;animate()}
document.addEventListener('visibilitychange',animate)
new IntersectionObserver(([v])=>{if(inView!==v.isIntersecting){inView=v.isIntersecting;animate()}}).observe(rotor)
animate()
if(['#engine','#guides','#workspaces','#assistant'].includes(location.hash))document.querySelector(location.hash)?.scrollIntoView()
