import {compose,type Pose} from './scene'
import type { Design,Item } from './design'
import {projection,type Camera,type Render} from './view'

const home=():Camera=>({angle:.51,pitch:.48,zoom:.97,panX:0,panY:0})
export function viewport(canvas:HTMLCanvasElement,select:(id:string)=>void,move:(x:number,z:number,done:boolean)=>void,fail:()=>void){
 const worker=new Worker(new URL('./render.worker.ts',import.meta.url),{type:'module'})
 const ctx=canvas.getContext('2d')!
 const controller=new AbortController(),signal=controller.signal
 let camera=home(),plan=false,night=false,data:Design,pose:Pose|undefined,preview:Item|undefined
 let active=true,busy=false,queued=false,fast=false,revision=0,last=-1
 let timer=0
 let image:{w:number;h:number;ids:Int16Array;revision:number}|undefined
 function send(){
  if(!active||!data||!canvas.clientWidth)return
  if(busy){queued=true;return}
  busy=true
  const w=canvas.clientWidth,h=canvas.clientHeight,scale=fast?Math.min(1,390/Math.max(w,h)):Math.min(2,Math.sqrt(1550000/(w*h)))
  const msg:Render={width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale)),camera,room:data.room,fast,
    shapes:compose(data,pose,plan,preview),night,revision}
  worker.postMessage(msg)
 }
 function draw(quick=false){
  revision++;fast=quick
  clearTimeout(timer)
  if(quick)timer=window.setTimeout(()=>{fast=false;send()},180)
  send()
 }
 worker.onmessage=({data:r})=>{
  if(active&&r.revision>=last){
   image=r;last=r.revision
   canvas.width=r.w;canvas.height=r.h
   ctx.putImageData(new ImageData(r.pixels,r.w,r.h),0,0)
  }
  busy=false
  if(queued){queued=false;send()}
 }
 worker.onerror=()=>{busy=false;fail()}
 let previousSize=''
 const observer=new ResizeObserver(()=>{
  const key=canvas.clientWidth+'x'+canvas.clientHeight
  if(previousSize!==key){previousSize=key;draw()}
 })
 observer.observe(canvas)
 let down:{x:number;y:number;start:Camera;pan:boolean}|undefined
 function locate(e:PointerEvent){
  const r=canvas.getBoundingClientRect()
  const x=e.clientX-r.left,y=e.clientY-r.top
  const pt=projection(data.room,camera,r.width,r.height).pick(x,y)
  return {x,y,...{floorX:Math.round(pt.x*20)/20,floorZ:Math.round(pt.z*20)/20}}
 }
 canvas.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||!data)return
  canvas.setPointerCapture(e.pointerId)
  down={x:e.clientX,y:e.clientY,start:{...camera},pan:e.shiftKey||e.button===2}
 },{signal})
 canvas.addEventListener('pointermove',e=>{
  if(!e.isPrimary||!data)return
  if(preview){
    if(!down)return
    const v=locate(e);move(v.floorX,v.floorZ,false);return
  }
  if(!down)return
  const dx=e.clientX-down.x,dy=e.clientY-down.y
  if(down.pan||plan){
   camera.panX=down.start.panX+dx/canvas.clientWidth
   camera.panY=down.start.panY+dy/canvas.clientHeight
  }else{
   camera.angle=Math.max(0,Math.min(1.52,down.start.angle+dx*.006))
   camera.pitch=Math.max(.08,Math.min(1.55,down.start.pitch+dy*.006))
  }
  draw(true)
 },{signal})
 canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal})
 canvas.addEventListener('pointercancel',()=>down=undefined,{signal})
 canvas.addEventListener('pointerup',e=>{
  if(!down||!e.isPrimary)return
  const v=locate(e),tap=Math.hypot(e.clientX-down.x,e.clientY-down.y)<6
  down=undefined
  if(preview){move(v.floorX,v.floorZ,true);return}
  if(!tap||!image||image.revision!==revision)return
  const i=Math.floor(v.y*image.h/canvas.clientHeight)*image.w+Math.floor(v.x*image.w/canvas.clientWidth)
  select(data.parts[image.ids[i]-1]?.id??'room')
 },{signal})
 function zoom(factor:number){camera.zoom=Math.max(.45,Math.min(4,camera.zoom*factor));draw(true)}
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.001))},{passive:false,signal})
 return {
  zoom,view(mode:string){
   plan=mode==='Plan'
   camera=home()
   if(plan){camera.angle=0;camera.pitch=Math.PI/2}
   if(mode==='Front'){camera.angle=.001;camera.pitch=.103}
   draw()
  },
  lighting(dark:boolean){night=dark;draw()},
  update(next:Design,ghost?:Item,motion?:Pose,quick=false){data=next;preview=ghost;pose=motion;draw(quick)},
  visible(show:boolean){active=show;if(show)draw()},
  dispose(){controller.abort();observer.disconnect();worker.terminate();clearTimeout(timer)}
 }
}
