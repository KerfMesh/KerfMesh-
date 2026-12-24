import test from 'node:test'
import assert from 'node:assert/strict'
import {DocumentService} from '../src/sdk/documents'
import {profileAdapter,extrusions,resolveFace} from '../src/sdk/profile'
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
