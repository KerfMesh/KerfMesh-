<script lang="ts">
 import type {V} from './model'
 import type {Site} from './site-plan'
 import type {Studio} from '../../sdk/studio'
 let {studio,v,site,close}:{studio:Studio;v:V;site?:Site;close:()=>void}=$props()
</script>
{#await import('./ShopPanel.svelte')}
 <p role="status">Opening fabrication tools…</p>
{:then component}
 <component.default {studio} {v} {site} {close}/>
{:catch}
 <p role="alert">Fabrication tools unavailable. Check your connection.</p>
 <button onclick={close}>Close</button>
{/await}
