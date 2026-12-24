import {motion} from '../src/addins/interior/joints'
import test from 'node:test'
import assert from 'node:assert/strict'
import {DepthMap,cloud} from '../src/sdk/survey'
import {tone} from '../src/sdk/depth'
import {startup} from '../src/workspace/startup'
import {reconstruct} from '../src/addins/interior/reconstruct'
import {change,decode,quote,sample,validate} from '../src/addins/interior/design'
import {compose} from '../src/addins/interior/scene'
import {Journal} from '../src/sdk/space'
import {pushStudy} from '../src/addins/interior/push'

test('hosted default respects disabled apps, viewer bookmarks and explicit routes',()=>{
 const enabled=['kerfmesh.interior','kerfmesh.viewer','kerfmesh.drawing']
 const suite=[...enabled,'kerfmesh.duct']
 assert.equal(startup('',suite),'kerfmesh.duct')
 assert.equal(startup('?app=kerfmesh.interior',suite),enabled[0])
 assert.equal(startup('?app=kerfmesh.drawing',suite),enabled[2])
 for(const key of ['demo','guide','display','section'])assert.equal(startup('?'+key+'=test',suite),enabled[1])
 assert.equal(startup('',enabled),enabled[0])
 assert.equal(startup('?app=kerfmesh.drawing',enabled),enabled[2])
 assert.equal(startup('?app=kerfmesh.viewer',enabled),enabled[1])
 assert.equal(startup('?demo=assembly',enabled),enabled[1])
 assert.equal(startup('',enabled.slice(1)),enabled[1])
})
test('metric unprojection and local colour samples reject unusable data',()=>{
 const m=[1,0,0,0,0,1,0,0,0,0,1,0,1,2,3,1]
 const p=cloud(m,m,()=>2)
 assert.deepEqual([...p.slice(0,3)].map(n=>+n.toFixed(3)),[-.938,3.917,1])
 assert.equal(cloud(m,m,()=>NaN).length,0)
 assert.equal(tone(new Uint8ClampedArray([10,50,90,255])), '#0a325a')
 assert.equal(tone(new Uint8ClampedArray(40)),undefined)
})
function fixture(angle=0,ceiling=true,repeat=true){
 const a:number[]=[],c=Math.cos(angle),s=Math.sin(angle)
 function point(x:number,y:number,z:number){a.push(c*x-s*z,y,s*x+c*z)}
 for(let x=-2.5;x<=2.5;x+=.1)for(let z=-2;z<=2;z+=.1){
  point(x,-1.5,z);if(ceiling)point(x,1.3,z)
 }
 for(let y=-1.5;y<=1.3;y+=.1)for(const side of [-1,1]){
  for(let z=-2;z<=2;z+=.1)point(side*2.5,y,z)
  for(let x=-2.5;x<=2.5;x+=.1)point(x,y,side*2)
 }
 for(let x=-1.5;x<=-1;x+=.045){
  for(let z=0;z<=.5;z+=.045)point(x,-1.05,z)
  for(let y=-1.05;y<=-.57;y+=.045)point(x,y,0)
 }
 for(let x=.3;x<=1.5;x+=.05)for(let z=0;z<=.7;z+=.05)point(x,-.8,z)
 const map=new DepthMap()
 for(let i=0;i<(repeat?2:1);i++)for(let j=0;j<a.length;j+=1800)map.add(new Float32Array(a.slice(j,j+1800)))
 return map.report()
}
test('missing ceiling and single observations cannot create a room',()=>{
 const s=fixture(0,false)
 assert.equal(s.room,undefined);assert.throws(()=>reconstruct(sample(),s))
 assert.equal(fixture(0,true,false).room,undefined)
 assert.throws(()=>new DepthMap().add(new Float32Array(2)))
})
for(const angle of [0,.31])test('rotate, recognise seat, review, commit, undo and reload '+angle,()=>{
 const d=sample(),s=fixture(angle),layout=reconstruct(d,s)
 assert.ok(Math.abs(layout.room.width-5)<.08&&Math.abs(layout.room.depth-4)<.08)
 assert.equal(layout.room.height,2.8)
 assert.deepEqual(layout.parts.map(x=>x.kind).sort(),['Chair','Table'])
 assert.ok(layout.parts.every(p=>p.existing))
 const j=new Journal(d,validate)
 j.change(next=>{next.parts=layout.parts;next.room=layout.room})
 const scanned=decode(JSON.stringify(j.value))
 assert.equal(scanned.room.observations?.width.source,'Depth scan')
 assert.deepEqual(scanned,j.value)
 assert.equal(quote(scanned).total,quote({...scanned,parts:[]}).total)
 assert.ok(!quote(scanned).rows.some(r=>r.sku==='Door set'))
 assert.throws(()=>motion(scanned,'entry','entry',1))
 assert.equal(pushStudy(scanned,scanned.parts[0].id,'Back',2).labels.includes('Closed door'),false)
 assert.ok(compose(scanned).every(o=>o.mat!=='Sky'))
 change(scanned,{'room.width':5.2})
 assert.equal(scanned.room.observations?.width,undefined)
 j.move(-1);assert.deepEqual(j.value,d)
 j.move(1);assert.equal(j.value.parts.length,2)
})
test('colour-only scan preserves geometry and cost and cannot inject an invalid tint',()=>{
 const d=sample(),cost=quote(d).total
 Object.assign(d.room,{wallTone:'#8899af',floorTone:'#aa8855',useColours:true})
 assert.equal(compose(decode(JSON.stringify(d)))[0].tint,0xaa8855)
 assert.equal(quote(d).total,cost)
 d.room.floorTone='xyz';assert.throws(()=>validate(d))
})
test('a tracked slow sweep of a virtual empty room reconstructs metric bounds with depth noise',()=>{
 const map=new DepthMap()
 let seed=10
 const noise=()=>((seed=seed*16807%2147483647)/2147483647-.5)*.04
 for(let step=0;step<96;step++){
  const yaw=step*Math.PI/16,tilt=step<32?-.95:step<64?0:.95
  const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(tilt),b=Math.sin(tilt)
  const m=[c,0,-s,0,s*b,a,c*b,0,s*a,-b,c*a,0,0,0,0,1]
  const p=[1.3,0,0,0,0,1.5,0,0,0,0,-1,-1,0,0,-.2,0]
  map.add(cloud(p,m,(u,v)=>{
   const x=(2*u-1)/p[0],y=(1-2*v)/p[5]
   const dx=c*x+s*b*y-s*a,dy=a*y+b,dz=-s*x+c*b*y-c*a
   return Math.min(Math.abs(2.5/dx),Math.abs(2/dz),(dy<0?-1.5:1.3)/dy)+noise()
  }))
 }
 const r=map.report().room!
 assert.ok(r&&Math.abs(r.width-5)<.05&&Math.abs(r.depth-4)<.05&&Math.abs(r.height-2.8)<.05)
 assert.deepEqual(r.objects,[])
})
test('cancelled permission closes late XR sessions before a worker can start',async()=>{
 const {trackDepth}=await import('../src/sdk/depth')
 const ctl=new AbortController()
 let ended=0
 const request=trackDepth(async()=>({end:async()=>{ended++}} as unknown as XRSession),
  {} as HTMLElement,ctl.signal,()=>assert.fail(),()=>assert.fail())
 ctl.abort()
 await request
 assert.equal(ended,1)
})
test('unknown shapes stay as existing proxies, conflicts are skipped, no inferred openings',()=>{
 const box={x:1,z:1,width:.6,depth:.6,height:1.7,seat:false}
 const d=sample()
 const layout=reconstruct(d,{frames:32,floor:true,ceiling:true,walls:4,
  room:{width:3.2,height:2.4,depth:3,objects:[box,box,{...box,x:-1}]}})
 assert.equal(layout.parts.length,1)
 assert.equal(layout.skipped,2)
 assert.equal(layout.parts[0].kind,'Object')
 assert.equal(layout.room.openings,false)
 assert.equal(d.parts.length,4)
 const next={...d,room:layout.room,parts:layout.parts}
 validate(next)
 next.parts[0].existing=false
 assert.throws(()=>validate(next))
})
