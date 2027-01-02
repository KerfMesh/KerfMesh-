import {icon} from './icons'
import {engine} from './engine'
import {workspaces} from './workspaces'
const logo=`<a class="logo" href="/" aria-label="KerfMesh home"><svg width="35" height="34" viewBox="0 0 36 32" aria-hidden="true"><path fill="currentColor" d="M0 2h7v28H0zM10 14 22 2h11L19 16l14 14H22L10 18z"/><path fill="var(--blue)" d="M22 16 35 3v10l-8 8z"/></svg>KerfMesh</a>`
const choices=workspaces.map(w=>`<a href="${w.url}">${icon(w.id)} ${w.title}${icon('launch',16)}</a>`).join('')
const nav=`<a href="#workspaces">Workspaces</a><a href="#engine">3D engine</a><a href="#guides">Guides</a><button data-features>Features</button><a href="#assistant">${icon('spark',17)}AI Assistant</a>`
export const homepage=`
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
  <div class="overline"><i></i> KerfMesh · Browser-based CAD</div>
  <h1>Design in 3D.<br><span>See it move.</span></h1>
  <p><a href="/step-file-viewer/">Inspect STEP files</a>, <a href="/assembly-motion/">test assembly motion</a> and turn room measurements into 3D layouts and ductwork estimates. All in your browser.</p>
  <div class="actions"><a class="primary" href="#workspaces">Explore workspaces ${icon('arrow',19)}</a>
   <a class="secondary" href="${workspaces[0].url}">${icon('play',18)}Try the rotor</a></div>
 </div>
 <figure>
  <div class="dial" aria-hidden="true"><div></div></div>
  <img id="rotor" width="680" height="600" loading="lazy" src="/showcase/poster.webp" alt="Kestrel rotor with four blade grips, pitch links and three actuators">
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
    <div class="picture"><img loading="lazy" width="840" height="530" src="/showcase/${w.image}.webp" alt="${w.alt}"></div>
    <h3>${icon(w.id,23)}${w.title}${icon('launch',19)}</h3>
    <p>${w.intro}</p>
   </a>
   <div class="tools"><button data-features="${w.id}">Features ${icon('plus',16)}</button><a href="${w.url}&assistant=1">${icon('spark',16)}Ask AI</a></div>
  </article>`).join('')}</div>
</section>
${engine()}
<section id="assistant" class="wrap">
 <div><div class="overline">${icon('spark',19)}KerfMesh Assistant</div><h2>Start with a request.</h2>
 <p>Ask about the current design or preview a change. Review the numbers before you apply it. Command mode works locally, and History keeps this session’s answers and edits.</p></div>
 <div class="examples">${workspaces.map(w=>`<a href="${w.url}&assistant=1">${icon(w.id,22)}<span><small>${w.title}</small>${w.prompt}</span>${icon('launch',17)}</a>`).join('')}</div>
</section>
</main>
<footer class="wrap">${logo}
 <a href="/interior-designer/">Interior Designer guide</a>
 <a href="/duct-planner/">Duct Planner guide</a>
 <a href="/3d-engine/">3D engine</a>
 <a href="/step-file-viewer/">STEP viewer</a>
 <a href="/assembly-motion/">Motion Lab guide</a>
 <a href="/duct-fabrication/">Fabrication guide</a>
 <a href="/checks/">Device checks</a><a data-service href="/privacy">Privacy</a><a data-service href="/account">Account</a><a href="#workspaces">Workspaces</a></footer>
<dialog aria-labelledby="featureTitle"><div class="heading"><h2 id="featureTitle">Features</h2><button id="close" aria-label="Close features">${icon('close')}</button></div>
 ${workspaces.map(w=>`<details id="features-${w.id}"><summary>${icon(w.id)}${w.title} ${icon('down',18)}</summary>
  <ul>${w.features.map(([name,body,key])=>`<li><a href="${key?.startsWith('/')?key:w.url+(key?'&feature='+key:'')}">${name}${icon('launch',15)}</a><p>${body}</p></li>`).join('')}</ul>
  <a class="primary" href="${w.url}&assistant=1">${icon('spark',17)}Open with assistant</a></details>`).join('')}
</dialog>`
