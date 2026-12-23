<script lang="ts">
  import {trackPlacement} from '../sdk/drag'
  import type { Suite } from './suite.svelte'
  import { Inputs as InputRegistry,type Panel,type Proposal,type Value } from '../sdk/studio'
  let {suite}:{suite:Suite}=$props()
  let modal:HTMLDialogElement
  let query=$state(''),filter=$state(''),error=$state('')
  let draft=$state<Proposal>()
  let favorites=$state<string[]>([])
  let searchRev=0
  const search=new InputRegistry('workspace.filters',{document:'launcher',revision:()=>searchRev,
    fields:()=>[{id:'query',type:'text',unit:'',label:'Search workspace',target:'panel',path:['Workspace','Search']}],
    read:()=>query,commit:v=>{query=String(v.query);searchRev++},undo(){},redo(){},locate(){}},()=>true)
  search.history(false)
  const pages:Panel[]=['Apps','Inputs','Library']
  const ctx=$derived.by(()=>{void suite.version;return suite.sessions.get(suite.active)?.studio})
  const inputs=$derived.by(()=>{void suite.version;return ctx?.inputs})
  const rows=$derived.by(()=>{void suite.version;return inputs?.list(filter,query)??[]})
  const entries=$derived.by(()=>{
    void suite.version
    const catalog=ctx?.catalog
    if(!catalog)return []
    const rows=catalog.search(query)
    const index=(r:typeof rows[number])=>catalog.recent.indexOf(r.provider.id+'/'+r.item.id)
    return filter==='Recent'?rows.sort((a,b)=>index(a)-index(b)):rows
  })
  const apps=$derived.by(()=>{void suite.version;return suite.packages.map(p=>p.meta).filter(m=>
    (!filter||(filter==='Available'?m.planned:!m.planned))&&[m.name,m.category,m.description,m.publisher].join(' ').toLowerCase().includes(query.trim().toLowerCase()))})
  const favoriteKey=$derived('km.favorites.'+suite.active)
  $effect(()=>{
    const tab=suite.page
    if(!tab){modal.close();return}
    query=error='';draft=undefined;filter=tab==='Inputs'?'Recent':''
    try{const list=JSON.parse(localStorage.getItem(favoriteKey)??'[]');favorites=Array.isArray(list)?list.slice(0,100):[]}catch{favorites=[]}
    if(!modal.open)modal.showModal()
  })
  function pin(id:string){
    favorites=favorites.includes(id)?favorites.filter(i=>i!==id):[id,...favorites].slice(0,100)
    try{localStorage.setItem(favoriteKey,JSON.stringify(favorites))}catch{/* optional */}
  }
  function edit(id:string,v:Value){
    if(!inputs)return
    draft??=inputs.propose({})
    draft.changes[id]=v
  }
  function action(fn:()=>void) {
    try {fn();error='';draft=undefined;suite.version++}catch(e){error=(e as Error).message}
  }
  function close(){suite.open()}
</script>

{#if suite.busy}<div class="loading" role="status">Opening workspace…</div>{/if}
<dialog bind:this={modal} aria-label="KerfMesh workspace" oncancel={close}>
  <div class="tabs">
    {#each pages as page}
      <button aria-pressed={suite.page===page} onclick={()=>suite.open(page)}>{page}</button>
    {/each}
    <button class="end" aria-label="Close workspace panel" onclick={close}>×</button>
  </div>
  <div class="scroll">
    <h2>{suite.page==='Apps'?'Apps and add-ins':suite.page==='Inputs'?'Workspace inputs':'Component library'}</h2>
    <input class="find" type="search" aria-label="Search workspace" placeholder={suite.page==='Apps'?'Find an app or category…':'Search…'} value={query} maxlength="200" oninput={e=>search.apply(search.propose({query:e.currentTarget.value}))}/>
    {#if suite.error||error}<p role="alert">{error||suite.error}</p>{/if}
    {#if suite.page==='Apps'}
      <div class="tabs">
        {#each ['','Installed','Available'] as opt}<button aria-pressed={filter===opt} onclick={()=>filter=opt}>{opt||'All'}</button>{/each}
      </div>
      {#each apps as m}
        {const state=$derived(suite.status(m))}
        <section>
          <small>{m.category} · {m.mode.toUpperCase()} · {state}</small>
          <h3>{m.name}</h3><p>{m.description}</p>
          <small>{m.publisher} · v{m.version} · SDK {m.sdk} · {m.grants.join(', ')}</small>
          <div class="tabs">
            {#if ['Enabled','Running','Failed'].includes(state)}
              <button class="go" disabled={suite.busy} onclick={()=>suite.show(m.id)}>{suite.active===m.id?'Resume':state==='Failed'?'Retry':'Open'} {m.name}</button>
              {#if !m.builtin}
                <button onclick={()=>suite.show(m.id,true)}>New instance</button>
                <button onclick={()=>suite.release(m)}>Disable</button>
              {:else}<small>Built-in</small>{/if}
            {:else if state==='Disabled'}<button onclick={()=>suite.release(m)}>Enable</button>{/if}
          </div>
          {#if !m.builtin}
            {#each [...suite.sessions].filter(([,s])=>s.meta===m) as [id,s]}
              <div class="tabs"><button aria-pressed={suite.active===id} onclick={()=>suite.show(id)}>{id} {s.dirty()?'· Edited':''}</button><button onclick={()=>suite.release(m,id)}>Close</button></div>
            {/each}
          {/if}
        </section>
      {:else}<p>No packages match. Only trusted bundled apps are supported.</p>{/each}
    {:else if suite.page==='Library'}
      <div class="tabs">
        {#each ['','Recent','Favorites',...new Set(ctx?.catalog.search().map(i=>i.item.category))] as opt}
          <button aria-pressed={filter===opt} onclick={()=>filter=opt}>{opt||'All'}</button>
        {/each}
      </div>
      {#each entries.filter(({item:i,provider:p})=>!filter||(filter==='Recent'?ctx?.catalog.recent.includes(p.id+'/'+i.id):filter==='Favorites'?favorites.includes(p.id+'/'+i.id):filter===i.category)) as {item,provider}}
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
           <div class="tabs">
            <button class="go" style:touch-action="none" title={provider.drag?'Drag into the workspace or click to preview':undefined}
              onpointerdown={e=>trackPlacement(e,ctx!.catalog,provider,item,close)}
              onclick={()=>action(()=>{ctx!.catalog.preview(provider,item);close()})}>Preview {item.name}</button>
            <button aria-pressed={favorites.includes(key)} onclick={()=>pin(key)}>Favorite</button>
           </div>
          </div>
        </section>
      {:else}<p>No matching components in this workspace.</p>{/each}
    {:else if inputs}
      <div class="tabs">
        {#each ['Recent','Frequent','Pinned','All inputs'] as opt}
          <button aria-pressed={filter===opt} onclick={()=>filter=opt}>{opt}</button>
        {/each}
      </div>
      {#key suite.version}{#each [...new Set(rows.map(r=>r.path.join(' › ')))] as path}
        <details open>
          <summary>{path}</summary>
          {#each rows.filter(f=>f.path.join(' › ')===path) as f}
            {const value=$derived(draft?.changes[f.id]??inputs.read(f.id))}
            <div class="field"><label for={'km-'+f.id}>{f.label} {f.unit}<small>{inputs.usage(f.id).count} uses · {inputs.read(f.id)}</small></label>
              {#if f.type==='choice'}
                <select id={'km-'+f.id} disabled={f.readonly} value={String(value)} onchange={e=>edit(f.id,e.currentTarget.value)}>{#each f.choices??[] as option}<option>{option}</option>{/each}</select>
              {:else if f.type==='boolean'}
                <input id={'km-'+f.id} disabled={f.readonly} type="checkbox" checked={!!value} onchange={e=>edit(f.id,e.currentTarget.checked)}/>
              {:else}
                <input id={'km-'+f.id} disabled={f.readonly} type={f.type} value={String(value)} step={f.step??'any'} min={f.min} max={f.max}
                  oninput={e=>edit(f.id,f.type==='number'?e.currentTarget.valueAsNumber:e.currentTarget.value)}/>
              {/if}
              <button aria-pressed={inputs.usage(f.id).pin} onclick={()=>{inputs!.pin(f.id);suite.version++}}>Pin</button>
              <button onclick={()=>{close();queueMicrotask(()=>inputs?.locate(f.id))}}>Locate</button>
            </div>
          {/each}
        </details>
      {:else}<p>No inputs here. Browse All inputs or open an editable document.</p>{/each}{/key}
      <div class="tabs">
        <button onclick={()=>action(()=>inputs?.clear())}>Clear history</button>
        {#key suite.version}<button onclick={()=>action(()=>inputs?.history(!inputs.track))}>History {inputs.track?'on':'off'}</button>{/key}
      </div>
    {:else}<p>Open a document with registered inputs.</p>{/if}
  </div>
  {#if suite.page==='Inputs'&&inputs}
    <div class="tabs bottom">
      <button disabled={!!draft} onclick={()=>action(()=>inputs?.undo())}>Undo</button>
      <button disabled={!!draft} onclick={()=>action(()=>inputs?.redo())}>Redo</button>
      <button class="end" onclick={()=>action(()=>{})}>Cancel</button>
      <button class="go" disabled={!draft} onclick={()=>action(()=>inputs?.apply(draft!))}>Apply {draft?Object.keys(draft.changes).length:''}</button>
    </div>
  {/if}
</dialog>
<style>
  dialog,.loading {font:14px system-ui;background:#fafafa;color:#191b1e;color-scheme:light;border:1px solid #ddd;border-radius:14px;padding:0;box-shadow:0 16px 80px #0003}
  dialog {width:min(458px,96vw);max-width:96vw;height:min(780px,94dvh);max-height:94dvh;margin:auto 2vw auto auto;resize:horizontal;min-width:min(360px,96vw)}
  dialog[open]{display:flex;flex-direction:column}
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
  dialog section.catalogRow{display:grid;grid-template-columns:23% 1fr;gap:13px;align-items:start}
  .catalogTile{padding:4px;background:#f5f4f1;aspect-ratio:1;touch-action:none;cursor:grab;user-select:none;font-size:24px}
  .catalogTile img{width:100%;pointer-events:none}
  .catalogRow h3{margin:0 0 4px}
  .catalogRow p{font-size:13px}
  summary{cursor:pointer;font-weight:600;overflow-wrap:anywhere}
  .field label{flex:1;display:block;min-width:88px;font-size:13px}
  .field input,.field select{width:100px}
  .loading{position:fixed;left:50%;top:45%;transform:translateX(-50%);z-index:90;padding:12px 20px}
  [role=alert]{color:#913120}
  .bottom{border-top:1px solid #ddd}
</style>
