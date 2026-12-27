import './home.css'
import {visit,hosted} from '../workspace/access'
import {workspaces} from './workspaces'

visit()
const glyphs={
 arrow:'M5 12h14m-6-6 6 6-6 6',launch:'M6 18 18 6M6 6h12v12',down:'m6 9 6 6 6-6',
 sun:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
 moon:'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
 spark:'M10 3Q10.9 12 19 12Q10.9 13 10 21Q9 13 1 12Q9 11 10 3ZM19 2v6m-3-3h6',
 motion:'M3 8l9-5 9 5v9l-9 5-9-5V8zm0 0 9 5 9-5m-9 5v9M7.5 5.5l9 5',
 interior:'M5 11V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4M5 19v2m14-2v2M2 13a2.5 2.5 0 0 1 5 0v1h10v-1a2.5 2.5 0 0 1 5 0v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z',
 duct:'M3 20v-8a9 9 0 0 1 9-9h8v7h-8a2 2 0 0 0-2 2v8M2 20h9M20 2v9M3 14h7M14 3v7',
 pause:'M9 6v12m6-12v12',play:'M7 5l12 7-12 7Z',menu:'M3 6h18M3 12h18M3 18h18',close:'m6 6 12 12M6 18 18 6',
 check:'m5 12 4 4L19 6',plus:'M5 12h14M12 5v14',file:'M5 3h10l4 4v14H5zM14 3v6h5M9 13h6m-6 4h4'
}
const icon=(key:keyof typeof glyphs,size=20)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${glyphs[key]}"/></svg>`
const logo=`<a class="logo" href="/" aria-label="KerfMesh home"><svg width="35" height="34" viewBox="0 0 36 32" aria-hidden="true"><path fill="currentColor" d="M0 2h7v28H0zM10 14 22 2h11L19 16l14 14H22L10 18z"/><path fill="var(--blue)" d="M22 16 35 3v10l-8 8z"/></svg>KerfMesh</a>`
const choices=workspaces.map(w=>`<a href="${w.url}">${icon(w.id)} ${w.title}${icon('launch',16)}</a>`).join('')
const nav=`<a href="#workspaces">Workspaces</a><button data-features>Features</button><a href="#assistant">${icon('spark',17)}AI Assistant</a>`
const root=document.querySelector<HTMLElement>('#app')!
root.innerHTML=`
<header><div class="wrap bar">${logo}<nav>${nav}</nav>
<div class="menus">
 <details><summary aria-label="Choose theme" title="Choose theme">${icon('sun')}${icon('down',13)}</summary><div class="drop themes">
 ${['Midnight','Light','Graphite'].map((v,i)=>`<button data-theme="${i}">${icon(i===1?'sun':'moon',17)}${v}${icon('check',16)}</button>`).join('')}</div></details>
 <details><summary class="primary">Launch app ${icon('down',16)}</summary><div class="drop">${choices}</div></details>
 <details class="phone"><summary aria-label="Menu">${icon('menu')}</summary><div class="drop">${nav}</div></details>
</div></div></header>
<main>
<section class="hero"><div class="wrap stage">
 <div class="intro">
  <div class="overline"><i></i> 3D design platform</div>
  <h1>Design in 3D.<br><span>See it move.</span></h1>
  <p>Simulate mechanical assemblies, design interiors and plan ductwork in one browser workspace.</p>
  <div class="actions"><a class="primary" href="#workspaces">Explore workspaces ${icon('arrow',19)}</a>
   <a class="secondary" href="${workspaces[0].url}">${icon('play',18)}Try the rotor</a></div>
 </div>
 <figure>
  <div class="dial" aria-hidden="true"><div></div></div>
  <img id="rotor" width="680" height="600" fetchpriority="high" src="/showcase/poster.webp" alt="Kestrel rotor with four blade grips, pitch links and three actuators">
  <svg class="guides" aria-hidden="true" viewBox="0 0 640 564">
   <g stroke="currentColor" stroke-width="1" fill="none"><path d="M320 216l125 44h113M257 341l-76 72H80"/><circle cx="320" cy="216" r="7"/><circle cx="257" cy="341" r="7"/></g>
   <g fill="currentColor"><circle cx="320" cy="216" r="3"/><circle cx="257" cy="341" r="3"/></g>
   <g fill="var(--fg)" font-family="monospace" letter-spacing="1" font-size="12"><text x="466" y="250">MAIN SHAFT</text><text x="81" y="403">ACTUATOR</text></g>
  </svg>
  <figcaption><button id="toggle" aria-label="Pause rotor animation">${icon('pause',16)}</button>Kestrel rotor <span>64 parts</span></figcaption>
 </figure>
</div></section>
<section id="workspaces" class="wrap">
 <div class="heading"><h2>Workspaces</h2><button data-features>View all features ${icon('arrow',18)}</button></div>
 <div class="cards">${workspaces.map(w=>`<article class="${w.id}">
   <a href="${w.url}" class="cardlink">
    <div class="picture"><img width="840" height="530" src="/showcase/${w.image}.webp" alt="${w.alt}"></div>
    <h3>${icon(w.id,23)}${w.title}${icon('launch',19)}</h3>
    <p>${w.intro}</p>
   </a>
   <div class="tools"><button data-features="${w.id}">Features ${icon('plus',16)}</button><a href="${w.url}&assistant=1">${icon('spark',16)}Ask AI</a></div>
  </article>`).join('')}</div>
</section>
<section id="assistant" class="wrap">
 <div><div class="overline">${icon('spark',19)}KerfMesh Assistant</div><h2>Start with a request.</h2>
 <p>Ask about the current design or preview a change. Review the numbers before you apply it. Command mode works locally, and History keeps this session’s answers and edits.</p></div>
 <div class="examples">${workspaces.map(w=>`<a href="${w.url}&assistant=1">${icon(w.id,22)}<span><small>${w.title}</small>${w.prompt}</span>${icon('launch',17)}</a>`).join('')}</div>
</section>
</main>
<footer class="wrap">${logo}
 <a href="/interior-designer/">Interior Designer guide</a>
 <a href="/duct-planner/">Duct Planner guide</a>
 <a href="/checks/">Device checks</a>${hosted?'<a href="/privacy">Privacy</a><a href="/account">Account</a>':''}<a href="#workspaces">Workspaces</a></footer>
<dialog aria-labelledby="featureTitle"><div class="heading"><h2 id="featureTitle">Features</h2><button id="close" aria-label="Close features">${icon('close')}</button></div>
 ${workspaces.map(w=>`<details id="features-${w.id}"><summary>${icon(w.id)}${w.title} ${icon('down',18)}</summary>
  <ul>${w.features.map(([name,body,key])=>`<li><a href="${key?.startsWith('/')?key:w.url+(key?'&feature='+key:'')}">${name}${icon('launch',15)}</a><p>${body}</p></li>`).join('')}</ul>
  <a class="primary" href="${w.url}&assistant=1">${icon('spark',17)}Open with assistant</a></details>`).join('')}
</dialog>`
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
if(location.hash==='#workspaces'||location.hash==='#assistant')document.querySelector(location.hash)?.scrollIntoView()
