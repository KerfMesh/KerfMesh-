// Synthetic tracked sweeps at the same 8 Hz input cadence as the depth adapter.
// No camera permissions, imagery, site data or device accuracy claims.
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {ScanReadiness} from '../src/sdk/scan-readiness.ts'
import {DepthMap,cloud} from '../src/sdk/survey.ts'
const projection=[1.3,0,0,0,0,1.5,0,0,0,0,-1,-1,0,0,-.2,0]
const configs=[
 {name:'empty',noise:.005},
 {name:'framed',noise:.01,door:true},
 {name:'furnished',noise:.012,door:true,table:true},
 {name:'lost returns',noise:.01,lost:true},
 {name:'tilted frame',noise:.015,angle:.51,door:true},
 {name:'off centre',noise:.02,dx:.36,dz:-.28,table:true},
 {name:'sparse',noise:.03,drop:.45,angle:-.27},
 {name:'moving',noise:.01,motion:.35,door:true,table:true}
]
function hitBox(origin,ray){
 let lo=0,hi=Infinity
 const min=[.52,-1.5,.18],max=[1.65,-.78,.92]
 for(let i=0;i<3;i++){
  const a=(min[i]-origin[i])/ray[i],b=(max[i]-origin[i])/ray[i]
  lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
 }
 return lo<=hi?lo:Infinity
}
const boundary=(position,direction,lo,hi)=>((direction<0?lo:hi)-position)/direction
function frame(step,config,random){
 const yaw=step*Math.PI/48,tilt=[-.95,0,.95,0][Math.floor(step/96)%4]
 const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(tilt),b=Math.sin(tilt)
 const x0=(config.dx??0)+(config.motion??0)*Math.sin(yaw),z0=config.dz??0
 const m=[c,0,-s,0,s*b,a,c*b,0,s*a,-b,c*a,0,x0,0,z0,1]
 const f=cloud(projection,m,(u,v)=>{
  if(config.drop&&random()<config.drop)return 0
  const x=(2*u-1)/projection[0],y=(1-2*v)/projection[5]
  const dx=c*x+s*b*y-s*a,dy=a*y+b,dz=-s*x+c*b*y-c*a
  const X=boundary(x0,dx,-2.5,2.5),Y=boundary(0,dy,-1.5,1.3),Z=boundary(z0,dz,-2,2)
  let t=Math.min(X,Y,Z)
  if(t===Z&&dz<0&&Math.abs(x0+dx*t)<.45&&dy*t<.6){
   if(config.lost)return 0
   if(config.door)t=Math.min(X,Y,(-2.4-z0)/dz)
  }
  if(config.table)t=Math.min(t,hitBox([x0,0,z0],[dx,dy,dz]))
  return t+(2*random()-1)*config.noise
 })
 if(config.angle){
  const a=Math.cos(config.angle),b=Math.sin(config.angle)
  for(let i=0;i<f.length;i+=3){
   const x=f[i],z=f[i+2]
   f[i]=x*a-z*b;f[i+2]=z*a+x*b
  }
 }
 return f
}
function evaluate(room,config){
 const {width,depth,height,objects,review}=room
 const hints=review.flatMap(w=>w.hints)
 const errors=[width-5,depth-4,height-2.8].map(e=>Math.round(e*1000))
 return {errors,maxMm:Math.max(...errors.map(Math.abs)),objects:objects.length,
  minCoverage:Math.round(100*Math.min(...review.map(w=>w.coverage))),
  openings:hints.map(a=>[a.face,a.start,a.width,a.bottom,a.height]),
  expected:{objects:config.table?1:0,openings:config.door?1:0}}
}
const quantile=(a,r)=>Math.round(a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*r)]*10)/10
async function replay(config,count,interval,run){
 const map=new DepthMap(),gate=new ScanReadiness(),times=[],at=performance.now()
 let seed=1000+run,room,first=0,complete=0,reports=0,maxMm=0,falseHints=0
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<count;i++){
  const start=performance.now()
  map.add(frame(i,config,random))
  if(map.frames%6===0){
   const t=performance.now()
   const raw=map.report()
   const report=gate.accept(raw)
   times.push(performance.now()-t);reports++
   // Compare every generated report across implementations, independent of timing.
   if(process.env.KERFMESH_TRACE_REPORTS==='1')console.error(JSON.stringify([run,raw,report]))
   assert.equal(report.frames,i+1)
   if(report.room){
    room=report.room
    const r=evaluate(room,config)
    if(!first)first=i+1
    complete++;maxMm=Math.max(maxMm,r.maxMm)
    if(!config.door&&r.openings.length)falseHints++
   }
  }
  if(interval)await delay(Math.max(0,interval-(performance.now()-start)))
 }
 assert.ok(room,'No complete survey in '+config.name)
 const r=evaluate(room,config)
 global.gc?.()
 console.log(JSON.stringify({run,scenario:config.name,count,first,complete,reports,
  elapsedSec:Math.round((performance.now()-at)/1000),maxMm,falseHints,
  p50ms:quantile(times,.5),p95ms:quantile(times,.95),maxMs:quantile(times,1),final:r,heap:process.memoryUsage().heapUsed}))
 assert.ok(maxMm<=150,'Review offered an unstable room in the replay')
 assert.ok(r.maxMm<=100,'Final dimension differs by over 100 mm in synthetic room')
 assert.ok(!falseHints,'Unexpected opening during a closed-wall simulation')
}
const [cycles=8,frames=384,pace=0]=process.argv.slice(2).map(Number)
if(![cycles,frames,pace].every(Number.isSafeInteger)||cycles<1||cycles>64||frames<288||frames>1200||pace<0||pace>1000)
 throw Error('Expected 1–64 sweeps, 288–1200 frames and 0–1000 ms spacing.')
for(let i=0;i<cycles;i++)await replay(configs[i%configs.length],frames,pace,i)
