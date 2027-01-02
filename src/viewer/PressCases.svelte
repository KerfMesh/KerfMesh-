<script lang="ts">
  import { experiments, captureMargin, type Experiment, type PressFrame, type StitchSettings } from '../sdk/stitch-study'
  let {s,p,choose,peakFeed}:{
    s:PressFrame;p:StitchSettings;choose:(mode:Experiment)=>void;peakFeed:number
  }=$props()
  let dialog:HTMLDialogElement
  let info=$state(false)
  const cases=Object.keys(experiments) as Experiment[]
  const notes:Record<Experiment,string>={
    revised:'Wheel, two cam tracks and linked needles',
    locked:'Hold the spindle at zero',
    cutA:'Park the feed needle',
    cutB:'Park the pickup needle',
    stall:'Limit the wheel to 5 mN·m',
    jam:'Insert a stop in the A guide',
    noGuide:'Disable the loop spreader',
    original:'Bare jaw seat and fixed feet',
    weak:'Softer pads at 16 N/mm',
    loose:'Spring travel disabled',
    skid:'Foot friction reduced to 0.07',
    misaligned:'Pickup shifted 0.03 mm',
    thick:'Cloth increased to 1.2 mm',
    short:'Only 45 mm left to pay out',
    snag:'Higher resistance during loop closure',
    low:'1 N through a 4 mm stroke',
  }
  export function open(details=false) {
    info=details
    dialog.showModal()
  }
</script>
<dialog bind:this={dialog} aria-label="Stitch test settings">
  <div class="top">
    <b>{info?'Model assumptions':'Choose a test'}</b>
    <button aria-label="Close test settings" onclick={()=>dialog.close()}>✕</button>
  </div>
  {#if info}
    <p>Only the wheel receives torque. Its shaft turns two cams. Slotted rockers move guided pins and drive the needles through {p.thicknessMM} mm cloth. The tail starts anchored. All loads are estimates.</p>
    <div class="numbers">
      <span>Needle links</span><b>{s.drive.disconnected.length?s.drive.disconnected.at(-1)?.toUpperCase()+' disconnected':'A and B engaged'}</b>
      <span>Wheel position</span><b>{Math.round(s.phase*360)}°</b>
      <span>Peak / limit</span><b>{(s.drive.peakNm*1000).toFixed(1)} / {(p.torqueNm*1000).toFixed(1)} mN·m</b>
      <span>Drive / load</span><b>{(s.drive.torqueNm*1000).toFixed(2)} / {(s.drive.loadNm*1000).toFixed(2)} mN·m</b>
      <span>A / B travel</span><b>{(10.5-s.pose.a).toFixed(2)} / {(10.5-s.pose.b).toFixed(2)} mm</b>
      <span>Flat pickup margin</span><b>{captureMargin(p).toFixed(3)} mm</b>
      <span>Loaded pickup margin</span><b>{s.pickupMarginMM===null?'Pending':s.pickupMarginMM.toFixed(3)+' mm'}</b>
      <span>Peak jaw load / grip</span><b>{s.maxGripLoadN.toFixed(2)} / {s.thread.gripN.toFixed(2)} N</b>
      <span>Peak feed / traction</span><b>{peakFeed.toFixed(2)} / {(p.footMu*p.clampN).toFixed(2)} N</b>
      <span>Press work / budget</span><b>{s.workMJ.toFixed(1)} / {(p.inputN*p.travelMM*p.efficiency).toFixed(1)} mJ</b>
      <span>Spring stroke</span><b>{(s.thread.strokeM*1000).toFixed(1)} / {p.takeUpMM/2} mm</b>
      <span>Peak slack</span><b>{s.maxSlackMM.toFixed(2)} mm</b>
    </div>
    <p>At the original closed seat a 0.182 mm strand has 0.024 mm clearance. The narrow tip could still trap it. The original loop crosses the keeper fingers and the feet sit 0.145 mm above the cloth.</p>
    <p>The revised jaws open a 0.22 mm channel per side and use raised seats with 0.035 mm pads. The model assumes a 3 N walking foot and energy stored from an 18 N press through 4 mm with 64% efficiency. A 7 mm reel and a spring keep the eye threaded.</p>
    <p>Cloth bends with the needle and lifts as the shaft withdraws. The model estimates 850 N/m support stiffness. Thread tension drives each loop against sliding resistance after the fork or jaw releases it.</p>
    <p>The wheel has a {p.periodS} s minimum turn time. The model checks selected contacts and estimates how the thread bends along guides. A prototype must still demonstrate cam clearance, loop interlocking and seam strength.</p>
  {:else}
    <p>Each test starts a fresh swatch and stops on the first failed check.</p>
    {#each cases as mode}
      <button class={['case',{chosen:mode===s.mode}]} onclick={()=>{dialog.close();choose(mode)}}>
        <b>{experiments[mode]}</b><span>{notes[mode]}</span>
      </button>
    {/each}
  {/if}
</dialog>
<style>
  dialog {padding:16px 20px 22px;max-height:90dvh;max-width:min(94vw,470px);width:100%;margin:auto;
    background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:18px;font-size:16px}
  dialog::backdrop {background:#0a132057}
  .top,.case {display:flex;align-items:center;justify-content:space-between}
  .top {font-size:19px;letter-spacing:-.3px}
  .top button {min-width:42px;min-height:42px}
  p {line-height:1.45;margin:12px 0}
  .case {width:100%;padding:12px 8px;min-height:50px;text-align:left;gap:12px;font-size:14px}
  .case span {text-align:right;color:var(--muted);flex:1;line-height:1.3}
  .chosen {background:var(--canvas);box-shadow:inset 3px 0 var(--fg)}
  .numbers {display:grid;grid-template-columns:1fr auto;gap:12px 6px;font-size:14px;line-height:1.35;
    font-variant-numeric:tabular-nums;background:var(--canvas);padding:14px;border-radius:12px}
  .numbers b {text-align:right}
</style>
