<script lang="ts">
 import Quantity from '../../sdk/ui/Quantity.svelte'
 import {untrack,onMount} from 'svelte'
 import {DocumentService} from '../../sdk/documents'
 import {requestSave,type Studio,type Value} from '../../sdk/studio'
 import {sketchPath,type Rule} from '../../sdk/profile'
 import {drawing,properties,encode,initial,type Drawing} from './model'
 import {drawingDXF,drawingSVG} from './sheet'
 import {historyFile} from './native'
 import {paint,plan,stl} from './output'
 let {studio,data}:{studio:Studio;data?:Drawing}=$props()
 const host=untrack(()=>studio),adapter=new DocumentService().register(drawing)
 const owner=adapter.create(untrack(()=>data)??initial()),view=owner.attach(true)
 let snap=$state.raw(view.snapshot()),edge=$state(0),rotation=$state(.64),message=$state('')
 let showSheet=$state(false)
 function output(type:string){
  if(type==='json')return new Blob([historyFile(doc)],{type:'application/json'})
  if(type==='dxf')return new Blob([drawingDXF(doc)],{type:'application/dxf'})
  if(type==='sheet')return new Blob([drawingSVG(doc)],{type:'image/svg+xml'})
  return type==='stl'?new Blob([stl(doc)],{type:'model/stl'}):
    type==='svg'?new Blob([plan(doc)],{type:'image/svg+xml'}):new Blob([encode(doc)],{type:'application/json'})
 }
 let canvas=$state<HTMLCanvasElement>(),saved=encode(view.snapshot().value),active=true
 const doc=$derived(snap.value),p=$derived(doc.profile),registry=$derived(properties(doc))
 const image=$derived(showSheet&&p.closed?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(drawingSVG(doc)):'')
 const outline=$derived(sketchPath(p).points.map(q=>q.x*1000+','+(300-q.y*1000)).join(' '))
 const edges=$derived(p.closed?p.points.length:Math.max(0,p.points.length-1))
 const curved=$derived(p.curves?.find(c=>c.edge===edge))
 const current=$derived(p.points[edge])
 const after=$derived(p.points[(edge+1)%p.points.length])
 function attempt(fn:()=>void){try{message='';fn()}catch(e){message=(e as Error).message}}
 function command(c:Parameters<typeof drawing.apply>[1]){attempt(()=>view.commit(snap.revision,[c]))}
 function step(dir:1|-1){attempt(()=>view.step(snap.revision,dir))}
 function set(id:string,v:Value){attempt(()=>host.inputs!.apply(host.inputs!.propose({[id]:v})))}
 function draw(e:PointerEvent){
  if(!e.isPrimary||e.button!==0||p.closed)return
  const transform=(e.currentTarget as SVGSVGElement).getScreenCTM()
  if(!transform)return
  const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(transform.inverse())
  command({type:'point',point:{x:pt.x/1000,y:(300-pt.y)/1000}})
 }
 function handle(sign:number){
  const dx=after.x-current.x,dy=after.y-current.y
  return {x:sign*(dx/3-dy/5),y:sign*(dy/3+dx/5)}
 }
 function constrain(kind:Rule['kind']){
  const a=edge,b=edge+1
  const metres=kind==='width'?after.x-current.x:kind==='height'?after.y-current.y:undefined
  command({type:'constrain',rule:{a,b,kind,metres}})
 }
 function download(type:string){
  attempt(()=>{
   const blob=output(type)
   const link=document.createElement('a')
   link.href=URL.createObjectURL(blob);link.download=type==='sheet'?'Drawing.svg':'Profile.'+type;link.click()
   if(type==='kmsketch'){saved=encode(doc);host.changed()}
   setTimeout(()=>URL.revokeObjectURL(link.href),5000)
  })
 }
 $effect(()=>{if(canvas)paint(canvas,doc,rotation)})
 onMount(()=>{
  host.visible(v=>active=v)
  host.dirty(()=>saved!==encode(doc))
  host.recovery?.bind(p.id,()=>encode(doc))
  host.bind({document:p.id,revision:()=>snap.revision,fields:()=>registry.fields,read:id=>registry.values[id],
   validate:changes=>{const copy=structuredClone(doc);drawing.apply(copy,{type:'edit',changes});drawing.validate(copy)},
   commit:changes=>view.commit(snap.revision,[{type:'edit',changes}]),
   undo:()=>step(-1),redo:()=>step(1),locate:id=>document.getElementById(host.instance+'-'+id)?.focus()})
  view.subscribe(()=>{snap=view.snapshot();edge=Math.min(edge,Math.max(0,edges-1));host.recovery?.changed();host.changed()})
  return ()=>{active=false;view.release();owner.close();adapter.unregister()}
 })
 function keys(e:KeyboardEvent){
  if(!active||document.querySelector('dialog[open]')||e.target instanceof HTMLInputElement)return
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();step(e.shiftKey?1:-1)}
 }
</script>
<svelte:window onkeydown={keys}/>
<div class="workshop" role="main">
 <header data-km-toolbar><button aria-label="Apps and add-ins" onclick={()=>host.open('Apps')}><i class="km-k3d" aria-hidden="true"></i> Apps</button>
 <strong>Sketch Workshop</strong>
 <button onclick={()=>host.open('Inputs')}>Inputs</button>
 <button onclick={()=>step(-1)}>Undo</button><button onclick={()=>step(1)}>Redo</button>
 <button onclick={()=>requestSave(host,()=>download('kmsketch'))}>Save</button>
 <button disabled={!p.closed} aria-pressed={showSheet} onclick={()=>showSheet=!showSheet}>Drawing sheet</button>
 <button disabled={!p.closed} onclick={()=>requestSave(host,()=>download('svg'))}>SVG</button>
 <button disabled={!p.closed} onclick={()=>requestSave(host,()=>download('json'))}>CAD recipe</button>
 <button disabled={!p.closed} onclick={()=>requestSave(host,()=>download('stl'))}>STL · mm</button></header>
 <div class="bar">
  <button onclick={()=>command({type:'clear'})}>New outline</button>
  <button onclick={()=>command({type:'sample'})}>Rectangle</button>
  <button class="primary" disabled={p.closed||p.points.length<3} onclick={()=>command({type:'close'})}>Close profile</button>
  <span>{p.closed?'Select a numbered edge to change its shape.':'Tap points counterclockwise from the lower left. Undo removes a point.'}</span>
 </div>
 {#if message}<div class="warning" role="alert">{message}</div>{/if}
 <div class="work">
  {#if image}
   <section class="paper">
    <h2>Drawing sheet <small>500 × 400 mm</small></h2>
    <div class="bar"><button onclick={()=>requestSave(host,()=>download('sheet'))}>Sheet SVG</button><button onclick={()=>requestSave(host,()=>download('dxf'))}>Sheet DXF</button>
     <button onclick={()=>showSheet=false}>Back to sketch</button></div>
    <img src={image} alt="Dimensioned local profile, enlarged vertex B and transverse section A–A"/>
    <p>Detail B follows vertex 1. Line profile is a form tolerance note only. Edit the sheet in Parameters. Overlapping copies remain separate.</p>
   </section>
  {:else}
  <section><h2>{p.plane} profile <small>{p.gridM*1000} mm grid</small></h2>
   <svg role="img" aria-label="Sketch grid" viewBox="-18 -10 436 325" onpointerdown={draw}>
    <defs><pattern id={'grid-'+host.instance} width={p.gridM*1000} height={p.gridM*1000} patternUnits="userSpaceOnUse">
     <circle r=".55" fill="#9ba5a9"/></pattern></defs>
    <rect width="400" height="300" fill={'url(#grid-'+host.instance+')'}/>
    <path d="M0 0V300H400" stroke="#788487" fill="none"/>
    {#if p.points.length}
     <path d={'M'+outline+(p.closed?'Z':'')} fill={p.closed?'#dde6e8aa':'none'} stroke="#253638" stroke-width="1.5"/>
     {#each p.points as q,i}
      <circle cx={q.x*1000} cy={300-q.y*1000} r="3" fill="#212526"/>
      <text x={q.x*1000+4} y={297-q.y*1000} font-size="11">{i+1}</text>
     {/each}
     {#if edges}<path d={'M'+current.x*1000+','+(300-current.y*1000)+'L'+after.x*1000+','+(300-after.y*1000)} stroke="#027397" stroke-dasharray="4 2" stroke-width="2"/>{/if}
    {/if}
   </svg>
   <div class="bar">
    {#each Array(edges) as _,i}<button aria-pressed={edge===i} onclick={()=>edge=i}>{i+1} → {(i+1)%p.points.length+1}</button>{/each}
   </div>
   {#if edges}
    <div class="bar">
     <button disabled={!curved} onclick={()=>command({type:'line',edge})}>Line</button>
     {#each [1,-1] as sign}
      <button onclick={()=>command({type:'curve',curve:{kind:'arc',edge,sweepRad:sign*Math.PI/3}})}>{sign>0?'Arc out':'Arc in'}</button>
     {/each}
     <button onclick={()=>command({type:'curve',curve:{kind:'cubic',edge,from:handle(1),to:handle(-1)}})}>S curve</button>
    </div>
    {#if edge+1<p.points.length}<div class="bar">
     {#each ['width','height','horizontal','vertical'] as kind}
      <button onclick={()=>constrain(kind as Rule['kind'])}>{kind}</button>
     {/each}
    </div>{/if}
   {/if}
  </section>
  <section class="preview"><h2>Mesh preview <small>{p.closed?doc.mode:'Open outline'}</small></h2>
   <canvas bind:this={canvas} width="800" height="640" aria-label="Shaded mesh preview"></canvas>
   <div class="bar"><button onclick={()=>rotation-=Math.PI/6}>Rotate left</button><button onclick={()=>rotation+=Math.PI/6}>Rotate right</button></div>
   <p>{doc.mode==='Revolve'?'Turns around the left axis of the grid.':'Copies follow the first sketch axis. Overlapping bodies remain separate.'}</p>
   <p>CAD recipe exports the solved outline as straight segments. Run the local CAD author tool to create STEP. Separate patterned bodies must have a gap.</p>
   <p>Sampled mesh · Check dimensions before fabrication.</p>
  </section>
  {/if}
  <aside><h2>Parameters</h2>
   {#each registry.fields as f (f.id)}
    <label>{f.label}
     {#if f.choices}
      <select id={host.instance+'-'+f.id} value={registry.values[f.id]} onchange={e=>{set(f.id,e.currentTarget.value);e.currentTarget.value=String(registry.values[f.id])}}>
       {#each f.choices as option}<option>{option}</option>{/each}
      </select>
     {:else if f.type==='number'}
      <Quantity name={f.label} unit={f.unit} value={Number(registry.values[f.id])} commit={node=>set(f.id,node.valueAsNumber)}>
        <input type="text" role="spinbutton" inputmode="decimal" aria-label={f.label} id={host.instance+'-'+f.id} min={f.min} max={f.max} step={f.step??'any'}/>
      </Quantity>
     {:else}
      <input id={host.instance+'-'+f.id} type="text" maxlength="100"
       value={String(registry.values[f.id])} onchange={e=>{const input=e.currentTarget;set(f.id,input.value);input.value=String(registry.values[f.id])}}/>
     {/if}
    </label>
   {/each}
   <h2>Feature history</h2>
   <p>{p.points.length} vertices · {p.curves?.length??0} {(p.curves?.length??0)===1?'curve':'curves'}</p>
   {#each p.rules as r}<p>{r.a+1} → {r.b+1} · {r.kind}</p>{/each}
   {#if p.closed}<p>{doc.mode} · {doc.mode==='Extrude'?p.features[0].depthM*1000+' mm':'360°'}</p>{/if}
  </aside>
 </div>
</div>
<style>
 .workshop{height:100dvh;overflow:auto;background:#f2f3f4;color:#222;font:14px system-ui;color-scheme:light}
 header,.bar,h2,label{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
 header,.primary,button[aria-pressed=true]{background:#18191c;color:white}
 header,.bar{padding:12px 16px}strong{margin-right:auto}button,input,select{background:transparent;color:inherit;font:inherit;border:1px solid #8887;border-radius:7px;padding:9px}
 button{cursor:pointer}button:disabled{opacity:.4;cursor:default}button:hover:enabled{border-color:currentColor;background-color:#8882}button[aria-pressed=true]:hover:enabled,.primary:hover:enabled{background-color:#252932;color:white}
 .work{display:grid;grid-template-columns:1fr 1fr 264px;gap:12px;padding:0 16px 16px}
 header{height:auto}
 section,aside{display:block;color:#222;width:auto;height:auto;overflow:visible;color-scheme:light;min-width:0;border-radius:12px;border:1px solid #dedede;background:white;padding:14px}
 h2,label{justify-content:space-between;font-size:14px;margin:0 0 12px}
 small,p,span{font:13px system-ui;letter-spacing:0;color:#525960}svg,canvas{width:100%}svg{touch-action:none;cursor:crosshair}
 canvas{position:static;height:auto;cursor:default;touch-action:auto}select{appearance:auto}input{--km-input-height:calc(1lh + 20px);cursor:text}
 .paper{grid-column:span 2}.paper img{width:100%}
 .preview{background:#e9ecee}section .bar{padding:5px 0}label :global(.km-value),label input,label select{width:105px;box-sizing:border-box}
 .warning{padding:12px;color:#792f1a;background:#ffefd7}
 @media(max-width:1000px){.work{grid-template-columns:1fr 1fr}aside{grid-column:span 2}}
 @media(max-width:690px){.work{display:flex;flex-direction:column;padding:8px}header,.bar{padding:8px}button{padding:9px}}
</style>
