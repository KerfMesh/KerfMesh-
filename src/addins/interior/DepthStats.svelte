<script lang="ts">
 import type {DepthReport} from '../../sdk/depth'
 import {download} from './format'
 let {report:r}:{report:DepthReport}=$props()
</script>
<details>
 <summary>Scan performance · {r.frames} frames</summary>
 <p>First review at frame {r.firstReadyFrame??'—'} · {r.pauses} tracking pauses · Lowest wall coverage {r.minCoveragePercent??'—'}%</p>
 <p>Worker round trip · last {r.workerMs.count} reports<br/>
 Median {r.workerMs.median} ms · p95 {r.workerMs.p95} ms</p>
 <p>{r.reportsOverInterval} of {r.reports} reports took longer than the 125 ms sampling interval. Timing and coverage do not measure accuracy.</p>
 <button onclick={()=>download('Depth-performance.json',JSON.stringify(r,null,2))}>Export scan performance</button>
 <p>Includes counts, timings and coverage only. No room dimensions or images.</p>
</details>
<style>
 details{font:14px/1.5 system-ui;border-block:1px solid #ddd;padding:9px 0}
 summary{cursor:pointer;font-weight:600}
 p{margin:6px 0;color:#444}
 button{min-height:44px;padding:6px 12px;border:1px solid #bbb;background:white;color:#222;border-radius:8px}
</style>
