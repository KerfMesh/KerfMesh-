import type { DrawStats } from './contracts'
import type { Mesh } from './mesh-stage'

/** Keep frame recording allocation-free. Compute percentiles only on request.
 * WebGL submission time excludes asynchronous GPU work. */
export class DrawMeter {
  private readonly times=new Float64Array(60)
  private count=0
  private start=0
  private first?:number

  reset(start:number) {
    this.start=start
    this.count=0
    this.first=undefined
  }

  record(begin:number,end:number) {
    if (!this.count) this.first=end-this.start
    this.times[this.count++%this.times.length]=end-begin
  }

  snapshot(meshes:readonly Mesh[]):DrawStats {
    const samples=this.times.slice(0,this.count).sort()
    const n=samples.length
    const buffers=new Set<ArrayBufferLike>()
    let bytes=0
    for (const mesh of meshes) {
      for (const attribute of Object.values(mesh.geometry.attributes)) {
        const buffer=attribute.array.buffer
        if (buffers.has(buffer)) continue
        buffers.add(buffer)
        bytes+=buffer.byteLength
      }
    }
    return {
      vertexBytes:bytes,samples:n,firstDrawMs:this.first,
      medianMs:n ? (samples[(n-1)>>1]+samples[n>>1])/2 : undefined,
      p95Ms:n ? samples[Math.ceil(n*.95)-1] : undefined,
    }
  }
}
