/** Node 24: node --expose-gc --import tsx examples/instance-benchmark.ts
 * Compare Three.js scene preparation only. No WebGL context or draw timing. */
import { strict as assert } from 'node:assert'
import { assemblyFixture } from '../src/sdk/assembly-fixture'
import { gltf } from '../src/sdk/gltf'
import { stage,release } from '../src/sdk/mesh-stage'
import { DrawMeter } from '../src/sdk/draw-stats'

for (const triangles of [100000,1000000] as const) {
  const {file,files}=assemblyFixture(triangles)
  const parts=await gltf(await file.arrayBuffer(),file.name,1,
    [{name:files[0].name,bytes:await files[0].arrayBuffer()}])
  const measurements=[[],[]] as number[][]
  const vertexBytes:number[]=[]
  // Alternate order and exclude the initial pair.
  for (let pair=0;pair<=6;pair++) {
    for (const i of pair%2 ? [1,0] : [0,1]) {
      global.gc?.()
      const start=performance.now()
      const {next,materials,batches}=stage(parts,true,!!i)
      const ms=performance.now()-start
      try {
        if (pair) measurements[i].push(ms)
        vertexBytes[i]=new DrawMeter().snapshot(next).vertexBytes
        if (i) {
          assert.equal(batches?.instances,500)
          assert.equal(batches?.draws,1)
          assert.equal(next.filter(m=>m.layers.isEnabled(0)).length,0)
        }
      } finally {
        batches?.dispose()
        next.forEach(release)
        materials.dispose()
      }
    }
  }
  const medianMs=measurements.map(times=>{
    times.sort((a,b)=>a-b)
    return +((times[2]+times[3])/2).toFixed(2)
  })
  console.log({triangles,order:['individual','instanced'],medianMs,vertexBytes,
    instanceMatrixBytes:parts.length*16*Float32Array.BYTES_PER_ELEMENT})
}
