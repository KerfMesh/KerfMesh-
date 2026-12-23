import test from 'node:test'
import assert from 'node:assert/strict'
import { MeshStandardMaterial, Vector3, Scene, Mesh, OrthographicCamera, PlaneGeometry } from 'three'
import { conveyorFiles } from '../src/sdk/conveyor'
import { readScene } from '../src/sdk/gltf'
import { materialSet, showAppearance } from '../src/sdk/display-material'
import { coverage, pickable } from '../src/sdk/surface'
import { rasterize, softwareRenderer } from '../src/sdk/software'
import type { Surface, BaseMap } from '../src/sdk/texture'
import { packProject, unpackProject } from '../src/lib/project'

const glass:Surface = {alphaMode:'BLEND',alpha:.5,cutoff:.5,metallic:0,roughness:0}
const mask:Surface = {...glass,alphaMode:'MASK'}
const map:BaseMap = {image:{width:2,height:1,data:Uint8Array.from([255,255,0,0, 255,0,255,255])},
  wrapS:10497,wrapT:10497}
const uv = new Float32Array([0,0,1,0,0,1])

test('base and texture alpha multiply, with inclusive mask cutoff and click-through holes',()=>{
  assert.equal(coverage({...mask,alphaMode:'OPAQUE'},0),1)
  assert.equal(coverage(mask,255),1)
  assert.equal(coverage(mask,254),0)
  assert.equal(coverage(glass,128),64/255)
  assert.equal(pickable(mask,map,{x:1.1,y:0}),false)
  assert.equal(pickable(glass,map,{x:.75,y:0}),true)
  assert.equal(pickable({...glass,alpha:0}),false)
})

function buffer() {
  const image = {width:5,height:5,data:new Uint8ClampedArray(100)} as ImageData
  const depth = new Float32Array(25).fill(Infinity)
  function paint(z:number,red:number,blue:number,surface?:Surface,color?:BaseMap,reverse=false) {
    const a = new Vector3(0,0,z), b = new Vector3(4,0,z), c = new Vector3(0,4,z)
    rasterize(image,depth,reverse ? new Vector3(4,4,z) : a,b,c,red,0,0,0,0,blue,0,color,uv,0,surface,uv)
  }
  return {depth,paint,rgba:(i:number)=>[...image.data.slice(i*4,i*4+4)]}
}

test('masked holes leave depth clear, translucent layers blend once across triangle seams',()=>{
  const {depth,paint,rgba} = buffer()
  paint(0,200,0,mask,map)
  assert.equal(depth[6],Infinity)
  assert.equal(depth[7],0)
  paint(.5,0,100)
  paint(.75,255,0,glass)
  assert.deepEqual(rgba(6),[0,0,100,255])
  paint(-.5,200,0,glass)
  paint(-.5,200,0,glass,undefined,true)
  assert.deepEqual(rgba(6),[100,0,50,255])
  assert.deepEqual(rgba(16),rgba(6)) // x=1, y=3 on the shared edge inside the mask hole
  assert.equal(depth[6],.5)
})

test('packed green and blue channels modulate software roughness and metalness independently',()=>{
  const {paint,rgba} = buffer()
  paint(0,200,0,{...glass,alphaMode:'OPAQUE',map,roughness:1,metallic:1})
  assert.deepEqual(rgba(6),[201,1,1,255])
  assert.deepEqual(rgba(7),[128,0,0,255])
})

test('guarded conveyor keeps transparent panels through project reopen and neutral inspection',async()=>{
  const {file,files} = conveyorFiles(false,true)
  const companions = await Promise.all(files.map(async f=>({name:f.name,bytes:await f.arrayBuffer()})))
  const parts = await readScene(JSON.parse(await file.text()),companions)
  assert.equal(parts.length,26)
  assert.equal(parts.reduce((n,p)=>n+p.positions.length/9,0),1356)
  assert.equal(parts.filter(p=>p.appearance?.surface?.alphaMode==='BLEND').length,3)
  const saved = packProject({sourceName:file.name,scale:1,occurrenceIds:parts.map(p=>p.id),hidden:[],
    assignments:[],gravityMps2:[0,-9.8,0]},new Uint8Array(await file.arrayBuffer()),companions)
  const project = unpackProject(await saved.arrayBuffer())
  const again = await readScene(JSON.parse(new TextDecoder().decode(project.source)),project.companions)
  assert.deepEqual(again,parts)
  const pane = again.find(p=>p.name==='Guard window')!
  const palette = materialSet(), material = palette.create(pane)
  assert.ok(material instanceof MeshStandardMaterial)
  assert.equal(material.transparent,true)
  assert.equal(material.opacity,.22)
  assert.equal(material.depthWrite,false)
  for (const selected of [true,false]) {
    showAppearance(material,pane,selected,selected,false)
    assert.equal(material.transparent,false)
    assert.equal(material.depthWrite,true)
  }
  showAppearance(material,pane,true,false,false)
  assert.equal(material.opacity,.22)
  assert.equal(material.roughness,.15)
  material.dispose()
  palette.dispose()
})

test('software renderer draws solid geometry before blended parts and orders them by view depth',()=>{
  let image:ImageData
  const context = {
    createImageData:(width:number,height:number)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData:(result:ImageData)=>{image=result},
  }
  const renderer = softwareRenderer({getContext:()=>context} as unknown as HTMLCanvasElement)
  const previous = Object.getOwnPropertyDescriptor(globalThis,'devicePixelRatio')
  Object.defineProperty(globalThis,'devicePixelRatio',{configurable:true,value:1})
  try { renderer.setSize(11,11) } finally {
    if (previous) Object.defineProperty(globalThis,'devicePixelRatio',previous)
    else Reflect.deleteProperty(globalThis,'devicePixelRatio')
  }
  const camera = new OrthographicCamera(-1,1,1,-1,.1,10)
  camera.position.z = 5
  const geometry = new PlaneGeometry(2,2).toNonIndexed()
  const scene = new Scene()
  const pane = (color:number,z:number,transparent=true)=>{
    const material = new MeshStandardMaterial({color,transparent})
    if (transparent) material.userData.surface = glass
    const mesh = new Mesh(geometry,material)
    mesh.position.z = z
    scene.add(mesh)
    return mesh
  }
  const red = pane(0xff0000,2)
  const blue = pane(0x0000ff,1)
  const green = pane(0x00ff00,0,false)
  function center() {
    renderer.render(scene,camera)
    return [...image.data.slice(240,244)]
  }
  const first = center()
  assert.equal(first[3],255)
  assert.ok(first[0]>first[2] && first[2]>0 && first[1]>0)
  scene.children.reverse()
  assert.deepEqual(center(),first)
  blue.position.z = 3
  const second = center()
  assert.ok(second[2]>second[0])
  green.position.z = 4
  assert.ok(center()[1]>180)
  renderer.dispose()
  geometry.dispose()
  for (const mesh of [red,blue,green]) mesh.material.dispose()
})
