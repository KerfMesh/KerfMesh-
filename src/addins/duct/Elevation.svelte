<script lang="ts">
 import {planGesture} from './plan-gesture'
 import {projected} from './span-projection'
 import type {Site} from './site-plan'
 import type {Changes} from '../../sdk/studio'
 import type {XYZ} from '../../sdk/contracts'
 import {extent} from './blower'
 let {s,change}:{s:Site;change:(c:Changes)=>void}=$props()
 const f=$derived(s.fan!),v=$derived(s.v),axis=$derived(f.axis)
 const size=$derived(axis===0?v.width:v.depth)
 const box=$derived(extent(v,f))
 const scale=$derived(Math.min(340/(box.high[axis]-box.low[axis]),170/box.high[1]))
 const left=$derived(180-scale*box.center[axis])
 const project=(p:XYZ)=>[left+p[axis]*scale,186-p[1]*scale]
 const start=$derived(project(f.center)),cut=$derived(project(f.exit))
 const r=$derived(Math.max(8,scale*f.half))
 const top=$derived(186-v.height*scale)
 const roof=$derived(186-f.floor*scale)
 function begin(start:PointerEvent,svg:SVGSVGElement){
  const xy=svg.getScreenCTM()
  if(!xy?.a)return
  const source=s,factor=f.sign/(scale*xy.a)
  return {finish(e:PointerEvent){
   const dx=e.clientX-start.clientX
   if(source!==s||Math.abs(dx)<=Math.max(6,Math.abs(e.clientY-start.clientY)))return
   const n=v.fanReach+dx*factor
   if(n>=.15&&n<=30)change({fanReach:+n.toFixed(2)})
  }}
 }
</script>
<svg viewBox="0 0 360 202" role="img" aria-label="Side elevation from duct to blower" {@attach (node:SVGSVGElement)=>planGesture(node,begin)}>
 <rect x={left} y={top} width={size*scale} height={186-top} fill="white" stroke="#718086" stroke-width="2"/>
 {#if f.roof}<line x1={left} x2={left+size*scale} y1={roof} y2={roof} stroke="#445059" stroke-width="3"/>{/if}
 {#each s.equipment?[s.equipment,...s.branchHoods]:s.branchHoods as e}
  {const x=$derived(project(e.end)[0])}
  {const y=$derived(186-e.top*scale)}
  {const w=$derived((e.shell.max[axis]-e.shell.min[axis])*scale)}
  {const lo=$derived(project(e.shell.min)[0])}
  <line x1={x} y1={project(e.end)[1]} x2={x} y2={y} stroke="#677882" stroke-width={Math.max(4,scale*(e.neck.max[axis]-e.neck.min[axis]))}/>
  <path d={'M'+(lo+w*.2)+' '+y+'h'+(w*.6)+'l'+(w*.2)+' '+(scale*e.hood.h/1000)+'h-'+w+'Z'} fill="#91a2a8" stroke="#47575b"/>
 {/each}
 {#if s.branches.length||s.parts.some(l=>l.taperM)}
  {#each [...s.parts,...s.branches] as l}
   {const section=$derived(projected(l,project(l.a),project(l.b),scale,'height'))}
   <g transform={section.transform}>
    <title>{l.id} · {l.p.label}</title>
    <polygon points={section.points} fill="#677882"/>
    <circle r={section.half} fill="#677882"/>
   </g>
  {/each}
 {:else}
  <polyline points={s.points.map(project).join(' ')} stroke="#677882" fill="none" stroke-width={Math.max(4,scale*s.p.height/1000)}/>
 {/if}
 <polyline points={f.points.map(project).join(' ')} stroke="#087d71" fill="none" stroke-width={Math.max(4,scale*s.p.height/1000)}/>
 <circle cx={cut[0]} cy={cut[1]} r="7" stroke="#bc5715" fill="none" stroke-width="2"/>
 <g transform={'translate('+start.join(' ')+')'}>
  <path d={'M-'+r+' '+(roof-start[1])+'V0H'+r+'V'+(roof-start[1])} stroke="#46565a" stroke-width="2" fill="none"/>
  <path d={'M0 0V-'+(r+7)} stroke="#46565a" stroke-width="7"/>
  <circle {r} fill="#18343a"/>
  <path d="M0 0V-5M0 0L4 3M0 0L-4 3" stroke="white" stroke-linecap="round" stroke-width="3"/>
 </g>
 <text x={left+size*scale/2} y="177" text-anchor="middle">Kitchen</text>
</svg>
<small>Drag sideways to adjust reach. The ring marks the exit.</small>
<style>
 svg{display:block;width:100%;max-height:29svh;background:#f2f5f6;border-radius:10px;touch-action:pan-y;cursor:ew-resize}
 text{font:12px system-ui;fill:#55666a}
 small{color:#46575d}
</style>
