<script lang="ts">
  import type { ImportProgress } from '../sdk'
  let {progress,staged}:{progress?:ImportProgress;staged:number}=$props()

  // Axonometric wire boxes from decoded world coordinates. No geometry
  // or partial document is installed in the live inspection viewport.
  const sketch=$derived.by(()=>{
    if (!progress) return
    const p=progress.boxes
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
    let path=''
    for (let i=0;i<p.length;i+=6) {
      const points=Array.from({length:8},(_,corner)=>{
        const x=p[i+(corner&1?3:0)], y=p[i+(corner&2?4:1)], z=p[i+(corner&4?5:2)]
        const u=.866*(x-z), v=.5*(x+z)-y
        left=Math.min(left,u); right=Math.max(right,u)
        top=Math.min(top,v); bottom=Math.max(bottom,v)
        return u+','+v
      })
      path+='M'+[1,3,2,6,4,5].map(j=>points[j]).join(' ')+'Z'+
        'M'+points[3]+' '+points[7]+' '+points[6]+'M'+points[7]+' '+points[5]
    }
    const pad=Math.max(right-left,bottom-top,1e-12)*.05
    return {path,view:[left-pad,top-pad,right-left+2*pad,bottom-top+2*pad].join(' ')}
  })
</script>

<small>ASSEMBLY PREVIEW · PART BOUNDS</small>
{#if sketch && progress}
<svg viewBox={sketch.view} role="img" aria-label="Decoded part bounds">
  <path d={sketch.path} fill="none" stroke="currentColor" stroke-width=".85" vector-effect="non-scaling-stroke"/>
</svg>
<div class="counts">{progress.parts} parts · {progress.triangles.toLocaleString('en-US')} triangles</div>
<p>{staged ? 'Preparing view · '+staged+' / '+progress.parts : progress.finishing ? 'Checking the assembly…' : 'Reading geometry…'}</p>
{:else}
<div class="waiting"></div>
<div class="counts">Opening locally…</div>
<p>Reading geometry…</p>
{/if}

<style>
  svg,.waiting { width:100%; display:block; height:clamp(70px,23dvh,168px); margin:12px 0; background:var(--canvas); border-radius:10px }
  small { font-size:10px; letter-spacing:.1em; color:var(--muted) }
  .counts { font-size:clamp(12px,3.7vw,15px); font-weight:600; font-variant-numeric:tabular-nums }
  p { color:var(--muted); margin:6px 0 12px; font-size:13px }
</style>
