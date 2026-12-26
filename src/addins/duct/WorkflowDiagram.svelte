<script lang="ts">
 import {sheetExample} from './workflow'
 let {index}:{index:number}=$props()
 const gradient=$props.id()
</script>
<div class="diagram">
 {#if index===3}
  {const x=$derived(sheetExample())}
  <div class="receipt">
   <div><span>{x.width} × {x.height} mm · {x.length} m</span><strong>{x.net.toFixed(2)} m²</strong></div>
   <div><span>With {x.stock}% extra stock</span><strong>{x.bill?.toFixed(2)} m²</strong></div>
   <div><span>{x.bill?.toFixed(2)} m² × ₹{x.rate}/m²</span><strong>₹{x.total.toLocaleString('en-IN')}</strong></div>
  </div>
 {:else if index===2||index===6||index===8}
  <div class="receipt">
   {#each index===2?[['Sheet metal','₹/m² or ₹/kg'],['Purchased pipe','₹/m'],['Elbow and support','₹ each']]:index===6?[['Sheet thickness','mm'],['Canopy sheet','₹/m² or ₹/kg'],['Extra stock','%']]:[['Materials and installation','₹'],['Labour and delivery','₹'],['Discount, reserve and tax','%']] as row}
    <div><span>{row[0]}</span><strong>{row[1]}</strong></div>
   {/each}
  </div>
 {:else if index===1||index===9}
  <svg class="parts" viewBox="0 0 320 108" aria-hidden="true" fill="#aec5ca" stroke="#244c52" stroke-linejoin="round" stroke-width="1.5">
   {#if index===1}
    <path d="M28 29L56 17a21 24 0 0 1 20 43L48 72"/>
    <ellipse cx="38" cy="51" rx="21" ry="24" fill="#e2efed"/>
    <ellipse cx="38" cy="51" rx="16" ry="19" fill="#43676c"/>
    <path d="M128 31l28-13h44v43l-28 13h-44zM128 31h44l28-13m-28 13v43"/>
    <path d="M128 31h44v43h-44z" fill="#43676c"/>
    <path d="M223 41l26-14h60v33l-26 14h-60zM223 41h60l26-14m-26 14v33"/>
    <path d="M223 41h60v33h-60z" fill="#43676c"/>
   {:else}
    {#each [35,140,244] as x}
     <path transform={'translate('+x+' 0)'} d="M0 15h30l15 15v43H0zM30 15v15h15M9 42h26M9 51h26M9 60h16" fill="#fff"/>
    {/each}
   {/if}
   {#each index===1?['Round','Square','Rectangle']:['.kmduct','CSV','Report'] as label,i}
    <text x={54+i*105} y="97">{label}</text>
   {/each}
  </svg>
 {:else}
  <svg class="room" viewBox="0 0 336 148" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round" stroke="#485f68" stroke-width="1.2">
   <defs><linearGradient id={gradient} x2="0" y2="1"><stop stop-color="#eef8f7"/><stop offset="1" stop-color="#89a6ad"/></linearGradient></defs>
   <path d="M44 40L132 8l157 26v72l-88 32L44 112Z" fill="#f9fbfb"/>
   <path fill="#dce7e9" d="M44 40L132 8v72l-88 32Z"/>
   <path fill="#edf3f3" d="M44 112l88-32 157 26-88 32Z"/>
   <g stroke="#a9bcbd" stroke-width=".7">
    {#each [1,2,3] as n}
     <path d={'M'+(44+22*n)+' '+(112-8*n)+'l157 26M'+(44+39.25*n)+' '+(112+6.5*n)+'l88-32'}/>
    {/each}
   </g>
   <path fill="none" stroke-dasharray="4 4" stroke="#879da2" d="M44 40l157 26 88-32M201 66v72"/>
   <g fill={'url(#'+gradient+')'}>
    <path d="M80 44l61-22 108 18v10L141 32 80 54Z"/>
    <path d="M80 44l61-22 108 18-9 5-98-16-51 18Z" fill="#d8ebeb"/>
    <path d="M91 47v10l51-18 98 16V45l-98-16Z" fill="#72949b"/>
    <path d="M240 45l9-5v26l-9 5Z" fill="#35565b"/>
    <path d="M229 43l11 2v26l-11-2Z"/>
    <path d="M208 77l12-16 27 4 14 18v6l-47-7Z" fill="#78989d"/>
    <path d="M199 80l16-15 25 4 12 18v6l-53-8Z"/>
    <path d="M199 80l53 7 9-4m-9 4v6l9-4M240 69l7-4"/>
   </g>
   <path d="M111 23v30l8-3V20M164 14v34l8 1V15M207 21v34l8 1V22" fill="none" stroke="#1c635e"/>
   {#if index===0}
    <g stroke="#12675d" fill="none">
     <path d="M35 40v72m-4-72h8m-8 72h8M74 119l96 16m-94-20l-4 8m100 8l-4 8M224 137l72-26m-74 22l4 8m68-34l4 8"/>
    </g>
    <text x="17" y="80">3 m</text><text x="121" y="142">6 m</text><text x="268" y="140">4 m</text>
   {:else if index===4}
    <path fill="#cad7d7" d="M116 47l16-6 16 3v67l-16 6-16-3zM116 47l16 3 16-6m-16 6v67"/>
    <path d="M77 90l36-13 48 8 34-12" fill="none" stroke="#13786a" stroke-dasharray="3 5" stroke-width="3"/>
   {:else}
    <path fill="#d7e2e4" d="M195 98l20-7 48 8-20 7Z"/>
    <path d="M195 98v17m48-9v17m20-24v17m-68-13l48 8 20-7" stroke-width="2"/>
    <path d="M203 98l12-4m-4 5l12-4m-4 5l12-4m-4 5l12-4m-4 6l12-5" stroke="#28685f"/>
   {/if}
  </svg>
 {/if}
</div>
<style>
 .diagram{display:grid;place-items:center;background:#edf4f3;border-radius:12px;overflow:hidden;color:#204a46}
 svg{display:block;width:100%;max-height:clamp(100px,20dvh,158px);padding:6px;box-sizing:border-box}
 .room,.parts{background:radial-gradient(#c8d9d8 .8px,transparent 1px) 0 0/13px 13px}
 .parts{max-height:128px}
 text{font:600 13px system-ui;stroke:none;fill:#204a46;text-anchor:middle}
 .receipt{width:100%;padding:6px 15px;font-size:.925rem;box-sizing:border-box}
 .receipt div{display:flex;gap:10px;justify-content:space-between;padding:8px 0}
 .receipt div+div{border-top:1px solid #cfdfdd}
 .receipt strong{font:650 .925rem system-ui;white-space:nowrap;font-variant-numeric:tabular-nums}
 @media(max-height:700px){svg{max-height:93px}}
 @media(max-height:600px){svg{display:none}}
</style>
