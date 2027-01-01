// A plan edit belongs to a single uninterrupted contact. Keep the extra
// listeners only while editing, including when a second touch lands off-plan.
type Edit={
 move?:(event:PointerEvent)=>void
 finish:(event:PointerEvent,tap:boolean)=>void
 cancel?:()=>void
}
type Begin=(event:PointerEvent,svg:SVGSVGElement)=>Edit|undefined

export function planGesture(svg:SVGSVGElement,begin:Begin){
 let cancel:(()=>void)|undefined
 function down(start:PointerEvent){
  if(!start.isPrimary||start.button!==0||cancel)return
  const edit=begin(start,svg)
  if(!edit)return
  const id=start.pointerId
  const controller=new AbortController()
  const options={signal:controller.signal}
  let tap=true
  function close(){
   controller.abort()
   cancel=undefined
   // Let the browser release capture on pointerup/cancel. Releasing during
   // rotation can retarget the same finger to the newly positioned Undo bar.
  }
  function abort(){close();edit?.cancel?.()}
  function track(e:PointerEvent){
   if(Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>9)tap=false
  }
  cancel=abort
  try{svg.setPointerCapture(id)}catch{abort();return}
  window.addEventListener('pointerdown',abort,{...options,capture:true})
  window.addEventListener('blur',abort,options)
  window.addEventListener('resize',abort,options)
  document.addEventListener('visibilitychange',abort,options)
  for(const type of ['pointercancel','lostpointercapture'] as const){
   svg.addEventListener(type,e=>{if(e.pointerId===id)abort()},options)
  }
  svg.addEventListener('pointermove',e=>{
   if(e.pointerId!==id)return
   track(e);edit.move?.(e)
  },options)
  svg.addEventListener('pointerup',e=>{
   if(e.pointerId!==id)return
   track(e);close();edit.finish(e,tap)
  },options)
 }
 // Edits use pointer events only. A synthetic tap after rotation could
 // otherwise activate a different control under the old screen position.
 function suppressClick(e:TouchEvent){if(e.cancelable)e.preventDefault()}
 svg.addEventListener('touchend',suppressClick,{passive:false})
 svg.addEventListener('pointerdown',down)
 return ()=>{
  cancel?.()
  svg.removeEventListener('pointerdown',down)
  svg.removeEventListener('touchend',suppressClick)
 }
}
