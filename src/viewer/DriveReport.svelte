<script lang="ts">
  import type {motionPlayback} from './motion-playback.svelte'
  import type {RotaryDrive} from '../sdk/assembly-motion'
  import ActuatorControls from './ActuatorControls.svelte'
  let {studio,linked,player,motor}:{studio?:import('../sdk/studio').Studio;linked:import('./assembly-preview.svelte').AssemblyPreview;player:ReturnType<typeof motionPlayback>;motor:RotaryDrive}=$props()
  const data=$derived(player.info??motor.report(true))
  const fmt=(n:number)=>Number(n.toPrecision(3))
</script>
<div class="drive-report">
  <div class="load"><strong>{data.rpm.toFixed(1)} rpm</strong> <span>Drive {fmt(data.torque)} N·m</span></div>
  <div class="controls">
    <button disabled={!player.info} onclick={()=>player.drive(-1)}>Reverse</button>
    <button disabled={!player.info} onclick={()=>player.drive(0)}>Coast</button>
    <button disabled={!player.info} onclick={()=>player.drive(1)}>Forward</button>
  </div>
  <div class="load">{linked.controls?'Pitch change':'Linked angles'} <span>Gravity {fmt(data.gravity)} N·m</span></div>
  <div class="angles">{#each data.angles as a}<b>{a.toFixed(1)}°</b>{/each}</div>
  {#if linked.controls}
    <p>Each grip turns with the shaft. Signs show pitch change from the imported pose.</p>
    <ActuatorControls {studio} {linked} context={()=>player.context(motor)} update={player.retune} forces={data.reactions}/>{/if}
  <details>
    <summary>Simulation assumptions</summary>
    <p>Example motor and damping. Uses assembly gravity and material densities at opening. Unassigned parts use 2,700 kg/m³.</p>
    {#each motor.notes as note}<p>{note}</p>{/each}
    <p>One driven axis. No aerodynamic or contact forces.</p>
  </details>
  {#if player.fault}<p role="alert">{player.fault}</p>{/if}
</div>
<style>
 .drive-report{grid-column:1/-1;font-size:12px;font-variant-numeric:tabular-nums}
 .angles,.load,.controls{display:flex;align-items:center;justify-content:space-between;gap:4px;flex-wrap:wrap;margin:6px 0}
 .angles b,button{flex:1;background:#30333a;border:1px solid #474b54;font:inherit;color:white;border-radius:7px;padding:9px 4px;text-align:center}
 .angles b{background:transparent;padding:5px 2px}
 summary{cursor:pointer;padding:7px 0}
 .load span,p{color:#c2c7d0}
 p{line-height:1.45}
 button:disabled{opacity:.55}
</style>
