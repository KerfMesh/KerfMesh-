import assert from 'node:assert/strict'
import test from 'node:test'
import { obj } from '../src/sdk/obj'
import { MissingCompanions, type Companion } from '../src/lib/interchange/companions'
import { packProject, unpackProject, restoreProject } from '../src/lib/project'
import { viseFiles } from '../src/viewer/vise'
import type { Decode } from '../src/sdk/texture'

const bytes = (s:string)=>new TextEncoder().encode(s).buffer
const source = [
  'mtllib "paint shop/body finish.mtl"','o Fixture','g Panel',
  'v 0 0 0','v 100 0 0','v 100 60 0','v 0 60 0',
  'vt 0 0','vt 1 0','vt 1 1','vt 0 1',
  'usemtl Blue steel','f -4/-4 -3/-3 -2/-2 -1/-1',
  'usemtl Frost','f 1 2 3','usemtl Blue steel','f 1/1 3/3 4/4',
].join('\n')
const mtl = (text:string)=>({name:'body finish.mtl',bytes:bytes(text)})
const library = mtl('newmtl Blue steel\nKd 0 .5 1\nmap_Kd -clamp on "label strip.png"\nnewmtl Frost\nTr .75\nKd .8 .8 .8')
const image = {name:'label strip.png',bytes:new ArrayBuffer(24)}
const header = new DataView(image.bytes)
;[0x89504e47,0x0d0a1a0a,13,0x49484452,2,1].forEach((n,i)=>header.setUint32(4*i,n))
const decode:Decode = async()=>({width:2,height:1,data:Uint8Array.from([255,255,255,255, 0,0,0,255])})
const read = (files?:Companion[],text=source)=>obj(bytes(text),'Fixture.OBJ',.001,files,decode)

test('missing OBJ libraries are reported before textures and partial selections survive retries',async()=>{
  for (const [files,missing] of [[[],'body finish.mtl'],[[image],'body finish.mtl'],[[library],'label strip.png']] as const) {
    await assert.rejects(read([...files]),error=>{
      assert.ok(error instanceof MissingCompanions)
      assert.deepEqual(error.names,[missing])
      return true
    })
  }
  const legacy = await read()
  assert.equal(legacy.length,1)
  assert.equal(legacy[0].appearance,undefined)
  assert.equal(legacy[0].positions.length,36)
})

test('one part per material per block preserves winding, negative UV indices, V orientation and opacity',async()=>{
  const parts = await read([image,library])
  assert.deepEqual(parts.map(p=>p.name),['Panel · Blue steel','Panel · Frost'])
  const [a,b] = parts
  assert.equal(a.groups?.[0].name,'Fixture')
  assert.equal(a.appearance?.color,0x0080ff)
  assert.equal(a.appearance?.map?.wrapT,33071)
  assert.equal(a.positions.length,27)
  assert.equal(a.uv!.length,18)
  for (let i=0;i<9;i++) {
    assert.equal(a.uv![2*i],Number(a.positions[3*i]>0))
    assert.equal(a.uv![2*i+1],Number(a.positions[3*i+1]===0))
  }
  assert.equal(b.uv,undefined)
  assert.equal(b.appearance?.surface?.alpha,.25)
  assert.equal(b.appearance?.surface?.alphaMode,'BLEND')
  assert.deepEqual(parts,await read([library,image]))
})

test('multiple libraries, d precedence, PNG transparency and one decode for repeated maps',async()=>{
  const a = mtl('newmtl Blue steel\nd .4\nTr .25\nmap_Kd label strip.png')
  const b = {name:'second.mtl',bytes:bytes('newmtl Frost\nmap_Kd label strip.png')}
  const text = source.replace('finish.mtl"','finish.mtl" paint shop/second.mtl').replace('f 1 2 3','f 1/1 2/2 3/3')
  let calls = 0
  const [first,second] = await obj(bytes(text),'pair.obj',1,[image,b,a],async(view,info)=>{
    calls++
    const result = await decode(view,info)
    result.data[3] = 0
    return result
  })
  assert.equal(calls,1)
  assert.equal(first.appearance?.map,second.appearance?.map)
  assert.equal(first.appearance?.surface?.alpha,.4)
  assert.equal(second.appearance?.surface?.alphaMode,'BLEND')
})

test('bad paths, extra files, invalid libraries and incomplete face UVs fail before decode',async()=>{
  for (const path of ['https://host/a.mtl','C:\\a.mtl','//server/a.mtl','../a.mtl','data:a.mtl','/a.mtl'])
    await assert.rejects(read([],source.replace('paint shop/body finish.mtl',path)),/local/)
  for (const op of ['Kd 0 -1 0','Tr 1.1','d nan','newmtl Blue steel','map_Kd -s 2 2 1 file.png',
    'map_Kd ../x.png','map_Kd https://example.org/x.png','map_Kd /x.png'])
    await assert.rejects(read([mtl('newmtl Frost\nnewmtl Blue steel\n'+op)]),/line|local/)
  await assert.rejects(read([library,image],source.replace('-4/-4','-4')),/UVs/)
  await assert.rejects(read([library,image],source.replace('Frost','Unknown')),/Unknown OBJ material/)
  await assert.rejects(read([library,image,image]),/Duplicate/)
  await assert.rejects(read([library,image,{...image,name:'extra.png'}]),/Unreferenced/)
  await assert.rejects(read([],source.replace('finish.mtl"','finish.mtl" other/body finish.mtl')),/Ambiguous/)
  await assert.rejects(read([{...library,bytes:new ArrayBuffer(25*1024*1024)}]),/25 MiB/)
  await assert.rejects(read([library,{...image,bytes:bytes('invalid')}]),/PNG or JPEG/)
})

test('the textured vise keeps scale, companion bytes, mapped faces and visibility through .km',async()=>{
  const {file,files} = viseFiles()
  const raw = await file.arrayBuffer()
  const companions = await Promise.all(files.map(async f=>({name:f.name,bytes:await f.arrayBuffer()})))
  const texture:Decode = async(_,{width,height})=>{
    assert.deepEqual([width,height],[32,32])
    return {width,height,data:new Uint8Array(4*width*height).fill(255)}
  }
  const parts = await obj(raw,file.name,.001,companions,texture)
  assert.equal(parts.length,14)
  assert.equal(parts.reduce((n,p)=>n+p.positions.length/9,0),968)
  assert.deepEqual(parts.filter(p=>p.uv).map(p=>p.name),['Fixed insert','Moving insert'])
  assert.equal(parts[0].appearance?.name,'Blue enamel')
  const xs = parts[0].positions.filter((_,i)=>i%3===0)
  assert.ok(Math.abs(Math.max(...xs)-Math.min(...xs)-.1)<1e-7)
  const archive = packProject({sourceName:file.name,scale:.001,occurrenceIds:parts.map(p=>p.id),hidden:['6'],
    assignments:[],gravityMps2:[0,-9.81,0]},new Uint8Array(raw),companions)
  const saved = unpackProject(await archive.arrayBuffer())
  assert.deepEqual(saved.companions,companions)
  const again = await obj(saved.source.slice().buffer,saved.state.sourceName,saved.state.scale,saved.companions,texture)
  assert.deepEqual(again,parts)
  assert.deepEqual([...restoreProject(saved.state,again)],['6'])
})
