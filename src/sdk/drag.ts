import type { Catalog,Provider,Definition } from './studio'

// A cancelled touch can still synthesize a click after pointerup. Ignore
// that click on the original tile without swallowing a later tap or Enter.
function guardClick(source:HTMLElement){
 const ctrl=new AbortController(),options={capture:true,signal:ctrl.signal}
 window.addEventListener('click',click=>{
  if(click.detail&&source.contains(click.target as Node)){
   click.stopImmediatePropagation()
   ctrl.abort()
  }
 },options)
 window.addEventListener('pointerdown',()=>ctrl.abort(),options)
 window.setTimeout(()=>ctrl.abort(),900)
}

// Keep tracking through the transition from a modal browser to the active canvas.
// Only a real drag consumes the click. Taps and keyboard activation still preview.
export function trackPlacement(e:PointerEvent,catalog:Catalog,provider:Provider,item:Definition,ready?:()=>void){
 if(!provider.drag||e.button!==0||!e.isPrimary)return
 const source=e.currentTarget as HTMLElement
 source.setPointerCapture(e.pointerId)
 const control=new AbortController(),options={signal:control.signal,capture:true}
 let started=false
 const available=()=>catalog.search().some(v=>v.provider===provider&&v.item===item)
 function cancel(){
  control.abort()
  guardClick(source)
  if(started)provider.drag?.(item,'cancel',0,0)
 }
 function move(p:PointerEvent){
  if(p.pointerId!==e.pointerId)return
  if(!started){
   if(Math.hypot(p.clientX-e.clientX,p.clientY-e.clientY)<5)return
   if(!available()){cancel();return}
   started=true
   ready?.()
  }
  if(!available()){cancel();return}
  provider.drag?.(item,'move',p.clientX,p.clientY)
 }
 // A second finger changes the gesture. Never place the first item on lift.
 window.addEventListener('pointerdown',p=>{
  if(e.pointerType==='touch'&&p.pointerType==='touch'&&p.pointerId!==e.pointerId)cancel()
 },options)
 window.addEventListener('pointermove',move,options)
 window.addEventListener('pointerup',p=>{
  if(p.pointerId!==e.pointerId)return
  move(p)
  if(control.signal.aborted)return
  control.abort()
  if(!started)return
  if(available())provider.drag?.(item,'drop',p.clientX,p.clientY)
  else {cancel();return}
  guardClick(source)
 },options)
 window.addEventListener('pointercancel',p=>{if(p.pointerId===e.pointerId)cancel()},options)
 window.addEventListener('keydown',k=>{if(k.key==='Escape')cancel()},options)
 // Closing the library moves focus off the source button. Only window blur cancels.
 window.addEventListener('blur',cancel,{signal:control.signal})
}
