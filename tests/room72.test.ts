import test from 'node:test'
import assert from 'node:assert/strict'
import {floorPlan,shapes,wallRuns,cutout} from '../src/sdk/floor'
import {readSpace} from '../src/sdk/room-exchange'
import {sample,emptyRoom,make,quantities,validate,change,serialize,decode,quote,fits} from '../src/addins/interior/design'
import {compose} from '../src/addins/interior/scene'
import {schedule,snapshot,wallCSV} from '../src/addins/interior/room-report'
import {planSVG} from '../src/addins/interior/plan'
import {handles,snapped} from '../src/addins/interior/handles'
import {diagnose} from '../src/addins/interior/stability'
import {balance} from '../src/sdk/stability'
import {onset,envelope,equilibrium} from '../src/sdk/support'
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)
for(const [i,shape] of shapes.entries())test(shape+' reconciles plan, walls, geometry, floor quote and opening deductions',()=>{
 const d=sample();emptyRoom(d)
 change(d,{'room.width':6,'room.depth':5,'room.height':3,'room.shape':shape,'room.cutWidth':2,'room.cutDepth':1.5})
 validate(d)
 const copy=decode(serialize(d)),r=copy.room
 const expected=[22,22,25,26,29,25,26,29][i],area=i===0?30:27
 const s=schedule(copy)
 near(s.perimeter,expected);near(s.skirting,expected-.92)
 near(wallRuns(r).reduce((t,[x,z,u,v])=>t+Math.hypot(u-x,v-z),0),expected)
 near(s.wall,3*expected-.92*2.18-2*2.36)
 near(s.wall,quantities(copy).wall)
 near(floorPlan(r).floor,area)
 near(compose(copy).filter(q=>q.mat==='Floor').reduce((a,q)=>a+q.w*q.d,0),i?area:30.1)
 near(quote(copy).rows.find(q=>q.sku==='Wall paint')!.net,s.wall)
 assert.ok(planSVG(copy).includes(shape))
 assert.equal(wallCSV(copy).split('\r\n').length,s.walls.length+1)
 if(!i)return
 const c=cutout(r)!
 assert.equal(fits(copy,make('Chair',c.center[0],c.center[2])),false)
 const w=handles(copy).find(a=>a.key==='cutWidth')!
 near(snapped(copy,w,10,100),[2,1.9,1.8,1.9,1.8,2.1,1.9,2.1][i])
})
test('cut limits, no openings and room snapshot contain only sanitized SI dimensions and conservative bounds',()=>{
 const d=sample()
 d.room.shape='Front notch';d.room.cutWidth=5
 assert.throws(()=>validate(d))
 d.room.cutWidth=.8;d.room.openings=false
 d.parts=[make('Chair',2,2,'chair')];d.parts[0].rotation=45
 const s=schedule(d);near(s.skirting,s.perimeter);near(s.free,s.floor-.5*.55)
 const text=snapshot(d,6),a=readSpace(text)
 assert.equal(a.revision,6);assert.ok(!/prices|supplier|camera|finish|Sofa/i.test(text))
 near(a.obstacles[0].max[0],2+1.05/Math.sqrt(8))
 for(const data of [{units:'mm'},{revision:-1},{obstacles:[{id:'chair',min:[0,0,0],max:[1,9,2]}]},{obstacles:a.obstacles.concat(a.obstacles)}])
  assert.throws(()=>readSpace(JSON.stringify({...a,...data})))
})
const base={massKg:10,gravityMps2:10,spanX:2,spanZ:1,comX:.3,comZ:0,heightM:1,friction:1,yawRad:0}
test('first tip, sliding, zero height, offset and rotated directions',()=>{
 near(onset(base,0).tipN!,70);near(onset(base,180).tipN!,130)
 near(onset({...base,yawRad:Math.PI/2},90).tipN!,70)
 near(envelope({...base,yawRad:.63},80).marginN,-30)
 near(onset({...base,friction:.2},0).limitN,20)
 assert.equal(onset({...base,heightM:0},30).tipN,null)
 assert.equal(onset({...base,comZ:-.55},180).limitN,0)
 assert.throws(()=>envelope(base,NaN))
})
test('angular sweep agrees with static equations and reveals lift without assigning tensile support',()=>{
 for(const c of envelope({...base,yawRad:.33},40).cases){
  const a=c.degrees*Math.PI/180
  const study={...base,yawRad:.33,forceX:c.tipN!*Math.cos(a),forceZ:c.tipN!*Math.sin(a)}
  near(balance(study).margin,0)
  for(const x of Object.values(equilibrium(study))){near(x.momentNm,0);near(x.forceN,0)}
 }
 assert.equal(equilibrium({...base,forceX:95,forceZ:0}).x.bothInContact,false)
})
test('shelf payload shifts threshold with travel, no drawer sweep for a sofa',()=>{
 const d=sample(),p=d.parts[0];p.friction=1.5;p.load=20
 const a=diagnose(p);assert.equal(a.travel.length,5);assert.ok(a.travel[4].limitN<a.travel[0].limitN)
 assert.equal(diagnose(d.parts[1]).travel.length,0)
})
import {reconstruct} from '../src/addins/interior/reconstruct'
import {encodeScan,readScan} from '../src/addins/interior/scan-file'
import {Journal} from '../src/sdk/space'
import {motion} from '../src/addins/interior/joints'
for(const furnished of [false,true])test('manual and synthetic depth paths reconcile after a wall correction, replacement and reopen. Furnished '+furnished,()=>{
 const a=sample();emptyRoom(a)
 change(a,{'room.openings':false,'room.width':5,'room.depth':4,'room.height':2.8,'room.source':'Laser','room.uncertainty':3})
 const chair=make('Chair',1,1,'chair')
 if(furnished)a.parts.push({...chair,existing:true})
 const source=sample()
 const scan=reconstruct(source,{floor:true,ceiling:true,frames:22,walls:4,room:{width:4.91,height:2.8,depth:4,
  objects:furnished?[{x:1,z:1,width:chair.width,depth:chair.depth,height:chair.height,seat:true}]:[]}})
 const imported=readScan(source,encodeScan(source,scan))
 const j=new Journal({...source,room:imported.room,parts:imported.parts},validate)
 j.change(d=>change(d,{'room.width':5,'room.source':'Laser','room.uncertainty':3}))
 assert.equal(j.value.room.observations?.width,undefined)
 assert.equal(j.value.room.observations?.height.source,'Depth scan')
 assert.deepEqual(quantities(a),quantities(j.value));assert.equal(quote(a).total,quote(j.value).total)
 const table=make('Table',3,2,'new'),bench=make('Bench',3,2,'new')
 a.parts.push(bench)
 j.change(d=>d.parts.push(table))
 j.change(d=>{d.parts[d.parts.length-1]=bench})
 j.move(-1);assert.equal(j.value.parts.at(-1)?.kind,'Table')
 j.move(1)
 const reopened=decode(serialize(j.value))
 assert.equal(quote(reopened).total,quote(a).total);assert.equal(reopened.parts.filter(p=>p.existing).length,Number(furnished))
 assert.equal(reopened.room.source,'Laser');assert.equal(reopened.room.uncertainty,3)
 assert.deepEqual(schedule(reopened).items,schedule(a).items)
 const gates={'room.openings':true,'room.windowBack':.3}
 change(a,gates);change(reopened,gates);validate(a);validate(reopened)
 assert.deepEqual(motion(reopened,'entry','entry',1).joint,motion(a,'entry','entry',1).joint)
})
