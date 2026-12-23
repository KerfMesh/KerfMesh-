import type { Part } from './document'

/** Closed world boxes stored as min XYZ followed by max XYZ, in metres. */
export interface ImportProgress {
  readonly boxes: Float32Array
  readonly parts: number
  readonly triangles: number
  readonly finishing: boolean
}
export interface MeshReadOptions {
  progress?:(snapshot:ImportProgress)=>void
  navigation?:boolean
}

export function partBounds(p:Float32Array) {
  let x=p[0],y=p[1],z=p[2],X=x,Y=y,Z=z
  for (let i=3;i<p.length;i+=3) {
    x=Math.min(x,p[i]); X=Math.max(X,p[i])
    y=Math.min(y,p[i+1]); Y=Math.max(Y,p[i+1])
    z=Math.min(z,p[i+2]); Z=Math.max(Z,p[i+2])
  }
  return [x,y,z,X,Y,Z]
}

/** Snapshots own their data. The reader can discard intermediate updates. */
export function progressStream(notify?:MeshReadOptions['progress']) {
  const boxes=new Float32Array(500*6)
  let parts=0,triangles=0,last=0
  function send(finishing:boolean) {
    last=triangles
    notify?.({boxes:boxes.slice(0,6*parts),parts,triangles,finishing})
  }
  return {
    append(part:Part) {
      if (!notify) return
      if (parts>=500) throw Error('Assembly too large')
      boxes.set(partBounds(part.positions),parts*6)
      parts++
      triangles+=part.positions.length/9
      if (parts%32===0 || triangles-last>=100000) send(false)
    },
    finish() {
      if (last) send(true)
    },
  }
}
