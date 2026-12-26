// Run from the main checkout with node --import tsx scripts/bench-opaque.mjs ../base
// Use a clean v123 worktree for ../base, sharing this checkout's node_modules.
// The camera and resolution match Device checks. No GPU, DOM or presentation costs.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {Scene,OrthographicCamera} from 'three'
import {softwareRenderer} from '../src/sdk/software.ts'
import {assemblyFixture} from '../src/sdk/assembly-fixture.ts'
import {gltf} from '../src/sdk/gltf.ts'
import {stage,release} from '../src/sdk/mesh-stage.ts'
import {stats} from '../tools/device/metrics.js'

assert.ok(process.argv[2],'Supply the baseline checkout path.')
const baseline=await import(pathToFileURL(resolve(process.argv[2],'src/sdk/software.ts')).href)
assert.notEqual(baseline.softwareRenderer,softwareRenderer)
globalThis.devicePixelRatio=1
function target(make){
 let pixels
 const renderer=make({getContext:()=>({
  createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
  putImageData:image=>{pixels=image.data}
 })})
 renderer.setSize(480,360)
 return {renderer,frame:()=>Buffer.from(pixels.buffer),times:[]}
}
for(const count of [100000,1000000]){
 const {file,files}=assemblyFixture(count)
 const parts=await gltf(await file.arrayBuffer(),file.name,1,[{name:files[0].name,bytes:await files[0].arrayBuffer()}])
 const {next,materials}=stage(parts,false)
 const scene=new Scene(),camera=new OrthographicCamera(-.8,.8,.6,-.6,.01,20)
 scene.add(...next)
 const pair=[target(baseline.softwareRenderer),target(softwareRenderer)]
 try{
  for(let j=-6;j<(count===100000?60:24);j++){
   const i=(j+20)%20+1
   camera.position.set(.6*Math.sin(i*.08),.4*Math.sin(i*.11),2)
   camera.lookAt(0,0,0)
   for(const k of j%2?[1,0]:[0,1]){
    const {renderer,times}=pair[k],start=performance.now()
    renderer.render(scene,camera)
    if(j>=0)times.push(performance.now()-start)
   }
   const first=pair[0].frame()
   assert.ok(first.some(Boolean),'Blank frame. Both checkouts must share Three.js.')
   assert.ok(first.equals(pair[1].frame()),'Pixel mismatch at frame '+j)
  }
  console.log(JSON.stringify({count,baseline:stats(pair[0].times),current:stats(pair[1].times)}))
 }finally{
  for(const item of pair)item.renderer.dispose()
  next.forEach(release)
  materials.dispose()
  scene.clear()
 }
}
