<script lang="ts">
 import type {Layout} from './guides'
 let {view,dark=false}:{view:Layout;dark?:boolean}=$props()
 const origin=$derived(view.start)
</script>
<svg aria-hidden="true" class={{dark}}>
 {#each view.marks as m (m.way)}
  <g class={{active:m.selected,blocked:m.blocked}}>
   <line class="trail" x1={origin.x} y1={origin.y} x2={m.tip.x} y2={m.tip.y}/>
   <line class="leader" x1={m.tip.x} y1={m.tip.y} x2={m.tag.x} y2={m.tag.y}/>
   <circle cx={m.tip.x} cy={m.tip.y} r="3.5"/>
  </g>
 {/each}
 {#each view.marks as m (m.way)}
  <g class={{active:m.selected,blocked:m.blocked}} transform={'translate('+m.tag.x+' '+m.tag.y+')'}>
   {const width=$derived((m.label==='Straight'?58:44)+(m.blocked?10:0))}
   <rect x={-width/2} y="-13" {width} height="26" rx="13"/>
   <text y="4">{m.blocked?'× ':''}{m.label}</text>
  </g>
 {/each}
</svg>
<style>
 svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden;user-select:none}
 g{color:#21585c;--paper:#fff}
 .dark g{color:#c8ebe9;--paper:#152c30}
 g.active,.dark g.active{color:#008272;--paper:white}
 g.blocked,.dark g.blocked{color:#a03617;--paper:#fff4eb}
 .dark g.blocked{color:#ffc39d;--paper:#41241e}
 line{stroke:currentColor;stroke-linecap:round}
 .trail{stroke-width:3.6;stroke-dasharray:.1 7}
 .leader{stroke-width:2;stroke-dasharray:.1 5}
 circle{fill:currentColor;stroke:var(--paper);stroke-width:1.5}
 rect{fill:var(--paper);stroke:currentColor;stroke-width:1.25}
 text{font:650 11.5px system-ui;text-anchor:middle;fill:currentColor}
 .active rect{fill:currentColor;stroke:var(--paper);stroke-width:2}
 .active text{fill:var(--paper)}
 .active .trail{stroke-width:4}
 .dark .active .trail{stroke:#fff}
</style>
