import test from 'node:test'
import assert from 'node:assert/strict'
import {globSync,readFileSync} from 'node:fs'
import {fields,fits,read,validate,decode,serialize,quote,quantities,type Item} from '../src/addins/interior/design'
import {interiorStart} from '../src/addins/interior/feature-start'
import {fromLink,plan,quickFields} from '../src/addins/interior/quick-plan'
import {preview} from '../src/addins/interior/quick-preview'
import {money} from '../src/addins/interior/format'

const cases={
 room:{'room.width':5,'room.depth':4,'room.height':3,'room.doorWidth':1.05},
 'room-3d':{'room.width':6.2,'room.depth':4.8,'room.height':2.9,'room.doorWidth':1},
 'plan-2d':{'room.width':2,'room.depth':2,'room.height':2.1,'room.doorWidth':1.5},
 budget:{'room.width':6,'room.depth':4,budget:135000,labor:9625.75,delivery:2999,tax:7.25},
 place:{'room.width':4,'room.depth':3.7,'sofa.depth':2.6,'sofa.width':1.2},
 wardrobe:{'room.width':3,'wardrobe.width':1.8,'wardrobe.depth':.68,'wardrobe.height':2.35},
 kitchen:{'room.width':3.6,'room.depth':4.5,'island.width':2,'island.depth':1.1}
}
test('all seven Interior pages ship one isolated calculator and retain a plain app link',()=>{
 const keys=[]
 for(const file of globSync('public/*/index.html')){
  const html=readFileSync(file,'utf8')
  const key=html.match(/data-interior="(.*?)"/)?.[1]
  if(!key)continue
  assert.ok(html.includes('href="/?app=kerfmesh.interior'))
  assert.ok(html.includes('href="/interior-quick.css"'))
  assert.equal(html.match(/src="\/src\/addins\/interior\/calculator-page.ts"/g)?.length,1)
  keys.push(key)
 }
 assert.deepEqual(keys.sort(),Object.keys(cases).sort())
})
for(const [key,values] of Object.entries<Record<string,number>>(cases))test(key+' preserves editable geometry, quantities and prices through launch and project reload',async()=>{
 const p=plan(key,values),result=preview(key,p)
 assert.deepEqual(fromLink(key,p.hash)?.hash,p.hash)
 const launch=await interiorStart(key,p.hash)
 assert.ok(launch)
 const {initial:d,start}=launch
 let sofa:Item|undefined
 start({arrange:item=>{sofa=item},changeView(){},setTab(){},select(){}})
 if(key==='place'){
  assert.ok(sofa&&fits(d,sofa))
  assert.equal(d.parts.length,0)
  d.parts.push(sofa)
 }
 validate(d)
 const opened=decode(serialize(d))
 for(const f of quickFields(key)){
  assert.equal(read(opened,f.id),values[f.id])
  const original=fields(opened).find(field=>field.id===f.id)!
  assert.deepEqual([f.min,f.max,f.unit],[original.min,original.max,original.unit])
  assert.ok(f.target.startsWith('interior-quick-'+key+'-'))
 }
 assert.deepEqual(quantities(opened),quantities(p.d))
 if(key==='budget'){
  assert.equal(result.value,money(quote(opened).total))
  assert.equal(quote(opened).variance,13500000-quote(opened).total!)
 }
 if(key==='place')assert.equal(result.value,'55 cm')
 if(key==='wardrobe')assert.equal(result.value,'60 cm')
 if(key==='kitchen')assert.equal(result.value,'80 cm')
 if(key==='room')assert.equal(result.value,'20 m²')
 if(key==='room-3d')assert.equal(opened.parts.length,4)
 if(key==='plan-2d')assert.equal(opened.parts.length,0)
 for(const block of p.blocks)assert.deepEqual({...opened.parts.find(p=>p.id===block.id),...block},opened.parts.find(p=>p.id===block.id))
})
test('a compact arrangement fits a 3 m square without the large rug or blocked doorway',()=>{
 const d=plan('room',{...cases.room,'room.width':3,'room.depth':3,'room.doorWidth':.92}).d
 validate(d)
 assert.equal(d.parts.length,4)
 assert.equal(d.room.decor,false)
 assert.ok(d.parts.every(p=>p.x+p.width/2<=1.72||p.z-p.depth/2>=.97))
})
test('small rooms are valid without furniture, with the adjusted door and window discounted once',async()=>{
 const p=plan('room',cases['plan-2d'])
 assert.match(preview('room',p).note,/unfurnished/)
 const d=(await interiorStart('room',p.hash))!.initial
 validate(d)
 assert.equal(d.parts.length,0)
 assert.equal(d.room.decor,false)
 assert.equal(d.room.windowWidth,1.5)
 assert.ok(Math.abs(quantities(d).wall-(8*2.1-1.5*2.02-1.5*1.605))<1e-8)
 const priced=plan('budget',{...cases.budget,'room.width':2})
 assert.match(preview('budget',priced).note,/does not fit/)
 assert.equal(priced.d.parts.length,0)
})
test('impossible placements, ambiguous data, other fields and malformed amounts cannot override the example',async()=>{
 assert.throws(()=>plan('place',{...cases.place,'room.depth':2}),/sofa/)
 assert.throws(()=>plan('wardrobe',{...cases.wardrobe,'room.width':2,'wardrobe.width':2.1}),/wall/)
 assert.throws(()=>plan('kitchen',{...cases.kitchen,'room.width':3}),/3.26/)
 assert.throws(()=>plan('budget',{...cases.budget,tax:2.001}),/two decimal/)
 const h=plan('kitchen',cases.kitchen).hash
 for(const bad of [h+'&island.width=2',h+'&calc=kitchen',h+'&__proto__=0',h+'&prices.Sage=1',h+'&room.openings=0',h+'x'.repeat(513),
  h.replace('=2&','=2.0&'),h.slice(0,h.lastIndexOf('&')),h.replace('3.6','3'),h.replace('3.6','Infinity'),h.replace('3.6',''),
  h.replace('3.6','NaN'),h.replace('3.6','3.6001'),h.replace('3.6','-3.6'),h.replace('kitchen','place')]){
  assert.equal(fromLink('kitchen',bad),undefined,bad)
  const fallback=(await interiorStart('kitchen',bad))!.initial
  assert.equal(fallback.room.width,5.6)
  assert.equal(fallback.parts[0].width,1.72)
  assert.equal(fallback.room.openings,true)
 }
 assert.equal(fromLink('unknown',h),undefined)
 assert.equal(await interiorStart('room',''),undefined)
})
