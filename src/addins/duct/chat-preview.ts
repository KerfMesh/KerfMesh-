import {connectPreview} from './chat-host'
// Same mesh, on-demand GPU/CPU rendering and touch gestures as Site drawing.
import {focus,fitZoom} from './chat-camera'
import {orbit} from '../../sdk/spatial'
import {viewPointers,type ViewPose} from '../../sdk/view-gestures'
import {siteMesh} from './site-mesh'
import {chatPlan,readPlan} from './chat-plan'
import {summary} from './chat-tool'

const el=(id:string)=>document.getElementById(id)!
const label=(id:string,text:string)=>{el(id).textContent=text}
const canvas=document.querySelector('canvas')!
const link=el('open') as HTMLAnchorElement
const embedded=parent!==window||'openai' in window
const example={segments:[{direction:'Right',lengthM:8},{direction:'Front',lengthM:4},
 {direction:'Left',lengthM:3}],widthMm:600,heightMm:400,roofHeightM:4,airflowM3h:3600}

const initial={x:0,y:0,yaw:.51,pitch:.49,roll:0,zoom:1}
let autoFit=true
let pose={...initial},model:ReturnType<typeof focus>|undefined
let painter:ReturnType<typeof orbit>|undefined,frame=0
function paint(){
 frame=0
 if(!model||!canvas.clientWidth||!canvas.clientHeight||document.hidden)return
 try{
  painter??=orbit(canvas)
  if(autoFit)pose.zoom=fitZoom(model,pose.yaw,pose.pitch,canvas.clientWidth/canvas.clientHeight)
  const {x,y,yaw,pitch,zoom}=pose
  painter.render(model.data,model.center,model.radius,yaw,pitch,zoom,x,y)
 }catch{label('hint','3D unavailable. Use the route details below.')}
}
function schedule(){if(!frame)frame=requestAnimationFrame(paint)}
function set(next:ViewPose){
 autoFit=false
 pose=next
 const top=next.pitch===Math.PI/2
 el('top').setAttribute('aria-pressed',String(top))
 el('orbit').setAttribute('aria-pressed',String(!top))
 schedule()
}
const pointers=viewPointers(()=>pose,set,()=>({mode:'orbit'}))
function reset(top=false){
 pointers.clear()
 set(top?{...initial,yaw:0,pitch:Math.PI/2}:{...initial})
 autoFit=true
}
function zoom(factor:number){set({...pose,zoom:Math.max(.35,Math.min(3,pose.zoom*factor))})}
canvas.onpointerdown=e=>pointers.down(e as PointerEvent & {currentTarget:HTMLElement})
canvas.onpointermove=e=>pointers.move(e as PointerEvent & {currentTarget:HTMLElement})
canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=e=>pointers.end(e as PointerEvent & {currentTarget:HTMLElement})
canvas.onkeydown=e=>{
 const turn:Record<string,number[]>={ArrowLeft:[.2,0],ArrowRight:[-.2,0],ArrowUp:[0,.2],ArrowDown:[0,-.2]}
 if(Object.hasOwn(turn,e.key)){
  const [dx,dy]=turn[e.key]
  set({...pose,yaw:pose.yaw+dx,pitch:Math.max(-1.55,Math.min(1.55,pose.pitch+dy))})
 }else if(e.key==='Home')reset()
 else if(['+','=','-'].includes(e.key))zoom(e.key==='-'?.8:1.25)
 else return
 e.preventDefault()
}
el('orbit').onclick=el('reset').onclick=()=>reset()
el('top').onclick=()=>reset(true)
el('in').onclick=()=>zoom(1.25)
el('out').onclick=()=>zoom(.8)
const observer=new ResizeObserver(schedule)
observer.observe(canvas)
window.addEventListener('blur',pointers.clear)
document.addEventListener('visibilitychange',schedule)
canvas.addEventListener('webglcontextlost',event=>{
 event.preventDefault()
 painter=undefined
 label('hint','Graphics paused. The route details remain available.')
})
canvas.addEventListener('webglcontextrestored',()=>{label('hint','Drag to rotate · Pinch to zoom');schedule()})
function dispose(){
 cancelAnimationFrame(frame);frame=0
 observer.disconnect();pointers.clear();painter?.dispose();painter=undefined
}
window.addEventListener('pagehide',dispose)
window.addEventListener('pageshow',()=>{observer.observe(canvas);schedule()})

function show(plan:ReturnType<typeof chatPlan>,demo=false){
 const {site:s,input}=plan
 const {indoorM,speedMps,assumptions,plannerUrl}=summary(plan)
 const mesh=siteMesh(s,false)
 model=focus(mesh.data)
 label('heading',s.fan?'Rooftop exhaust':'Duct layout')
 label('status',(demo?'Example · ':'')+s.p.label+' · '+s.v.flow+' m³/h · '+s.bends+(s.bends===1?' bend':' bends'))
 label('measure',s.fan?'Indoor':'Centreline')
 label('length',indoorM+' m')
 label('other',s.fan?'With blower':'Spans')
 label('count',s.fan?s.length+' m':String(s.parts.length))
 label('speed',speedMps.toFixed(2)+' m/s')
 const room=[s.v.width,s.v.depth,s.v.height].map(n=>+n.toFixed(3)).join(' × ')
 label('summary','Route and assumptions · '+room+' m room')
 label('route',input.segments.map(p=>p.direction+' '+p.lengthM+' m').join(' · ')+(s.fan?' · Roof '+s.v.roofLevel+' m':''))
 label('note',assumptions.join(' ')+(mesh.label.includes('short bend')?' Short bend shown square.':''))
 link.href=plannerUrl
 el('result').hidden=false
 reset()
}
function invalid(){
 el('result').hidden=true
 link.removeAttribute('href')
 model=undefined
 label('status','This duct layout could not be loaded. Check the dimensions and request a new preview.')
}
function standalone(){
 document.body.classList.add('standalone')
 if(!location.hash)return show(chatPlan(example),true)
 const plan=readPlan(location.hash)
 if(plan)show(plan)
 else invalid()
}

if(embedded){
 connectPreview(window,link,{show:input=>show(chatPlan(input)),invalid,dispose,notice:text=>label('status',text)})
}else{
 standalone()
 window.addEventListener('hashchange',standalone)
}
