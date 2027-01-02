import {FrameTimes} from '../../sdk/performance-window'
import {corners} from '../../sdk/space'
import {box,door} from './design'
import {compose,type Pose} from './scene'
import {make,presets,type Design,type Item,type Kind} from './design'
import {projection,home,pinch,snap,zoomAt,type Camera,type Point} from './view'

import type {Frame} from './frame-store'
export type Tool='Move'|'Orbit'|'Pan'
type Controls={
 select:(id:string)=>void
 physics:()=>boolean
 cameraChanged:()=>void
 tool:()=>Tool
 begin:(item:Item)=>boolean
 move:(x:number,z:number)=>void
 drop:(inside:boolean)=>void
 magnify:(percent:number)=>void
 thumbnail:(kind:string,url:string,expired?:string)=>void
 fail:()=>void
}
export function viewport(canvas:HTMLCanvasElement,ui:Controls,thumbnails=true){
 const worker=new Worker(new URL('./render.worker.ts',import.meta.url),{type:'module'})
 const ctx=canvas.getContext('2d')!
 const controller=new AbortController(),signal=controller.signal
 let camera=home(),plan=false,night=false,data:Design,pose:Pose|undefined,preview:Item|undefined
 let active=true,busy=false,queued=false,fast=false,revision=0,last=-1
 const times={moving:new FrameTimes(),settled:new FrameTimes()}
 let sentAt=0,interactive=false
 let timer=0
 let image:{w:number;h:number;ids:Int16Array;revision:number}|undefined
 let sentIds:string[]=[],visibleIds:string[]=[]
 let geometryChanged=true
 function send(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!active||!data||!w||!h)return
  if(busy){if(!queued)worker.postMessage({cancel:true});queued=true;return}
  busy=true;sentAt=performance.now();interactive=fast
  const scale=fast?Math.min(1,Math.sqrt(185000/(w*h))):Math.min(2,Math.sqrt(1550000/(w*h)))
  const msg:Frame={width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale)),camera,room:data.room,fast,
    shapes:geometryChanged?compose(data,pose,plan,preview):undefined,night,revision}
  sentIds=data.parts.map(item=>item.id)
  worker.postMessage(msg)
  geometryChanged=false
 }
 function draw(quick=false){
  revision++;fast=quick;ui.cameraChanged()
  clearTimeout(timer)
  if(quick)timer=window.setTimeout(()=>{fast=false;send()},175)
  send()
 }
 // Generate a bounded set of catalogue images from the actual add-in meshes at idle.
 const pending=thumbnails?Object.keys(presets) as Kind[]:[]
 const requested=new Set(pending),recent:Kind[]=[]
 function requestTile(kind:Kind):undefined{
  if(requested.has(kind)||!active||signal.aborted)return
  requested.add(kind)
  pending.push(kind)
  if(!busy&&data)thumbnail()
 }
 function thumbnail(){
  if(!active||!pending.length)return
  const kind=pending.shift()!,part=make(kind,0,0)
  const room={...data.room,width:part.width,height:part.height,depth:part.depth}
  part.x=room.width/2;part.z=room.depth/2
  const camera=home('Tile')
  camera.angle=kind==='Sofa'?1.16:.47
  camera.zoom=kind==='Planter'?.86:kind==='Cabinet'?.91:1
  const shapes=compose({...data,parts:[part]}).filter(o=>o.owner===1)
  busy=true
  worker.postMessage({kind,thumbnail:true,width:160,height:104,shapes,camera,room,fast:false,night:false,revision:-1})
 }
 worker.onmessage=({data:r})=>{
  if(r.kind){
   const tile=document.createElement('canvas')
   tile.width=r.w;tile.height=r.h
   tile.getContext('2d')!.putImageData(new ImageData(r.pixels,r.w,r.h),0,0)
   if(!Object.hasOwn(presets,r.kind))recent.push(r.kind)
   const expired=recent.length>80?recent.shift():undefined
   if(expired)requested.delete(expired)
   ui.thumbnail(r.kind,tile.toDataURL(),expired)
  }else if(!r.cancelled&&active&&r.revision>=last&&(!queued||r.fast)){
   // Only picking IDs need to outlive the canvas upload. Reusing the
   // backing store avoids two clears/reallocations on same-size frames.
   image={w:r.w,h:r.h,ids:r.ids,revision:r.revision};last=r.revision;visibleIds=sentIds
   if(canvas.width!==r.w)canvas.width=r.w
   if(canvas.height!==r.h)canvas.height=r.h
   ctx.putImageData(new ImageData(r.pixels,r.w,r.h),0,0)
   const timing=interactive?times.moving:times.settled
   timing.record(performance.now()-sentAt)
  }
  busy=false
  if(queued){queued=false;send()}else thumbnail()
 }
 worker.onerror=()=>{busy=false;ui.fail()}
 let previousSize=''
 const observer=new ResizeObserver(()=>{
  const key=canvas.clientWidth+'x'+canvas.clientHeight
  if(previousSize!==key){previousSize=key;draw(true)}
 })
 observer.observe(canvas)
 const pointers=new Map<number,Point>()
 type Down={origin:Point;start:Camera;tool:Tool;item?:Item;offset?:{x:number;z:number};drag:boolean;placing:boolean}
 let down:Down|undefined,two:{start:Camera;points:Point[]}|undefined
 function local(clientX:number,clientY:number){
  const r=canvas.getBoundingClientRect()
  return {x:clientX-r.left,y:clientY-r.top}
 }
 const inside=(p:Point)=>p.x>=0&&p.y>=0&&p.x<canvas.clientWidth&&p.y<canvas.clientHeight
 const floor=(p:Point)=>projection(data.room,camera,canvas.clientWidth,canvas.clientHeight).pick(p.x,p.y)
 // During playback the renderer can trail the solver. Pick the occurrence
 // actually visible, then resolve its stable ID against the current scene.
 function hit(p:Point){
  if(!image||(!ui.physics()&&image.revision!==revision)||!inside(p))return
  const i=Math.floor(p.y*image.h/canvas.clientHeight)*image.w+Math.floor(p.x*image.w/canvas.clientWidth)
  const id=visibleIds[image.ids[i]-1]
  return data.parts.find(part=>part.id===id)
 }
 function apply(next:Camera){
  camera=next;ui.magnify(Math.round(camera.zoom*100));draw(true)
 }
 function abort(){
  if(down?.offset)ui.drop(false)
  down=undefined;two=undefined;pointers.clear()
 }
 canvas.addEventListener('pointerdown',e=>{
  if(!data||pointers.size>=2)return
  canvas.setPointerCapture(e.pointerId)
  const origin=local(e.clientX,e.clientY)
  pointers.set(e.pointerId,origin)
  if(pointers.size===2){
   if(down?.offset)ui.drop(false)
   down=undefined;two={start:camera,points:[...pointers.values()]}
   return
  }
  const tool=e.shiftKey||e.button!==0?'Pan':ui.tool()
  down={origin,start:camera,tool,item:hit(origin),drag:false,placing:!!preview&&tool!=='Pan'}
 },{signal})
 function update(p:Point){
  if(!down)return
  const {origin,start,tool,item,placing}=down
  const dx=p.x-origin.x,dy=p.y-origin.y
  if(!down.drag){
   if(Math.hypot(dx,dy)<5)return
   down.drag=true
   if(!placing&&tool==='Move'&&image?.revision!==revision&&!item){down=undefined;return}
   if(!placing&&item&&tool==='Move'){
    const anchor=floor(origin)
    if(!anchor||!ui.begin(item)){down=undefined;return}
    down.offset={x:item.x-anchor.x,z:item.z-anchor.z}
   }
  }
  if(placing||down.offset){
   const point=floor(p)
   if(point){const v=snap(point,down.offset);ui.move(v.x,v.z)}
  }else if(tool==='Pan'||plan||start.fit==='Front'){
   camera={...start,panX:start.panX+dx/canvas.clientWidth,panY:start.panY+dy/canvas.clientHeight}
   draw(true)
  }else{
   camera={...start,angle:Math.max(0,Math.min(1.57,start.angle+dx*.006)),pitch:Math.max(start.fit==='Lens'?.23:.08,Math.min(1.55,start.pitch+dy*.006))}
   draw(true)
  }
 }
 canvas.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return
  const p=local(e.clientX,e.clientY)
  pointers.set(e.pointerId,p)
  if(two)apply(pinch(two.start,two.points,[...pointers.values()],canvas.clientWidth,canvas.clientHeight))
  else update(p)
 },{signal})
 canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal})
 canvas.addEventListener('pointercancel',abort,{signal})
 canvas.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))abort()},{signal})
 canvas.addEventListener('pointerup',e=>{
  if(!pointers.delete(e.pointerId))return
  if(two){two=undefined;return}
  const p=local(e.clientX,e.clientY)
  update(p)
  const action=down;down=undefined
  if(!action)return
  if(action.offset){ui.drop(inside(p)&&!!floor(p));return}
  if(action.drag||!inside(p))return
  if(action.placing){const point=floor(p);if(!point)return;const v=snap(point);ui.move(v.x,v.z)}
  else if((ui.physics()&&image)||(action.tool==='Move'&&image?.revision===revision))ui.select(hit(p)?.id??'room')
 },{signal})
 function zoom(factor:number,anchor={x:.5,y:.5}){
  if(!pointers.size)apply(zoomAt(camera,factor,anchor))
 }
 canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  const p=local(e.clientX,e.clientY)
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1)
  zoom(Math.exp(-Math.max(-500,Math.min(500,delta))*.002),{x:p.x/canvas.clientWidth,y:p.y/canvas.clientHeight})
 },{passive:false,signal})
 return {
  zoom,abort,times,requestTile,
  dimensions(){
   if(!data||!canvas.clientWidth)return
   const w=canvas.clientWidth,h=canvas.clientHeight
   const {cx,cy,scale,X,Z}=projection(data.room,camera,w,h)
   const l=cx-X*scale,r=cx+X*scale,top=canvas.offsetTop+cy-Z*scale,b=top+2*Z*scale
   const opening=door(data),sign=data.room.hinge==='Right'?-1:1,x=l+(opening.x-sign*opening.width/2)*scale,radius=opening.width*scale
   return {scale,left:l,top,cx,cy:canvas.offsetTop+cy,bottom:b-22,right:r-22,
     arc:`M${x} ${top}v${radius}a${radius} ${radius} 0 0 ${sign===1?0:1} ${sign*radius} -${radius}`,
     lines:`M${l} ${b-22}H${r}M${r-22} ${top}V${b}`}

  },
  outline(item:Item){
   if(!data||!canvas.clientWidth||!canvas.clientHeight)return
   const w=canvas.clientWidth,h=canvas.clientHeight
   const {project:screen,scale}=projection(data.room,camera,w,h)
   function project(p:{x:number;z:number},height=0){
    const {x,y}=screen(p.x,height,p.z)
    return {x:canvas.offsetLeft+x,y:canvas.offsetTop+y}
   }
   const center=project(item,item.height*.5)
   const ring=corners(box(item)).map(p=>project(p))
   const handle={x:Math.max(23,Math.min(w-23,center.x+Math.min(92,scale*.68))),
     y:Math.max(78,Math.min(canvas.offsetTop+h-28,center.y-Math.min(82,scale*.54)))}
   return {center,handle,points:ring.map(p=>p.x+','+p.y).join(' ')}
  },
  target(x:number,y:number){
   const p=local(x,y)
   const point=inside(p)?floor(p):undefined
   return point&&snap(point)
  },
  view(mode:string){
   abort();geometryChanged=true;plan=mode==='Plan';camera=home(mode);ui.magnify(100);draw(true)
  },
  lighting(dark:boolean){night=dark;draw(true)},
  update(next:Design,ghost?:Item,motion?:Pose,quick=false){geometryChanged=true;data=next;preview=ghost;pose=motion;draw(quick||!motion)},
  visible(show:boolean){active=show;if(show)draw(true);else {abort();clearTimeout(timer);worker.postMessage({cancel:true})}},
  dispose(){controller.abort();observer.disconnect();worker.terminate();clearTimeout(timer)}
 }
}
