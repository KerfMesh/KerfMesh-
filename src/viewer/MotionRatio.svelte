<script lang="ts">
  import Quantity from '../sdk/ui/Quantity.svelte'
  let {index, input=$bindable(), output=$bindable()}: {
    index:number; input?:number; output?:number
  }=$props()
  const driver=$derived(index?'Follower '+(index+1)+' input':'Input ratio')
  const follower=$derived(index?'Follower '+(index+1)+' output':'Output ratio')
</script>
<div class="ratio">
  <div><small>INPUT</small>
    <Quantity name={driver} unit="" bind:value={input}>
      <input aria-label={driver} type="text" role="spinbutton" inputmode="numeric" min="1" max="10000" step="1"/>
    </Quantity>
  </div>
  <span>∶</span>
  <div><small>OUTPUT</small>
    <Quantity name={follower} unit="" bind:value={output}>
      <input aria-label={follower} type="text" role="spinbutton" inputmode="numeric" min="1" max="10000" step="1"/>
    </Quantity>
  </div>
</div>
<style>
  .ratio { display:grid; grid-template-columns:minmax(0,1fr) 10px minmax(0,1fr); align-items:end; gap:5px; margin-block:10px }
  .ratio span { padding-bottom:9px }
  small { display:block; font:600 10px var(--font); letter-spacing:1.25px; margin:4px 0 6px }
  input { --km-input-height:calc(1lh + 20px); font-size:14px; color:white; background:var(--canvas); border:1px solid #41454d; padding:9px 6px }
</style>
