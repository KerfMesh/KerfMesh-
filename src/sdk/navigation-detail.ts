import type { Part } from './document'
import { partBounds } from './import-progress'

/** Cluster the corners of a repeated definition once. Keep the mean position
 * per cell and discard triangles whose corners collapse into the same cell. */
function simplify(p:Float32Array,bytes:number) {
  const box=partBounds(p)
  const side=6
  const scale=[0,1,2].map(i=>side/(box[i+3]-box[i] || 1))
  const sums=new Float64Array(side**3*4)
  function key(i:number) {
    const x=Math.min(side-1,Math.floor((p[i]-box[0])*scale[0]))
    const y=Math.min(side-1,Math.floor((p[i+1]-box[1])*scale[1]))
    const z=Math.min(side-1,Math.floor((p[i+2]-box[2])*scale[2]))
    return 4*(x+side*(y+side*z))
  }
  for (let i=0;i<p.length;i+=3) {
    const k=key(i)
    sums[k]+=p[i]; sums[k+1]+=p[i+1]; sums[k+2]+=p[i+2]; sums[k+3]++
  }
  const out=new Float32Array(Math.min(p.length*.7,bytes/4))
  let n=0
  function write(k:number) {
    const count=sums[k+3]
    out[n++]=sums[k]/count
    out[n++]=sums[k+1]/count
    out[n++]=sums[k+2]/count
  }
  for (let i=0;i<p.length;i+=9) {
    const a=key(i),b=key(i+3),c=key(i+6)
    if (a===b || b===c || c===a) continue
    if (n+9>out.length) return
    write(a); write(b); write(c)
  }
  if (n>=9) return out.slice(0,n)
}

/** Called in the disposable mesh worker. Never replace inspection buffers. */
export function prepareNavigation(parts:Part[]) {
  if (parts.length<32 || parts.reduce((n,p)=>n+p.positions.length,0)<900000) return
  const cache=new Map<Float32Array,Float32Array|undefined>()
  let remaining=2*1024*1024
  for (const part of parts) {
    const base=part.repeat?.base
    const surface=part.appearance?.surface
    if (!base || base.length<9*160 || part.uv || part.surfaceUV || part.appearance?.map ||
        (surface && (surface.map || surface.alphaMode!=='OPAQUE'))) continue
    if (!cache.has(base)) {
      const reduced=remaining>=36 ? simplify(base,remaining) : undefined
      cache.set(base,reduced)
      remaining-=reduced?.byteLength ?? 0
    }
    part.navigation=cache.get(base)
  }
}

/** One trailing full draw, including wheel/pinch gestures and zoom buttons. */
export class NavigationPulse {
  private timer?:ReturnType<typeof setTimeout>
  get active() { return this.timer!==undefined }
  constructor(private readonly restore:()=>void) {}
  move() {
    this.stop()
    this.timer=setTimeout(()=>{
      this.timer=undefined
      this.restore()
    },160)
  }
  stop() {
    clearTimeout(this.timer)
    this.timer=undefined
  }
}
