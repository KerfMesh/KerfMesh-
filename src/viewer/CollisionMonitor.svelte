<script lang="ts">
  import { untrack } from 'svelte'
  import { checkClearance, driveLinks, maxFollowers, type MotionStudy, type Part, type XYZ } from '../sdk'
  import { movingPairs, priorityReading } from './collision-monitor'

  let { parts, study, playing, mark }: {
    parts: Part[]
    study: MotionStudy
    playing: boolean
    mark: (ends?: [XYZ,XYZ]) => void
  } = $props()

  let message = $state('')
  let warning = $state(false)
  const names = $derived(new Map(parts.map((part,i) => [part.id, (i+1) + ' · ' + part.name])))

  $effect(() => {
    const playback = playing
    const visible = parts
    // Track edits immediately. During playback read only the latest pose when
    // the previous check has finished, so frames never queue worker requests.
    const paused = playback ? undefined : study
    const job = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    warning = false
    message = playback ? 'Sampling motion…' : 'Checking pose…'

    async function check() {
      const pose = paused ?? untrack(() => study)
      try {
        const moving = [pose.frame.partId,...driveLinks(pose).map(link => link.partId)]
        const pairs = movingPairs(visible.map(p => p.id),moving,maxFollowers)
        const rows = await checkClearance(visible,pose,pairs,job.signal)
        if (job.signal.aborted) return
        const row = priorityReading(rows)
        const [a,b] = row.pair
        const position = pose.kind === 'revolute'
          ? +(pose.angleRad * 180 / Math.PI).toFixed(2) + '°' : +(pose.distanceM * 1000).toFixed(3) + ' mm'
        const status = row.status === 'crossing' ? 'Surfaces cross' : row.status === 'contact'
          ? 'Touch or overlap' : 'Gap ' + (row.gapM < 1e-6 ? '< 0.001' : (row.gapM * 1000).toFixed(3)) + ' mm'
        warning = row.status !== 'gap'
        message = (playback ? 'Sample ' + position : 'Mesh') + ' · ' + status + ' · ' + names.get(a) + ' ↔ ' + names.get(b)
        if (playback) timer = setTimeout(check,250)
        else if (warning) mark(row.ends)
      } catch (reason) {
        if (job.signal.aborted) return
        warning = true
        message = reason instanceof Error ? reason.message : 'Collision check unavailable.'
      }
    }

    timer = setTimeout(check,playback ? 0 : 160)
    return () => {
      clearTimeout(timer)
      job.abort()
      mark()
    }
  })
</script>

<div class={{warning}} role="status" aria-label="Collision result" aria-live={playing ? 'off' : 'polite'} title={message}>{message}</div>

<style>
  div { flex:none; margin:0 0 4px; font-size:12px; line-height:1.35; color:#cbd0d8;
    overflow-wrap:anywhere; overflow:auto; max-height:3em; font-variant-numeric:tabular-nums; }
  .warning { color:#ffd396; }
</style>
