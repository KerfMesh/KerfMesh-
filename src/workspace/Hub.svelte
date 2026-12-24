<script lang="ts">
  import './hub-theme.css'
  import {hosted} from './access'
  import {untrack} from 'svelte'
  import {catalogWindow,pageSize} from './catalog-page'
  import CatalogPager from './CatalogPager.svelte'
  import {hierarchy as branches} from '../sdk/input-groups'
  import {trackPlacement} from '../sdk/drag'
  import type { Suite } from './suite.svelte'
  import { Inputs as InputRegistry,type Panel,type Proposal,type Value,type Provider,type Definition } from '../sdk/studio'
  let {suite}:{suite:Suite}=$props()
  let modal:HTMLDialogElement,finder:HTMLInputElement
  let dock=$state(false),wide=$state(false),pane=$state('')
  const docked=$derived(dock&&wide&&!!suite.page)
  const extension=$derived.by(()=>{void suite.version;return ctx?.contributions?.list()})
  function mountPanel(node:HTMLElement){return ctx!.contributions!.mount(pane,node)}
  $effect(()=>{
    const media=matchMedia('(min-width: 1100px)')
    const sync=()=>wide=media.matches
    sync();media.addEventListener('change',sync)
    return ()=>media.removeEventListener('change',sync)
  })
  $effect(()=>{
    const el=modal.parentElement!
    el.classList.toggle('withDock',docked)
    if(modal.open)modal.close()
    if(suite.page){
      if(docked)modal.show()
      else modal.showModal()
      finder.focus()
    }
    return ()=>el.classList.remove('withDock')
  })
  let category=$state(''),grid=$state(false),limit=$state(pageSize)
  function downloadSchema(){
    if(!inputs)return
    const url=URL.createObjectURL(new Blob([JSON.stringify(inputs.describe(),null,2)],{type:'application/json'}))
    const link=document.createElement('a')
    link.href=url;link.download='KerfMesh-inputs.json';link.click()
    setTimeout(()=>URL.revokeObjectURL(url),5000)
  }
  function shortcut(e:KeyboardEvent){
    if(docked&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return}
    if(e.defaultPrevented||e.isComposing||e.repeat||!(e.ctrlKey||e.metaKey)||!e.shiftKey||e.altKey||
      document.querySelector('dialog[open]')||e.target instanceof HTMLInputElement)return
    const page=({k:'Apps',i:'Inputs',l:'Library'} as Record<string,Panel>)[e.key.toLowerCase()]
    if(page){e.preventDefault();suite.open(page)}
  }
  let query=$state(''),filter=$state(''),error=$state(''),loading=$state(''),retry=$state(0)
  let draft=$state<Proposal>(),projectFile=$state<HTMLInputElement>()
  let favorites=$state<string[]>([]),searchRev=0
  const search=new InputRegistry('workspace.filters',{document:'launcher',revision:()=>searchRev,
    fields:()=>[{id:'query',type:'text',unit:'',label:'Search workspace',target:'panel',path:['Workspace','Search']}],
    read:()=>query,commit:v=>{query=String(v.query);limit=pageSize;configuring=undefined;searchRev++},undo(){},redo(){},locate(){}},()=>true)
  search.history(false)
  const pages:Panel[]=['Apps','Inputs','Library']
  const sessions=$derived.by(()=>{void suite.version;return [...suite.sessions]})
  const ctx=$derived.by(()=>{void suite.version;return suite.sessions.get(suite.active)?.studio})
  const inputs=$derived.by(()=>{void suite.version;return ctx?.inputs})
  const rows=$derived.by(()=>{void suite.version;return suite.page==='Inputs'?inputs?.view(filter,query)??[]:[]})
  const review=$derived.by(()=>{
    void suite.version
    if(!inputs||!draft)return
    try{return {changes:inputs.preview(draft)}}catch(e){return {error:(e as Error).message}}
  })
  const groups=$derived(branches(rows))
  type Branch=typeof groups
  $effect(()=>{
    void retry
    if(suite.page!=='Library'||!ctx)return
    const ctl=new AbortController()
    loading='Checking providers…'
    // Isolate saved preset registration from reactive refresh dependencies.
    untrack(()=>ctx!.catalog.refresh(ctl.signal)).then(()=>{if(!ctl.signal.aborted){loading='';suite.version++}},
      ()=>{if(!ctl.signal.aborted)loading='Refresh failed. Showing local results.'})
    return ()=>ctl.abort()
  })
  function navigate(e:KeyboardEvent){
    if(!(e.target instanceof HTMLElement)||e.target.tagName!=='SUMMARY')return
    const node=e.target.parentElement as HTMLDetailsElement
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      node.open=e.key==='ArrowRight';e.preventDefault();return
    }
    if(!['Home','End','ArrowUp','ArrowDown'].includes(e.key))return
    const list=Array.from(modal.querySelectorAll<HTMLElement>('.hierarchy summary')).filter(i=>i.getClientRects().length)
    const next=e.key==='Home'?0:e.key==='End'?list.length-1:list.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)
    list[next]?.focus();e.preventDefault()
  }
  function expandAll(open:boolean){
    modal.querySelectorAll<HTMLDetailsElement>('.hierarchy details').forEach(node=>node.open=open)
  }
  let material=$state(''),supplier=$state(''),source=$state('')
  let configuring=$state.raw<{item:Definition;load:ReturnType<typeof loadEditor>}>()
  async function loadEditor(provider:Provider,item:Definition){
    const [editor,registry]=await Promise.all([import('./Configure.svelte'),ctx!.catalog.configure(provider,item)])
    return {editor:editor.default,registry}
  }
  const available=$derived.by(()=>{
    void suite.version
    return suite.page==='Library'?ctx?.catalog.search()??[]:[]
  })
  const facets=$derived([
    {title:'Material',items:[...new Set(available.flatMap(r=>r.item.materials??[]))],active:material},
    {title:'Supplier',items:[...new Set(available.flatMap(r=>r.item.supplier?[r.item.supplier]:[]))],active:supplier},
    {title:'Source',items:[...new Set(available.map(r=>r.provider.id))],active:source}
  ])
  function narrow(title:string,value:string){
    if(title==='Material')material=value
    if(title==='Supplier')supplier=value
    if(title==='Source')source=value
    limit=pageSize;configuring=undefined
  }
  const entries=$derived.by(()=>{
    void suite.version
    const catalog=ctx?.catalog
    if(!catalog||suite.page!=='Library')return []
    const rows=catalog.search(query,'',{material,supplier,provider:source}).filter(({item:i,provider:p})=>!filter||
      (filter==='Recent'?catalog.recent.includes(p.id+'/'+i.id):filter==='Favorites'?favorites.includes(p.id+'/'+i.id):filter===i.category))
    const index=(r:typeof rows[number])=>catalog.recent.indexOf(r.provider.id+'/'+r.item.id)
    return filter==='Recent'?rows.sort((a,b)=>index(a)-index(b)):rows
  })
  const apps=$derived.by(()=>{void suite.version;return suite.packages.map(p=>p.meta).filter(m=>
    (!category||m.category===category)&&(!filter||(filter==='Available'?!m.builtin:filter==='Running'?[...suite.sessions.values()].some(s=>s.meta===m):!m.planned))&&[m.name,m.category,m.description,m.publisher].join(' ').toLowerCase().includes(query.trim().toLowerCase()))})
  const favoriteKey=$derived('km.favorites.'+suite.active)
  $effect(()=>{
    const tab=suite.page
    configuring=undefined
    material=supplier=source=''
    if(!tab)return
    query=error=category='';limit=pageSize;draft=undefined;filter=tab==='Inputs'?'Recent':''
    try{const list=JSON.parse(localStorage.getItem(favoriteKey)??'[]');favorites=Array.isArray(list)?list.slice(0,100):[]}catch{favorites=[]}
    pane=''
  })
  function pin(id:string){
    favorites=favorites.includes(id)?favorites.filter(i=>i!==id):[id,...favorites].slice(0,100)
    try{localStorage.setItem(favoriteKey,JSON.stringify(favorites))}catch{/* optional */}
  }
  function edit(id:string,v:Value){
    if(!inputs)return
    draft??=inputs.propose({})
    const fields=inputs.schema().fields,link=fields.find(f=>f.id===id)?.link
    if(link)for(const f of fields)if(f.link===link)delete draft.changes[f.id]
    draft.changes[id]=v
  }
  function action(fn:()=>void) {
    try {fn();error='';draft=undefined;suite.version++}catch(e){error=(e as Error).message;suite.version++}
  }
  function close(){suite.open()}
</script>
<svelte:window onkeydowncapture={e=>{shortcut(e);navigate(e)}}/>
{#if suite.busy}<div class="loading" role="status">Opening workspace…</div>{/if}
<dialog class={{kmHub:true,docked,dark:suite.theme.dark}} bind:this={modal} aria-label="KerfMesh workspace" oncancel={close}>
  <div class="tabs">
    {#each pages as page}
      <button aria-pressed={suite.page===page} onclick={()=>suite.open(page)}>{page}</button>
    {/each}
    <button aria-label="Dark workspace panels" aria-pressed={suite.theme.dark} onclick={()=>suite.theme.toggle()}>{suite.theme.dark?'Light':'Dark'}</button>
    {#if wide}<button aria-pressed={dock} onclick={()=>dock=!dock}>{dock?'Float':'Dock'}</button>{/if}
    <button class="end" aria-label="Close workspace panel" onclick={close}>×</button>
  </div>
  <div class="scroll">
    <h2>{suite.page==='Apps'?'Apps and add-ins':suite.page==='Inputs'?'Workspace inputs':'Component library'}</h2>
    <input bind:this={finder} class="find" type="search" aria-label="Search workspace" placeholder={suite.page==='Apps'?'Find an app or category…':'Search…'} value={query} maxlength="200" oninput={e=>search.apply(search.propose({query:e.currentTarget.value}))}/>
    {#if suite.error||error}<p role="alert">{error||suite.error}</p>{/if}
    {#if suite.page==='Apps'}
      <div class="tabs">
        <input hidden type="file" bind:this={projectFile} onchange={e=>{
          const f=e.currentTarget.files?.[0]
          e.currentTarget.value=''
          if(f)void suite.openProject(f)
        }}/>
        <button class="go" disabled={suite.busy} onclick={()=>projectFile?.click()}>Open project</button>
        {#if hosted}<a href="/account" target="_blank" rel="noopener" style="color:inherit;padding:10px">Account</a>{/if}
        <a href="./checks/index.html" target="_blank" rel="noreferrer" style="color:inherit;padding:10px">Device checks</a> <a href="./sdk-v1/index.html" target="_blank" rel="noreferrer" style="color:inherit;padding:10px">SDK examples</a><small role="status">{suite.busy?'Opening workspace…':'Opens in a separate workspace'}</small>
      </div>
      {#if extension}
       <section>
        <h3>Workspace tools</h3>
        <div class="tabs">
        {#each extension.tools as tool}
         <button onclick={()=>action(()=>ctx?.contributions?.run(tool.id))}>{tool.label}</button>
        {/each}
        {#each extension.panels as panel}
         <button aria-pressed={pane===panel.id} onclick={()=>pane=pane===panel.id?'':panel.id}>{panel.label}</button>
        {/each}
        </div>
        {#if pane&&extension.panels.some(p=>p.id===pane)}
          {#key pane}<div {@attach mountPanel}></div>{/key}
        {/if}
       </section>
      {/if}
      {#await import('./Recovery.svelte') then recovery}
       <recovery.default {suite}/>
      {:catch}<p role="alert">Recovery controls unavailable.</p>{/await}
      <div class="tabs">
        {#each ['','Installed','Running','Available'] as opt}<button aria-pressed={filter===opt} onclick={()=>filter=opt}>{opt||'All'}</button>{/each}
      </div>
      <div class="tabs" aria-label="App categories">
       {#each [...new Set(suite.packages.map(p=>p.meta.category))] as name}
        <button aria-pressed={category===name} onclick={()=>category=category===name?'':name}>{name}</button>
       {/each}
      </div>
      <p>Ctrl / ⌘ + Shift with K for Apps, I for Inputs or L for Library.</p>
      {#each apps as m}
        {const state=$derived(suite.status(m))}
        <section>
          <small>{m.category} · {m.mode.toUpperCase()} · {state}</small>
          <h3><span class="badge" aria-hidden="true">{m.name[0]}</span> {m.name}</h3><p>{m.description}</p>
          <small>{m.publisher} · v{m.version} · SDK {m.sdk} · {m.grants.join(', ')}</small>
          <div class="tabs">
            {#if ['Enabled','Running','Failed'].includes(state)}
              <button class="go" disabled={suite.busy} onclick={()=>suite.show(m.id)}>{suite.active===m.id?'Resume':state==='Failed'?'Retry':'Open'} {m.name}</button>
              {#if !m.builtin}
                <button onclick={()=>suite.show(m.id,true)}>New instance</button>
                <button onclick={()=>suite.release(m)}>Disable</button>
              {:else}<small>Built into KerfMesh · always available</small>{/if}
            {:else if state==='Disabled'}<button onclick={()=>suite.release(m)}>Enable</button>{/if}
          </div>
          {#if !m.builtin}
            {#each sessions.filter(([,s])=>s.meta===m) as [id,s]}
              <div class="tabs"><button aria-pressed={suite.active===id} onclick={()=>suite.show(id)}>{id} {s.dirty()?'· Edited':''}</button><button onclick={()=>suite.release(m,id)}>Close</button></div>
            {/each}
          {/if}
        </section>
      {:else}<p>No packages match. Only trusted bundled apps are supported.</p>{/each}
    {:else if suite.page==='Library'}
      {#if loading}<p role="status">{loading} {#if loading.startsWith('Refresh')}<button onclick={()=>retry++}>Retry</button>{/if}</p>{/if}
      {#each ctx?.catalog.transferable()??[] as provider (provider)}
       {#await import('./LibraryFile.svelte') then transfer}
        <transfer.default host={ctx!} catalog={ctx!.catalog} {provider} changed={()=>suite.version++}/>
       {:catch}<p role="alert">Library transfer unavailable.</p>{/await}
      {/each}
      <div class="tabs">
        {#each ['','Recent','Favorites',...new Set(available.map(i=>i.item.category))] as opt}
          <button aria-pressed={filter===opt} onclick={()=>{filter=opt;limit=pageSize;configuring=undefined}}>{opt||'All'}</button>
        {/each}
      </div>
      {#each facets as facet}
       {#if facet.items.length>1||facet.active}
        <div class="tabs" role="group" aria-label={facet.title}>
         <small>{facet.title}</small>
         {#each facet.items as option}
          <button aria-pressed={facet.active===option} onclick={()=>narrow(facet.title,facet.active===option?'':option)}>{option}</button>
         {/each}
        </div>
       {/if}
      {/each}
      <div class="tabs">
       <small role="status">{entries.length} {entries.length===1?'component':'components'}</small>
       {#if material||supplier||source||filter||query}<button onclick={()=>{material=supplier=source=filter=query='';limit=pageSize;configuring=undefined}}>Clear filters</button>{/if}
       <button class="end" aria-pressed={grid} onclick={()=>grid=!grid}>{grid?'List view':'Grid view'}</button>
      </div>
      <CatalogPager bind:end={limit} count={entries.length} turn={()=>configuring=undefined}/>
      <div class={['catalogList',{grid}]}>
      {#each catalogWindow(entries,limit) as {item,provider}}
        {const key=$derived(provider.id+'/'+item.id)}
        {const thumb=$derived(provider.thumbnail?.(item))}
        <section class="catalogRow">
          <button class="catalogTile" aria-label={'Place '+item.name} title="Drag into the workspace or click to preview"
            onpointerdown={e=>trackPlacement(e,ctx!.catalog,provider,item,close)}
            onclick={()=>action(()=>{ctx!.catalog.preview(provider,item);close()})}>
            {#if thumb}<img src={thumb} alt="" draggable="false"/>{:else}{item.symbol}{/if}
          </button>
          <div>
           <h3>{item.name}</h3><small>{provider.id} · v{item.version}</small>
           <p>{item.description}</p>
           {#if item.supplier}<small>{item.supplier}</small>{/if}
           {#if item.license}<small>{item.license}</small>{/if}
           <div class="tabs">
            <button class="go" style:touch-action="none" title={provider.drag?'Drag into the workspace or click to preview':undefined}
              onpointerdown={e=>trackPlacement(e,ctx!.catalog,provider,item,close)}
              onclick={()=>action(()=>{ctx!.catalog.preview(provider,item);close()})}>Preview {item.name}</button>
            {#if provider.configure}
             <button aria-expanded={configuring?.item===item} onclick={()=>configuring=configuring?.item===item?undefined:{item,load:loadEditor(provider,item)}}>Configure</button>
            {/if}
            <button aria-pressed={favorites.includes(key)} onclick={()=>pin(key)}>Favorite</button>
            {#if provider.remove}
             <button onclick={()=>{if(confirm('Remove this saved definition from this device? Placed copies will stay in your designs.'))action(()=>ctx!.catalog.remove(provider,item))}}>Remove saved</button>
            {/if}
           </div>
           {#if configuring?.item===item}
            {#await configuring.load}
             <p role="status">Loading parameters…</p>
            {:then loaded}
             <loaded.editor registry={loaded.registry} {close} cancel={()=>configuring=undefined}/>
            {:catch}
             <p role="alert">Parameters unavailable. Choose the component again.</p>
            {/await}
           {/if}
          </div>
        </section>
      {:else}<p>No matching components in this workspace.</p>{/each}
      </div>
    {:else if inputs}
      <div class="tabs">
        {#each ['Recent','Frequent','Pinned','Linked','All inputs'] as opt}
          <button aria-pressed={filter===opt} onclick={()=>filter=opt}>{opt}</button>
        {/each}
      </div>
      <div class="tabs"><small>{rows.length} fields · {inputs.namespace}</small><button class="end" onclick={downloadSchema}>Export schema</button></div>
      <div class="tabs">
       <button onclick={()=>expandAll(true)}>Expand all</button>
       <button onclick={()=>expandAll(false)}>Collapse all</button>
      </div>
      {#snippet hierarchy(branch:Branch)}
          {#each branch.leaves as {field:f,value:live,usage} (f.id)}
            {const value=$derived(draft?.changes[f.id]??review?.changes?.find(c=>c.field.id===f.id)?.to??live)}
            <div class="field"><label for={'km-'+f.id}>{f.label} {f.unit}{f.link?' · linked':''}<small>{usage.count} uses · {live}</small></label>
              {#if f.type==='choice'}
                <select id={'km-'+f.id} disabled={f.readonly} value={String(value)} onchange={e=>edit(f.id,e.currentTarget.value)}>{#each f.choices??[] as option}<option>{option}</option>{/each}</select>
              {:else if f.type==='boolean'}
                <input id={'km-'+f.id} disabled={f.readonly} type="checkbox" checked={!!value} onchange={e=>edit(f.id,e.currentTarget.checked)}/>
              {:else}
                <input id={'km-'+f.id} disabled={f.readonly} type={f.type} value={String(value)} step={f.step??'any'} min={f.min} max={f.max}
                  oninput={e=>edit(f.id,f.type==='number'?e.currentTarget.valueAsNumber:e.currentTarget.value)}/>
              {/if}
              <button aria-label={'Pin '+f.label+' · '+f.path.join(' / ')} aria-pressed={usage.pin} onclick={()=>{inputs!.pin(f.id);suite.version++}}>Pin</button>
              <button aria-label={'Locate '+f.label+' · '+f.path.join(' / ')} onclick={()=>{close();queueMicrotask(()=>inputs?.locate(f.id))}}>Locate</button>
            </div>
          {/each}
       {#each [...branch.children.values()] as child (child.label)}
        <details open><summary>{child.label}</summary>{@render hierarchy(child)}</details>
       {/each}
      {/snippet}
      {#if rows.length}
       <div class="hierarchy">{#key filter+query}{@render hierarchy(groups)}{/key}</div>
      {:else}<p>No inputs here. Browse All inputs or open an editable document.</p>{/if}
      <div class="tabs">
        <button onclick={()=>action(()=>inputs?.clear())}>Clear history</button><small>Pins are kept</small>
        {#key suite.version}<button onclick={()=>action(()=>inputs?.history(!inputs.track))}>History {inputs.track?'on':'off'}</button>{/key}
      </div>
    {:else}<p>Open a document with registered inputs.</p>{/if}
  </div>
  {#if suite.page==='Inputs'&&inputs}
    {#if review}
      <div class="review" aria-live="polite">
       {#if review.error}<span role="alert">{review.error}</span>
       {:else if review.changes}
        {#each review.changes as c}
         <div><button aria-label={'Discard '+c.field.label+' for '+c.field.path.at(-1)} onclick={()=>{draft=inputs?.discard(draft!,c.field.id);error=''}}>×</button> {c.field.path.at(-1)} · {c.field.label} <b>{c.from} → {c.to} {c.field.unit}</b></div>
        {/each}
       {/if}
      </div>
    {/if}
    <div class="tabs bottom">
      <button disabled={!!draft} onclick={()=>action(()=>inputs?.undo())}>Undo</button>
      <button disabled={!!draft} onclick={()=>action(()=>inputs?.redo())}>Redo</button>
      <button class="end" onclick={()=>action(()=>{})}>Cancel</button>
      <button class="go" disabled={!draft||!!review?.error} onclick={()=>action(()=>inputs?.apply(draft!))}>Apply {review?.changes?.length??''}</button>
    </div>
  {/if}
</dialog>
<style>
  dialog,.loading {font:14px system-ui;background:#fafafa;color:#191b1e;color-scheme:light;border:1px solid #ddd;border-radius:14px;padding:0;box-shadow:0 16px 80px #0003}
  dialog {width:min(458px,96vw);max-width:96vw;height:min(780px,94dvh);max-height:94dvh;margin:auto 2vw auto auto;resize:horizontal;min-width:min(360px,96vw)}
  dialog[open]{display:flex;flex-direction:column}
  :global(#app.withDock){padding-right:378px;box-sizing:border-box}
  dialog.docked{position:fixed;inset:0 0 0 auto;margin:0;width:378px;max-height:100dvh;height:100dvh;border-radius:0;resize:none;z-index:150;box-shadow:-3px 0 24px #0001}
  dialog.docked .tabs{gap:4px;flex-wrap:wrap}
  dialog::backdrop{background:#10121844}
  .scroll{overflow:auto;padding:0 16px 20px;flex:1}
  .tabs,.field{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:10px}
  dialog>.tabs{padding:12px 16px;margin:0;border-bottom:1px solid #ddd}
  .end{margin-left:auto}
  button,input,select{background:white;color:#222;border:1px solid #d7d7d7;padding:9px;border-radius:7px;min-width:0;font:500 13px system-ui;cursor:pointer}
  button:hover{border-color:#666}
  .find{width:100%;padding:11px}
  button[aria-pressed=true],.go{background:#1b1c20;color:white;border-color:#1b1c20}
  h2{font-size:21px;letter-spacing:-.6px;margin:17px 0 12px}
  h3{font-size:17px;margin:5px 0}
  p{margin:7px 0;line-height:1.5;color:#50545b}
  small{font-size:12px;color:#61646c;display:block}
  dialog section,dialog details{display:block;position:static;height:auto;width:auto;min-width:0;box-shadow:none;margin-top:12px;background:white;padding:14px;border-radius:10px;border:1px solid #ddd}
  dialog small{font:12px system-ui}
  dialog section.catalogRow{display:grid;grid-template-columns:23% minmax(0,1fr);overflow-wrap:anywhere;gap:13px;align-items:start}
  .catalogTile{padding:4px;background:#f5f4f1;aspect-ratio:1;touch-action:none;cursor:grab;user-select:none;font-size:24px}
  .catalogTile img{width:100%;pointer-events:none}
  .catalogRow h3{margin:0 0 4px}
  .catalogRow p{font-size:13px}
  summary{cursor:pointer;font-weight:600;overflow-wrap:anywhere}
  .field label{flex:1;display:block;min-width:88px;font-size:13px}
  .field input,.field select{width:100px}
  .loading{position:fixed;left:50%;top:45%;transform:translateX(-50%);z-index:90;padding:12px 20px}
  [role=alert]{color:#913120}
  .badge{background:#232428;color:white;border-radius:6px;padding:2px 6px;font-size:14px}
  .review{padding:12px 16px;background:#edf0ee;font-size:13px;max-height:19dvh;overflow:auto}
  .review b{float:right}
  .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  dialog .grid section.catalogRow{display:block;padding:10px;overflow-wrap:anywhere}
  .grid .catalogTile{width:100%;aspect-ratio:1.6;justify-content:center;margin-bottom:8px}
  .grid .catalogTile img{max-height:90px;object-fit:contain}
  .hierarchy details details{border:0;border-left:1px solid #ddd;margin:10px 0 0 2px;padding:3px 0 5px 9px;border-radius:0}
  .hierarchy summary{padding:5px 0}
  .review button{padding:4px 8px;font-size:16px}
  .bottom{border-top:1px solid #ddd}
</style>
