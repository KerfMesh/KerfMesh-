<script lang="ts">
 import {diagnose} from './stability'
 import type {Item} from './design'
 import {download} from './format'
 let {part,travel}:{part:Item;travel:number}=$props()
 const study=$derived(diagnose(part,travel)),weak=$derived(study.closed.weakest)
 const scale=$derived(81/Math.max(1,part.pushForce,...study.closed.cases.map(c=>c.limitN)))
 const points=$derived(study.closed.cases.map(c=>{
  const a=c.degrees*Math.PI/180,r=c.limitN*scale
  return [Math.cos(a)*r,Math.sin(a)*r].join(',')
 }).join(' '))
</script>
<details class="alignBox">
 <summary>Push limits by direction</summary>
 <svg role="img" aria-label="Estimated onset force compared with selected push" viewBox="-120 -103 240 206">
  <path d="M-83 0h166M0 -83v166" stroke="#aaa"/>
  <polygon {points} fill="#4d968c44" stroke="#3d8277" stroke-width="2"/>
  <circle r={part.pushForce*scale} fill="none" stroke="currentColor" stroke-dasharray="3 3"/>
  <g text-anchor="middle" fill="currentColor" font-size="11"><text y="-88">Back</text><text y="98">Front</text><text x="-99" y="4">Left</text><text x="101" y="4">Right</text></g>
 </svg>
 <p>Closed position · shaded onset at 10° intervals. Dashed circle shows the selected {part.pushForce} N push. Outside the shaded area a support or friction limit is reached.</p>
 <p>Weakest direction {weak.degrees.toFixed(1)}° from right toward front · {weak.mode} at {weak.limitN.toFixed(1)} N · margin {study.closed.marginN.toFixed(1)} N.</p>
 {#if study.travel.length}
  <b>Drawer extension · lowest onset</b>
  {#each study.travel as t}
   <div class="costrow"><span>{Math.round(t.travelM*1000)} mm</span><span>{t.mode} · {t.limitN.toFixed(1)} N</span></div>
  {/each}
  <p>Hypothetical travel without collision limits. Check the drawer motion separately.</p>
 {/if}
 <p>Assumed uniform floor friction. No anchors, strength or dynamic impact. Direction can be non-unique.</p>
 <p>Mass and friction · {study.contact.source??'No source provided'} · unverified. The export includes all five cases at {(travel*1000).toFixed(1)} mm extension. Unsupported reactions are withheld.</p>
 <button class="wide" onclick={()=>download('Support-envelope.json',JSON.stringify(study,null,2))}>Export support diagnostics</button>
</details>
<style>svg{width:100%;max-height:200px}</style>
