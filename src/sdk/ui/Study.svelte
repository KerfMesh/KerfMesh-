<script lang="ts">
 import Quantity from './Quantity.svelte'
 import Icon from './Glyph.svelte'
 import {onMount,untrack,tick,type Snippet} from 'svelte'
 import {requestSave,type Studio,type Changes} from '../studio'
 import {DocumentService} from '../documents'
 import {studyAdapter,registry,saveStudy,tableCSV,type StudyDoc,type StudySpec} from '../studies'
 import {readSpace} from '../room-exchange'
 let {studio,spec,data,children,initialSection,help,sidebar}:{
  sidebar?:Snippet<[StudyDoc,(c:Changes)=>void,unknown]>
  help?:Snippet<[StudyDoc,(choice:string,section?:string,exports?:boolean)=>boolean,boolean]>
  initialSection?:string;studio:Studio;spec:StudySpec;data:StudyDoc;children:Snippet<[StudyDoc,(c:Changes)=>void,number,boolean,unknown]>}=$props()
 const host=untrack(()=>studio),config=untrack(()=>spec)
 const model=studyAdapter(config),service=new DocumentService().register(model)
 const owner=service.create(untrack(()=>data)),view=owner.attach(true)
 let snap=$state.raw(view.snapshot()),message=$state(''),tab=$state(untrack(()=>initialSection)??config.sections[0].name)
 const doc=$derived(snap.value),report=$derived(config.calculate(doc)),file=$derived(saveStudy(config,doc))
 let saved=saveStudy(config,view.snapshot().value),active=true,loading=0
 let shown=$state(true),expanded=$state(untrack(()=>!!initialSection)),tools=$state(false)
 let workspace:HTMLDivElement
 // Use the same undoable mode selection as the rail. Merely showing help never calls this.
 function reveal(choice:string,section?:string,exports=false){
  if(!mode?.choices?.includes(choice))return false
  if(doc.values[mode.id]!==choice)set({[mode.id]:choice})
  if(doc.values[mode.id]!==choice)return false
  tools=exports
  expanded=!!section
  tab=section??groups[0].name
  void tick().then(()=>{
   if(!active)return
   const selector=exports?'.extras button:last-child':section?'.tabs button[aria-pressed=true]':'.numbers'
   const target=workspace?.querySelector<HTMLElement>(selector)
   target?.focus({preventScroll:true})
   target?.scrollIntoView({block:section?'start':'nearest'})
  })
  return true
 }
 let picker=$state<HTMLInputElement>()!
 const name=config.manifest.name
 const mode=config.sections.flatMap(s=>s.fields).find(f=>f.id===config.modeField)
 const groups=$derived(config.sections.map(s=>({...s,fields:s.fields.filter(f=>
  f.id!==config.modeField&&(config.visible?.(f.id,doc.values)??true))})).filter(s=>s.fields.length))
 const current=$derived(groups.find(s=>s.name===tab)??groups[0])
 function perform(action:()=>void){
  try{message='';action()}catch(e){message=(e as Error).message}
 }
 function set(changes:Changes){perform(()=>host.inputs!.apply(host.inputs!.propose(changes)))}
 function select(id:string,choice:string){
  set(config.select?.(id,choice,doc.values)??{[id]:choice})
 }
 function step(dir:-1|1){perform(()=>view.step(snap.revision,dir))}
 function download(ext:string,text:string){
  const a=document.createElement('a')
  a.download=name+'.'+ext
  a.href=URL.createObjectURL(new Blob([text],{type:ext==='csv'?'text/csv':'application/json'}))
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 }
 async function load(){
  const f=picker.files?.[0]
  if(!f)return
  picker.value=''
  const rev=snap.revision,token=++loading
  if(f.size>20000){message='Room file exceeds 20 KB.';return}
  try{
   const room=readSpace(await f.text())
   if(token!==loading||!active)return
   perform(()=>view.commit(rev,[{room}]))
  }catch{if(active&&token===loading)message='Choose a valid .kmspace room snapshot.'}
 }
 function locate(id:string){
  const section=config.sections.find(s=>s.fields.some(f=>f.id===id))
  if(section){tab=section.name;expanded=true}
  void tick().then(()=>document.getElementById(host.instance+'-'+id)?.focus())
 }
 onMount(()=>{
  host.dirty(()=>saved!==file)
  host.visible(v=>{active=shown=v;loading++})
  host.recovery?.bind(doc.id,()=>file)
  host.bind({document:doc.id,fields:()=>registry(config,doc.id),read:id=>doc.values[id],
   revision:()=>snap.revision,locate,undo:()=>step(-1),redo:()=>step(1),
   summary:changes=>{
    const before=config.calculate(doc),after=config.calculate({...doc,values:{...doc.values,...changes}})
    if(Object.keys(changes).length)config.review?.(doc,after)
    const previous=new Map(before.summary)
    const rows:[string,string][]=after.summary.map(([label,value])=>[label,previous.has(label)?previous.get(label)+' → '+value:value])
    for(const message of after.warnings)rows.push(['Check',message])
    return rows
   },
   validate:changes=>{const copy=structuredClone(doc);model.apply(copy,{changes});model.validate(copy)},
   commit:changes=>view.commit(snap.revision,[{changes}])})
  view.subscribe(()=>{snap=view.snapshot();host.recovery?.changed();host.changed()})
  return ()=>{active=false;loading++;view.release();owner.close();service.unregister()}
 })
 function edit(id:string,node:HTMLInputElement){
  set({[id]:node.valueAsNumber})
  node.value=String(doc.values[id])
 }
</script>
<div bind:this={workspace} class={["study",{modes:!!mode}]}>
 <header data-km-toolbar>
  <button aria-label="Apps and add-ins" onclick={()=>host.open('Apps')}><i class="km-k3d" aria-hidden="true"></i><span class="appsLabel">Apps</span></button>
  {#if help}<div class="guided"><strong>{name}</strong>{@render help(doc,reveal,shown)}</div>{:else}<strong>{name}</strong>{/if}
  <div class="studyActions">
  <button class="action" onclick={()=>host.open('Inputs')}><Icon name="Inputs" size={16}/>Inputs</button>
  <button class="action" onclick={()=>step(-1)}><Icon name="undo" size={16}/>Undo</button><button class="action" onclick={()=>step(1)}><Icon name="redo" size={16}/>Redo</button>
  <button class="action" onclick={()=>requestSave(host,()=>{download(config.manifest.project!.extension,file);saved=file;host.changed()})}><Icon name="save" size={16}/>Save</button>
  </div>
 </header>
 <div class="rail">
  {#if mode?.choices}
   {#each mode.choices as choice}
    <button aria-pressed={doc.values[mode.id]===choice} onclick={()=>{set({[mode.id]:choice});tab=groups[0].name;tools=false}}>{choice}</button>
   {/each}
   <button class="mobile" aria-expanded={tools} onclick={()=>tools=!tools}>{tools?'Close tools':'Tools'}</button>
  {/if}
  <div class={["extras",{tools}]}>
  {#if !mode||doc.values[mode.id]===config.defaults[mode.id]}
  {#each Object.entries(config.presets) as [title,c]}<button onclick={()=>set(c)}>{title}</button>{/each}
  {#if config.importRoom}
   <input hidden type="file" accept=".kmspace" bind:this={picker} onchange={load}/>
   <button onclick={()=>picker.click()}><Icon name="folder" size={16}/>Import room</button>
   {#if doc.room}<span>Room {doc.room.id.slice(0,8)} · revision {doc.room.revision}</span>
    <button onclick={()=>perform(()=>view.commit(snap.revision,[{room:null}]))}>Detach room</button>{/if}
  {/if}
  {/if}
  <span class="spacer"></span>
  <button onclick={()=>download('csv',tableCSV(report.rows))}><Icon name="download" size={16}/>Export CSV</button>
  <button onclick={()=>download('json',JSON.stringify({version:config.manifest.version,revision:snap.revision,model:doc,report},null,2))}><Icon name="download" size={16}/>Export report</button>
  </div>
 </div>
 {#if message}<div class="notice" role="alert">{message}</div>{/if}
 <div class="desk">
  <div class="results">
   <div class="numbers" aria-live="polite">{#each report.summary as [label,value]}<div><small>{label}</small><b>{value}</b></div>{/each}</div>
   {#each report.warnings as warning}<p class="notice">{warning}</p>{/each}
   {@render children(doc,set,snap.revision,shown,report.details)}
   <div class="sheet">
    <table><thead><tr>{#each report.rows[0] as title}<th>{title}</th>{/each}</tr></thead>
     <tbody>{#each report.rows.slice(1) as row}<tr>{#each row as n}<td>{typeof n==='number'?+n.toFixed(3):n}</td>{/each}</tr>{/each}</tbody>
    </table>
   </div>
  </div>
  <div class="sidebar">
  <div class={["controls",{expanded}]} role="region" aria-label="Parameters">
   {#if mode}
    <button class="mobile edit" aria-expanded={expanded} onclick={()=>expanded=!expanded}>
     <Icon name="Inputs" size={16}/>{expanded?'Hide settings':'Edit dimensions & rates'}<span>{current.name} {expanded?'−':'+'}</span>
    </button>
   {/if}
   <div class="controlBody">
   <div class="tabs" role="group" aria-label="Parameter groups">{#each groups as s}<button aria-pressed={current.name===s.name} onclick={()=>tab=s.name}>{s.name}</button>{/each}</div>
   {#each current.fields as f (f.id)}
    <div class="parameter"><label for={host.instance+'-'+f.id}>{f.label}</label>
     {#if f.type==='text'}
      <input class="source" id={host.instance+'-'+f.id} maxlength="160" type="text" value={String(doc.values[f.id])} onchange={e=>{set({[f.id]:e.currentTarget.value});e.currentTarget.value=String(doc.values[f.id])}}/>
     {:else if f.choices}
      <select id={host.instance+'-'+f.id} value={doc.values[f.id]} onchange={e=>{select(f.id,e.currentTarget.value);e.currentTarget.value=String(doc.values[f.id])}}>
       {#each f.choices as option}<option>{option}</option>{/each}
      </select>
     {:else}
      <Quantity name={f.label} unit={f.unit} value={Number(doc.values[f.id])} commit={node=>edit(f.id,node)}>
       <input id={host.instance+'-'+f.id} type="text" role="spinbutton" inputmode={f.step===1?'numeric':'decimal'} aria-label={f.label+(f.unit?' ('+f.unit+')':'')} min={f.min} max={f.max} step={f.step??'any'}/>
      </Quantity>
     {/if}
    </div>
   {/each}
   <p>Changes apply on Enter or when you leave a field. Use Inputs to review several edits together.</p>
   </div>
  </div>
  {@render sidebar?.(doc,set,report.details)}
  </div>
 </div>
</div>
<style>
 .study header .guided{display:flex;align-items:center;justify-content:center;gap:6px;margin-right:auto}
 .study header .guided strong{margin:0}
 @media(max-width:540px){.study header .guided{grid-column:2/4;margin:0;white-space:nowrap}}
 .study:has(:global([data-guide-paused])) header{position:sticky;top:0;z-index:40}
 .study:has(:global([data-guide-paused])){scroll-padding-top:72px}
 @media(max-width:380px){.study header .guided strong{font-size:13px}}
 .study{height:100dvh;overflow:auto;background:#f0f1f2;color:#1c2024;color-scheme:light;font:14px system-ui}
 header,.rail,.tabs,.numbers,.parameter{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
 header{height:auto;min-height:58px}strong{font:600 17px system-ui;letter-spacing:-.4px}small{font:12px system-ui;letter-spacing:0}
 select{appearance:auto;width:auto}input{cursor:text}
 header,.rail{padding:10px 18px;background:white;border-bottom:1px solid #dedfe2}
 header,button[aria-pressed=true]{background:#191b1e;color:white}
 strong,.spacer{margin-right:auto}
 button,input,select{padding:8px 10px;border-radius:7px;border:1px solid #858a9066;color:inherit;background:transparent;font:inherit}
 button{cursor:pointer;min-height:36px}button:hover:enabled{border-color:currentColor;background-color:#8882}button[aria-pressed=true]:hover:enabled{background:#31353b}
 .desk{display:grid;grid-template-columns:minmax(0,1fr) 315px;gap:14px;max-width:1500px;margin:auto;padding:16px}
 .results,.sidebar{min-width:0;display:grid;grid-template-columns:100%;gap:12px;align-content:start}
 .numbers,.controls,.sheet{background:white;border:1px solid #dfe1e4;border-radius:12px;padding:14px}
 .controls{align-self:start}
 .parameter{font-size:13px;justify-content:space-between;flex-wrap:nowrap;margin:16px 0}
 .tabs{padding-bottom:14px;border-bottom:1px solid #ddd}
 .numbers{justify-content:space-around;gap:12px}
 b{display:block;font-size:21px;font-weight:600;font-variant-numeric:tabular-nums}
 input.source{max-width:165px;min-width:0}
 input{max-width:100px;box-sizing:border-box}
 .parameter :global(.km-value){flex:0 0 146px}
 .parameter label{min-width:0;overflow-wrap:anywhere}
 .parameter input[role=spinbutton]{max-width:none;font-size:16px}small,p{color:#555d66}
 p{line-height:1.5;margin:5px 0}
 .notice{background:#fff0d7;color:#723e0b;padding:10px;margin:0}
 .sheet{overflow:auto;max-height:340px}
 table{width:100%;border-collapse:collapse;font-size:13px;text-align:left;white-space:nowrap}
 td,th{border-bottom:1px solid #eee;padding:8px}
 @media(max-width:800px){.desk{grid-template-columns:100%;padding:8px}.controls{grid-row:2}.numbers{justify-content:space-between}b{font-size:17px}.results,.sidebar{display:contents}.sheet{order:2}.numbers{grid-row:1}.notice{grid-row:auto}button,input,select{min-height:44px}header,.rail{padding:8px}}
 .extras,.controlBody,.studyActions{display:contents}.mobile{display:none}
 @media(max-width:800px){
  .modes .mobile{display:flex;align-items:center;justify-content:center}
  .modes header{gap:4px;padding:5px 8px}
  .modes strong{font-size:15px}.modes button{padding:7px 8px;font-size:13px}
  .modes .rail{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:7px 8px}
  .modes .rail button{padding:5px 2px;justify-content:center}
  .modes .extras,.modes .controls:not(.expanded) .controlBody{display:none}
  .modes .extras.tools{display:flex;flex-wrap:wrap;gap:5px;grid-column:1/-1;padding-top:6px;border-top:1px solid #dde2e3}
  .modes .extras.tools button{padding:5px 9px}
  .modes .desk{gap:8px}.modes .controls{padding:0;min-width:0}
  .modes .mobile.edit{width:100%;justify-content:space-between;padding:8px 12px;font-weight:600;border:none}
  .modes .edit span{margin-left:auto;color:#325c60;font-weight:500}
  .modes .controlBody{display:block;padding:6px 12px 10px}
  .modes .numbers{padding:10px 12px;gap:7px 12px;justify-content:flex-start}
  .modes .numbers div{flex:1 1 25%;min-width:0;overflow-wrap:anywhere}
  .modes b{font-size:15px}.modes .numbers small{font-size:11px}
  .modes .tabs{gap:4px;padding-bottom:9px}.modes .parameter{margin:9px 0}
  .modes input,.modes select{font-size:16px;max-width:56%}.modes input[role=spinbutton]{max-width:none}
 }
 @media(max-width:540px){
  .modes .appsLabel{display:none}
  .modes header{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
  .modes header strong{grid-column:2/4;text-align:center;margin:0}
  .modes header button{justify-content:center}
  .modes header :global(.kmProfile){grid-column:4;grid-row:1}
 }
 @media(max-width:374px){
  .modes .rail button{font-size:12px}.modes .numbers{gap:8px}.modes b{font-size:14px}
 }
 @media(max-width:800px){
  .modes:has(:global([data-km-compact])) .rail{display:flex;flex-wrap:nowrap;overflow:auto}
  .modes:has(:global([data-km-compact])) .rail button{white-space:nowrap;padding:6px 10px}
  .modes:has(:global([data-km-compact])) .rail .tools{flex-wrap:nowrap}
  .modes:has(:global([data-km-compact])) .desk{gap:8px}
  .modes:has(:global([data-km-compact])) .controls{grid-row:auto}
  .modes:has(:global([data-km-compact])) .numbers{display:grid;grid-template-columns:1fr .7fr .9fr 1.25fr;padding:7px 10px;gap:5px}
  .modes:has(:global([data-km-compact])) .numbers b{font-size:13px}
 }
 /* Keep actions distinct from mode selection without outlining every button. */
 .study header button,.study .rail>button{display:inline-flex;align-items:center;gap:6px;border:0;font-size:13px;font-weight:550}
 .study header strong{display:block}
 .study header .action:last-of-type{background:#fafafa;color:#17181a;font-weight:650}
 .study header .action:last-of-type:hover{background:#e4e6e9}
 .study .rail>button:not([aria-pressed=true]){color:#505761}
 .study .rail>button.mobile{display:none}
 @media(max-width:800px){
  .modes .rail>button.mobile{display:inline-flex;background:#f1f3f5}
  .modes .rail{grid-template-columns:repeat(12,minmax(0,1fr));gap:4px}
  .modes .rail>button{grid-column:span 3;font-size:clamp(11px,3.25vw,13px)}
  .modes .rail>button:nth-child(-n+3){grid-column:span 4}
  .modes header button{font-size:13px}
  .modes header{padding-block:6px}
 }
 @media(min-width:801px){
  .study .extras{display:flex;flex:1 0 100%;gap:6px;align-items:center;flex-wrap:wrap}
  .study .extras button{display:inline-flex;align-items:center;gap:5px;font:520 12px system-ui;border:none;background:#f3f4f6}
  .study .extras button:hover:enabled{background:#e1e5ea}
  .study header :global(.kmProfile){margin-left:8px}
 }
 @media screen and (max-width:800px){
  .study.modes{height:calc(100dvh - 56px - env(safe-area-inset-bottom))}
  .modes .studyActions{
   position:fixed;inset:auto 0 0;z-index:70;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));
   background:white;color:#202329;border-top:1px solid #dee1e6;padding:5px 59px calc(6px + env(safe-area-inset-bottom)) 4px
  }
  .modes header .studyActions .action{display:flex;flex-direction:column;justify-content:center;gap:2px;
   font-size:11px;line-height:1.15;padding:2px 0;background:white;color:#272c32}
  .modes header .studyActions .action:hover:enabled{background:#eef0f3;color:#17181a}
 }
</style>
