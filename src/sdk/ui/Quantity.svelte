<script lang="ts">
 import type {Snippet} from 'svelte'
 import {openQuantity} from './quantity'
 let {children,unit,name,disabled=false,precision}:{
  children:Snippet;unit:string;name:string;disabled?:boolean;precision?:number
 }=$props()
</script>
<span class="km-value" style:--chars={unit.length}>
 {@render children()}
 <button type="button" class="km-unit" {disabled} data-unit={unit}
  title={'Adjust '+name} aria-label={'Adjust '+name} aria-haspopup="dialog"
  onclick={e=>openQuantity(e.currentTarget,name,precision)}></button>
</span>
