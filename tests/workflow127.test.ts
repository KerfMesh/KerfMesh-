import test from 'node:test'
import assert from 'node:assert/strict'
import {firstVisit,destination,steps,sheetExample} from '../src/addins/duct/workflow'
import {startDuctWorkspace} from '../src/addins/duct/feature-start'
import {spec,type V} from '../src/addins/duct/model'
import {saveStudy,studyAdapter} from '../src/sdk/studies'
import {drawing} from '../src/addins/duct/site-plan'

test('a normal launch offers help once, with replay independent of document contents',()=>{
 const cache=new Map<string,string>()
 const local=()=>({getItem:(k:string)=>cache.get(k)??null,setItem:(k:string,v:string)=>{cache.set(k,v)}})
 const first=firstVisit(local)
 assert.ok(first.offer('?app=kerfmesh.duct'))
 assert.ok(first.offer('?app=kerfmesh.duct&site=start'))
 assert.equal(cache.size,0)
 first.dismiss()
 assert.equal(first.offer(''),false)
 const later=firstVisit(local)
 assert.equal(later.offer(''),false)
 assert.equal(later.offer('?app=kerfmesh.duct&guide=duct'),true)
 assert.deepEqual([...cache.values()],['seen'])
})
test('storage denial still allows the guide and explicit launches keep their destination',()=>{
 const visit=firstVisit(()=>{throw Error('Storage blocked')})
 for(const query of ['?feature=sheet-cost','?site=join','?site=shop','?assistant=1'])assert.equal(visit.offer(query),false)
 assert.equal(visit.offer(''),true)
 visit.dismiss()
 assert.equal(visit.offer(''),false)
})
test('material example uses the calculator and leaves the active design and prices untouched',()=>{
 const {data}=startDuctWorkspace('?site=shop')
 Object.assign(data.values,{areaRate:954,hoodRate:1068})
 const before=saveStudy(spec,data)
 assert.deepEqual(sheetExample(),{width:400,height:250,length:5,net:6.5,bill:7.15,rate:800,stock:10,total:5720})
 for(const i of steps.keys())destination(i,data.values as V)
 assert.equal(saveStudy(spec,data),before)
})
test('the ten destinations retain all shop geometry, hand-entered rates and restore the same site total',()=>{
 const {data}=startDuctWorkspace('?site=shop')
 const adapter=studyAdapter(spec)
 Object.assign(data.values,{rateBasis:'Per m²',areaRate:954,hoodRate:1068,waste:6,hoodWaste:4})
 const before=saveStudy(spec,data),amount=drawing(data).total
 assert.ok(amount)
 assert.equal(steps.length,10)
 for(const i of steps.keys()){
  const {task,group}=destination(i,data.values as V)
  adapter.apply(data,{changes:{task}})
  adapter.validate(data)
  if(group)assert.ok(spec.sections.find(s=>s.name===group)?.fields.some(f=>spec.visible!(f.id,data.values)),group)
 }
 adapter.apply(data,{changes:{task:'Site drawing'}})
 assert.equal(saveStudy(spec,data),before)
 assert.equal(drawing(data).total,amount)
})
test('rates open in context with the right supplier units, including pipe and canopy',()=>{
 const {data}=startDuctWorkspace('')
 const v=data.values as V
 for(const task of ['By length','Duct run','Estimate','Site drawing']){
  v.task=task
  const d=destination(2,v)
  assert.equal(d.task,task)
  assert.equal(d.group,'Rates')
  for(const [profile,rateBasis,id] of [['Round pipe','Per kg','pipeRate'],['Round sheet','Per kg','metal'],['Rectangular sheet','Per m²','areaRate']]){
   Object.assign(v,{profile,rateBasis})
   assert.ok(spec.visible!(id,v))
  }
 }
 v.task='Estimate';v.selection='No run'
 assert.equal(destination(2,v).task,'Site drawing')
 assert.deepEqual(destination(6,v),{task:'Hood sheets',group:'Sheet'})
})
