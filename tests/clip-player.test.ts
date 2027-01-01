import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Vector3 } from 'three'
import type { Part } from '../src/sdk/document'
import type { ClipChannel, ClipData } from '../src/sdk/clip-data'
import { createClipPlayer, clipView } from '../src/sdk/clip-player'
import { applyClipFrame } from '../src/sdk/clip-display'
import { stage, release } from '../src/sdk/mesh-stage'
import { clipTime } from '../src/viewer/clip-time'
import { Inputs } from '../src/sdk/studio'

const floats=(...values:number[])=>new Float32Array(values)
function track(node:number,path:ClipChannel['path'],values:number[],interpolation:ClipChannel['interpolation']='LINEAR'):ClipChannel {
  return {node,path,interpolation,values:new Float32Array(values),times:floats(0,2)}
}
function rig() {
  const rest=new Matrix4().makeTranslation(2,0,0).toArray()
  const data:ClipData={
    nodes:[
      {index:4,parent:-1,translation:[0,0,0],rotation:[0,0,0,1],scale:[1,1,1]},
      {index:0,parent:4,translation:[2,0,0],rotation:[0,0,0,1],scale:[1,1,1],weights:[.25]},
    ],
    bindings:[{id:'a',node:0,rest,deltas:[floats(0,0,2, 0,0,0, 0,0,1)],indices:new Uint32Array([1,2,0])},
              {id:'b',node:4,rest:new Matrix4().toArray()}],
    clips:[
      {name:'Press',duration:2,channels:[
        track(4,'rotation',[0,0,0,1, 0,0,1,0]),
        track(0,'weights',[.25,.75]),
        track(0,'scale',[1,1,1, 3,3,3],'STEP'),
      ]},
      {name:'Release',duration:2,channels:[
        track(0,'translation',[0,0,0, 2,0,0, 2,0,0, 0,0,0, 4,0,0, 0,0,0],'CUBICSPLINE'),
      ]},
    ],
  }
  const parts:Part[]=[
    {id:'a',name:'Tip',positions:floats(2,0,0, 3,0,.25, 2,1,.5),shade:0x999999,lift:0,animation:data},
    {id:'b',name:'Wheel',positions:floats(0,0,0, 1,0,0, 0,1,0),shade:0x999999,lift:0},
  ]
  return {parts,data,player:createClipPlayer(parts,data)}
}

test('sample a nested mesh about its parent origin without moving inspection buffers',()=>{
  const {parts,player}=rig()
  const snapshot=structuredClone(parts)
  const first=player.sample(0,1)
  const m=new Matrix4().fromArray(first[0].matrix)
  assert.ok(new Vector3(2,0,0).applyMatrix4(m).distanceTo(new Vector3(0,2,0))<1e-6)
  assert.deepEqual(first[0].part.positions,floats(2,0,0, 3,0,.5, 2,1,1))
  assert.equal(first[1].part.positions,parts[1].positions)
  assert.notEqual(first[0].part.positions,parts[0].positions)
  assert.equal(player.sample(0,9),first)
  assert.equal(first[0].matrix[0],-3)
  assert.equal(first[0].part.positions[8],1.5)
  assert.deepEqual(parts,snapshot)
  assert.deepEqual(player.sample(0,-1)[0].part.positions,parts[0].positions)
})

test('switching clips resets previous tracks, Hermite velocity is per second, no seek drift',()=>{
  const {parts,player}=rig()
  player.sample(0,2)
  const [tip]=player.sample(1,1)
  assert.deepEqual(tip.part.positions,parts[0].positions)
  assert.deepEqual(tip.matrix,new Matrix4().makeTranslation(1.5,0,0).toArray())
  assert.deepEqual(player.sample(1,2)[0].matrix,new Matrix4().makeTranslation(2,0,0).toArray())
  for (let i=0;i<20;i++) {
    player.sample(0,1.25)
    assert.deepEqual(player.sample(1,0)[0].matrix,new Matrix4().toArray())
  }
  assert.throws(()=>player.sample(0,NaN),/invalid time/)
  assert.throws(()=>player.sample(9,1),/Unknown animation/)
})

test('normalize interpolated rotations, clamp pre-key times and reject degenerate rotations',()=>{
  const {data,player}=rig()
  const c=track(4,'rotation',[0,0,0,0, 0,0,0,1, 0,0,0,0, 0,0,0,0, 0,0,1,0, 0,0,0,0],'CUBICSPLINE')
  data.clips[0].channels=[c]
  c.times[0]=1
  assert.deepEqual(player.sample(0,.4)[0].matrix,new Matrix4().toArray())
  assert.ok(Math.abs(player.sample(0,1.5)[0].matrix[1]-1)<1e-7)
  c.values.set([0,0,0,-1],16)
  assert.throws(()=>player.sample(0,1.5),/quaternion/)
  assert.deepEqual(player.sample(0,0)[0].matrix,new Matrix4().toArray())
})

test('only the matching preview accepts frames and refreshes morph bounds and normals',()=>{
  const {parts,player}=rig()
  const main=stage(parts),view=stage(player.parts)
  try {
    const frame=player.sample(0,2)
    assert.throws(()=>applyClipFrame(main.next,frame,true),/Wrong animation surface/)
    assert.throws(()=>applyClipFrame(view.next,frame.slice(1),true),/Stale animation frame/)
    applyClipFrame(view.next,frame,true)
    assert.equal(view.next[0].geometry.boundingBox?.max.z,1.5)
    assert.equal(main.next[0].geometry.boundingBox?.max.z,.5)
    assert.ok(view.next[0].geometry.getAttribute('normal').array.every(Number.isFinite))
    assert.equal(view.next[0].matrixAutoUpdate,false)
    assert.ok(clipView(frame,new Set(),false,.5)!.halfSpanM>0)
    assert.equal(clipView(frame,new Set(['a']),true,1),undefined)
    applyClipFrame(view.next,player.sample(1,1),false)
    assert.equal(view.next[0].geometry.boundingBox?.max.z,.5)
  } finally {
    for (const source of [main,view]) {source.next.forEach(release);source.materials.dispose()}
  }
})

test('the tool playhead validates seconds, rejects stale input and has independent undo and redo',()=>{
  const {data}=rig()
  let t=.6
  const binding=clipTime(data.clips[0],0,()=>t,v=>t=v,()=>{})
  const inputs=new Inputs('viewer',binding,()=>true)
  const entry={id:'playhead',unit:'s',value:1.2}
  const proposal=inputs.proposeMeasured([entry])
  inputs.apply(proposal)
  assert.equal(t,1.2)
  assert.throws(()=>inputs.apply(proposal),/Document changed/)
  assert.throws(()=>inputs.proposeMeasured([{...entry,unit:'mm'}]),/incompatible/)
  assert.throws(()=>inputs.proposeMeasured([{...entry,value:3}]),/Animation time/)
  inputs.undo()
  assert.equal(t,.6)
  inputs.redo()
  assert.equal(t,1.2)
  assert.equal(inputs.usage('playhead').count,0)
})

test('camera span is independent of the animated world offset',()=>{
  const {player}=rig()
  const [tip]=player.sample(0,0)
  const hidden=new Set<string>()
  const baseline=clipView([tip],hidden,true,1)!
  const moved=clipView([{...tip,matrix:new Matrix4().makeTranslation(58,-8,1).toArray()}],hidden,true,1)!
  assert.ok(Math.abs(baseline.halfSpanM-moved.halfSpanM)<1e-8)
  assert.equal(moved.targetM[0]-baseline.targetM[0],58)
})
