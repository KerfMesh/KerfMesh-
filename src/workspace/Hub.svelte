<script lang="ts">
  import './hub-theme.css'
  import Icon from '../sdk/ui/Glyph.svelte'
  import HubField from './HubField.svelte'
  import {hosted} from './access'
  import {untrack} from 'svelte'
  import {catalogWindow,pageSize} from './catalog-page'
  import CatalogPager from './CatalogPager.svelte'
  import {hierarchy as branches} from '../sdk/input-groups'
  import {trackPlacement} from '../sdk/drag'
  import type { Suite } from './suite.svelte'
  import { Inputs as InputRegistry,type Panel,type Proposal,type Value,type Provider,type Definition } from '../sdk/studio'
  let {suite}:{suite:Suite}=$props()
  let modal:HTMLDialogElement,finder:HTMLInputElement,scroller:HTMLDivElement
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
      scroller.scrollTop=0
      if(!finder.disabled&&matchMedia('(pointer: fine)').matches)finder.focus({preventScroll:true})
      else modal.focus({preventScroll:true})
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
  const active=$derived.by(()=>{void suite.version;return suite.sessions.get(suite.active)})
  const ctx=$derived(active?.studio)
  const hasLibrary=$derived(active?.meta.grants.includes('library'))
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
    if(suite.page!=='Library'||!ctx||!hasLibrary)return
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
  const primary=new Set(['kerfmesh.motion','kerfmesh.interior','kerfmesh.duct'])
  const apps=$derived.by(()=>{void suite.version;return suite.packages.map(p=>p.meta).filter(m=>
    (filter||category||query||primary.has(m.id)||active?.meta===m)&&
    (!category||m.category===category)&&(!filter||(filter==='Available'?!m.builtin:filter==='Running'?[...suite.sessions.values()].some(s=>s.meta===m):!m.planned))&&[m.name,m.category,m.description,m.publisher].join(' ').toLowerCase().includes(query.trim().toLowerCase()))})
  const favoriteKey=$derived('km.favorites.'+suite.active)
  $effect(()=>{
    const tab=suite.page
    configuring=undefined
    material=supplier=source=''
    if(!tab)return
    query=error=category='';limit=pageSize;draft=undefined;filter=tab==='Inputs'?'All inputs':''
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
{#if suite.busy}<div class="kmLoading" role="status">Opening workspace…</div>{/if}
<dialog class={{kmHub:true,docked,dark:suite.theme.dark}} bind:this={modal} aria-label="KerfMesh workspace" oncancel={close}>
  <div class="switcher">
    {#each pages as page}
      <button class="destination" aria-pressed={suite.page===page} onclick={()=>suite.open(page)}><Icon name={page} size={16}/>{page}</button>
    {/each}
    <button class="icon end" aria-label="Dark workspace panels" title={suite.theme.dark?'Light theme':'Dark theme'} aria-pressed={suite.theme.dark} onclick={()=>suite.theme.toggle()}><Icon name={suite.theme.dark?'sun':'moon'}/></button>
    {#if wide}<button class="icon" aria-label={dock?'Float':'Dock'} title={dock?'Float':'Dock'} aria-pressed={dock} onclick={()=>dock=!dock}><Icon name="dock"/></button>{/if}
    <button class="icon" aria-label="Close workspace panel" title="Close" onclick={close}><Icon name="close" size={20}/></button>
  </div>
  <div class="scroll" bind:this={scroller}>
    <div class="heading">
      <h2>{suite.page==='Apps'?'Apps and add-ins':suite.page==='Inputs'?'Workspace inputs':'Component library'}</h2>
      {#if suite.page==='Inputs'&&inputs}
       <button class="icon end" title="Expand all" aria-label="Expand all" onclick={()=>expandAll(true)}><Icon name="expand"/></button>
       <button class="icon" title="Collapse all" aria-label="Collapse all" onclick={()=>expandAll(false)}><Icon name="collapse"/></button>
      {/if}
    </div>
    <div class="search" hidden={suite.page==='Library'&&!hasLibrary}>
      <Icon name="search"/>
      <input bind:this={finder} disabled={suite.page==='Library'&&!hasLibrary} type="search" aria-label="Search workspace" placeholder={suite.page==='Apps'?'Search apps and categories':suite.page==='Inputs'?'Search inputs':'Search components'} value={query} maxlength="200" oninput={e=>search.apply(search.propose({query:e.currentTarget.value}))}/>
    </div>
    {#if suite.error||error}<p role="alert">{error||suite.error}</p>{/if}
    {#if suite.page==='Apps'}
      <div class="tabs">
        <input hidden type="file" bind:this={projectFile} onchange={e=>{
          const f=e.currentTarget.files?.[0]
          e.currentTarget.value=''
          if(f)void suite.openProject(f)
        }}/>
        <a href="/">KerfMesh home</a>
        <button class="go" disabled={suite.busy} onclick={()=>projectFile?.click()}><Icon name="folder" size={16}/>Open project</button>
        <small role="status">{suite.busy?'Opening…':'Opens in a new workspace'}</small>
      </div>
      {#await import('./Recovery.svelte') then recovery}
       <recovery.default {suite}/>
      {:catch}<p role="alert">Recovery controls unavailable.</p>{/await}
      <details class="more">
       <summary>Workspace tools</summary>
       <div class="tabs">
        {#if hosted}<a href="/account" target="_blank" rel="noopener">Account</a>{/if}
        <a href="./checks/index.html" target="_blank" rel="noreferrer">Device checks</a>
        <a href="./sdk-v1/index.html" target="_blank" rel="noreferrer">SDK examples</a>
       </div>
       <p>Ctrl / ⌘ + Shift with K for Apps, I for Inputs or L for Library.</p>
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
      </details>
      <div class="tabs filters">
        {#each ['','All apps','Running'] as opt}<button aria-pressed={filter===opt} onclick={()=>filter=opt}>{opt||'Featured'}</button>{/each}
      </div>
      <details class="more"><summary>Category{category?' · '+category:''}</summary>
      <div class="tabs" aria-label="App categories">
       {#each [...new Set(suite.packages.map(p=>p.meta.category))] as name}
        <button aria-pressed={category===name} onclick={()=>category=category===name?'':name}>{name}</button>
       {/each}
      </div>
      </details>
      {#each apps as m}
        {const state=$derived(suite.status(m))}
        <section>
          <small>{m.category} · {m.mode.toUpperCase()} · {state}</small>
          <h3><span class="badge" aria-hidden="true">{m.name[0]}</span> {m.name}</h3><p>{m.description}</p>
          <details class="info"><summary>About this app</summary><small>{m.publisher} · v{m.version} · SDK {m.sdk} · {m.grants.join(', ')}</small></details>
          <div class="tabs">
            {#if ['Enabled','Running','Failed'].includes(state)}
              <button class="go" disabled={suite.busy} onclick={()=>suite.show(m.id)}>{suite.active===m.id?'Resume':state==='Failed'?'Retry':'Open'} {m.name}</button>
              {#if !m.builtin}
                <button onclick={()=>suite.show(m.id,true)}><Icon name="plus" size={16}/>New instance</button>
                <button onclick={()=>suite.release(m)}>Disable</button>
              {:else}<small>Built into KerfMesh · always available</small>{/if}
            {:else if state==='Disabled'}<button onclick={()=>suite.release(m)}>Enable</button>{/if}
          </div>
          {#if !m.builtin&&sessions.some(([,s])=>s.meta===m)}
           <details class="info"><summary>Open workspaces</summary>
            {#each sessions.filter(([,s])=>s.meta===m) as [id,s]}
              <div class="tabs"><button aria-pressed={suite.active===id} onclick={()=>suite.show(id)}>{id} {s.dirty()?'· Edited':''}</button><button onclick={()=>suite.release(m,id)}>Close</button></div>
            {/each}
           </details>
          {/if}
        </section>
      {:else}<p>No packages match. Only trusted bundled apps are supported.</p>{/each}
    {:else if suite.page==='Library'&&!hasLibrary}
      <div class="empty">
       <Icon name="Library" size={28}/><h3>No component library</h3>
       <p>{active?.meta.name??'This workspace'} does not use library components.</p>
       <button onclick={()=>suite.open('Apps')}>Browse apps</button>
      </div>
    {:else if suite.page==='Library'}
      {#if loading}<p role="status">{loading} {#if loading.startsWith('Refresh')}<button onclick={()=>retry++}>Retry</button>{/if}</p>{/if}
      <div class="tabs filters">
       {#each ['','Recent','Favorites'] as opt}
        <button aria-pressed={filter===opt} onclick={()=>{filter=opt;limit=pageSize;configuring=undefined}}>{opt||'All'}</button>
       {/each}
      </div>
      <details class="more">
       <summary>Filters and presets{[filter,material,supplier,source].filter(Boolean).map(v=>' · '+v).join('')}</summary>
      {#each ctx?.catalog.transferable()??[] as provider (provider)}
       {#await import('./LibraryFile.svelte') then transfer}
        <transfer.default host={ctx!} catalog={ctx!.catalog} {provider} changed={()=>suite.version++}/>
       {:catch}<p role="alert">Library transfer unavailable.</p>{/await}
      {/each}
      <div class="tabs">
        <small>Category</small>
        {#each [...new Set(available.map(i=>i.item.category))] as opt}
          <button aria-pressed={filter===opt} onclick={()=>{filter=filter===opt?'':opt;limit=pageSize;configuring=undefined}}>{opt}</button>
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
      </details>
      <div class="tabs">
       <small role="status">{entries.length} {entries.length===1?'component':'components'}</small>
       {#if material||supplier||source||filter||query}<button onclick={()=>{material=supplier=source=filter=query='';limit=pageSize;configuring=undefined}}>Clear filters</button>{/if}
       <button class="end" aria-pressed={grid} onclick={()=>grid=!grid}> <Icon name={grid?'list':'Apps'} size={16}/>{grid?'List view':'Grid view'}</button>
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
              onclick={()=>action(()=>{ctx!.catalog.preview(provider,item);close()})}><Icon name="eye" size={16}/>Preview {item.name}</button>
            {#if provider.configure}
             <button aria-expanded={configuring?.item===item} onclick={()=>configuring=configuring?.item===item?undefined:{item,load:loadEditor(provider,item)}}><Icon name="Inputs" size={16}/>Configure</button>
            {/if}
            <button aria-pressed={favorites.includes(key)} onclick={()=>pin(key)}><Icon name="favorite" size={16}/>Favorite</button>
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
      <div class="tabs filters" role="group" aria-label="Show inputs">
        {#each ['All inputs','Recent','Frequent','Pinned','Linked'] as opt}
          <button aria-label={opt} aria-pressed={filter===opt} onclick={()=>filter=opt}>{opt==='All inputs'?'All':opt}</button>
        {/each}
      </div>
      {#snippet hierarchy(branch:Branch)}
          {#each branch.leaves as {field:f,value:live,usage} (f.id)}
            {const value=$derived(draft?.changes[f.id]??review?.changes?.find(c=>c.field.id===f.id)?.to??live)}
            <HubField field={f} {value} {live} {usage} {edit} showUsage={filter==='Frequent'}
             pin={()=>{inputs!.pin(f.id);suite.version++}}
             locate={()=>{close();queueMicrotask(()=>inputs?.locate(f.id))}}/>
          {/each}
       {#each [...branch.children.values()] as child (child.label)}
        <details open><summary><Icon name="down" size={16}/>{child.label}
         {#if branch===groups&&branch.children.size===1}<small class="end" role="status">{rows.length} {rows.length===1?'field':'fields'}</small>{/if}</summary>{@render hierarchy(child)}</details>
       {/each}
      {/snippet}
      {#if rows.length}
       <div class="hierarchy">{#key filter+query}{@render hierarchy(groups)}{/key}</div>
      {:else}
        <div class="empty"><Icon name="Inputs" size={26}/>
         <h3>{query?'No matching inputs':filter==='Pinned'?'No pinned inputs':filter==='Linked'?'No linked inputs':'No inputs yet'}</h3>
         <p>{query?'Try another name or unit.':filter==='Pinned'?'Use the pin beside an input to keep it here.':filter==='Linked'?'Linked fields appear here together.':'Recently edited fields appear here.'}</p>
         <button onclick={()=>{query='';filter='All inputs'}}>Show all inputs</button>
        </div>
      {/if}
      <details class="more"><summary>Input history and export</summary>
      <button onclick={downloadSchema}><Icon name="download" size={16}/>Export schema</button>
      <div class="tabs">
        <button onclick={()=>action(()=>inputs?.clear())}><Icon name="clear" size={16}/>Clear history</button><small>Pins are kept</small>
        {#key suite.version}<button onclick={()=>action(()=>inputs?.history(!inputs.track))}>History {inputs.track?'on':'off'}</button>{/key}
      </div>
      </details>
    {:else}<p>Open a document with registered inputs.</p>{/if}
  </div>
  {#if suite.page==='Inputs'&&inputs}
    {#if review}
      <div class="review" aria-live="polite">
       {#if review.error}<span role="alert">{review.error}</span>
       {:else if review.changes}
        {#each review.changes as c}
         <div><button aria-label={'Discard '+c.field.label+' for '+c.field.path.at(-1)} onclick={()=>{draft=inputs?.discard(draft!,c.field.id);error=''}}><Icon name="close" size={16}/></button><span>{c.field.path.at(-1)} · {c.field.label}</span> <b>{c.from===true?'On':c.from===false?'Off':c.from} → {c.to===true?'On':c.to===false?'Off':c.to} {c.field.unit}</b></div>
        {/each}
       {/if}
      </div>
    {/if}
    <div class="tabs bottom">
      <button class="icon" title="Undo" aria-label="Undo" disabled={!!draft} onclick={()=>action(()=>inputs?.undo())}><Icon name="undo" size={20}/></button>
      <button class="icon" title="Redo" aria-label="Redo" disabled={!!draft} onclick={()=>action(()=>inputs?.redo())}><Icon name="redo" size={20}/></button>
      <button class="end" onclick={()=>action(()=>{})}>Cancel</button>
      <button class="go" disabled={!draft||!!review?.error} onclick={()=>action(()=>inputs?.apply(draft!))}><Icon name="check"/>Apply {review?.changes?.length??''}</button>
    </div>
  {/if}
</dialog>
