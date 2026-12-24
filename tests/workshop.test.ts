import test from 'node:test'
import assert from 'node:assert/strict'
import {DocumentService} from '../src/sdk/documents'
import {drawing,initial,mesh,properties,encode,decode} from '../src/addins/sketch/model'
import {plan,stl} from '../src/addins/sketch/output'
import {revolution} from '../src/sdk/turn'
import {sectionCap} from '../src/sdk/section-cap'
import {surfaceQuery} from '../src/sdk/geometry/clearance'
import {solidClearance} from '../src/sdk/geometry/solid'
import {Inputs,Catalog,type Provider,type Definition} from '../src/sdk/studio'
import {hierarchy} from '../src/sdk/input-groups'
import {bestAlignment,correctKind,distanceLine} from '../src/addins/interior/align'
import {traced} from '../src/addins/interior/tracked'
import {turnScan} from '../src/addins/interior/scan-file'
import {sample,change,validate,make} from '../src/addins/interior/design'
import {handles,snapped} from '../src/addins/interior/handles'
function volume(a:Float32Array){
 let n=0
 for(let i=0;i<a.length;i+=9){
  const [x,y,z,b,c,d,e,f,g]=a.subarray(i,i+9)
  n+=(x*(c*g-d*f)+y*(d*e-b*g)+z*(b*f-c*e))/6
 }
 return n
}
test('revolved ring converges to reference volume on every plane and closes through the seam',()=>{
 for(const plane of ['XY','YZ','ZX'] as const){
  const p=initial().profile;p.plane=plane
  const target=Math.PI*(.28**2-.04**2)*.14
  const errors=[8,32,128].map(n=>Math.abs(volume(revolution(p,n).positions)-target))
  assert.ok(errors[0]>errors[1]&&errors[1]>errors[2]&&errors[2]/target<.0005)
  const shell=revolution(p,32),axis={XY:1,YZ:2,ZX:0}[plane]
  assert.equal(sectionCap(shell.positions,axis,.11).status,'filled')
  assert.equal(shell.faces.size,4)
 }
 const p=initial().profile
 assert.throws(()=>revolution(p,9999))
 p.points.forEach(v=>v.x-=.04)
 p.points[1].x=p.points[2].x=.24
 assert.equal(revolution(p).faces.size,3)
})
test('thin wall on revolved mesh, closed containment and partial triangle rejection',()=>{
 const d=initial()
 drawing.apply(d,{type:'edit',changes:{dim1:2}})
 const ring=revolution(d.profile)
 assert.equal(sectionCap(ring.positions,1,.075).status,'filled')
 assert.equal(sectionCap(ring.positions.slice(9),1,.075).status,'open')
 const a=mesh(initial())[0],b=mesh(initial())[0]
 b.positions=b.positions.map((n,i)=>n*.3+[.07,.04,.01][i%3])
 assert.equal(solidClearance(surfaceQuery([a,b],[[a.id,b.id]]))[0].relation,'second-inside-first')
})
test('Workshop edits, preview, export, save and recovery serialize authoritative values',()=>{
 const adapter=new DocumentService().register(drawing),owner=adapter.create(initial())
 const v=owner.attach(true)
 v.commit(0,[{type:'edit',changes:{dim1:250,depth:70,note:'<x>&',tolerance:.4,count:2}}])
 const d=v.snapshot().value
 assert.deepEqual(decode(encode(d)),d)
 assert.equal(mesh(d).length,2)
 assert.match(plan(d),/250.00 ± 0.4 mm/)
 assert.match(plan(d),/&lt;x&gt;&amp;/)
 const out=stl(d)
 assert.equal(out.byteLength,84+50*new DataView(out).getUint32(80,true))
 assert.throws(()=>v.commit(1,[{type:'edit',changes:{count:1.5}}]))
 v.commit(1,[{type:'edit',changes:{mode:'Revolve'}}])
 assert.equal(mesh(v.snapshot().value).length,1)
 v.step(2,-1);assert.deepEqual(v.snapshot().value,d)
 v.step(3,1);assert.equal(v.snapshot().value.mode,'Revolve')
 v.commit(4,[{type:'clear'},{type:'point',point:{x:.041,y:.04}},{type:'point',point:{x:.3,y:.04}},
  {type:'point',point:{x:.19,y:.21}},{type:'close'}])
 assert.equal(v.snapshot().value.profile.points[0].x,.04)
 assert.throws(()=>decode(encode(d).replace('kerfmesh.sketch','other')))
})
test('atomic typed group, denied metadata, stale proposal and live tree',()=>{
 const model=initial(),view=new DocumentService().register(drawing).create(model).attach(true)
 const binding=new Inputs('test',{document:model.profile.id,revision:()=>view.snapshot().revision,
  fields:()=>[...properties(view.snapshot().value).fields,{id:'private',path:[],target:'x',type:'text',unit:'',label:'private',permitted:false}],
  read:id=>properties(view.snapshot().value).values[id],commit:changes=>view.commit(view.snapshot().revision,[{type:'edit',changes}]),
  undo(){},redo(){},locate(){}},()=>true)
 const group={copies:{unit:'',value:3},pitch:{unit:'mm',value:400}}
 const propose=()=>binding.proposeGroup(model.profile.id,'pattern',group)
 const old=propose()
 binding.apply(propose())
 assert.equal(binding.read('count'),3)
 assert.throws(()=>binding.apply(old))
 group.pitch.unit='m';assert.throws(propose)
 assert.throws(()=>binding.proposeGroup(model.profile.id,'pattern',{copies:group.copies}))
 assert.ok(!JSON.stringify(binding.describe()).includes('private'))
 assert.ok(hierarchy(binding.view('All inputs')).children.has('Sketch Workshop'))
})
test('asynchronous provider discovery drops stale, disabled, oversize and cancelled results',async()=>{
 let active=true
 const catalog=new Catalog('hybrid',()=>active)
 const d:Definition={id:'table',category:'Room',name:'Table',mode:'3d',description:'',symbol:'',tags:[],version:'2'}
 let finish!:(items:Definition[])=>void
 const p:Provider={id:'workshop',items:[],discover:()=>new Promise(r=>finish=r),preview(){},cancel(){}}
 const off=catalog.register(p)
 const c=new AbortController(),a=catalog.refresh(c.signal),older=finish,b=catalog.refresh(c.signal)
 finish([d]);await b;older([]);await assert.rejects(a)
 assert.equal(catalog.search()[0].item.version,'2')
 const bad=catalog.refresh(c.signal);finish(Array(257).fill(d));await assert.rejects(bad)
 const revoked=catalog.refresh(c.signal);active=false;finish([d]);await assert.rejects(revoked)
 active=true
 const x=catalog.refresh(c.signal);off();finish([d]);await assert.rejects(x)
 assert.equal(catalog.search().length,0)
})
test('door and window plan handles snap with opposite offsets and preserve opening limits',()=>{
 const d=sample()
 const [w,h,door,win]=handles(d)
 assert.equal(snapped(d,w,20,100),5.8);assert.equal(snapped(d,h,-20,100),4.2)
 assert.equal(snapped(d,door,1,20),.31)
 assert.equal(snapped(d,door,20,100),.16)
 assert.equal(snapped(d,win,20,100),1.396)
 change(d,{'room.doorRight':snapped(d,door,300,100),'room.windowBack':snapped(d,win,-300,100)})
 validate(d)
 d.room.shape='L-shaped'
 assert.equal(handles(d).length,6)
})
test('scan review preserves existing status, requires unique alignment, and keeps jitter separate from accuracy',()=>{
 const d=sample()
 d.parts=[make('Chair',1,1),make('Chair',3,2)]
 d.parts.forEach(p=>p.existing=true)
 const draft={...traced(d,[[0,0,0],[5.6,0,0],[0,0,4.4],[0,2.85,0]]),parts:d.parts}
 const aligned=bestAlignment(d,turnScan(draft))
 assert.equal(aligned?.degrees,270)
 assert.equal(bestAlignment(d,draft),undefined)
 const updated=correctKind(d,draft,d.parts[0].id,'Object')
 assert.ok(updated.parts[0].existing)
 assert.equal(updated.parts[0].width,d.parts[0].width)
 assert.equal(d.parts[0].kind,'Chair')
 const line=distanceLine([0,0,0],{point:[1,0,0],up:1,spreadM:.007},([x])=>[x,.5])
 assert.equal(line.path,'M0 500L1000 500')
 assert.match(line.label,/7 mm · Accuracy unknown/)
 assert.throws(()=>distanceLine([0,0,0],{point:[0,0,0],up:1},()=>undefined))
})

import {propertiesBinding} from '../src/viewer/registered'
import {PhysicalModel} from '../src/sdk/physics'
import type {BRepSession} from '../src/sdk/kernel'
import {providers} from '../src/addins/layout/catalog'
import {Placement} from '../src/sdk/placement'
test('Viewer mass adapter stages gravity, restores density and migrates pre-version pin metadata',()=>{
 const physics=new PhysicalModel(['one'])
 const model={physics,parts:[{id:'one',name:'Drive'}]} as unknown as BRepSession
 const data=new Map<string,string>()
 const storage={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)}}
 const create=()=>new Inputs('viewer',propertiesBinding(model,'doc',()=>{}),()=>true,storage)
 const live=create()
 for(const n of [8,9,10])live.apply(live.proposeMeasured([{id:'g1',unit:'m/s²',value:n}]))
 live.apply(live.propose({done:7500}))
 assert.equal(live.list('Recent')[0].id,'done');assert.equal(live.list('Frequent')[0].id,'g1')
 assert.equal(live.read('done'),7500)
 live.pin('g1')
 const [key]=data.keys(),old=JSON.parse(data.get(key)!)
 delete old.version;data.set(key,JSON.stringify(old))
 assert.equal(create().list('Pinned')[0].id,'g1')
 const proposal=live.proposeGroup('assembly','gravity',{X:{value:1,unit:'m/s²'},Y:{value:2,unit:'m/s²'},Z:{value:3,unit:'m/s²'}})
 live.preview(proposal);assert.equal(live.read('g1'),10)
 live.apply(proposal)
 assert.deepEqual(physics.snapshot().gravityMps2,[1,2,3])
 live.undo();assert.equal(live.read('g1'),10)
 live.redo();assert.equal(live.read('g1'),2)
 assert.throws(()=>live.apply(proposal))
 assert.throws(()=>live.apply(live.propose({g1:12,done:-1})))
 assert.equal(live.read('g1'),2)
})
test('all Layout Lab providers use identical pointer placement, outside cancellation and explicit confirmation',()=>{
 const ids=new Set<string>()
 const tool=new Placement(()=>true,p=>{ids.add(p.id);assert.equal(p.x,.44)})
 const preview=()=>tool.preview
 const items=providers(tool,()=>{},(x,y)=>x<0?undefined:{x:x/1000,y:y/1000})
 for(const p of items){
  const d=p.items[0]
  p.drag!(d,'move',438,0);p.drag!(d,'drop',-100,0);assert.equal(tool.preview,undefined)
  p.drag!(d,'move',438,0);p.drag!(d,'cancel',0,0);assert.equal(tool.preview,undefined)
  for(let i=0;i<2;i++){
   p.drag!(d,'move',438,0);const id=preview()?.id
   p.drag!(d,'drop',440,40)
   assert.equal(preview()?.id,id)
   assert.ok(!ids.has(id!))
   tool.confirm()
  }
 }
 assert.equal(ids.size,6)
})
