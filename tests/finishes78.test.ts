import test from 'node:test'
import assert from 'node:assert/strict'
import {Inputs} from '../src/sdk/studio'
import {Journal} from '../src/sdk/space'
import {sample,validate,change,fields,read,make,serialize,decode,quote} from '../src/addins/interior/design'
import {compose} from '../src/addins/interior/scene'
import {compareSchemes,schemesCsv} from '../src/addins/interior/schemes'
import {finishes,swatch} from '../src/addins/interior/finish-colors'
import {stage} from '../src/addins/interior/draft'

test('all proposed schemes agree with repricing the complete room, including tax and discounts',()=>{
 const d=sample()
 Object.assign(d,{sheet:true,tax:18,discount:7.5,contingency:5,installation:2100,budget:85000})
 const before=structuredClone(d),report=compareSchemes(d)
 assert.equal(report.options.length,5)
 for(const option of report.options){
  const copy=structuredClone(d)
  change(copy,option.changes);validate(copy)
  assert.equal(option.total,quote(copy).total)
  assert.equal(option.delta,option.total!-quote(d).total!)
  assert.equal(option.variance,8500000-option.total!)
  assert.equal(option.count,option.rows.filter(row=>row.from!==row.next).length)
 }
 assert.deepEqual(d,before)
})
test('preview uses registered finish commands, refreshes geometry materials, cancel drops it, apply is one undo',()=>{
 const d=sample(),before=structuredClone(d),j=new Journal(d,validate)
 const inputs=new Inputs('room',{document:d.id,revision:()=>j.revision,fields:()=>fields(j.value),read:id=>read(j.value,id),
  validate:v=>{const next=structuredClone(j.value);change(next,v);validate(next)},
  commit:v=>j.change(next=>change(next,v)),undo:()=>j.move(-1),redo:()=>j.move(1),locate(){}},()=>true)
 const choice=compareSchemes(d).options.find(o=>o.name==='Walnut and sage')!
 const proposed=inputs.propose(choice.changes)
 assert.equal(inputs.preview(proposed).length,3)
 const preview=stage(j.value,proposed)!.view!
 assert.equal(preview.parts[1].finish,'Sage')
 assert.notDeepEqual(compose(preview),compose(d))
 assert.equal(stage(j.value),undefined)
 assert.deepEqual(j.value,before)
 assert.equal(j.revision,0)
 inputs.apply(proposed)
 assert.equal(j.revision,1)
 assert.deepEqual(j.value,preview)
 assert.equal(quote(decode(serialize(j.value))).total,choice.total)
 assert.equal(inputs.list('Recent').length,3)
 assert.throws(()=>inputs.apply(proposed),/changed/)
 j.move(-1);assert.deepEqual(j.value,before)
 j.move(1);assert.deepEqual(j.value,preview)
})
test('one existing piece protects its whole linked group and standalone unknown objects',()=>{
 const d=sample(),link=crypto.randomUUID()
 const a=make('Chair',1,1),b=make('Chair',2,1),c=make('Object',3,1)
 a.link=b.link=link;a.existing=c.existing=true
 d.parts=[a,b,c];validate(d)
 assert.deepEqual(compareSchemes(d).options,[])
 d.parts.push(make('Bench',2,3))
 const report=compareSchemes(d)
 assert.equal(report.kept,3)
 assert.ok(report.options.every(row=>row.rows.length===1&&row.rows[0].label==='Bench 4'))
 a.existing=false
 const option=compareSchemes(d).options[0]
 change(d,option.changes);validate(d)
 assert.equal(a.finish,'Oak');assert.equal(b.finish,'Oak');assert.equal(c.finish,'Stone')
})
test('matching uses only enabled room tones and expressed material choices, with one-tone fallback',()=>{
 const d=sample()
 d.room.floorTone=swatch('Walnut');d.room.wallTone=swatch('Sage')
 assert.equal(compareSchemes(d).options.some(o=>o.name==='Scan colours'),false)
 d.room.useColours=true
 const match=()=>compareSchemes(d).options[0].rows.map(i=>i.next)
 assert.deepEqual(match(),['Walnut','Sage','Walnut','Sage'])
 d.room.floorTone=''
 assert.deepEqual(match(),['Sage','Sage','Sage','Sage'])
 d.room.wallTone=''
 assert.equal(compareSchemes(d).options.length,5)
 for(const key of Object.keys(finishes) as (keyof typeof finishes)[]){
  d.room.floorTone=swatch(key)
  const plan=compareSchemes(d).options[0]
  const copy=structuredClone(d)
  change(copy,plan.changes);validate(copy)
  assert.equal(copy.parts[key==='Linen'||key==='Leather'?1:0].finish,key)
 }
})
test('lowest listed rates respect eligibility, zero prices and ties',()=>{
 const d=sample()
 d.prices.Stone=d.prices.Leather=0
 const lowest=()=>compareSchemes(d).options.at(-1)!
 assert.deepEqual(lowest().rows.map(r=>r.next),['Stone','Leather','Stone','Stone'])
 d.prices.Walnut=d.prices.Oak=d.prices.Linen=0
 assert.equal(lowest().count,0)
})
test('comparison export omits room IDs and tones, reports missing prices and never invents savings',()=>{
 const d=sample()
 d.room.useColours=true;d.room.wallTone='#123456'
 Reflect.deleteProperty(d.prices,'Leather')
 const report=compareSchemes(d),row=report.options.find(o=>o.name==='Warm leather')!
 assert.equal(row.total,null);assert.equal(row.delta,null);assert.equal(row.variance,null)
 const csv=schemesCsv(report)
 assert.match(csv,/Warm leather,Sofa 2,Linen,Leather,Incomplete,Incomplete,Incomplete/)
 assert.ok(!csv.includes(d.id)&&!csv.includes(d.room.wallTone))
 assert.equal(csv.split('\r\n').length,25)
})
test('invalid finish or mixed invalid edit cannot fabricate a scene, ordinary drafts only stage a price',()=>{
 const d=sample()
 const p={document:d.id,revision:0,binding:'test',changes:{'lounge.finish':'Stone'}}
 assert.equal(stage(d,p)?.view,undefined)
 assert.equal(stage(d,{...p,changes:{'lounge.finish':'Sage','room.width':.5}})?.view,undefined)
 const normal=stage(d,{...p,changes:{tax:15}})
 assert.match(normal!.label,/₹/)
 assert.equal(normal?.view,undefined)
})
