<script lang="ts">
 import {onMount} from 'svelte'
 import Fields from './Fields.svelte'
 import type {Changes,Studio} from '../../sdk/studio'
 import Icon from '../../sdk/ui/Glyph.svelte'
 import Strokes from '../../sdk/ui/Strokes.svelte'
 import {buildContact,testStop,clearance,type ContactMap,strokeValues,reactionsAt,type Strokes as Targets,advance,motionParts,motionScene,solveMotion,reading,response,type MotionState,type Review,type Sweep,type TessellatedPart} from '../../sdk/assembly-motion'
 import {runStroke,contactFields,aeroFields,bind,defaults,loads,settings,scale} from './settings'
 import './style.css'
 let {studio}:{studio:Studio}=$props()
 let canvas:HTMLCanvasElement,picker:HTMLInputElement
 let parts=$state.raw<readonly TessellatedPart[]>([]),study=$state.raw<Sweep>(),review=$state.raw<Review>()
 let config=$state.raw<Changes>({}),playhead=$state.raw<MotionState>({q:0,speed:0})
 let scene=$state.raw<ReturnType<typeof motionScene>>(),job:AbortController|undefined
 let busy=$state(''),error=$state(''),name=$state(''),playing=$state(false),track=$state(false),solo=$state(false)
 let contact=$state.raw<ContactMap>(),checking=$state(false),scan:AbortController|undefined
 let impulse=$state<number>(),contactError=$state('')
 const partId=(v:unknown)=>Number(String(v).slice(5))-1
 function releaseContact(){
  scan?.abort();scan=undefined;checking=false;contact=undefined;impulse=undefined;contactError=''
  scene?.fixture()
 }
 async function checkContact(){
  if(!study||checking||adjusting)return
  stop();releaseContact()
  const task=scan=new AbortController()
  checking=true
  try{
   const a=partId(config.bodyA)
   const b=config.bodyB==='Test stop'?testStop(study,parts,a,+config.stopAt/100,+config.stopSize*.001):partId(config.bodyB)
   const map=await buildContact(study,parts,a,b,+config.bounce,task.signal)
   task.signal.throwIfAborted()
   if(clearance(map,playhead.q)<-1e-8)throw Error('Already overlapping. Choose a different part, stop or angle.')
   contact=map;scene?.fixture(map.ball)
  }catch(e){if(!task.signal.aborted)contactError=e instanceof Error?e.message:'Contact unavailable.'}
  finally{if(task===scan)checking=false}
 }
 let sampleRotor=$state(false)
 function demoPitch(){
  const strokes:Targets=[.003,-.002,.002]
  set(strokeValues(strokes))
  if(!error)void adjust(strokes)
 }
 let adjusting=$state(false),problem=$state('')
 const contactBlocked=$derived(!!contact||checking)
 async function adjust(strokes:Targets){
  if(!study||!job||adjusting)return
  if(contactBlocked){problem='Clear contact before changing the actuator path.';return}
  const task=job
  adjusting=true;problem=''
  try{
   const result=await runStroke(study,strokes,task.signal,config,()=>({load:load!,state:playhead,held:!playing}),s=>{
    study=s
    if(s.progress)scene?.draw(s,playhead.q)
    else style()
   })
   if(!task.signal.aborted)problem=result.problem
  }catch(e){
   if(!task.signal.aborted)problem=(e instanceof Error?e.message:'Cannot solve.')+' Previous pose retained.'
  }finally{if(job===task)adjusting=false}
 }
 let serial=0,raf=0,last=0,debt=0,visible=true
 const load=$derived(study?{...loads(config,study),contact}:undefined)
 const report=$derived(study&&load?response(study,playhead,load):undefined)
 const pairFields=$derived(study?contactFields(study,parts.length):[])
 const label=(id:number)=>(id+1)+' · '+parts[id].name
 const id=(field:string)=>studio.instance+'-'+field
 const number=(n:number)=>Number(n.toPrecision(4))
 const signed=(n:number)=>Math.abs(n)<.05?'0.0°':(n>0?'+':'')+n.toFixed(1)+'°'
 function stop(){cancelAnimationFrame(raf);playing=false}
 function fail(e:unknown){stop();error=e instanceof Error?e.message:'Unable to open the study.'}
 function seek(q=0){stop();impulse=undefined;playhead={q,speed:0};if(study)scene?.draw(study,q)}
 function style(){
  if(!study||!scene)return
  scene.style(study,track,solo);scene.draw(study,playhead.q)
 }
 function integrate(s:Sweep,forces:NonNullable<typeof load>){
  while(debt>=1/240){
   const next=advance(s,playhead,forces)
   playhead=next;debt-=1/240
   if(next.impulse!==undefined)impulse=next.impulse
   if(next.stopped){
    stop()
    error=next.stalled?'Shaft stalled. Check drive torque and bearing friction.':next.impulse!==undefined?'Contact stopped the drive. Reverse torque or clear contact.':'End of the solved range. Reset or reverse the drive.'
    break
   }
  }
 }
 function tick(now:number){
  if(!playing||!study||!visible)return
  debt+=Math.min(.1,Math.max(0,(now-last)/1000));last=now
  try{
   if(!load)return
   integrate(study,load)
   scene?.draw(study,playhead.q)
   if(playing)raf=requestAnimationFrame(tick)
  }catch(e){fail(e)}
 }
 function play(){
  if(playing)return stop()
  if(checking)return
  error='';last=performance.now();debt=0;playing=true;raf=requestAnimationFrame(tick)
 }
 function set(c:Changes){
  try{const inputs=studio.inputs!;inputs.apply(inputs.propose(c));error=''}
  catch(e){fail(e)}
 }
 function change(next:Changes){
  const old=config
  if((checking||contact)&&pairFields.some(f=>old[f.id]!==next[f.id])){stop();releaseContact()}
  config=next
  if(next.plan!==old.plan){void prepare(review!.names.indexOf(String(next.plan)));return}
  if(study&&next.position!==old.position)seek(+next.position/scale(study))
 }
 function clear(){
  stop();releaseContact();job?.abort();busy='';job=undefined;study=undefined;review=undefined
  parts=[];name='';scene?.dispose();scene=undefined;error=''
  studio.bind({document:'motion-empty',revision:()=>0,fields:()=>[],read:()=>'',locate(){},commit(){},undo(){},redo(){}})
  studio.changed()
 }
 function register(index:number){
  if(!review?.names.length)return
  config={plan:review.names[index],position:0,...(study?defaults(study,parts):{})}
  bind(studio,'motion-'+serial+'-'+index,review,study,config,change,parts.length)
 }
 async function prepare(index:number){
  stop();releaseContact();job?.abort();study=undefined;problem='';adjusting=false
  const task=job=new AbortController()
  busy='Matching joint axes and solving constraints…';error=''
  try{
   const result=await solveMotion(parts,index,task.signal,r=>{if(!task.signal.aborted)review=r})
   task.signal.throwIfAborted()
   study=result;track=false;solo=false;register(index);seek();style()
  }catch(e){if(!task.signal.aborted){register(index);fail(e)}}
  finally{if(job===task)busy=''}
 }
 async function open(file?:File,rotor=false){
  clear();serial++;sampleRotor=rotor
  const task=job=new AbortController()
  name=rotor?'Kestrel.step':file?.name??'Four-bar.step';busy='Reading solids and calculating mass properties…'
  try{
   if(rotor){
    const res=await fetch(new URL('step/kestrel.step',document.baseURI),{signal:task.signal})
    if(!res.ok)throw Error('Rotor example unavailable.')
    file=new File([await res.blob()],name)
   }
   const p=await motionParts(file,task.signal)
   task.signal.throwIfAborted()
   parts=p;scene=motionScene(canvas,parts)
   await prepare(0)
  }catch(e){if(!task.signal.aborted)fail(e)}
  finally{if(job===task)busy=''}
 }
 function pick(){
  const f=picker.files?.[0];picker.value='';if(f)void open(f)
 }
 export function releaseScene(){stop();scan?.abort();job?.abort();scene?.dispose();scene=undefined}
 onMount(()=>{
  if(new URLSearchParams(location.search).get('sample')==='rotor')void open(undefined,true)
  studio.visible(active=>{visible=active;if(!active)stop()})
 })
</script>
<div class="motion-lab">
 <div class="ml-bar" data-km-toolbar>
  <button onclick={()=>studio.open('Apps')} aria-label="Apps and add-ins"><i class="km-k3d" aria-hidden="true"></i></button>
  <strong>Motion Lab</strong><span class="ml-file">{name}</span>
  {#if busy}<button onclick={clear}>Cancel</button>{:else}
   <button disabled={!study} aria-label="Inputs" onclick={()=>studio.open('Inputs')}><Icon name="Inputs"/></button>
   <button class="ml-primary" onclick={()=>picker.click()}><Icon name="folder"/>Open STEP</button>
  {/if}
  <input hidden type="file" accept=".step,.stp" bind:this={picker} onchange={pick}/>
 </div>
 <div class={['ml-layout',{'ml-blank':!parts.length}]}>
  <div class="ml-stage">
   <canvas bind:this={canvas} aria-label="Orbit the assembly by dragging. Pinch to zoom."></canvas>
   {#if busy}
    <div class="ml-start" role="status"><div class="ml-spin"></div><strong>{busy}</strong><span>Large assemblies can take a few minutes. Keep this tab open.</span></div>
   {:else if !parts.length}
    <div class="ml-start">
     <svg viewBox="0 0 280 162" width="240" aria-hidden="true">
      <g stroke-linecap="round" fill="none"><path d="M36 131H240" stroke="#52657d" stroke-width="23"/><path d="M36 131L69 43" stroke="#50ddbd" stroke-width="23"/><path d="M69 43L206 66" stroke="#90b8eb" stroke-width="20"/><path d="M206 66L240 131" stroke="#fbba68" stroke-width="23"/>
       <path d="M36 131A94 94 0 0 1 130 131" stroke="#8399b4" stroke-dasharray="3 6"/></g>
      {#each [[36,131],[69,43],[206,66],[240,131]] as p}<circle cx={p[0]} cy={p[1]} r="7" fill="#101d2c" stroke="#e7f3ff" stroke-width="3"/>{/each}
     </svg>
     <h1>Explore assembly motion</h1>
     <span>Choose Open STEP or try a sample to find joints and test loads. Your file stays in this browser.</span>
     <div><button class="ml-primary" onclick={()=>open(undefined,true)}>Try rotor</button> <button onclick={()=>open()}>Try four-bar</button></div>
     <small>Rotor example · Four pitch links and three actuators<br/><a href="step/kestrel.step" download="Kestrel.step">Download rotor STEP</a></small>
     <small>STEP / STP · Up to 25 MiB and 256 parts</small>
     {#if error}<p role="alert">{error}</p>{/if}
    </div>
   {:else if study}
    <div class="ml-tools">
     <button class={{on:track}} aria-pressed={track} onclick={()=>{track=!track;style()}}>Follow driver</button>
     <button class={{on:solo}} aria-pressed={solo} onclick={()=>{solo=!solo;style()}}>Moving only</button>
     <button onclick={()=>scene?.home()}>Fit</button>
    </div>
    <div class="ml-foot">
     <div class="ml-key">{#if report?.stalled}<strong>Held by bearing friction</strong>{:else}<span>● Driver</span><span>● Follower</span><span>● Rod</span><span>● Held</span>{/if}</div>
     <div class="ml-play">
      <button class="ml-primary" disabled={checking} onclick={play}>{playing?'Pause':'Run'}</button>
      <button aria-label="Reset position" onclick={()=>{seek();set({position:0})}}><Icon name="undo"/></button>
      <input id={id('position')} type="range" aria-label="Drive position" min={study.low*scale(study)} max={study.high*scale(study)} step="any"
       value={playhead.q*scale(study)} oninput={e=>study&&seek(+e.currentTarget.value/scale(study))} onchange={e=>set({position:+e.currentTarget.value})}/>
      <b>{(playhead.q*scale(study)).toFixed(1)}{study.slide?' mm':'°'}</b>
     </div>
    </div>
   {/if}
  </div>
  {#if parts.length}
   <div class="ml-panel">
    <div class="ml-title"><strong>{parts.length} parts</strong><small>{scene?.software?'CPU preview':'Inferred motion'}</small></div>
    {#if error}<p role="alert">{error}</p>{/if}
    {#if review}
     <small>{review.pins} pin candidates · {review.balls} spherical pairs</small>
     <label>Motion study<select id={id('plan')} disabled={!!busy} value={config.plan} onchange={e=>set({plan:e.currentTarget.value})}>
      {#each review.names as choice}<option>{choice}</option>{/each}
     </select></label>
    {/if}
    {#if study&&report}
     {#if sampleRotor&&study.controls}
      <div class="ml-demo">
       <small>Example settings · Press Run, then try a tilt change. Zero restores the initial strokes.</small>
       <button disabled={adjusting||checking||!!contact} onclick={demoPitch}>Try +3 / −2 / +2 mm</button>
      </div>
     {/if}
     <p>Driver <b>{label(study.driver)}</b><br/>Reference <b>{label(study.anchored)}</b></p>
     <div class="ml-grid"><div>Moving<b>{study.members.length} / {parts.length}</b></div><div>Speed<b>{number(playhead.speed*(study.slide?1000:30/Math.PI))} {study.slide?'mm/s':'rpm'}</b></div></div>
     {#if study.followers.length}
      <h3>{study.controls?'Grip pitch changes':'Follower angles'}</h3>
      {#each study.followers as f,i}
       <div class="ml-title"><span>{label(f)}</span><b>{signed(reading(study,playhead.q,8+i)*180/Math.PI)}</b></div>
      {/each}
      <small>{study.controls?'Signs show local pitch change, independent of shaft direction.':'Change from imported pose'}</small>
     {/if}
     {#if study.controls}
      <Strokes controls={study.controls} {config} prefix={studio.instance} {set} busy={adjusting} {problem} progress={study.progress?.u} forces={reactionsAt(study,playhead,load!,!playing)} solve={adjust}/>
     {/if}
     {#if study.geometry}
      <details class="ml-physics">
       <summary>Blade aerodynamics · {report.aero?'On':'Off'}</summary>
       <div class="ml-fields"><Fields fields={aeroFields} {config} {label} {set} {id}/></div>
       {#if report.aero}
        <div class="ml-grid">
         <div>Axial thrust<b>{number(report.aero.thrust)} N</b></div>
         <div>Air torque<b>{number(report.aero.torque)} N·m</b></div>
        </div>
        {#if report.aero.limited}<p>Lift coefficient capped. Large pitch angles reduce accuracy.</p>{/if}
       {/if}
       <small>Example blades on {study.followers.length} grips. Pitch follows each grip. Inflow is a fraction of tip speed. Set extra air drag to zero to avoid counting it twice.</small>
      </details>
     {/if}
     <details class="ml-physics">
      <summary>Dynamic contact · {contact?'Armed':'Off'}</summary>
      <div class="ml-fields"><Fields fields={pairFields} {config} {label} {set} {id}/></div>
      <div class="ml-tools-row">
       {#if checking||contact}
        <button onclick={()=>{stop();releaseContact();problem='';error=''}}>{checking?'Cancel scan':'Clear contact'}</button>
       {:else}
        <button disabled={adjusting} onclick={checkContact}>Arm contact</button>
       {/if}
       {#if checking}Checking path…{/if}
      </div>
      {#if contact}
       <div class="ml-grid">
        <div>Gap<b>{number(1000*clearance(contact,playhead.q))} mm</b></div>
        <div>Last impulse<b>{impulse===undefined?'—':number(impulse)+' N·s'}</b></div>
       </div>
      {/if}
      {#if contactError}<p role="alert">{contactError}</p>{/if}
      <small>One convex pair at fixed strokes. A red test stop sits on the chosen part’s mass-centre path. Restitution 0 stops on impact. Pose sampling can miss thin contacts.</small>
     </details>
     <h3>Drive and gravity</h3>
     <div class="ml-tools-row">
      <button disabled={adjusting||checking} onclick={()=>studio.inputs?.undo()}><Icon name="undo" size={16}/>Undo</button>
      <button disabled={adjusting||checking} onclick={()=>studio.inputs?.redo()}><Icon name="redo" size={16}/>Redo</button>
     </div>
     <div class="ml-fields">
      <Fields fields={settings(study)} {config} {label} {set} {id}/>
      <button onclick={()=>set({drive:0,fx:0,fy:0,fz:0})}>Coast</button>
     </div>
     <small>Load on {label(Number(String(config.target).slice(5))-1)}. Force uses world axes. Offsets from the mass centre rotate with the part. Gravity uses 9.80665 m/s².</small>
     <p>Moving mass <b>{number(study.volume*Number(config.density))} kg</b><br/>Applied {study.slide?'force':'torque'} <b>{number(report.applied)} {study.slide?'N':'N·m'}</b><br/>Gravity {study.slide?'force':'torque'} <b>{number(report.gravity)} {study.slide?'N':'N·m'}</b></p>
     {#if !study.slide}
      <p>Resisting torque <b>{number(report.loss)} N·m</b></p>
      <small>Bearing friction holds the shaft at rest up to its torque limit. Friction and drag default to zero.</small>
     {/if}
     <h3>Motion checks</h3>
     <p>{study.cycle?'Full turn':'Limited travel'} · {study.values.length/study.cols} poses<br/>Peak closure error {study.residual<1e-6?'below 0.001 mm':number(study.residual*1000)+' mm'}</p>
     <h3>Assumptions</h3>
     {#each study.notes as note}<p>{note}</p>{/each}
     <p>One independent drive. Density and drive settings are examples. Confirm mounts and joints before relying on results. Contact uses sampled convex envelopes. Blade loads assume axial flow. No deformation model.</p>
    {/if}
    {#if review}<details><summary>Joint candidates</summary>
     {#each review.pairs as j}<p>{j.kind==='ball'?'Sphere':'Pin'} · R {number(j.mm)} mm<br/>{label(j.a)} ↔ {label(j.b)}</p>{/each}
    </details>{/if}
   </div>
  {/if}
 </div>
</div>
