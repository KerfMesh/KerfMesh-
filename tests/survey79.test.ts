import test from 'node:test'
import assert from 'node:assert/strict'
import {DepthMap,type Point} from '../src/sdk/survey'
import {PlaneVotes} from '../src/sdk/scan-planes'
import {roomCloud} from './fixtures/scan74'
import {reviewWalls} from '../src/sdk/apertures'

function send(map:DepthMap,points:Point[],size=4000){
 for(let i=0;i<points.length;i+=size)map.add(Float32Array.from(points.slice(i,i+size).flat()))
}
test('repeated observations stay independent across frame twelve and report copies',()=>{
 const map=new DepthMap(),points=roomCloud()
 send(map,points);send(map,points)
 const frame=Float32Array.from(points.slice(0,90).flat())
 while(map.frames<11)map.add(frame)
 assert.equal(map.report().room,undefined)
 map.add(frame)
 const first=map.report(),snapshot=structuredClone(first)
 assert.equal(first.room!.review![0].hints.length,1)
 first.room!.review![0].hints.length=0
 first.coverage![0].coverage=-1
 first.room!.objects.push({x:0,z:0,width:1,height:2,depth:1,seat:true})
 map.add(frame)
 assert.deepEqual(map.report(),{...snapshot,frames:13})
})
test('only repeat-confirmed points invalidate the cached plane set',()=>{
 const map=new DepthMap(),points=roomCloud()
 // Withhold upper wall bands too. Their horizontal edges can vote for a plane.
 const upper=points.filter(p=>p[1]>.3),rest=points.filter(p=>p[1]<=.3)
 send(map,rest,600);send(map,rest,600)
 assert.ok(map.frames>=12)
 assert.equal(map.report().ceiling,false)
 send(map,upper)
 assert.equal(map.report().ceiling,false)
 send(map,upper)
 assert.equal(map.report().room?.height,2.8)
})
test('plane votes support negative boundaries, word edges and the full rotated extent without occupancy leaks',()=>{
 const votes=new PlaneVotes()
 for(const sign of [-1,1] as const){
  const points:Point[]=[]
  for(const y of [-5,-3,2,5])for(const z of [-16.96,-9.25,-9,-1.25,-1,6.75,7,14.75,15,16.96])
   points.push([sign*16.96,y,z])
  assert.equal(votes.find(points,0,sign),sign*16.96)
  assert.equal(votes.find([],0,sign),undefined)
  assert.equal(votes.find(points.slice(0,27),0,sign),undefined)
  assert.equal(votes.find(points,0,sign===1?-1:1),undefined)
 }
})
test('direct evidence wins adjacent ties on both sides of zero and repeated hits cannot create a wall',()=>{
 const votes=new PlaneVotes()
 for(const sign of [-1,1] as const){
  const points:Point[]=[]
  for(let u=0;u<7;u++)for(let v=0;v<7;v++)points.push([u/4,sign*1.32,v/4])
  assert.equal(votes.find(points,1,sign),sign*1.32)
  assert.equal(votes.find(Array(60000).fill(points[0]),1,sign),undefined)
 }
})
test('single-pass wall raster preserves orientation, exclusive upper boundaries and occlusion',()=>{
 const env={left:0,back:0,bottom:0,width:5,depth:4,height:3}
 const points:Point[]=[[1,1,0],[5,1,1],[3,1,4],[0,1,3],[5,3,1],[1,1,-.5]]
 const walls=reviewWalls(points,env)
 assert.deepEqual(walls.map(w=>[w.face,w.coverage,w.hints.length]),[
  ['Back',1/1500,0],['Right',1/1200,0],['Front',1/1500,0],['Left',1/1200,0]])
})
test('bounded packets, extreme rejected inputs and scan cap preserve valid observations',()=>{
 const map=new DepthMap()
 assert.throws(()=>map.add(new Float32Array(4097*3)))
 for(let i=0;i<1201;i++)map.add(Float32Array.of(NaN,1,0,12,0,0,0,6,1,0,0,-12))
 assert.deepEqual(map.report(),{frames:1200,walls:0,floor:false,ceiling:false})
})
test('wall strips cannot stand in for a missing floor or ceiling, even around gaps',()=>{
 for(const sign of [-1,1])for(const yaw of [0,.2,.5]){
  const c=Math.cos(yaw),s=Math.sin(yaw),map=new DepthMap()
  const points=roomCloud('missing').filter(p=>p[1]*sign<1.39)
   .map(([x,y,z]):Point=>[x*c-z*s,y,x*s+z*c])
  send(map,points,600);send(map,points,600)
  const survey=map.report()
  assert.equal(sign<0?survey.floor:survey.ceiling,false)
  assert.equal(survey.room,undefined)
 }
})
test('horizontal patches spanning adjacent bitset words count, disconnected strips do not',()=>{
 const votes=new PlaneVotes()
 for(const start of [30,31,62,63]){
  const points:Point[]=[]
  for(let row=0;row<10;row++)for(const col of [0,1,3,5,7])
   points.push([(start+col-68)/4,1.4,row/4])
  assert.equal(votes.find(points,1,1),undefined)
  for(let row=0;row<3;row++)points.push([(start+2-68)/4,1.4,row/4])
  assert.equal(votes.find(points,1,1),1.4)
 }
})
