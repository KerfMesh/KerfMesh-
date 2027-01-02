<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import type {Snippet} from 'svelte'
 import type {Changes,Field,Value} from '../../sdk/studio'
 import {read,type Design,type Item} from './design'
 import {swatch,type Finish} from './finish-colors'
 import {inspectorRows} from './inspector-rows'
 import Icon from '../../sdk/ui/Glyph.svelte'
 let {mode,params,doc,part,changes={},disabled,edit,actions}:{
  mode:string;params:Field[];doc:Design;part?:Item;changes?:Changes;disabled:boolean
  edit:(id:string,value:Value)=>void;actions?:Snippet
 }=$props()
 const prefix=$props.id()
 const rows=$derived(inspectorRows(mode,params,doc,part,changes))
 const plans:Record<string,string>={
  Rectangle:'M2 4h20v16H2Z','L-shaped':'M2 4h20v9h-8v7H2Z',
  'Front notch':'M2 4h20v16h-7v-7H9v7H2Z','Right notch':'M2 4h20v5h-7v6h7v5H2Z',
  'Central column':'M2 4h20v16H2ZM9 9h6v6H9Z','Offset front notch':'M2 4h20v16H11v-7H5v7H2Z',
  'Offset right notch':'M2 4h20v3h-7v5h7v8H2Z','Offset column':'M2 4h20v16H2ZM5 7h6v6H5Z'
 }
 const icons:Record<string,string>={
  Both:'M2 21V4h8v17ZM14 5h8v12h-8ZM14 11h8m-4-6v12',
  'Door only':'M5 21V3h14v18ZM14 12h1','Window only':'M3 4h18v16H3ZM3 12h18M12 4v16',
  Left:'M5 21V3h14v18ZM3 7h4M3 17h4m8-5h1',Right:'M5 21V3h14v18ZM17 7h4M17 17h4M8 12h1',
  Laser:'M2 8h10v8H2Zm3 4h3m7 0h2m3 0h2M21 6v3m0 6v3',
  Free:'M19 6a9 9 0 1 0 1 10M19 2v5h-5',
  '15°':'M3 14h18M3 14l17-5','45°':'M3 19h18M3 19L18 4','90°':'M4 3v17h17M4 14h6v6'
 }
 const axes:Record<string,string>={width:'M2 6v12M22 6v12M5 12h14m-11-3-3 3 3 3m8-6 3 3-3 3',
  depth:'M2 13l9 9M13 2l9 9M6 18L18 6M6 13v5h5m2-12h5v5',height:'M6 2h12M6 22h12M12 5v14M9 8l3-3 3 3m-6 8 3 3 3-3'}
 const short:Record<string,string>={doorWidth:'Width',doorHeight:'Height',doorRight:'Right gap',windowWidth:'Width',windowHeight:'Height',
  offsetX:'Mass offset X',offsetZ:'Mass offset Z',friction:'Friction',forceHeight:'Push height'}
</script>

{#snippet choice(f:Field,value:Value)}
 <div class="variants" role="group" aria-label={f.label}>
  <div class="caption">{f.label}</div>
  <div class={['tiles',{plans:f.id==='room.shape'}]} style:--cols={Math.min(4,f.choices!.length)}>
   {#each f.choices! as item}
    <button {disabled} aria-pressed={value===item} data-field={value===item?f.id:undefined}
     onclick={()=>{if(value!==item)edit(f.id,item)}}>
     {#if f.id.endsWith('.finish')}
      <i style:background={swatch(item as Finish)}></i>
     {:else if item==='Tape'||item==='Design'}
      <Icon name={item==='Tape'?'ruler':'Design'} size={18}/>
     {:else}
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={plans[item]??icons[item]}/></svg>
     {/if}
     {item}
    </button>
   {/each}
  </div>
 </div>
{/snippet}

{#snippet field(f:Field)}
 {const key=$derived(f.id.split('.')[1])}
 {const inputId=$derived(prefix+encodeURIComponent(f.id))}
 {const value=$derived(changes[f.id]??read(doc,f.id))}
 {#if f.type==='choice'}
  {@render choice(f,value)}
 {:else}
  <div class={['parameter',{switcher:f.type==='boolean'}]}>
   <label class="caption" for={inputId}>
    {#if axes[key]}<svg viewBox="0 0 24 24" aria-hidden="true"><path d={axes[key]}/></svg>{/if}
    {short[key]??f.label}
   </label>
   {#if f.type==='boolean'}
    <input {disabled} id={inputId} data-field={f.id} type="checkbox" aria-label={f.label} checked={!!value} onchange={e=>edit(f.id,e.currentTarget.checked)}/>
   {:else if f.type==='text'}
    <input {disabled} id={inputId} data-field={f.id} maxlength="120" type="text" aria-label={f.label} value={String(value)} onchange={e=>edit(f.id,e.currentTarget.value)}/>
   {:else}
    <Quantity name={f.label} unit={f.unit} {disabled}>
     <input {disabled} id={inputId} data-field={f.id} type="number" inputmode="decimal" aria-label={f.label+(f.unit?' ('+f.unit+')':'')}
     min={f.min} max={f.max} step={f.step} value={Number(value)} oninput={e=>edit(f.id,e.currentTarget.valueAsNumber)}/>
    </Quantity>
   {/if}
  </div>
 {/if}
{/snippet}
<div class="propertyGrid">
 {#each rows as row,i (row.fields[0].id)}
  {#if row.heading}
   <div class="groupTitle">{row.heading}</div>
   {#if row.heading==='Recess'}<p>Leave 0.5 m beside the cut. Measure from the left or back wall. Staging rug omitted.</p>{/if}
   {#if row.heading==='Measurement record'&&(part??doc.room).observations}
    <p>Source and uncertainty apply only to dimensions without a scan or ruler reading.</p>
   {/if}
  {/if}
  <div class={['line',{toggles:row.fields[0].type==='boolean'}]} style:--count={row.fields.length}>
   {#each row.fields as f (f.id)}{@render field(f)}{/each}
  </div>
  {#if mode==='Design'}
   {#each row.fields as f}
    {const record=$derived((part??doc.room).observations?.[f.id.split('.')[1]])}
    {#if record}<small>{f.label} · {record.source} · Approximate · {#if record.referenceM>0}{Math.round(record.referenceM*1000)} mm reference ·{/if} {new Date(record.at).toLocaleDateString()} · Uncertainty unknown</small>{/if}
   {/each}
  {/if}
  {#if i===1}{@render actions?.()}{/if}
 {/each}
</div>
<style>
 .propertyGrid{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;container-type:inline-size;margin-bottom:14px}
 .line,.tiles{display:grid;grid-template-columns:repeat(var(--count),minmax(0,1fr));gap:7px}
 .tiles{grid-template-columns:repeat(var(--cols),minmax(0,1fr));gap:5px;margin-top:5px}
 .groupTitle{border-top:1px solid #e5e7eb;margin-top:4px;padding-top:13px;font:640 13px system-ui}
 .propertyGrid .line .parameter{display:flex;flex-direction:column;align-items:stretch;justify-content:space-between;gap:4px;min-width:0;padding:0;border:0}
 .propertyGrid .line .switcher{flex-direction:row;align-items:center}
 .caption{min-width:0;white-space:normal;display:flex;align-items:center;gap:4px;line-height:1.35;font-size:12px;font-weight:540;color:#343a42;letter-spacing:-.15px}
 .propertyGrid .line input[type=number]{font-size:16px;min-height:44px}
 svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}
 .caption svg{width:15px;height:15px;color:#535d66}
 .tiles button{padding:5px 2px;white-space:normal;gap:4px;line-height:1.25;min-height:44px;font-size:12px;flex-direction:column;background:#f1f3f5;color:#343940;border-radius:9px}
 .tiles button[aria-pressed=true],.tiles button[aria-pressed=true]:enabled:hover{background:#202327;color:white;font-weight:600}
 .tiles i{width:19px;height:19px;border-radius:50%;border:1px solid #ffffff66;box-shadow:0 0 0 1px #19222315}
 .plans svg{width:26px;height:24px;fill:currentColor;fill-opacity:.09;fill-rule:evenodd}
 .plans button{font-size:11px}
 .propertyGrid .line input:not([type=checkbox]){width:100%;padding:7px 9px;min-width:0;cursor:text;font-weight:400}
 .propertyGrid :global(.controlrow){margin:0;gap:5px}
 .propertyGrid :global(.controlrow button){background:#f2f4f6;min-height:44px;border:0;white-space:normal}
 .propertyGrid p{margin:0}
 @container(max-width:315px){
  .caption{font-size:11.5px;gap:3px}
  .caption svg{display:none}
  .propertyGrid .line input[type=number]{padding-left:4px}
  .parameter :global(.km-value){--end:clamp(44px,calc(29px + var(--chars)*7px),82px)}
  .plans{grid-template-columns:repeat(2,minmax(0,1fr))}
  .plans button{flex-direction:row;padding:5px}
  .propertyGrid :global(.controlrow button){flex-direction:column;min-height:50px}
 }
 @container(max-width:270px){
  .line.toggles{grid-template-columns:1fr}
  .line .switcher .caption{overflow-wrap:anywhere}
 }
 @container(max-width:230px){
  .line,.tiles{grid-template-columns:repeat(2,minmax(0,1fr))}
  .line>:only-child,.variants{grid-column:1/-1}
  .plans button{flex-direction:column}
  .propertyGrid :global(.controlrow){flex-wrap:wrap}
 }
 @media print{.propertyGrid{container-type:normal}.tiles button[aria-pressed=true]{display:flex!important;color:black}}
</style>
