<script lang="ts">
 import DesignReview from '../../sdk/ui/DesignReview.svelte'
 import type {Snapshot} from '../../sdk/design-link'
 import type {StudyDoc} from '../../sdk/studies'
 import {readDuct} from './share'
 import {drawing} from './site-plan'
 import {siteMesh} from './site-mesh'
 import {job} from './job'
 import type {V} from './model'
 import Orbit from './Orbit.svelte'
 let {snapshot}:{snapshot:Snapshot}=$props()
 const doc=$derived(readDuct(snapshot.geometry))
 function components(d:StudyDoc){
  const v=d.values as V
  if(v.task!=='Estimate')return [{name:v.task,doc:d}]
  const q=job(v)
  const parts=q.legs.map(l=>({name:l.profile,doc:{id:'review',values:{...v,task:'By length',profile:l.profile,straightLength:l.net}}}))
  for(const s of q.skins)parts.push({name:s.name,doc:{id:'review',values:{...v,task:s.name==='Canopy'?'Hood sheets':'Transition'}}})
  if(!parts.length)throw Error('Empty design')
  return parts
 }
 const parts=$derived(components(doc))
 const site=$derived(doc.values.task==='Site drawing'?drawing(doc):undefined)
 const geometry=$derived(site?siteMesh(site):undefined)
 let selected=$state(0)
</script>
<DesignReview {snapshot} title={doc.values.task==='Estimate'?'Exhaust components':String(doc.values.task)}
 description={site?site.parts.length+' sections · '+site.bends+' bends · '+site.supports.length+' supports':'Nominal dimensions · Check measurements before fabrication'}>
 {#if parts.length>1}
  <div role="group" aria-label="View a component">
   {#each parts as p,i}<button aria-pressed={selected===i} onclick={()=>selected=i}>{p.name}</button>{/each}
  </div>
 {/if}
 {#key selected}<Orbit doc={parts[selected].doc} {geometry}/>{/key}
 {#if site?.issues.length}<p>Unresolved drawing checks. Confirm the route and clearances with the designer.</p>{/if}
</DesignReview>
<style>
 div{display:flex;gap:6px;flex-wrap:wrap}
 button{border-radius:8px;min-height:44px;background:white;border:1px solid #bdcbcb;color:#1c3031;padding:6px 10px;font:600 .9rem system-ui;cursor:pointer}
 button[aria-pressed=true]{background:#152627;color:white}
</style>
