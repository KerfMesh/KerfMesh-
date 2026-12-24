import test from 'node:test'
import assert from 'node:assert/strict'
import {sample,make,change,decode,serialize,clearance,fits,quote,quantities,validate,emptyRoom,door} from '../src/addins/interior/design'
import {compose} from '../src/addins/interior/scene'
import {planSVG} from '../src/addins/interior/plan'
import {motion} from '../src/addins/interior/joints'
import {pushStudy} from '../src/addins/interior/push'
import {compareLoads,loadCase,loadReport} from '../src/addins/interior/stability'
import {solve} from '../src/sdk/solve'
import {validate as check} from '../src/sdk/dynamics'
import {Journal} from '../src/sdk/space'
import {rateFile,shortlist} from '../src/addins/interior/pricing'
import {reconstruct} from '../src/addins/interior/reconstruct'
import {matchScan,mergeScan} from '../src/addins/interior/scan-file'
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
test('L floor area, cutaway, price and opposite corner clearances agree after save and undo',()=>{
 const d=sample(),start=quantities(d)
 const j=new Journal(d,validate)
 j.change(n=>change(n,{'room.shape':'L-shaped','room.cutDepth':1.2,'room.cutWidth':1.5}))
 const next=decode(serialize(j.value)),floor=quantities(next).floor
 close(floor,start.floor-1.8)
 close(start.wall,quantities(next).wall)
 close(compose(next).filter(o=>o.mat==='Floor').reduce((sum,r)=>sum+r.w*r.d,0),floor)
 close(quote(next).rows.find(i=>i.sku==='Hardwood floor')!.net,floor)
 assert.ok(!compose(next).some(o=>o.mat==='Rug'))
 const chair=make('Chair',4.15,3.45)
 chair.rotation=45
 assert.equal(fits(next,chair),false)
 assert.equal(clearance(next,chair).label,'Recess')
 assert.ok(fits(next,{...chair,x:3.6}))
 assert.throws(()=>j.change(n=>change(n,{'room.cutWidth':5.4})),/0.5 m/)
 j.move(-1)
 assert.equal(j.value.room.shape,'Rectangle')
})
test('openings are independently reflected in wall area, geometry, solver and itemized charges',()=>{
 const d=sample()
 change(d,{'room.openingType':'Window only'})
 validate(d)
 assert.ok(compose(d).some(o=>o.mat==='Sky'))
 assert.throws(()=>motion(d,'entry','entry',0))
 assert.ok(!quote(d).rows.some(r=>r.sku==='Door set'))
 close(quantities(d).wall,57-2.36*2)
 change(d,{'room.openingType':'Door only'})
 assert.ok(!compose(d).some(o=>o.mat==='Sky'))
 close(quantities(d).wall,57-.92*2.18)
 assert.ok(!quote(d).rows.some(r=>r.sku==='Window set'))
 const before=compose(d)
 change(d,{'room.buyOpenings':false,'room.buyFloor':false,'room.buyPaint':false})
 assert.ok(!quote(d).rows.some(r=>['Door set','Hardwood floor','Wall paint'].includes(r.sku)))
 assert.deepEqual(compose(d),before)
})
test('right-hinged door swings into room and follows mirrored hinge in renderer',async()=>{
 const d=sample()
 emptyRoom(d)
 const left=await solve(motion(d,'entry','entry',1))
 d.room.hinge='Right'
 const request=motion(d,'entry','entry',2),right=await solve(request)
 const a=left.frames.at(-1)!,b=right.frames.at(-1)!
 assert.ok(b.angle>1.4&&b.center[2]>.4)
 assert.ok(Math.abs(a.center[0]+b.center[0]-2*door(d).x)<.01)
 const panel=compose(d,{id:'room',kind:'entry',value:b.angle}).find(o=>o.mat==='Walnut')!
 assert.ok(Math.abs(panel.x-b.center[0])<.01)
 assert.ok(Math.abs(panel.z-b.center[2])<.01)
})
test('recess stops a push and is a cabinet obstacle, friction and duration affect real worker solver',async()=>{
 const d=sample()
 d.room.shape='L-shaped'
 d.parts=[make('Chair',3.8,3.9,'chair')]
 const p=d.parts[0]
 Object.assign(p,{pushForce:100,friction:0,duration:.5})
 const push=pushStudy(d,p.id,'Right',1)
 const run=await solve(push.study)
 assert.ok(run.frames.some(f=>f.hit!==undefined&&push.labels[f.hit]==='Recess'))
 assert.ok(run.frames.every(f=>f.center[0]<4.2))
 d.parts.push(make('Cabinet',2,1,'cab'))
 assert.equal(motion(d,'cab','hinge',1).obstacles.length,6)
 p.x=1;p.pushForce=12;p.friction=1.2
 const distance=async()=> (await solve(pushStudy(d,p.id,'Right',1).study)).frames.at(-1)!.center[0]-1
 const high=await distance()
 p.friction=0
 const long=await distance()
 p.duration=.1
 const brief=await distance()
 assert.ok(high<brief&&brief<long)
 for(const bad of [-1,2,NaN])assert.throws(()=>check({...push.study,push:{...push.study.push!,friction:bad}}))
})
test('mass offsets apply locally and the static report covers five cases',()=>{
 const d=sample(),p=d.parts[0]
 const base=loadCase(p,0)
 change(d,{'sideboard.offsetX':120,'sideboard.offsetZ':40,'sideboard.friction':.7})
 validate(d)
 const shifted=loadCase(p,0)
 close(shifted.loadX-base.loadX,.12)
 close(shifted.loadZ-base.loadZ,.04)
 assert.equal(compareLoads(p,.2).length,5)
 assert.equal(loadReport(p,.2).split('\r\n').length,6)
 p.offsetX=999
 assert.throws(()=>validate(d),/offset/)
})
test('SVG plan exports validated floor, openings, recess, dimensions and no device or price metadata',()=>{
 const d=sample()
 d.room.shape='L-shaped';d.room.hinge='Right'
 const svg=planSVG(d)
 assert.match(svg,/Recess 1.2 × 1 m/)
 assert.match(svg,/Floor 23.44 m²/)
 assert.match(svg,/Right hinge/)
 assert.doesNotMatch(svg,/prices|salary|Unspecified|<script|<image|sideboard/)
 assert.ok(!svg.includes(d.id))
})
test('tagged v3 rejects incomplete data, old files receive defaults and preserve total',()=>{
 const d=sample(),old=JSON.parse(JSON.stringify(d))
 delete old.room.shape
 delete old.parts[0].duration
 const next=decode(JSON.stringify(old))
 assert.equal(quote(next).total,quote(d).total)
 const saved=JSON.parse(serialize(next))
 assert.equal(saved.version,3)
 assert.deepEqual(decode(JSON.stringify(saved)),next)
 delete saved.room.cutWidth
 assert.throws(()=>decode(JSON.stringify(saved)))
})
test('merge updates only reviewed nearby existing items, retaining identity, local physics and finishes',()=>{
 const scan=reconstruct(sample(),{frames:20,floor:true,ceiling:true,walls:4,
  room:{width:5.6,depth:4.4,height:2.85,objects:[{x:4.4,z:3.2,width:.52,depth:.6,height:.95,seat:true}]}})
 const d=sample(),chair=make('Chair',4.45,3.2,'old-chair'),reading=scan.parts[0]
 d.parts=[chair];chair.finish='Oak';chair.mass=22
 assert.equal(matchScan(d,reading),undefined)
 assert.throws(()=>mergeScan(d,scan,[reading.id]))
 chair.existing=true
 assert.equal(mergeScan(d,scan).updated.length,0)
 const out=mergeScan(d,scan,[reading.id])
 assert.equal(out.updated.length,1)
 assert.deepEqual([out.parts[0].id,out.parts[0].finish,out.parts[0].mass,out.parts[0].width],['old-chair','Oak',22,.52])
 assert.equal(out.parts[0].observations!.height.metres,.95)
 assert.equal(chair.width,.5)
 assert.throws(()=>mergeScan(d,scan,[reading.id,reading.id]))
})
test('multiple rate cards compare complete totals with charges, never mutate the design or accept incomplete sheets',()=>{
 const d=sample();d.tax=18;d.discount=3
 const base=rateFile(d),copy=structuredClone(d)
 copy.prices.Oak=1;copy.pricing.supplier='Fixture'
 const rows=shortlist(d,[base,rateFile(copy)])
 assert.equal(rows[0].total,quote(copy).total)
 assert.equal(rows[0].difference,quote(copy).total!-quote(d).total!)
 assert.equal(rateFile(d),base)
 assert.throws(()=>shortlist(d,Array(6).fill(base)))
 assert.throws(()=>shortlist(d,[base,'{}']))
})
