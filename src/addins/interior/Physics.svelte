<script lang="ts">
 import type {Snippet} from 'svelte'
 import type {Field} from '../../sdk/studio'
 import type {Result} from '../../sdk/dynamics'
 import {clearance,hasDoor,type Design,type Item} from './design'
 import type {Pose} from './scene'
 import {directions,type Direction} from './directions'
 import {precision} from './format'
 import Icon from '../../sdk/ui/Glyph.svelte'
 let {doc,images,providerId,part,selected,targetName,params,field,draft,running,proposal,result,pose,displaced,status,
  picking=$bindable(),pickTarget,test,resetStudy,applyPosition}:{
  doc:Design;images:Record<string,string>;providerId:string;part?:Item;selected:string;targetName:string
  params:Field[];field:Snippet<[Field]>;draft:boolean;running:boolean;proposal?:Item;result?:Result;pose?:Pose;displaced?:Item;status:string
  picking:boolean;pickTarget:(id:string)=>void;test:(kind:Pose['kind']|Direction)=>void;resetStudy:()=>void;applyPosition:()=>void
 }=$props()
 const studyGap=$derived(part?clearance(doc,displaced??part):undefined)
</script>
     <div class="eyebrow">Selected component</div>
     <button class="targetCard" aria-expanded={picking} disabled={!!draft} onclick={()=>picking=!picking}>
      {#if part&&images[providerId+'/'+part.kind]}<img src={images[providerId+'/'+part.kind]} alt=""/>{:else}<Icon name="room"/>{/if}
      <span><b>{targetName}</b><small>{part?part.finish+(part.existing?' · Existing':' · Proposed'):'Back wall'}</small></span>
      <Icon name={picking?'up':'down'}/>
     </button>
     {#if picking}
      <div class="sceneList">
       {#each doc.parts as item,i}
        <button aria-pressed={item.id===selected} onclick={()=>pickTarget(item.id)}>{item.kind} {i+1}<small>{item.finish}</small></button>
       {/each}
       {#if hasDoor(doc)}<button aria-pressed={!part} onclick={()=>pickTarget('room')}>Room door</button>{/if}
      </div>
     {/if}
     {#if part}
      <div class="eyebrow">Push in plan direction</div>
      <div class="pushGrid">
       {#each directions as direction}
        <button disabled={running||!!draft} onclick={()=>test(direction)} aria-label={'Push '+direction.toLowerCase()}>
         <span aria-hidden="true">{{Left:'←',Right:'→',Back:'↑',Front:'↓'}[direction]}</span>{direction}
        </button>
       {/each}
      </div>
     {:else if hasDoor(doc)}
      <button class="wide primaryKM" disabled={running||!!draft} onclick={()=>test('entry')}>Test room door</button>
     {:else}
      <p>Select furniture to test. No room door is modelled.</p>
     {/if}
     {#if part?.kind==='Cabinet'}
      <div class="controlrow">
       <button disabled={running||!!draft} onclick={()=>test('hinge')}>Swing door</button>
       <button disabled={running||!!draft} onclick={()=>test('slide')}>Slide drawer</button>
      </div>
     {/if}
     {#if status}
      <div role="status" class="readout">{status}</div>
      <div class="controlrow">
       <button onclick={resetStudy}>{running?'Stop':'Reset pose'}</button>
       {#if proposal}<button class="primaryKM" onclick={applyPosition}>Apply position</button>{/if}
      </div>
     {/if}
     {#if result}<p>{result.engine} · {result.hz} Hz · {result.frames.length} frames</p>{/if}
     {#if part}
      <div class="eyebrow">Simulation settings</div>
      {#each params.filter(f=>f.path[1]==='Simulation'&&f.target===selected) as f (f.id)}
       {@render field(f)}
      {/each}
      <p>Illustrative mass and force. Push for {part.duration} s with friction {part.friction}. Only {targetName} slides. Rotation stays fixed. Other components act as obstacles.</p>
      {#if studyGap}<p>{displaced?'Preview':'Nearest'} clearance · {precision(Math.max(0,studyGap.gap)*1000)} mm to {studyGap.label}</p>{/if}
     {:else}
      <p>Select furniture in the room or from the list above to test it.</p>
     {/if}
     {#if part&&!draft}
      {#await import('./Stability.svelte')}
       <p>Loading support estimate…</p>
      {:then stability}
       {#key part.id}
        <stability.default {part} travel={pose?.id===part.id&&pose.kind==='slide'?pose.value:0}/>
       {/key}
      {:catch}
       <p role="alert">Static estimate unavailable. Reopen Physics to retry.</p>
      {/await}
     {/if}
     <p>Box colliders exclude decorative details and fittings. Push playback keeps rotation fixed.</p>
