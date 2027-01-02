<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import {untrack} from 'svelte'
 import type {Changes} from '../../sdk/studio'
 import type {StudyDoc} from '../../sdk/studies'
 import {blowerFields,routes} from './site-fields'
 import {drawing,type Site} from './site-plan'
 import {siteMesh} from './site-mesh'
 import BlowerQuote from './BlowerQuote.svelte'
 import {spec} from './model'
 import Orbit from './Orbit.svelte'
 import SitePlan from './SitePlan.svelte'
 import Elevation from './Elevation.svelte'
 let {doc,base,apply,close}:{doc:StudyDoc;base:Site;apply:(c:Changes)=>void;close:()=>void}=$props()
 const source=untrack(()=>doc)
 const initial=untrack(()=>base.v)
 let staged=$state<Changes>(initial.blower==='Off'?{blower:routes[2],exitWall:source.values.way1==='Back'?'Left':'Back'}:{})
 let view=$state('Side'),message=$state('')
 const v=$derived({...doc.values,...staged})
 const roof=$derived(v.blower!==routes[2])
 const direct=$derived(v.blower===routes[0])
 const fields=spec.sections.flatMap(g=>g.fields)
 const result=$derived.by(()=>{
  try{
   if(doc!==source)throw Error('Drawing changed. Close and reopen the blower tool.')
   for(const f of fields){
    if(!(f.id in staged))continue
    if(f.type!=='number')continue
    const value=Number(v[f.id])
    if(!Number.isFinite(value)||value<f.min!||value>f.max!)throw Error('Check '+f.label+' ('+f.min+'–'+f.max+' '+f.unit+').')
   }
   return {site:drawing({...doc,values:v}),error:''}
  }catch(e){return {error:(e as Error).message}}
 })
 const site=$derived(result.site)
 function change(c:Changes){message='';staged={...staged,...c}}
 function save(c:Changes){
  try{apply(c);close()}catch(e){message=(e as Error).message}
 }
 const icons=['M5 30V15H43V30M13 26V6H29','M5 30V15H34V30M13 25H43V6H29','M5 30V8H27V30M13 20H37']
</script>
{#snippet number(id:string,title:string)}
 {const f=$derived(blowerFields.fields.find(f=>f.id===id)!)}
 <div class="numeric">{title}
  <Quantity name={title} unit={f.unit}>
   <input aria-label={title} type="number" inputmode="decimal" step="any" min={f.min} max={f.max}
   value={v[id]||''} placeholder={id.startsWith('opening')?'Unknown':'Measure'}
   oninput={e=>change({[id]:e.currentTarget.value===''&&id.startsWith('opening')?0:e.currentTarget.valueAsNumber})}/>
  </Quantity>
 </div>
{/snippet}
<div class="editor">
 <div class="choices" role="group" aria-label="Blower location">
  {#each routes as route,i}
   <button aria-pressed={v.blower===route} onclick={()=>change({blower:route})}>
    <svg viewBox="0 0 50 34" aria-hidden="true"><path d={icons[i]}/><circle cx={i===2?39:26} cy={i===2?20:6} r="5"/></svg>
    {route}
   </button>
  {/each}
 </div>
 {#if !direct}
  <div class="buttons" role="group" aria-label="Exit wall">
   {#each ['Left','Back','Right','Front'] as side}
    <button aria-pressed={v.exitWall===side} disabled={doc.values.way1===side} onclick={()=>change({exitWall:side})}>{side}</button>
   {/each}
  </div>
 {/if}
 <div class="numbers">
  {#if roof}{@render number('roofLevel','Roof above floor')}{/if}
  {@render number('fanReach',direct?'From riser':roof?'Each side of wall':'Outside distance')}
 </div>
 {#if site?.fan}
  <div class="buttons">
   {#each ['Side','Plan','3D'] as name}
    <button aria-pressed={view===name} onclick={()=>view=name}>{name}</button>
   {/each}
  </div>
  {#if view==='Side'}
   <Elevation s={site} {change}/>
  {:else if view==='Plan'}
   <div class="previewPlan"><SitePlan s={site} placing={false} apply={()=>{}} select={()=>{}} add={()=>{}}/></div>
  {:else}
   <Orbit {doc} geometry={siteMesh(site)}/>
  {/if}
  <div class="metrics"><span>Inside <b>{+(site.length-site.fan.outdoor).toFixed(3)} m</b></span>
   <span>Beyond exit <b>{+site.fan.outdoor.toFixed(3)} m</b></span><span>Bends <b>{site.bends}</b></span></div>
  <small>{site.fan.cut.surface} · {site.p.label} · inlet {site.fan.port[1]} m above floor</small>
 {:else}
  <p role="alert">{result.error}</p>
 {/if}
 <BlowerQuote {site} values={v} q={site?.order} {change}/>
 <details><summary>Opening size{roof?' and inlet height':''}</summary>
  <div class="numbers">
   {#if roof}{@render number('roofInlet','Inlet above roof')}{/if}
   {@render number('openingWidth','Clear width')}
   {@render number('openingHeight',direct?'Clear depth':'Clear height')}
  </div>
 </details>
 <small>Check the opening and inlet on site. The stand and upward discharge are illustrative. Enter supplier prices under Blower & outdoor costs.</small>
 {#if message}<p role="alert">{message}</p>{/if}
 <div class="buttons">
  <button onclick={close}>Cancel</button>
  {#if initial.blower!=='Off'}<button disabled={doc!==source} onclick={()=>save({blower:'Off'})}>Remove</button>{/if}
  <button class="save" disabled={!site?.fan} onclick={()=>save({...staged})}>Use this plan</button>
 </div>
</div>
<style>
 .editor{display:grid;gap:9px;grid-template-columns:minmax(0,1fr);color:#172425;font:14px system-ui}
 .choices,.numbers,.buttons,.metrics{display:flex;gap:6px;align-items:stretch}
 .numbers{flex-wrap:wrap}.numbers .numeric{flex:1 1 100px;font-size:12px;min-width:0}
 input,button{font:600 13px system-ui;background:white;color:inherit;border:1px solid #bfc9ca;border-radius:8px;min-height:44px;min-width:0;padding:4px}
 input{display:block;box-sizing:border-box;font-size:16px;width:100%;padding:6px;margin-top:4px}
 .editor button{flex:1;cursor:pointer;justify-content:center;white-space:normal}
 .editor .choices button{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:3px;white-space:normal;line-height:1.25;font-size:12px;padding:6px 1px}
 .choices svg{width:40px;height:26px;display:block;margin:0;stroke:currentColor;stroke-width:2;fill:none}
 button[aria-pressed=true],.save{background:#172527;color:white}
 button:disabled{opacity:.45;cursor:default}
 .previewPlan{pointer-events:none}
 .metrics{font-size:12px;justify-content:space-around;background:#eaf5f2;padding:8px 2px;text-align:center;border-radius:8px}
 b{display:block;font-size:15px}
 summary{cursor:pointer;font-weight:550;padding:8px 0}
 p{color:#993b18;margin:0;background:#fff4e8;padding:8px}
 small{color:#47575b;line-height:1.45}
</style>
