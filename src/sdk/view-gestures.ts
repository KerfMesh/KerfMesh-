// Local CSS pixels. These transforms belong to the view, never to project geometry.
type Point={x:number;y:number}
type Pair=[Point,Point]
export type ViewPose={x:number;y:number;zoom:number;roll:number;yaw:number;pitch:number}
type Options={mode:'camera'|'orbit';move?:boolean}
type Size={width:number;height:number}
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n))
function centre([a,b]:Pair){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2}}
function span([a,b]:Pair){return Math.hypot(b.x-a.x,b.y-a.y)}
// Signed shortest arc handles the transition from +180 to -180 degrees.
export function twist([a,b]:Point[],[c,d]:Point[]){
 const u=b.x-a.x,v=b.y-a.y,x=d.x-c.x,y=d.y-c.y
 if(Math.min(Math.hypot(u,v),Math.hypot(x,y))<10)return 0
 return Math.atan2(u*y-v*x,u*x+v*y)
}
function pinch(start:ViewPose,from:Pair,to:Pair,{width:w,height:h}:Size,camera:boolean):ViewPose{
 const f=centre(from),t=centre(to)
 const zoom=clamp(start.zoom*span(to)/span(from),camera?.15:.35,camera?10:3)
 const angle=twist(from,to)
 // The camera overlay can roll in the image plane. An upright CAD view
 // turns around the vertical axis instead.
 const roll=camera?angle:0
 const cos=Math.cos(roll)*zoom/start.zoom,sin=Math.sin(roll)*zoom/start.zoom
 const u=f.x-w*(.5+start.x),v=f.y-h*(.5+start.y)
 return {...start,zoom,roll:start.roll+roll*180/Math.PI,
  yaw:camera?start.yaw:start.yaw-angle,
  x:clamp((t.x-u*cos+v*sin)/w-.5,-5,5),
  y:clamp((t.y-u*sin-v*cos)/h-.5,-5,5)}
}
function drag(start:ViewPose,from:Point,to:Point,size:Size,options:Options):ViewPose{
 const dx=(to.x-from.x)/size.width,dy=(to.y-from.y)/size.height
 if(options.move)return {...start,x:clamp(start.x+dx,-5,5),y:clamp(start.y+dy,-5,5)}
 return {...start,yaw:start.yaw-dx*5,pitch:clamp(start.pitch+dy*5,-1.55,1.55)}
}
type Base={start:ViewPose;points:Point[]}
// Rebase on every contact change. Releasing one finger must not jump to
// the original one-finger drag, even when capture is lost out of order.
export class ViewGestures {
 private points=new Map<number,Point>()
 private base?:Base
 private rebase(start:ViewPose){
  this.base={start:{...start},points:[...this.points.values()]}
 }
 begin(id:number,p:Point,start:ViewPose){
  if(this.points.size===2||this.points.has(id))return false
  this.points.set(id,p);this.rebase(start)
  return true
 }
 move(id:number,p:Point,current:ViewPose,size:Size,options:Options){
  if(!this.base||!this.points.has(id)||size.width<=0||size.height<=0)return
  this.points.set(id,p)
  const {start,points}=this.base
  if(points.length===1)return drag(start,points[0],p,size,options)
  const now=[...this.points.values()] as Pair,from=points as Pair
  if(span(now)<10||span(from)<10){this.rebase(current);return}
  return pinch(start,from,now,size,options.mode==='camera')
 }
 end(id:number,current:ViewPose){
  if(this.points.delete(id))this.rebase(current)
 }
 clear(){this.points.clear();this.base=undefined}
}

type Pointer=PointerEvent & {currentTarget:HTMLElement}
function local(e:Pointer,r:DOMRect){return {x:e.clientX-r.left,y:e.clientY-r.top}}
export function viewPointers(read:()=>ViewPose,apply:(pose:ViewPose)=>void,options:()=>Options){
 const gestures=new ViewGestures()
 function down(e:Pointer){
  if(e.button!==0)return
  const el=e.currentTarget
  if(!gestures.begin(e.pointerId,local(e,el.getBoundingClientRect()),read()))return
  try{el.setPointerCapture(e.pointerId)}
  catch{gestures.end(e.pointerId,read())}
 }
 function move(e:Pointer){
  const r=e.currentTarget.getBoundingClientRect()
  const next=gestures.move(e.pointerId,local(e,r),read(),r,options())
  if(next)apply(next)
 }
 function end(e:Pointer){gestures.end(e.pointerId,read())}
 return {down,move,end,clear:()=>gestures.clear()}
}
