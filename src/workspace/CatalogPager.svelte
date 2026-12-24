<script lang="ts">
 import {pageSize} from './catalog-page'
 let {count,end=$bindable(),turn}:{count:number;end:number;turn:()=>void}=$props()
 const pages=$derived(Math.ceil(count/pageSize))
 const page=$derived(Math.min(pages,end/pageSize))
 function jump(n:number){end=n*pageSize;turn()}
</script>
{#if pages>1}
 <nav aria-label="Component pages">
  <button aria-label="First page" disabled={page<=1} onclick={()=>jump(1)}>«</button>
  <button disabled={page<=1} onclick={()=>jump(page-1)}>Previous</button>
  <span aria-live="polite">{page} / {pages}</span>
  <button disabled={page===pages} onclick={()=>jump(page+1)}>Next</button>
  <button aria-label="Last page" disabled={page===pages} onclick={()=>jump(pages)}>»</button>
 </nav>
{/if}
<style>
 nav{display:flex;align-items:center;justify-content:center;gap:5px;margin:10px 0;flex-wrap:wrap}
 span{font:500 13px system-ui;font-variant-numeric:tabular-nums;padding:4px}
 button{min-height:42px;min-width:36px;padding:6px 9px;background:transparent;color:inherit;border:1px solid #8887;border-radius:8px;font:inherit;cursor:pointer}
 button:disabled{opacity:.4;cursor:default}
 button:hover:enabled{box-shadow:inset 0 0 0 1px currentColor}
</style>
