<script lang="ts">
 import type {Site} from './site-plan'
 let {s}:{s:Site}=$props()
 const v=$derived(s.v),u=$derived(Math.min(680/v.width,380/v.depth))
 const w=$derived(v.width*u),d=$derived(v.depth*u)
 const size=$derived(s.p.width*u/1000)
</script>
<svg viewBox={'-38 -38 '+(w+76)+' '+(d+76)} role="img" aria-label="Dimensioned site drawing with duct, supports and equipment">
 <rect width={w} height={d} fill="#f5f6f6" stroke="#283134" stroke-width="2"/>
 <text x={w/2} y="-15">Back wall · {v.width} m</text>
 <text transform={'translate(-15 '+d/2+') rotate(-90)'}>{v.depth} m</text>
 <text x={w/2} y={d+24}>Front</text>
 {#each s.objects as o}
  <rect x={o.min[0]*u} y={o.min[2]*u} width={(o.max[0]-o.min[0])*u} height={(o.max[2]-o.min[2])*u} fill="#bab7b2" stroke="#635f59"/>
 {/each}
 {#if s.equipment}
  {#each [s.equipment.shell,s.equipment.bench] as b}
   {#if b}
    <rect x={b.min[0]*u} y={b.min[2]*u} width={(b.max[0]-b.min[0])*u} height={(b.max[2]-b.min[2])*u}
     stroke="#27373c" fill={b===s.equipment.shell?'#e5eceb':'#a8c1bd'} stroke-dasharray={b===s.equipment.shell?'':'5 3'}/>
   {/if}
  {/each}
 {/if}
 <polyline points={s.points.map(([x,,z])=>[x*u,z*u].join(',')).join(' ')} fill="none" stroke={s.issues.length?'#b43b15':'#24595b'}
  stroke-linejoin="round" stroke-width={Math.max(3,size)}/>
 {#each s.parts as l}
  {const horizontal=$derived(l.a[0]!==l.b[0])}
  {#each l.supports as r}
   <path transform={'translate('+r.x*u+' '+r.z*u+') rotate('+(horizontal?0:90)+')'} d={'M0 '+(-size/2-4)+'v'+(size+8)} stroke="#15191a" stroke-width="3"/>
  {/each}
  <text x={(l.a[0]+l.b[0])*u/2+(horizontal?0:20)} y={(l.a[2]+l.b[2])*u/2+(horizontal?-size/2-7:4)}>{l.id}</text>
 {/each}
 <circle cx={v.startX*u} cy={s.points[0][2]*u} r="6" fill="white" stroke="#212529" stroke-width="2"/>
 <circle cx={s.end[0]*u} cy={s.end[2]*u} r="6" fill="#2ac49a" stroke="#172421" stroke-width="2"/>
</svg>
<div class="legend">
 {#each s.parts as l}<span>{l.id} · {l.lengthM.toFixed(3)} m</span>{/each}
 {#if s.equipment}<span>Drop · {s.equipment.drop.toFixed(3)} m</span>{/if}
</div>
<style>
 svg{width:100%;height:auto;max-height:45dvh;display:block}
 text{font:600 13px system-ui;text-anchor:middle;fill:#19252a;paint-order:stroke;stroke:white;stroke-width:3px}
 .legend{display:flex;gap:5px;flex-wrap:wrap}span{font:12px system-ui;padding:5px 8px;background:#edf3f2;border-radius:6px}
</style>
