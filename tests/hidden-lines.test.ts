import assert from 'node:assert/strict'
import test from 'node:test'
import { BufferAttribute, BufferGeometry, GreaterDepth, LessEqualDepth, Mesh, MeshPhongMaterial,
  OrthographicCamera, Plane, Scene, ShaderMaterial, Vector2, Vector3, type WebGLRenderer } from 'three'
import { EdgeCache } from '../src/sdk/edge-cache'
import { featureEdges } from '../src/sdk/feature-edges'
import { installDisplayMode, lineStyle, type Stroke } from '../src/sdk/display-mode'
import { HiddenLines } from '../src/sdk/hidden-lines'
import { rasterize } from '../src/sdk/software'
import type { Surface } from '../src/sdk/texture'

test('smooth neighbours retain winding-correct normals and upgrade the edge cache once',async()=>{
  const positions = new Float32Array([0,0,0,1,0,0,0,1,0, 0,0,0,1,0,0,0,-1,.25])
  const adjacent = new Int16Array(positions.length)
  const flags = featureEdges(positions,adjacent)
  assert.equal(flags[2],0)
  assert.ok(adjacent[7]>0 && adjacent[8]>31000)
  assert.equal(adjacent[17],-32767)
  const g = new BufferGeometry()
  const original = new BufferAttribute(flags,1)
  g.setAttribute('position',new BufferAttribute(positions,3)).setAttribute('kmEdge',original)
  const cache = new EdgeCache()
  const worker = {postMessage({silhouettes}:{silhouettes:boolean}){assert.ok(silhouettes)},terminate(){}} as unknown as Worker
  const prepared = cache.prepare([g],()=>worker,true)
  worker.onmessage!({data:{flags,adjacent}} as MessageEvent)
  assert.equal(await prepared,true)
  assert.equal(g.getAttribute('kmEdge'),original)
  assert.equal(g.getAttribute('kmAdjacent').normalized,true)
  assert.equal(await cache.prepare([g],()=>assert.fail('already cached'),true),true)
  g.dispose()
})

function fixture(dark=false) {
  const material = new MeshPhongMaterial()
  installDisplayMode(material)
  lineStyle(material,'hlv',false,dark,1)
  const line:Stroke = material.userData.stroke
  const image = {width:32,height:32,data:new Uint8ClampedArray(32*32*4)} as ImageData
  const depth = new Float32Array(1024).fill(Infinity)
  const rgb = (x:number,y:number)=>{
    const k = 4*(32*y+x)
    return image.data[k]*65536+image.data[k+1]*256+image.data[k+2]
  }
  function draw(z:number,y:number,edge:boolean,hidden=false,cut=0,surface?:Surface,outline=0) {
    rasterize(image,depth,new Vector3(0,y,z),new Vector3(31,y,z),new Vector3(0,31,z),
      1,-cut,cut ? 31-cut : 0,-cut,0,0,0,undefined,undefined,0,surface,undefined,0,
      line,[0,0,+edge],outline,hidden)
  }
  return {draw,rgb,depth,...line.drawing!}
}

test('only strictly deeper edges get dash gaps and solid crossings retain priority in both themes',()=>{
  for (const dark of [false,true]) {
    for (const reverse of [false,true]) {
      const {draw,depth,rgb,paper,ink,dash} = fixture(dark)
      const front = ()=>draw(.7,0,false,false,2)
      if (reverse) front()
      draw(.8,8,true)
      if (!reverse) front()
      assert.equal(rgb(10,8),paper)
      assert.equal(rgb(2,8),ink)
      const before = depth.slice()
      draw(.7,8,true,true)
      assert.equal(rgb(10,8),paper)
      draw(.8,8,true,true)
      assert.equal(rgb(10,8),dash)
      assert.equal(rgb(15,8),paper)
      assert.equal(rgb(2,8),ink)
      assert.equal(rgb(1,8),ink)
      assert.deepEqual(depth,before)
    }
  }
})

test('cut contours, silhouette flags and mask holes follow retained geometry in both passes',()=>{
  const {draw,depth,rgb,ink,paper} = fixture()
  const mask:Surface = {alphaMode:'MASK',alpha:.3,cutoff:.5,metallic:0,roughness:1}
  draw(0,0,false,false,4,mask)
  assert.ok(depth.every(z=>z===Infinity))
  draw(.2,0,false,false,4,{...mask,alpha:.5},4)
  assert.equal(depth[3],Infinity)
  assert.equal(rgb(4,6),ink)
  assert.equal(rgb(6,0),ink)
  draw(.8,6,true,true,0,mask)
  assert.equal(rgb(10,6),paper)
})

test('WebGL completes depth before dashes, resolves contours and restores state even after failure',()=>{
  const scene = new Scene(), camera = new OrthographicCamera()
  const source = new MeshPhongMaterial()
  installDisplayMode(source)
  const mesh = new Mesh(new BufferGeometry(),source)
  scene.add(mesh)
  const pass = new HiddenLines()
  const plane = new Plane(new Vector3(1,0,0),-.2)
  const stages:string[] = []
  let disposed = 0, fail=false, target:unknown=null
  const renderer = {
    autoClear:true,
    getDrawingBufferSize:(s:Vector2)=>s.set(100,80),
    getRenderTarget:()=>target, setRenderTarget:(t:unknown)=>{target=t},
    render(obj:Scene|Mesh) {
      if (obj!==scene) {assert.equal(target,null); stages.push('resolve'); return}
      assert.ok(target)
      const material = scene.children[0] as Mesh
      const shader = material.material
      assert.ok(shader instanceof ShaderMaterial)
      if (!stages.length) shader.addEventListener('dispose',()=>disposed++)
      const hidden = shader.uniforms.concealed.value
      assert.equal(this.autoClear,!hidden)
      assert.equal(shader.depthWrite,!hidden)
      assert.equal(shader.depthFunc,hidden ? GreaterDepth : LessEqualDepth)
      assert.deepEqual(shader.uniforms.cut.value.toArray(),[1,0,0,-.2])
      stages.push(hidden ? 'dash' : 'solid')
      if (hidden && fail) throw Error('render failed')
    },
  }
  function render(hidden:boolean) {
    lineStyle(source,hidden ? 'hlv' : 'hlr',false,false,1)
    pass.render(renderer as unknown as WebGLRenderer,scene,camera,[mesh],plane,hidden)
  }
  render(true)
  render(false)
  assert.deepEqual(stages,['solid','dash','resolve','solid','resolve'])
  fail = true
  assert.throws(()=>render(true),/render failed/)
  assert.equal(renderer.autoClear,true)
  assert.equal(mesh.material,source)
  assert.equal(target,null)
  pass.dispose()
  assert.equal(disposed,1)
  mesh.geometry.dispose()
  source.dispose()
})
