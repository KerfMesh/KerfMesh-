import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, Color, MeshPhongMaterial, MeshStandardMaterial, PlaneGeometry, ShaderLib, Vector3 } from 'three'
import { featureEdges } from '../src/sdk/feature-edges'
import { EdgeCache } from '../src/sdk/edge-cache'
import { installDisplayMode, lineStyle, type Stroke } from '../src/sdk/display-mode'
import { turnedFinish } from '../src/sdk/turned-finish'
import { rasterize } from '../src/sdk/software'
import { viewerCommands } from '../src/viewer/commands'
import type { DisplayMode } from '../src/sdk/contracts'

test('crease classifier retains box edges and removes tessellation diagonals at all scales',()=>{
  for (const scale of [1e-7,1,1e5]) {
    const box = new BoxGeometry(scale,scale,scale).toNonIndexed()
    const data = box.getAttribute('position').array as Float32Array
    const before = data.slice()
    const flags = featureEdges(data)
    assert.equal(flags.length,36)
    assert.equal(flags.reduce((sum,v)=>sum+v,0),24)
    assert.deepEqual(data,before)
    box.dispose()
  }
})

test('reversed winding, signed zero, smooth folds, sharp seams and non-manifold edges',()=>{
  const top = [0,0,0, 1,0,0, 0,1,0]
  const fold = (z:number)=>[1,0,0, -0,0,0, 0,-1,z]
  const mask = (...faces:number[][])=>[...featureEdges(new Float32Array([...top,...faces.flat()]))]
  assert.deepEqual(mask(fold(0)),[1,1,0,1,1,0])
  assert.deepEqual(mask([0,0,0, 1,0,0, 0,-1,0]),mask(fold(0)))
  assert.deepEqual(mask(fold(.3)),mask(fold(0)))
  assert.deepEqual(mask(fold(.6)),Array(6).fill(1))
  assert.deepEqual(mask(fold(0),fold(1)),Array(9).fill(1))
  assert.deepEqual(mask(Array(9).fill(0)),[1,1,1,0,0,0])
  assert.throws(()=>featureEdges(new Float32Array(4)),/triangles/)
})

test('worker cancellation rejects stale messages and cached parts survive repeated toggles',async()=>{
  const cache = new EdgeCache()
  const g = new PlaneGeometry().toNonIndexed()
  const input = g.getAttribute('position').array as Float32Array
  let stopped = 0
  function worker() {
    return {postMessage(data:{positions:Float32Array}){assert.equal(data.positions,input)},terminate(){stopped++}} as unknown as Worker
  }
  const a = worker(), b = worker()
  const old = cache.prepare([g],()=>a)
  const current = cache.prepare([g],()=>b)
  const deliver = (w:Worker,data:Uint8Array)=>w.onmessage!({data:{flags:data}} as MessageEvent)
  deliver(a,new Uint8Array(input.length/3))
  assert.equal(await old,false)
  assert.equal(g.hasAttribute('kmEdge'),false)
  deliver(b,featureEdges(input))
  assert.equal(await current,true)
  assert.deepEqual(g.getAttribute('kmEdge').array,featureEdges(input))
  assert.equal(await cache.prepare([g],()=>assert.fail('repeated extraction')),true)
  assert.equal(stopped,2)
  const other = new PlaneGeometry().toNonIndexed()
  const broken = worker()
  broken.postMessage = ()=>{throw Error('worker unavailable')}
  const failed = cache.prepare([other],()=>broken)
  await assert.rejects(failed,/prepare/)
  assert.equal(other.hasAttribute('kmEdge'),false)
  assert.equal(stopped,3)
  g.dispose()
  other.dispose()
})

test('CPU modes keep solid shading, hide coplanar seams and draw wire interiors only at edges',()=>{
  const flags = new Uint8Array([0,1,1])
  const mat = new MeshPhongMaterial()
  installDisplayMode(mat)
  const image = {width:11,height:11,data:new Uint8ClampedArray(484)} as ImageData
  const depth = new Float32Array(121)
  const value = (x:number,y:number)=>[...image.data.slice((11*y+x)*4,(11*y+x+1)*4)]
  function draw(mode:DisplayMode,cut=false,selected=false,alpha=1) {
    image.data.fill(0)
    depth.fill(Infinity)
    lineStyle(mat,mode,selected,false,1)
    const stroke:Stroke|undefined = mode==='shaded' ? undefined : mat.userData.stroke
    rasterize(image,depth,new Vector3(),new Vector3(10,0,0),new Vector3(0,10,0),
      180,cut ? -1 : 1,1,cut ? -1 : 1,180,180,0,undefined,undefined,0,
      alpha===1 ? undefined : {alpha,alphaMode:'MASK',cutoff:.5,metallic:0,roughness:1},undefined,0,stroke,flags)
  }
  draw('shaded')
  assert.deepEqual(value(0,5),[180,180,180,255])
  draw('edges')
  assert.deepEqual(value(0,5),[22,26,32,255])
  assert.deepEqual(value(5,5),[180,180,180,255])
  draw('wireframe')
  assert.equal(value(3,3)[3],0)
  assert.equal(depth[36],Infinity)
  assert.deepEqual(value(5,5),[205,210,216,255])
  assert.deepEqual(value(0,5),[103,113,126,255])
  draw('wireframe',true,true)
  assert.equal(value(0,5)[3],0)
  assert.deepEqual(value(7,0),[16,18,22,255])
  draw('wireframe',false,false,0)
  assert.equal(image.data.some(Boolean),false)
  mat.dispose()
})

test('WebGL shader variants preserve finish, clipping and alpha, then restore shaded programs',()=>{
  for (const material of [new MeshPhongMaterial(),new MeshStandardMaterial()]) {
    const phong = material instanceof MeshPhongMaterial
    if (phong) turnedFinish(material)
    const base = ShaderLib[phong?'phong':'standard']
    installDisplayMode(material)
    const key = material.customProgramCacheKey()
    for (const mode of ['edges','wireframe','shaded'] as const) {
      lineStyle(material,mode,false,false,1)
      const shader = {...base,uniforms:{}} as Parameters<typeof material.onBeforeCompile>[0]
      material.onBeforeCompile(shader,{} as Parameters<typeof material.onBeforeCompile>[1])
      assert.equal(shader.fragmentShader.includes('kmDistance'),mode!=='shaded')
      assert.equal(shader.vertexShader.includes('kmEdge'),mode!=='shaded')
      assert.equal(shader.fragmentShader.includes('gl_FragDepth'),mode==='wireframe')
      assert.equal(shader.fragmentShader.includes('toolPoint'),phong)
      assert.match(shader.fragmentShader,/#include <clipping_planes_fragment>/)
      assert.match(shader.fragmentShader,/#include <alphatest_fragment>/)
      assert.equal(material.customProgramCacheKey()===key,mode==='shaded')
      const ink = shader.uniforms.kmInk.value as Color
      lineStyle(material,mode,true,true,2)
      assert.equal(ink.getHex(),mode==='wireframe' ? 0xffffff : 0x1a2027)
    }
    material.dispose()
  }
})

test('display commands are scoped, expose pressed state and respect inactive viewers',()=>{
  let display:DisplayMode = 'shaded', active=true
  const actions = new Proxy({available:()=>active,moving:()=>false,
    display:()=>display,setDisplay:(mode:DisplayMode)=>{display=mode}},{
    get(target,key){return Reflect.get(target,key) ?? (()=>assert.fail('unexpected action'))},
  })
  const commands = viewerCommands(actions as Parameters<typeof viewerCommands>[0])
  assert.equal(commands.execute('display.edges'),true)
  assert.equal(display,'edges')
  assert.ok(commands.items.find(c=>c.id==='display.edges')?.pressed?.())
  active=false
  assert.equal(commands.execute('display.wireframe'),false)
  assert.equal(display,'edges')
  commands.dispose()
})
