import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,BoxGeometry,Vector3} from 'three'
import {assemblyPreview,createDrive,driveAxis,inferMotion,sweep,type TessellatedPart} from '../src/sdk/assembly-motion'
import {centeredFrame,checkedMotion,jointPoses,type MotionStudy} from '../src/lib/motion'
import {applyPoses,jointTransform} from '../src/sdk/joint-display'
import {packProject,unpackProject} from '../src/lib/project'

function link(id:string,points:number[][]):TessellatedPart{
  return {id,name:id,shade:0,lift:0,faceIds:['a','b'],triangleFaces:new Uint32Array([0,1]),
    positions:new Float32Array([0,0,0,0,.01,.01,.01,0,.01,0,0,0,0,.01,.01,.01,0,.01]),
    surfaces:points.map(([x,y])=>({kind:'cylinder',direction:[0,0,1],originM:[x,y,0],radiusM:.01})),
    massShape:{volumeM3:.001,centerM:[.05,.02,0],inertiaM5:{xx:1e-6,yy:1e-6,zz:1e-6,xy:0,xz:0,yz:0}}}
}
const a=[0,0],h=[0,.025],k=[.085,.063],b=[.1,0]
const parts=[link('arm',[a,h]),link('base',[a,b]),link('rod',[h,k]),link('rocker',[k,b])]
const order=parts.map(p=>p.id),ids=new Set(order)
const plan=inferMotion(parts).plans.find(p=>p.driver===0&&p.anchored===1&&p.followers.length)!
const s=sweep(parts,plan)
const frame=centeredFrame('arm',[.01,.04,.05],'Z')
const input={kind:'revolute',angleRad:Math.PI/2,coupling:'auto',frame} as const
test('automatic X and Y tilts keep every member on one shared pivot',()=>{
  for(const axis of ['X','Y'] as const){
    const tilted={...input,frame:centeredFrame('arm',frame.originM,axis)}
    const {poses}=assemblyPreview(tilted,ids,order,s)
    assert.equal(poses.length,4)
    for(const p of poses)assert.deepEqual(jointTransform(p),jointTransform(poses[0]))
  }
  const all=assemblyPreview({...input,coupling:'assembly'},ids,order,s)
  assert.equal(all.poses.length,4)
  assert.ok(all.poses.every(x=>!x.solved))
})
test('axial drive uses absolute linkage matrices across reversals with one pivot guide',()=>{
  assert.equal(driveAxis(s),'Z')
  const meshes=new Map(order.map(id=>[id,new Mesh(new BoxGeometry())]))
  for(const angleRad of [-1.51,0,3,Math.PI*2,.35]){
    const {poses}=assemblyPreview({...input,angleRad},ids,order,s)
    const mapped=new Map()
    applyPoses(poses,meshes,mapped)
    assert.equal(mapped.size,3)
    assert.equal([...mapped.values()].filter(Boolean).length,1)
    assert.equal(poses[0].partId,'arm')
    assert.ok(!poses.some(p=>p.partId==='base'))
    const expected=plan.solve(angleRad)
    for(const i of plan.members){
      const m=meshes.get(order[i])!
      m.updateMatrix()
      assert.ok(m.matrix.elements.every((x,j)=>Math.abs(x-expected.moves[i].elements[j])<.00001))
    }
  }
})
test('manual ratios cannot mix with inferred motion or use single-part clearance',()=>{
  assert.throws(()=>checkedMotion({...input,link:{partId:'rod',input:1,output:1,reverse:true,originM:[0,0,0]}},ids))
  assert.throws(()=>jointPoses(input,ids))
  assert.throws(()=>assemblyPreview(input,ids,order))
  assert.throws(()=>assemblyPreview(input,ids,order.slice().reverse(),s))
  const visible=new Set(['arm','rod'])
  assert.deepEqual(assemblyPreview(input,visible,order,s).poses.map(p=>p.partId),['arm','rod'])
})
test('version 6 projects store the drive choice and re-solve from source',async()=>{
  for(const coupling of ['auto','assembly'] as const){
    const motion:MotionStudy={...input,coupling}
    const file=packProject({sourceName:'a.step',scale:1,occurrenceIds:order,assignments:[],
      hidden:[],gravityMps2:[0,-9.81,0],motion},new Uint8Array([1]))
    assert.deepEqual(unpackProject(await file.arrayBuffer()).state.motion,motion)
  }
})
test('coast decelerates, reversing torque preserves angular momentum and slows through zero',()=>{
  const m=createDrive(s,[0,0,-9.81],1,0)
  for(let i=0;i<20;i++)m.tick(.05)
  const before=m.report().rpm
  assert.ok(before>0)
  m.drive(0)
  m.tick(.05)
  assert.ok(m.report().rpm<before&&m.report().rpm>0)
  m.drive(-1)
  assert.ok(m.report().rpm>0)
  for(let i=0;i<60;i++)m.tick(.05)
  assert.ok(m.report().rpm<0)
})
test('motion is frame-rate independent and caps stalled-frame catch-up',()=>{
  const x=createDrive(s,[0,0,0],1,0),y=createDrive(s,[0,0,0],1,0)
  for(let i=0;i<120;i++)x.tick(1/60)
  for(let i=0;i<25;i++)y.tick(.08)
  assert.deepEqual(x.report(),y.report())
  for(let i=0;i<4;i++)x.tick(.15)
  for(let i=0;i<36;i++)y.tick(1/60)
  assert.deepEqual(x.report(),y.report())
  x.tick(10);y.tick(.25)
  assert.deepEqual(x.report(),y.report())
})
test('gravity and distinct material weights affect the effective torque and inertia',()=>{
  const dense=sweep(parts,plan,[3,1,1,1])
  const heavy=createDrive(dense,[0,-9.81,0],1,0).report()
  const normal=createDrive(s,[0,-9.81,0],1,0).report()
  assert.ok(heavy.torque>normal.torque)
  assert.ok(Math.abs(heavy.gravity-normal.gravity)>.01)
  assert.throws(()=>sweep(parts,plan,[0,1,1,1]))
})
test('version 7 persists only valid axial settings, without the generated path',async()=>{
 const motion={...input,strokesM:[.003,-.002,.002] as const}
 const file=packProject({sourceName:'a.step',scale:1,occurrenceIds:order,assignments:[],
  hidden:[],gravityMps2:[0,-9.81,0],motion},new Uint8Array([1]))
 assert.deepEqual(unpackProject(await file.arrayBuffer()).state.motion,motion)
 assert.throws(()=>checkedMotion({...motion,coupling:'assembly'},ids))
 assert.throws(()=>checkedMotion({...motion,strokesM:[0,.006,0]},ids))
 assert.throws(()=>checkedMotion({...motion,coupling:undefined},ids))
 const m=createDrive(s,[0,0,0],1,.5)
 m.tick(.1)
 m.drive(-1)
 const before=m.report()
 m.retune({...s})
 assert.deepEqual(m.report(),before)
})
