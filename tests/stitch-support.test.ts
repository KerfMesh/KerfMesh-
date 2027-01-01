import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Matrix4 } from 'three'
import type { ClipPose } from '../src/sdk/clip-player'
import { makeStitchSupport } from '../src/sdk/stitch-support'

const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<.005,a+' versus '+b+' mm')
function bounds(pose:ClipPose){
  const box=new Box3().setFromArray(pose.part.positions).applyMatrix4(new Matrix4().fromArray(pose.matrix))
  box.min.multiplyScalar(1000)
  box.max.multiplyScalar(1000)
  return box
}

test('the pen supports stay seated over the walking foot and keeper travel',()=>{
  const {poses,update}=makeStitchSupport()
  const byId=new Map(poses.map(p=>[p.part.id,p]))
  assert.equal(byId.size,poses.length)
  assert.ok(poses.reduce((sum,p)=>sum+p.part.positions.length/9,0)<3200)
  const frame:ClipPose[]=Array.from({length:35},()=>({...poses[0],matrix:new Matrix4().elements}))
  const part=(name:string)=>bounds(byId.get('support-'+name)!)
  for(const lift of [-.1,.2,.5]) for(const walk of [0,-2.1,-4.2]) for(const slide of [-1.26,0,2.32]){
    frame[24].matrix=new Matrix4().makeTranslation(0,(.4-lift)/1000,0).elements
    frame[25].matrix=new Matrix4().makeTranslation(0,lift/1000,walk/1000).elements
    frame[34].matrix=new Matrix4().makeTranslation(0,0,slide/1000).elements
    update(frame)
    for(const side of ['left','right']){
      const seat=part(side+'-seat'), sleeve=part(side+'-sleeve'), spring=part(side+'-spring')
      near(seat.max.y,spring.min.y)
      near(spring.max.y,sleeve.min.y)
      near((spring.min.z+spring.max.z)/2,-1.83+(side==='right'?walk:0))
      assert.ok(spring.min.y>2 && sleeve.max.y>8)
    }
    const link=part('fork-link')
    near((link.max.z+link.min.z)/2,5.64+slide)
    assert.ok(link.min.x<4.43 && link.min.z>3.9)
    assert.ok(link.min.z>1.56 && link.max.z<8.37)
    near(part('guide').max.y,15.5)
  }
})
