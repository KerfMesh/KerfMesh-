import {motion} from '../src/addins/interior/joints'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Journal,rotateXZ,separation,footprint} from '../src/sdk/space'
import {solve} from '../src/sdk/solve'
import {sample,make,validate,quote,box,change,fields,clearance,decode,fits} from '../src/addins/interior/design'
import {compose} from '../src/addins/interior/scene'
import {angle,nearest} from '../src/addins/interior/layout'

test('Clockwise and free turns, negative wrap and snap modes',()=>{
 assert.deepEqual([angle(-90),angle(720),angle(42.13),angle(38,'15°'),angle(52,'45°'),angle(67,'90°')],[270,0,42.1,45,45,90])
})
test('Rotated clearance distinguishes parallel boxes from intersecting boxes and allows touch',()=>{
 const a=make('Bench',2,2);a.rotation=45
 const b=make('Bench',1.5,2.5);b.rotation=45
 assert.ok(Math.abs(separation(box(a),box(b))-(Math.SQRT1_2-.49))<1e-8)
 b.rotation=135
 assert.ok(separation(box(a),box(b))<0)
 const c=make('Table',0,0);c.rotation=90
 assert.ok(Math.abs(footprint(box(c)).x-.39)<1e-9)
 assert.ok(Math.abs(separation(box(c),box({...c,x:.78})))<1e-9)
})
test('Blocked sofa turn, suggested relocation, angle persistence, budget and undo',()=>{
 const d=sample(),p={...d.parts[1],rotation:90}
 assert.equal(clearance(d,p).label,'Left wall')
 assert.equal(fits(d,p),false)
 const q=nearest(d,p)!
 assert.ok(fits(d,q));assert.equal(q.rotation,90)
 const j=new Journal(d,validate)
 assert.throws(()=>j.change(v=>change(v,{'lounge.rotation':90})))
 j.change(v=>change(v,{'lounge.x':q.x,'lounge.z':q.z,'lounge.rotation':90}))
 assert.equal(quote(d).total,quote(j.value).total)
 assert.deepEqual(decode(JSON.stringify(j.value)),j.value)
 assert.ok(fields(d).find(f=>f.id==='lounge.rotation'&&f.unit==='°'&&f.target==='lounge'))
 j.move(-1);assert.deepEqual(j.value,d)
 j.move(1);assert.deepEqual(j.value.parts[1],q)
 assert.throws(()=>j.change(v=>change(v,{'lounge.rotation':Infinity})))
 const old=JSON.parse(JSON.stringify(d));old.version=1;delete old.snapAngle
 old.parts.forEach((a:{rotation?:number})=>delete a.rotation)
 assert.deepEqual(decode(JSON.stringify(old)),d)
})
test('Every submesh moves around the occurrence centre',()=>{
 const d=sample(),start=compose(d)
 for(const part of d.parts)part.rotation=90
 const end=compose(d)
 for(const [i,s] of start.entries()){
  if(s.owner===0){assert.deepEqual(s,end[i]);continue}
  const p=d.parts[s.owner-1],q=rotateXZ(s.x-p.x,s.z-p.z,Math.PI/2)
  assert.ok(Math.hypot(end[i].x-p.x-q.x,end[i].z-p.z-q.z)<1e-8)
  assert.equal(end[i].ry,s.ry-Math.PI/2)
 }
})
test('Rotated cabinet joints meet oriented obstacles in their local frame',async()=>{
 const d=sample(),cab=make('Cabinet',3,2);cab.rotation=90;d.parts=[cab]
 for(const kind of ['slide','hinge'] as const){
   const run=()=>solve(motion(d,cab.id,kind,1))
   assert.ok(!(await run()).frames.some(f=>f.contact))
   const bench=make('Planter',2.32,kind==='hinge'?1.55:2.4);bench.height=1;bench.rotation=90
   d.parts.push(bench);validate(d)
   assert.ok((await run()).frames.some(f=>f.contact))
   d.parts.pop()
 }
})
