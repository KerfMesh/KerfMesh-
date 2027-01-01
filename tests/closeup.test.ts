import assert from 'node:assert/strict'
import test from 'node:test'
import { DirectionalLight, PCFShadowMap, PCFSoftShadowMap, Scene, Vector3, WebGLRenderer } from 'three'
import { closeup, contactShade, panelHighlight } from '../src/sdk/closeup'
import { showAppearance } from '../src/sdk/display-material'
import { stage } from '../src/sdk/mesh-stage'
import type { Part } from '../src/sdk/document'

const original={alphaMode:'OPAQUE',alpha:1,cutoff:.5,roughness:.54,metallic:.28} as const
function triangle(id:string,metallic:number): Part {
  const appearance={color:0xdd5811,name:'finish',surface:{...original,metallic}}
  return {id,name:id,lift:0,positions:new Float32Array([0,0,0,1,0,0,1,1,0]),shade:0,appearance}
}

test('shadows use one scene-local light in the specified work volume and release it on clear',()=>{
  const scene=new Scene(), key=new DirectionalLight()
  scene.add(key)
  const source=triangle('metal',.28)
  const {next}=stage([source,triangle('paint',0)])
  // A renderer prototype with only shadow controls exercises setup and
  // teardown without a real GL context. Browser tests exercise actual draws.
  const renderer=Object.create(WebGLRenderer.prototype)
  renderer.shadowMap={enabled:false,type:PCFShadowMap}
  assert.throws(()=>closeup(renderer,scene,key,next,[0,0,0],-1))
  const studio=closeup(renderer,scene,key,next,[0,0,-.005],.018)
  assert.equal(renderer.shadowMap.type,PCFSoftShadowMap)
  assert.ok(renderer.shadowMap.enabled && !key.visible)
  assert.ok(next.every(m=>m.castShadow && m.receiveShadow))
  const light=scene.children.find(l=>l instanceof DirectionalLight && l!==key) as DirectionalLight
  assert.deepEqual(light.target.position.toArray(),[0,0,-.005])
  assert.equal(light.shadow.camera.left,-.018)
  assert.equal(light.shadow.camera.top,.018)
  assert.equal(light.shadow.mapSize.x,512)
  assert.ok(next[0].material.userData.surface.metallic>.5)
  assert.equal(next[1].material.userData.surface.metallic,0)
  assert.equal(next[1].material.userData.surface.roughness,.54)
  const normal=new Vector3(-.215,0,.9766).normalize(), half=new Vector3(0,.6,.8)
  assert.equal(panelHighlight(next[1].material,normal,half),normal.dot(half))
  assert.ok(panelHighlight(next[0].material,normal,half)>.99)
  assert.deepEqual(source.appearance?.surface,original)
  const finish=next[0].material.userData.surface
  showAppearance(next[0].material,source,true,false,false)
  studio.sync()
  studio.sync()
  assert.deepEqual(finish,next[0].material.userData.surface)
  let disposed=false
  light.shadow.dispose=()=>{disposed=true}
  studio.dispose()
  assert.ok(disposed && key.visible && !renderer.shadowMap.enabled)
  assert.equal(renderer.shadowMap.type,PCFShadowMap)
  assert.equal(scene.children.length,1)
})

test('software cavity shading leaves sloped surfaces, silhouettes, opacity and depth unchanged',()=>{
  const scene=new Scene(),key=new DirectionalLight()
  const studio=closeup({},scene,key,[],[0,0,0],.01)
  assert.equal(studio.contact,contactShade)
  assert.equal(scene.children.length,0)
  const width=32,height=32
  const image={width,height,data:new Uint8ClampedArray(width*height*4).fill(200)} as ImageData
  const depth=Float32Array.from({length:width*height},(_,i)=>.3+.002*(i%width))
  const center=16*width+16
  function draw() { studio.contact!(image,depth,1000) }
  draw()
  assert.ok(image.data.every(v=>v===200))
  depth[center-2]=Infinity
  depth[center+2]=-.5
  draw()
  assert.equal(image.data[4*center],200)
  depth[center-2]=depth[center]-.005
  depth[center+2]=depth[center]
  const before=depth.slice()
  draw()
  assert.ok(image.data[4*center]<200)
  assert.equal(image.data[4*center+3],200)
  assert.deepEqual(depth,before)
})

test('reduced-resolution contact shading cannot bleed across an unrelated nearer layer',()=>{
  const width=601,height=501
  const image={width,height,data:new Uint8ClampedArray(width*height*4).fill(200)} as ImageData
  const depth=new Float32Array(width*height).fill(.25),i=180*width+180
  depth[i-4]=.24
  depth[i+1]=.15
  contactShade(image,depth,1000)
  assert.ok(image.data[4*i]<200)
  assert.equal(image.data[4*i+4],200)
  assert.equal(image.data[4*i+4*width],image.data[4*i])
})
