import test from 'node:test'
import assert from 'node:assert/strict'
import type {Obstruction} from '../src/sdk/routing'
import type {StudyDoc} from '../src/sdk/studies'
import {saveStudy,openStudy} from '../src/sdk/studies'
import {spec} from '../src/addins/duct/model'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {advance,drawing} from '../src/addins/duct/site-plan'
import {detour} from '../src/addins/duct/detour'

function room(...obstacles:Obstruction[]){
 const doc=launchDuct('?site=start')
 Object.assign(doc.values,{wallGap:1875,nextLength:5})
 doc.room={format:'km.space',version:1,id:'room',revision:1,units:'m',obstacles,
  plan:{shape:'Rectangle',width:6,depth:4,height:3,cutWidth:1,cutDepth:1}}
 return doc
}
function route(doc:StudyDoc){
 const before=structuredClone(doc),s=drawing(doc)
 const changes=detour(s,doc)
 assert.deepEqual(doc,before)
 assert.deepEqual(changes,detour(s,doc))
 const after={...doc,values:{...doc.values,...changes}}
 const result=drawing(openStudy(spec,saveStudy(spec,after)))
 assert.deepEqual(result.points.slice(0,s.points.length),s.points)
 assert.deepEqual(result.end,advance(s.end,s.v.nextWay,s.v.nextLength))
 assert.deepEqual(result.issues,[])
 assert.ok(result.supports.every(r=>r.blockers.length===0))
 return result
}

test('column detour preserves the placed span, appends 3 legs and inherits the last section size',()=>{
 const doc=launchDuct('?site=start')
 Object.assign(doc.values,{legCount:1,column:'On',span1:1.5,nextLength:2.6,size1:300,size2:540,high2:290})
 const next=route(doc)
 assert.equal(next.parts.length,4)
 assert.equal(next.parts[2].a[2],1.076)
 assert.deepEqual(next.parts.map(p=>p.p.width),[300,300,300,300])
})
test('alternating full-height obstructions require a second lane on either travel axis',()=>{
 const a:Obstruction={id:'a',min:[1.5,0,0],max:[2,3,2.5]},b:Obstruction={id:'b',min:[3.5,0,1.5],max:[4,3,4]}
 const across=route(room(a,b))
 assert.ok(across.points.some(p=>p[2]>2.7))
 assert.ok(across.points.some(p=>p[2]<1.3))
 const doc=room({id:'a',min:[0,0,1],max:[3.5,3,1.3]},{id:'b',min:[2.5,0,2.6],max:[6,3,2.9]})
 Object.assign(doc.values,{startX:3,wallGap:3375,nextWay:'Back',nextLength:3})
 const back=route(doc)
 assert.ok(back.points.some(p=>p[0]>3.7))
 assert.ok(back.points.some(p=>p[0]<2.3))
})
test('a wall-to-wall beam leads to a checked drop and rise, including when placing the first span',()=>{
 for(const placed of [0,1]){
  const doc=room({id:'beam',min:[2.8,2.35,0],max:[3.2,3,4]})
  Object.assign(doc.values,{legCount:placed,span1:1.2,nextLength:placed?3.6:5})
  const result=route(doc)
  assert.ok(result.points.some(p=>p[1]<2.15))
  assert.equal(result.points[0][1],result.points[1][1])
 }
})
test('routes reject a sealed barrier, unreachable endpoint, existing equipment and exhausted slots',()=>{
 const doc=room({id:'wall',min:[2.8,0,0],max:[3.2,3,4]})
 assert.throws(()=>detour(drawing(doc),doc),/No clear route/)
 doc.values.nextLength=6
 assert.throws(()=>detour(drawing(doc),doc),/clearance/)
 const shop=launchDuct('?site=shop')
 assert.throws(()=>detour(drawing(shop),shop),/equipment/)
 const full=room()
 Object.assign(full.values,{width:30,legCount:24})
 full.room=undefined
 assert.throws(()=>detour(drawing(full),full),/24 sections/)
})
test('a locked T outlet is left in place while the return run passes around it',()=>{
 const doc=launchDuct('?site=start')
 Object.assign(doc.values,{wallGap:875,legCount:3,way1:'Right',span1:3,way2:'Front',span2:1,
  way3:'Left',span3:.5,parent1:1,at1:1.5,reach1:1.25,nextWay:'Left',nextLength:2.25})
 const before=drawing(doc)
 const result=route(doc)
 assert.deepEqual(result.branches,before.branches)
 assert.ok(result.points.some(p=>p[2]>2.53))
})
test('site beam respects measured elevation, site beam disabled leaves a direct path',()=>{
 const doc=launchDuct('?site=start')
 Object.assign(doc.values,{siteBeam:'On',beamD:4,wallGap:1875,nextLength:5})
 assert.ok(route(doc).points.some(p=>p[1]<2.15))
 doc.values.siteBeam='Off'
 assert.equal(route(doc).parts.length,1)
})
