import { BufferAttribute, type BufferGeometry } from 'three'

/** Process a single borrowed part at a time. The geometry owns the cached attribute. */
export class EdgeCache {
  private cancel?:()=>void

  stop() {
    this.cancel?.()
  }

  prepare(geometries:BufferGeometry[],create:()=>Worker,silhouettes=false):Promise<boolean> {
    this.stop()
    const pending = geometries.filter(g=>!g.hasAttribute('kmEdge') || (silhouettes && !g.hasAttribute('kmAdjacent')))
    if (!pending.length) return Promise.resolve(true)
    return new Promise((resolve,reject)=>{
      const worker = create()
      let index = 0
      const finish = (ok:boolean,failed=false)=>{
        if (this.cancel!==cancel) return
        this.cancel = undefined
        worker.terminate()
        if (failed) reject(Error('Cannot prepare model edges. Try Shaded.'))
        else resolve(ok)
      }
      const cancel = this.cancel = ()=>finish(false)
      const next = ()=>{
        try {
          // Clone through the message channel. Positions remain available for picks.
          worker.postMessage({positions:pending[index].getAttribute('position').array,silhouettes})
        } catch { finish(false,true) }
      }
      worker.onerror = worker.onmessageerror = ()=>finish(false,true)
      worker.onmessage = ({data}:MessageEvent<{flags:Uint8Array;adjacent?:Int16Array}>)=>{
        if (this.cancel!==cancel) return
        const geometry = pending[index++]
        const count = geometry.getAttribute('position').count
        if (!(data?.flags instanceof Uint8Array) || data.flags.length!==count ||
            (silhouettes && (!(data.adjacent instanceof Int16Array) || data.adjacent.length!==3*count)))
          return finish(false,true)
        if (!geometry.hasAttribute('kmEdge')) geometry.setAttribute('kmEdge',new BufferAttribute(data.flags,1))
        if (data.adjacent) geometry.setAttribute('kmAdjacent',new BufferAttribute(data.adjacent,3,true))
        if (index===pending.length) finish(true)
        else next()
      }
      next()
    })
  }
}
