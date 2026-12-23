import { BufferAttribute, type BufferGeometry } from 'three'

/** Process a single borrowed part at a time. The geometry owns the cached attribute. */
export class EdgeCache {
  private cancel?:()=>void

  stop() {
    this.cancel?.()
  }

  prepare(geometries:BufferGeometry[],create:()=>Worker):Promise<boolean> {
    this.stop()
    const pending = geometries.filter(g=>!g.hasAttribute('kmEdge'))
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
          worker.postMessage(pending[index].getAttribute('position').array)
        } catch { finish(false,true) }
      }
      worker.onerror = worker.onmessageerror = ()=>finish(false,true)
      worker.onmessage = ({data}:MessageEvent<Uint8Array>)=>{
        if (this.cancel!==cancel) return
        const geometry = pending[index++]
        if (!(data instanceof Uint8Array) || data.length!==geometry.getAttribute('position').count)
          return finish(false,true)
        geometry.setAttribute('kmEdge',new BufferAttribute(data,1))
        if (index===pending.length) finish(true)
        else next()
      }
      next()
    })
  }
}
