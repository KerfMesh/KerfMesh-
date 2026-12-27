import test from 'node:test'
import assert from 'node:assert/strict'
import {ViewMatcher,type Frame,type Pose,type ViewResult} from '../src/sdk/view-match'
import {videoCrop,viewMatrix,watchView,type ViewUpdate} from '../src/sdk/view-lock'

// Reproducible scenes with differently sized, overlapping panels, fine details and noise.
function scene(seed=123,w=320,h=218){
 const pixels=new Uint8ClampedArray(w*h*4)
 for(let i=0;i<w*h;i++)pixels.fill(190,4*i,4*i+3)
 function random(n:number){seed=(1664525*seed+1013904223)>>>0;return Math.floor(seed/4294967296*n)}
 for(let j=0;j<100;j++){
  const value=random(240),x=random(w),y=random(h),right=Math.min(w,x+random(49)+3),bottom=Math.min(h,y+random(45)+4)
  for(let v=y;v<bottom;v++)for(let u=x;u<right;u++)pixels.fill(value,4*(v*w+u),4*(v*w+u)+3)
 }
 return {width:w,height:h,pixels}
}
function moved({pixels:source,width,height}:Frame,m:Pose){
 const pixels=new Uint8ClampedArray(source.length),s=m.a*m.a+m.b*m.b
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=(m.a*(x-m.x)+m.b*(y-m.y))/s,v=(-m.b*(x-m.x)+m.a*(y-m.y))/s
  if(u<0||v<0||u>=width-1||v>=height-1)continue
  const i=4*(Math.floor(v)*width+Math.floor(u)),j=i+4*width
  const dx=u%1,dy=v%1
  const value=(source[i]*(1-dx)+source[i+4]*dx)*(1-dy)+(source[j]*(1-dx)+source[j+4]*dx)*dy
  const k=4*(y*width+x)
  pixels.fill(value*.84+18+((x*23+y*17)%7)-3,k,k+3)
 }
 return {pixels,width,height}
}
function close(result:ViewResult,m:Pose){
 assert.equal(result.kind,'matched')
 for(const x of [0,320])for(const y of [0,220]){
  const r=result.pose
  assert.ok(Math.hypot((r.a-m.a)*x-(r.b-m.b)*y+r.x-m.x,(r.b-m.b)*x+(r.a-m.a)*y+r.y-m.y)<3,JSON.stringify(r))
 }
}
const home={a:1,b:0,x:0,y:0}
test('a tube returns after turning away, including a small change in angle, light, position and distance',()=>{
 const model=new ViewMatcher(),ref=scene()
 close(model.sample(ref),home)
 close(model.sample(moved(ref,{...home,x:12,y:5})),{...home,x:12,y:5})
 for(let i=1;i<12;i++)assert.equal(model.sample(scene(1000+i)).kind,'searching')
 const pose={a:1.05,b:.065,x:-12,y:-17},back=moved(ref,pose)
 assert.equal(model.sample(back).kind,'searching')
 close(model.sample(back),pose)
 close(model.sample(ref),home)
})
test('portrait and cropped landscape, partial occlusion, no accumulated drift',()=>{
 for(const [w,h] of [[200,320],[320,124],[320,320]]){
  const ref=scene(374,w,h),other=scene(777,w,h),model=new ViewMatcher()
  close(model.sample(ref),home)
  for(const x of [9,18,27,36,45,54]){
   const current=moved(ref,{...home,x})
   current.pixels.set(other.pixels.subarray(0,w*4*25))
   close(model.sample(current),{...home,x})
  }
  assert.equal(model.sample(other).kind,'searching')
  assert.equal(model.sample(ref).kind,'searching')
  assert.equal(model.sample(other).kind,'searching')
  assert.equal(model.sample(ref).kind,'searching')
  close(model.sample(ref),home)
 }
})
test('weak or repeated structure cannot establish a pin and a blank view hides an existing one',()=>{
 const frame=scene(),model=new ViewMatcher()
 close(model.sample(frame),home)
 for(const kind of ['blank','edge','tiles','small']){
  const f=scene()
  for(let y=0;y<f.height;y++)for(let x=0;x<f.width;x++){
   const i=4*(y*f.width+x)
   if(kind==='small'&&x<87&&y<58)continue
   f.pixels.fill(kind==='tiles'?((x>>4)+(y>>4))%2*200:kind==='edge'&&x>120?200:40,i,i+3)
  }
  assert.equal(new ViewMatcher().sample(f).kind,'weak',kind)
  assert.equal(model.sample(f).kind,'searching',kind)
 }
})
test('a new aspect ratio invalidates the reference, malformed buffers rejected',()=>{
 const matcher=new ViewMatcher()
 matcher.sample(scene())
 assert.throws(()=>matcher.sample(scene(123,200,320)),/dimensions/)
 assert.throws(()=>matcher.sample({...scene(),pixels:new Uint8ClampedArray(8)}),/Invalid/)
})
test('camera crop and scale use the same object-fit cover mapping as the live preview',()=>{
 assert.deepEqual(videoCrop(1920,1080,360,360),{sx:420,sy:0,sw:1080,sh:1080})
 assert.deepEqual(videoCrop(800,600,800,300),{sx:0,sy:150,sw:800,sh:300})
 assert.equal(viewMatrix({a:1,b:.1,x:12,y:5},2,2),'matrix(1,0.1,-0.1,1,24,10)')
})

test('sample only live video, limit pending work, ignore late replies and release on resize or cancel',t=>{
 let now=0
 t.mock.method(performance,'now',()=>now)
 const oldWorker=Object.getOwnPropertyDescriptor(globalThis,'Worker')
 const oldDocument=Object.getOwnPropertyDescriptor(globalThis,'document')
 const tasks:WorkerStub[]=[],updates:ViewUpdate[]=[]
 const interval=globalThis.setInterval
 let tick=()=>{},draws=0
 const video={clientWidth:640,clientHeight:360,videoWidth:1280,videoHeight:720,readyState:4,currentTime:0}
 class WorkerStub {
  constructor(){tasks.push(this)}
  terminated=0
  onmessage?: (reply:{data:ViewResult})=>void
  terminate(){this.terminated++}
  postMessage(frame:Frame){assert.equal(frame.width,320);assert.equal(frame.height,180)}
 }
 const capture={
  drawImage(source:unknown){assert.equal(source,video);draws++},
  getImageData(){return {data:new Uint8ClampedArray(320*180*4)}}
 }
 try{
  Object.defineProperty(globalThis,'Worker',{configurable:true,value:WorkerStub})
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>capture})}})
  globalThis.setInterval=((fn:()=>void)=>{tick=fn;return undefined}) as unknown as typeof interval
  const stop=watchView(video as HTMLVideoElement,m=>updates.push(m))
  assert.equal(draws,1)
  video.currentTime++;tick()
  assert.equal(draws,1)
  tasks[0].onmessage!({data:{kind:'matched',pose:home}})
  tick();assert.equal(draws,2)
  video.clientWidth=480;tick()
  assert.deepEqual(updates.map(u=>u.kind),['matched','error'])
  stop();stop()
  tasks[0].onmessage!({data:{kind:'matched',pose:home}})
  assert.equal(updates.length,2)
  assert.equal(tasks[0].terminated,1)
  video.clientWidth=640
  const cancel=watchView(video as HTMLVideoElement,m=>updates.push(m))
  cancel();tick()
  tasks[1].onmessage!({data:{kind:'matched',pose:home}})
  assert.equal(tasks[1].terminated,1)
  assert.equal(updates.length,2)
  // A slow first load must not lose the original pin or show a stale result.
  updates.length=0
  const release=watchView(video as HTMLVideoElement,m=>updates.push(m))
  now=3300;tick()
  tasks[2].onmessage!({data:{kind:'matched',pose:home}})
  assert.equal(tasks[2].terminated,0)
  assert.deepEqual(updates.map(u=>u.kind),['searching'])
  video.currentTime++;tick()
  tasks[2].onmessage!({data:{kind:'matched',pose:home}})
  assert.deepEqual(updates.map(u=>u.kind),['searching','matched'])
  now+=3000;tick()
  assert.equal(tasks[2].terminated,0)
  video.currentTime++;tick()
  now+=16000;tick()
  assert.equal(tasks[2].terminated,1)
  assert.deepEqual(updates.map(u=>u.kind),['searching','matched','searching','error'])
  release()
  // A fresh frame can confirm the pin before the 100 ms timer ticks.
  let nextFrame=()=>{},pending=0
  Object.assign(video,{
   requestVideoFrameCallback(fn:()=>void){nextFrame=fn;pending++;return 42},
   cancelVideoFrameCallback(id:number){assert.equal(id,42);pending--}
  })
  const end=watchView(video as HTMLVideoElement,m=>updates.push(m))
  const sent=draws
  tasks[3].onmessage!({data:{kind:'searching'}})
  assert.equal(pending,1)
  video.currentTime++;pending--;nextFrame()
  assert.equal(draws,sent+1)
  now+=1200
  tasks[3].onmessage!({data:{kind:'searching'}})
  video.currentTime++;pending--;nextFrame()
  tasks[3].onmessage!({data:{kind:'searching'}})
  assert.equal(pending,0)
  video.currentTime++;tick()
  tasks[3].onmessage!({data:{kind:'searching',candidate:true}})
  assert.equal(pending,1)
  end();assert.equal(pending,0)
  video.currentTime++;nextFrame()
  assert.equal(draws,sent+3)
 }finally{
  globalThis.setInterval=interval
  for(const [key,prop] of [['Worker',oldWorker],['document',oldDocument]] as const){
   if(prop)Object.defineProperty(globalThis,key,prop)
   else Reflect.deleteProperty(globalThis,key)
  }
 }
})

test('tilted phone returns to the original reference after sustained loss',()=>{
 for(const b of [.26,-.26]){
  const model=new ViewMatcher(),ref=scene(376)
  close(model.sample(ref),home)
  assert.equal(model.sample(scene(912)).kind,'searching')
  const pose={a:.965,b,x:160*.035+109*b,y:109*.035-160*b}
  const back=moved(ref,pose)
  assert.equal(model.sample(back).kind,'searching')
  close(model.sample(back),pose)
 }
})
