import test from 'node:test'
import assert from 'node:assert/strict'
import {cuttingPlan,cuttingCSV,cuttingSVG,type CutPlan} from '../src/addins/duct/cutting'
import {sheetPreview} from '../src/addins/duct/cutting-svg'
import {fabricate,type Blank} from '../src/addins/duct/fabrication'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {drawing} from '../src/addins/duct/site-plan'
import type {V} from '../src/addins/duct/model'

const stock=(edits:Partial<V>={})=>({...launchDuct('?site=air').values,shopWidth:1000,shopHeight:1000,
 shopKerf:0,shopTrim:0,shopGrain:'Locked',...edits} as V)
function blank(id:string,w:number,h:number):Blank{
 return {id,label:id,material:'Steel',gauge:.8,rate:800,widthMm:w,heightMm:h,areaMm2:w*h,
  outline:[[0,0],[w,0],[w,h],[0,h]],folds:[]}
}
function verify(plan:CutPlan,parts:Blank[]){
 const {widthMm:w,heightMm:h,trimMm:t,kerfMm:k}=plan.stock
 const pending=new Set(parts.map(p=>p.id))
 for(const sheet of plan.sheets){
  assert.ok(sheet.cuts.length)
  for(const [i,c] of sheet.cuts.entries()){
   assert.ok(pending.delete(c.id))
   assert.equal(c.sheet,sheet.number)
   assert.equal(c.part.material,sheet.material)
   assert.equal(c.part.gauge,sheet.gauge)
   assert.equal(c.part.rate,sheet.cuts[0].part.rate)
   assert.equal(c.widthMm,c.turned?c.part.heightMm:c.part.widthMm)
   assert.equal(c.heightMm,c.turned?c.part.widthMm:c.part.heightMm)
   assert.ok(c.x>=t&&c.y>=t&&c.x+c.widthMm<=w-t+1e-6&&c.y+c.heightMm<=h-t+1e-6)
   for(const d of sheet.cuts.slice(0,i)){
    const dx=Math.max(c.x-d.x-d.widthMm,d.x-c.x-c.widthMm)
    const dy=Math.max(c.y-d.y-d.heightMm,d.y-c.y-c.heightMm)
    assert.ok(Math.max(dx,dy)>=k-1e-6)
   }
  }
 }
 assert.equal(pending.size,0)
 assert.equal(plan.sheets.length,plan.optimized.count)
 assert.ok(plan.optimized.count<=plan.baseline.count)
 assert.ok(plan.optimized.wasteMm2<=plan.baseline.wasteMm2)
 if(plan.kerfMm2!==undefined&&plan.remnantMm2!==undefined){
  const unused=plan.trimMm2+plan.shapeLossMm2+plan.kerfMm2+plan.remnantMm2
  assert.ok(Math.abs(unused-plan.optimized.wasteMm2)<1e-6)
 }
}

test('a different guillotine split needs one sheet instead of two at the same grain',()=>{
 const parts=[blank('A',600,600),blank('B',400,900),blank('C',500,400)]
 const original=structuredClone(parts),p=cuttingPlan(stock(),parts)
 // Keep the 400 mm strip on the right intact for B. C fits directly under A.
 assert.deepEqual(p.baseline,{count:2,grossMm2:2000000,wasteMm2:1080000,costPaise:160000})
 assert.deepEqual(p.optimized,{count:1,grossMm2:1000000,wasteMm2:80000,costPaise:80000})
 assert.equal(p.remnantMm2,80000)
 assert.ok(p.sheets[0].cuts.every(c=>!c.turned))
 verify(p,parts)
 assert.deepEqual(p,cuttingPlan(stock(),parts))
 assert.deepEqual(original,parts)
})

test('trim is applied on every edge and the measured kerf separates all envelopes',()=>{
 const v=stock({shopTrim:5,shopKerf:2.2})
 const parts=[blank('A',493.9,990),blank('B',493.9,990)]
 const p=cuttingPlan(v,parts)
 assert.equal(p.trimMm2,19900)
 assert.equal(p.remnantMm2,0)
 assert.ok(Math.abs(p.kerfMm2!-2.2*990)<1e-6)
 assert.equal(p.optimized.count,1)
 assert.ok(Math.abs(p.optimized.wasteMm2-19900-2.2*990)<1e-6)
 assert.equal(p.sheets[0].cuts[0].x,5)
 verify(p,parts)
 assert.equal(cuttingPlan({...v,shopKerf:2.3},parts).optimized.count,2)
})

test('grain blocks a rotated fit and the free layout rotates the opening, outline and folds together',()=>{
 const v=stock({shopWidth:500,shopHeight:900,shopTrim:10})
 const b=blank('B1-H',880,480)
 b.hole={type:'Round',x:120,y:100,w:60,d:60}
 b.areaMm2-=Math.PI*900
 b.folds=[{a:[0,20],b:[880,20],label:'Up 90°'}]
 assert.throws(()=>cuttingPlan(v,[b]),/B1-H.*480 × 880.*grain/)
 const p=cuttingPlan({...v,shopGrain:'Free'},[b])
 verify(p,[b])
 assert.ok(Math.abs(p.shapeLossMm2-Math.PI*900)<1e-6)
 assert.ok(Math.abs(p.optimized.wasteMm2-p.trimMm2-Math.PI*900)<1e-6)
 const svg=cuttingSVG(p)
 assert.match(svg,/translate\(490 10\) rotate\(90\)/)
 assert.match(svg,/circle cx="150" cy="130" r="30"/)
 assert.match(svg,/M0,20L880,20/)
 assert.match(cuttingCSV(p),/10,10,480,880,90,/)
 assert.match(decodeURIComponent(sheetPreview(p,p.sheets[0])),/width="500mm" height="900mm"/)
})

test('material, gauge and rate each separate stock lots, and an unknown rate withholds totals',()=>{
 const parts=[blank('A',200,200),{...blank('B',200,200),material:'Aluminium'},
  {...blank('C',200,200),gauge:1},{...blank('D',200,200),rate:802.25}]
 const p=cuttingPlan(stock(),parts)
 verify(p,parts)
 assert.equal(p.optimized.count,4)
 assert.equal(p.optimized.costPaise,320225)
 parts[3].rate=0
 const partial=cuttingPlan(stock(),parts)
 assert.equal(partial.baseline.costPaise,undefined)
 assert.equal(partial.optimized.costPaise,undefined)
})

test('invalid, empty, oversized and duplicate blanks cannot yield partial sheets',()=>{
 const v=stock(),b=blank('A',200,200)
 assert.throws(()=>cuttingPlan(v,[]),/No sheet/)
 assert.throws(()=>cuttingPlan(v,[b,b]),/Duplicate/)
 assert.throws(()=>cuttingPlan(v,[b,blank('B',200,1000000)]),/B needs/)
 for(const edit of [{shopTrim:500},{shopTrim:-1},{shopKerf:1000},{shopKerf:NaN},{shopGrain:'Other'}])
  assert.throws(()=>cuttingPlan({...v,...edit},[b]))
 for(const edit of [{gauge:0},{areaMm2:NaN},{rate:-1},{widthMm:100}])
  assert.throws(()=>cuttingPlan(v,[{...b,...edit}]))
})

test('larger groups keep one global first-fit sheet if batching costs extra',()=>{
 const parts=Array.from({length:192},(_,i)=>blank('B'+i,50,50))
 const p=cuttingPlan(stock(),parts)
 verify(p,parts)
 assert.ok(p.batched)
 assert.equal(p.kerfMm2,undefined)
 assert.equal(p.remnantMm2,undefined)
 assert.equal(p.optimized.count,1)
 assert.throws(()=>cuttingPlan(stock(),[...parts,blank('extra',50,50)]),/192/)
})

test('sheet export preserves profile offcuts and escapes user data without exporting rates',()=>{
 const b=blank('=2+2',300,200)
 b.outline=[[0,200],[50,0],[250,0],[300,200]]
 b.hole={type:'Rectangle',x:100,y:100,w:20,d:30}
 b.areaMm2=49400
 b.material='+Steel <script>&'
 b.rate=526.18
 const p=cuttingPlan(stock(),[b]),svg=cuttingSVG(p),csv=cuttingCSV(p)
 assert.equal(p.shapeLossMm2,10600)
 assert.match(svg,/points="0,200 50,0 250,0 300,200"/)
 assert.match(svg,/x="100" y="100" width="20" height="30"/)
 assert.match(svg,/&lt;script&gt;&amp;/)
 assert.doesNotMatch(svg,/<script>/)
 assert.match(csv,/"'=2\+2"/)
 assert.match(csv,/"'\+Steel/)
 assert.doesNotMatch(svg+csv,/526\.18|₹|INR/)
})

test('site transitions, hoods and drops use real developed profiles, not the job quote waste',()=>{
 const d=launchDuct('?site=fabrication')
 Object.assign(d.values,{shopWidth:1250,shopHeight:2500,shopTrim:5,shopKerf:2,shopGrain:'Free'})
 const site=drawing(d),parts=fabricate(site.v,site).parts
 const p=cuttingPlan(site.v,parts)
 verify(p,parts)
 assert.ok(parts.some(b=>b.id.startsWith('S2-T-')))
 assert.equal(parts.filter(b=>b.hole).length,3)
 assert.equal(p.baseline.count,7)
 assert.equal(p.optimized.count,6)
 assert.equal(p.baseline.costPaise!-p.optimized.costPaise!,215875)
 assert.equal(cuttingCSV(p).split('\r\n').length,parts.length+1)
 assert.ok(p.shapeLossMm2>0)
})
