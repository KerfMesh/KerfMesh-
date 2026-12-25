<script lang="ts">
 import Icon from '../../sdk/ui/Glyph.svelte'
 import {precision} from './format'
 import type {Item} from './design'
 let {preview,valid,previewChange,impact,warning,ar,turn,move,cancel,place,findSpace}:{
  preview:Item;valid:boolean;previewChange:boolean;impact:string;warning:string
  ar?:(()=>void);turn:()=>void;move:(x:number,z:number)=>void
  cancel:()=>void;place:()=>void;findSpace:()=>void
 }=$props()
</script>
<div class="placingBar" role="group" aria-label="Placement preview">
 <span role="status" aria-atomic="true">{valid?preview.kind+(preview.link?' · linked':''):'Blocked by '+warning} · {preview.rotation}° · {precision(preview.x)} × {precision(preview.z)} m {impact}</span>
 {#if ar}<button onclick={ar}>Camera</button>{/if}
 <button aria-label="Turn preview"  onclick={turn}><Icon name="rotate"/></button>
 {#if !valid}<button onclick={findSpace}>Find space</button>{/if}
 <button aria-label="Move left 5 cm" onclick={()=>move(preview.x-.05,preview.z)}>←</button>
 <button aria-label="Move toward back 5 cm" onclick={()=>move(preview.x,preview.z-.05)}>↑</button>
 <button aria-label="Move toward front 5 cm" onclick={()=>move(preview.x,preview.z+.05)}>↓</button>
 <button aria-label="Move right 5 cm" onclick={()=>move(preview.x+.05,preview.z)}>→</button>
 <button onclick={cancel}>Cancel</button><button class="primaryKM" disabled={!valid} onclick={place}>{previewChange?'Confirm swap':'Place'}</button>
</div>
