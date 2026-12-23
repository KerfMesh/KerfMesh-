/** Run manually with node --expose-gc --import tsx examples/assembly-benchmark.ts */
import { strict as assert } from 'node:assert'
import { cpus, totalmem } from 'node:os'
import { crc32 } from 'node:zlib'
import { OrthographicCamera, Scene } from 'three'
import { assemblyFixture } from '../src/sdk/assembly-fixture'
import { prepareNavigation } from '../src/sdk/navigation-detail'
import { gltf } from '../src/sdk/gltf'
import { modelBounds, release, stage } from '../src/sdk/mesh-stage'
import { softwareRenderer } from '../src/sdk/software'

const width=640, height=480
Object.defineProperty(globalThis,'devicePixelRatio',{configurable:true,value:1})
const ms=(n:number)=>Math.round(1000*n)/1000
const memory=()=>process.memoryUsage().arrayBuffers
function summarize(values:number[]) {
  const sorted=values.slice().sort((a,b)=>a-b)
  return {median:ms((sorted[9]+sorted[10])/2),p95:ms(sorted[18])}
}
async function run(triangles:100000|1000000|10000000) {
  const {file,files}=assemblyFixture(triangles)
  const bytes=await file.arrayBuffer()
  const bin=await files[0].arrayBuffer()
  const start=performance.now()
  let firstPreviewMs:number|undefined, updates=0
  const imported=gltf(bytes,file.name,1,[{name:files[0].name,bytes:bin}],()=>{
    firstPreviewMs??=ms(performance.now()-start)
    updates++
  })
  const fileBytes=bytes.byteLength+bin.byteLength
  if (triangles===10000000) {
    await assert.rejects(imported,/one million triangles/)
    return {triangles,fileBytes,rejectedMs:ms(performance.now()-start)}
  }
  const parts=await imported
  const parsed=performance.now()
  assert.equal(parts.length,500)
  assert.equal(parts.reduce((n,p)=>n+p.positions.length/9,0),triangles)
  prepareNavigation(parts)
  const prepared=performance.now()
  const {next,materials}=stage(parts,false)
  const scene=new Scene()
  scene.add(...next)
  const camera=new OrthographicCamera(-.8,.8,.6,-.6,.01,20)
  let output:ImageData
  const renderer=softwareRenderer({getContext:()=>({
    createImageData:(w:number,h:number)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
    putImageData:(image:ImageData)=>{output=image},
  })} as unknown as HTMLCanvasElement)
  renderer.setSize(width,height)
  function render(i:number,zoom:number,moving=false) {
    camera.position.set(.8*Math.sin(i*.11),.55*Math.cos(i*.13),2)
    camera.lookAt(0,0,0)
    camera.zoom=zoom
    camera.updateProjectionMatrix()
    return renderer.render(scene,camera,moving ? '' : undefined)
  }
  const staged=performance.now()
  modelBounds(next)
  render(0,1)
  const first=performance.now()
  let sampledBytes=memory(),pixelCRC=0
  function frames(zoom:number,moving=false) {
    const times:number[]=[]
    for (let i=0;i<20;i++) {
      const before=performance.now()
      const reduced=render(i,zoom,moving)
      times.push(performance.now()-before)
      sampledBytes=Math.max(sampledBytes,memory())
      if (moving) assert.equal(reduced,500)
      else pixelCRC=crc32(output.data,pixelCRC)
    }
    return summarize(times)
  }
  const navigation=frames(1,true)
  const full=frames(1), detail=frames(6)
  const previewTriangles=parts.reduce((n,p)=>n+(p.navigation ?? p.positions).length/9,0)
  const times:number[]=[]
  for (let i=0;i<20;i++) {
    const before=performance.now()
    const bounds=modelBounds(next)
    times.push(performance.now()-before)
    assert.ok(!bounds.isEmpty())
  }
  const vertexBytes=next.reduce((n,m)=>n+Object.values(m.geometry.attributes)
    .reduce((sum,attr)=>sum+attr.array.byteLength,0),0)
  scene.clear()
  next.forEach(release)
  materials.dispose()
  renderer.dispose()
  return {triangles,fileBytes,firstPreviewMs,updates,decodeMs:ms(parsed-start),prepareMs:ms(prepared-parsed),
    stageMs:ms(staged-prepared),navigation,previewTriangles,
    firstDrawMs:ms(first-start),full,detail,bounds:summarize(times),vertexBytes,sampledBytes,pixelCRC}
}
console.log(JSON.stringify({node:process.version,cpu:cpus()[0]?.model,ram:totalmem(),width,height}))
for (const n of [100000,1000000,10000000] as const) {
  global.gc?.()
  const beforeBytes=memory()
  const result=await run(n)
  await new Promise(resolve=>setImmediate(resolve))
  global.gc?.()
  console.log(JSON.stringify({...result,beforeBytes,afterBytes:memory()}))
}
