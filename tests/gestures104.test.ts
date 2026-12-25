import test from 'node:test'
import assert from 'node:assert/strict'
import {ViewGestures,viewPointers,twist,type ViewPose} from '../src/sdk/view-gestures'
import {orbit} from '../src/sdk/spatial'
import {home,pinch} from '../src/addins/interior/view'

const initial:ViewPose={x:0,y:0,yaw:.35,pitch:.28,roll:0,zoom:1}
const size={width:400,height:300},camera={mode:'camera'} as const
function near(a:number,b:number){assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)}
function session(start=initial,mode:'camera'|'orbit'='camera'){
 const g=new ViewGestures()
 let pose={...start}
 return {
  get pose(){return pose},
  begin:(id:number,x:number,y:number)=>g.begin(id,{x,y},pose),
  end:(id:number)=>g.end(id,pose),
  clear:()=>g.clear(),
  move(id:number,x:number,y:number,move=false){
   pose=g.move(id,{x,y},pose,size,{mode,move})??pose
   return pose
  }
 }
}
test('one contact orbits by default and optional move mode translates only',()=>{
 const s=session()
 s.begin(13,80,80)
 const a=s.move(13,120,110)
 near(a.yaw,-.15);near(a.pitch,.78);near(a.x,0);near(a.zoom,1)
 near(s.move(13,120,800).pitch,1.55)
 s.end(13);s.begin(3,130,110)
 const b=s.move(3,170,80,true)
 near(b.x,.1);near(b.y,-.1);near(b.yaw,a.yaw)
})
test('spreading and pinching preserve the offset point between fingers in either preview',()=>{
 for(const mode of ['camera','orbit'] as const){
  const s=session({...initial,x:.05,y:.1},mode)
  s.begin(9,100,110);s.begin(6,200,110)
  s.move(9,50,110)
  const a=s.move(6,250,110)
  near(a.zoom,2);near((.5+a.x)*400,290);near((.5+a.y)*300,250)
  s.move(9,125,110)
  const b=s.move(6,175,110)
  near(b.zoom,.5);near((.5+b.x)*400,185);near((.5+b.y)*300,145)
  s.move(6,10000,110)
  near(s.pose.zoom,mode==='camera'?10:3)
  s.move(6,136,110)
  near(s.pose.zoom,mode==='camera'?.15:.35)
 }
})
test('two-finger camera twist around an off-centre point, then a parallel slide',()=>{
 const s=session()
 s.begin(8,50,100);s.begin(10,150,100)
 s.move(8,100,50)
 const a=s.move(10,100,150)
 near(a.roll,90);near(a.yaw,initial.yaw)
 near((.5+a.x)*400,50);near((.5+a.y)*300,200)
 s.move(10,140,180)
 const b=s.move(8,140,80)
 near(b.x-a.x,.1);near(b.y-a.y,.1);near(b.zoom,1);near(b.roll,90)
})
test('changing pointer count, cancellation, extra contacts and near overlap do not cause jumps',()=>{
 const s=session()
 s.begin(1,10,10);s.begin(2,110,10)
 assert.equal(s.begin(3,210,10),false)
 const a=s.move(2,160,10)
 s.end(1);s.end(1)
 assert.deepEqual(s.move(2,160,10),a)
 s.begin(4,160,10)
 assert.deepEqual(s.move(4,161,10),a)
 assert.deepEqual(s.move(4,190,10),a)
 assert.deepEqual(s.move(3,350,100),a)
 s.clear()
 assert.deepEqual(s.move(4,100,100),a)
 const g=new ViewGestures()
 g.begin(1,{x:0,y:0},a)
 assert.equal(g.move(1,{x:1,y:1},a,{width:0,height:320},camera),undefined)
})
test('pointer handlers capture a non-primary second finger and respect the element origin',()=>{
 let pose={...initial}
 const captured:number[]=[]
 const target={setPointerCapture:(id:number)=>captured.push(id),getBoundingClientRect:()=>({...size,left:90,top:800})}
 const event=(id:number,x:number)=>({currentTarget:target,pointerId:id,isPrimary:id===1,clientX:x+90,clientY:950,button:0}) as unknown as Parameters<typeof controls.down>[0]
 const controls=viewPointers(()=>pose,value=>pose=value,()=>camera)
 controls.down(event(1,150));controls.down(event(2,250));controls.down(event(3,390))
 controls.move(event(2,300));controls.move(event(1,100))
 assert.deepEqual(captured,[1,2]);near(pose.zoom,2);near(pose.x,0);near(pose.y,0)
 controls.end(event(2,300));controls.end(event(2,300))
 controls.move(event(1,100));near(pose.yaw,initial.yaw)
 controls.clear();controls.move(event(1,200));near(pose.yaw,initial.yaw)
})
test('orbit twist, angle wrapping and Interior fixed view constraints',()=>{
 const s=session(initial,'orbit')
 s.begin(1,100,150);s.begin(2,300,150);s.move(1,200,50);s.move(2,200,250)
 near(s.pose.yaw,initial.yaw-Math.PI/2);near(s.pose.roll,0)
 const before=[{x:200,y:150},{x:100,y:151}],after=[{x:200,y:150},{x:100,y:149}]
 assert.ok(Math.abs(twist(before,after))<.021)
 for(const view of ['Room','Lens','Plan','Front']){
  const start=home(view)
  const next=pinch(start,before,[{x:200,y:150},{x:100,y:198}],400,300)
  if(view==='Room'||view==='Lens')assert.ok(next.angle>start.angle)
  else near(next.angle,start.angle)
  near(pinch(start,before,after,400,300).angle,start.angle)
 }
})
test('duct renderer zooms around the same screen point at different depths',t=>{
 Object.defineProperty(globalThis,'window',{configurable:true,value:{devicePixelRatio:1}})
 t.after(()=>{Reflect.deleteProperty(globalThis,'window')})
 const ctx={createImageData:()=>({data:new Uint8ClampedArray(400*300*4)}),putImageData:()=>{}}
 const canvas={clientWidth:400,clientHeight:300,getContext:(kind:string)=>kind==='2d'?ctx:null} as unknown as HTMLCanvasElement
 const painter=orbit(canvas),data=new Float32Array()
 for(const z of [-.4,0,.4]){
  painter.render(data,[0,0,0],1,0,0,1)
  const a=painter.project([.1,.1,z])!
  painter.render(data,[0,0,0],1,0,0,2,.1,-.05)
  const b=painter.project([.1,.1,z])!
  near(b[0],.6+2*(a[0]-.5));near(b[1],.45+2*(a[1]-.5))
 }
 painter.dispose()
})
