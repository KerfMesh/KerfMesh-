import test from 'node:test'
import assert from 'node:assert/strict'
import {DocumentService} from '../src/sdk/documents'
import {profileAdapter,extrusions,resolveFace,sketchPath,type Profile} from '../src/sdk/profile'
import {solidClearance} from '../src/sdk/geometry/solid'
import {surfaceQuery} from '../src/sdk/geometry/clearance'
test('snapped constrained profile, SI dimension regeneration, stable faces, invalidation and undo',()=>{
 const a=new DocumentService().register(profileAdapter)
 const doc=a.create({id:'fixture',plane:'YZ',points:[],rules:[],gridM:.01,features:[],closed:false})
 const view=doc.attach(true)
 view.commit(0,[
  {type:'point',point:{x:.001,y:0}},{type:'point',point:{x:1,y:.01}},
  {type:'point',point:{x:1,y:1}},{type:'point',point:{x:0,y:1}},
  {type:'constrain',rule:{kind:'width',a:0,b:1,metres:1}},
  {type:'constrain',rule:{kind:'horizontal',a:0,b:1}},
  {type:'constrain',rule:{kind:'vertical',a:1,b:2}},
  {type:'constrain',rule:{kind:'height',a:1,b:2,metres:1}},
  {type:'constrain',rule:{kind:'horizontal',a:2,b:3}},
  {type:'constrain',rule:{kind:'vertical',a:0,b:3}},
  {type:'close'},{type:'extrude',feature:{id:'raise',depthM:.5,pitchM:2,count:2}}
 ])
 const first=extrusions(view.snapshot().value)
 assert.equal(first[0].faces.size,6)
 assert.equal(solidClearance(surfaceQuery(first,[[first[0].id,first[1].id]]))[0].gapM,1)
 view.commit(1,[{type:'dimension',index:0,metres:1.5}])
 assert.ok(resolveFace(view.snapshot().value,first[0].id,'side-1').includes(1.5))
 assert.throws(()=>view.commit(2,[{type:'dimension',index:0,metres:-1}]))
 assert.throws(()=>view.commit(2,[{type:'constrain',rule:{kind:'vertical',a:0,b:1}}]))
 view.commit(2,[{type:'remove',id:'raise'}])
 assert.throws(()=>resolveFace(view.snapshot().value,first[0].id,'end'),/invalidated/)
 view.step(3,-1)
 assert.deepEqual(extrusions(a.open(doc.serialize()).attach().snapshot().value),extrusions(view.snapshot().value))
 view.step(4,1);assert.equal(extrusions(view.snapshot().value).length,0)
})

function baseSketch():Profile{
 return {id:'shape',plane:'XY',points:[{x:0,y:0},{x:2,y:0},{x:2,y:1},{x:0,y:1}],rules:[],gridM:.01,
  closed:true,features:[{id:'rib',depthM:.5,count:1,pitchM:0}]}
}
function signedVolume(p:Float32Array){
 let volume=0
 for(let i=0;i<p.length;i+=9){
  const [x,y,z,a,b,c,d,e,f]=p.subarray(i,i+9)
  volume+=(x*(b*f-c*e)+y*(c*d-a*f)+z*(a*e-b*d))/6
 }
 return volume
}
test('arc and cubic commands keep edge identity, dimensions and exact controls across save, undo and redo',()=>{
 const adapter=new DocumentService().register(profileAdapter)
 const owner=adapter.open(JSON.stringify({format:profileAdapter.format,version:1,value:baseSketch()}))
 const editor=owner.attach(true)
 editor.commit(0,[{type:'curve',curve:{kind:'arc',edge:0,sweepRad:Math.PI}}])
 const arc=editor.snapshot().value
 const mid=sketchPath(arc).points[12]
 assert.ok(Math.hypot(mid.x-1,mid.y+1)<1e-10)
 const [solid]=extrusions(arc)
 assert.ok(Math.abs(signedVolume(solid.positions)-(2+Math.PI/2)*.5)<.003)
 assert.equal(resolveFace(arc,solid.id,'side-0').length,24*18)
 assert.equal(resolveFace(arc,solid.id,'side-1').length,18)
 editor.commit(1,[{type:'curve',curve:{kind:'cubic',edge:2,from:{x:-.5,y:.5},to:{x:.5,y:.5}}},
   {type:'plane',plane:'ZX'},{type:'update',feature:{id:'rib',depthM:.7,count:2,pitchM:4}}])
 const edited=editor.snapshot().value
 assert.deepEqual(sketchPath(edited).points[37],{x:1,y:1.375})
 assert.equal(extrusions(edited).length,2)
 assert.ok(resolveFace(edited,solid.id,'end').every((v,i)=>i%3!==1||v===.7))
 assert.deepEqual(adapter.open(owner.serialize()).attach().snapshot().value,edited)
 editor.step(2,-1);assert.deepEqual(editor.snapshot().value,arc)
 editor.step(3,1);assert.deepEqual(editor.snapshot().value,edited)
 editor.commit(4,[{type:'line',edge:2},{type:'line',edge:0}])
 assert.equal(sketchPath(editor.snapshot().value).points.length,4)
})
test('nonconvex loop triangulates with the right volume in each plane and rejects crossing edits atomically',()=>{
 const d=baseSketch()
 d.points.splice(3,0,{x:1,y:1},{x:1,y:2})
 d.points[5].y=2
 for(const plane of ['XY','YZ','ZX'] as const)assert.equal(signedVolume(extrusions({...d,plane})[0].positions).toFixed(6),'1.500000')
 const view=new DocumentService().register(profileAdapter).create(d).attach(true)
 assert.throws(()=>view.commit(0,[{type:'move',index:3,point:{x:1,y:-1}}]),/Crossing/)
 assert.throws(()=>view.commit(0,[{type:'curve',curve:{kind:'arc',edge:9,sweepRad:1}}]),/reference/)
 assert.throws(()=>view.commit(0,[{type:'curve',curve:{kind:'arc',edge:0,sweepRad:NaN}}]),/signed sweep/)
 assert.throws(()=>view.commit(0,[{type:'update',feature:{id:'stale',depthM:.8,count:1,pitchM:0}}]),/unavailable/)
 assert.deepEqual(view.snapshot(),{revision:0,value:d})
 view.commit(0,[{type:'move',index:3,point:{x:.753,y:1}}])
 assert.equal(view.snapshot().value.points[3].x,.75)
})
