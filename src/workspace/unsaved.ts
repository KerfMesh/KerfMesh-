// Read the live state at navigation time, including suspended workspaces.
// Avoid serializing the design or subscribing to input changes on every frame.
export function protectEdits(target:EventTarget,signal:AbortSignal,dirty:()=>boolean){
 target.addEventListener('beforeunload',event=>{
  if(event.defaultPrevented)return
  try{if(!dirty())return}catch{/* A failed state check must not discard work silently. */}
  event.preventDefault()
  ;(event as BeforeUnloadEvent).returnValue=true
 },{signal})
}
