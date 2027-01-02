// ChatGPT on mobile may supply toolOutput before the first host notification.
// Treat both channels as untrusted. Only validated duct inputs enter the renderer.
type Result={isError?:boolean;structuredContent?:{input?:unknown}}
type OpenAI={toolOutput?:Result['structuredContent'];openExternal?:(options:{href:string;redirectUrl:false})=>void|Promise<void>}
type Hooks={show:(input:unknown)=>void;invalid:()=>void;dispose:()=>void;notice:(message:string)=>void}
type Host=Window & {openai?:OpenAI}
export function connectPreview(win:Host,link:HTMLAnchorElement,hooks:Hooks){
 let ready=false,active=true,received=false,target='*',nextId=10,pending=0,lastInput=''
 const observer=new ResizeObserver(()=>{
  if(ready)send('ui/notifications/size-changed',{height:Math.ceil(win.document.body.getBoundingClientRect().height)})
 })
 const timeout=win.setTimeout(()=>{
  if(!received)hooks.notice('No layout received. Use the 3D preview link in the chat or request another route.')
 },7000)
 function send(method:string,params:object,id?:number){
  win.parent.postMessage({jsonrpc:'2.0',method,params,...(id===undefined?{}:{id})},target)
 }
 function receive(result:Result){
  received=true
  win.clearTimeout(timeout)
  try{
   if(result.isError)throw Error()
   const input=result.structuredContent?.input
   const key=JSON.stringify(input)
   if(lastInput===key)return
   hooks.show(input)
   lastInput=key
  }catch{
   lastInput=''
   hooks.invalid()
  }
 }
 function globals(e?:Event){
  const detail=(e as CustomEvent|undefined)?.detail
  const output=detail?.globals?.toolOutput??win.openai?.toolOutput
  if(output?.input)receive({structuredContent:output})
 }
 function fallback(){
  if(!active)return
  win.clearTimeout(pending)
  link.onclick=null
  hooks.notice('The host could not open the editor. Tap again or press and hold the link to copy it.')
 }
 function open(e:MouseEvent){
  if(!link.hasAttribute('href'))return
  if(ready){
   e.preventDefault()
   win.clearTimeout(pending)
   pending=win.setTimeout(fallback,4500)
   send('ui/open-link',{url:link.href},++nextId)
  }else if(win.openai?.openExternal){
   e.preventDefault()
   try{Promise.resolve(win.openai.openExternal({href:link.href,redirectUrl:false})).catch(fallback)}
   catch{fallback()}
  }
 }
 function stop(){
  active=false
  win.clearTimeout(timeout);win.clearTimeout(pending)
  observer.disconnect()
  win.removeEventListener('message',message)
  win.removeEventListener('openai:set_globals',globals)
  link.onclick=null
  hooks.dispose()
 }
 function handle(msg:MessageEvent['data'],origin:string){
  if(msg.id===1&&msg.result&&!ready){
   ready=true
   if(origin!=='null')target=origin
   send('ui/notifications/initialized',{})
   observer.observe(win.document.body)
  }else if(msg.method==='ui/notifications/tool-result')receive(msg.params)
  else if(msg.method==='ui/resource-teardown'){
   stop()
   win.parent.postMessage({jsonrpc:'2.0',id:msg.id,result:{}},target)
  }else if(msg.id===nextId){
   win.clearTimeout(pending)
   if(msg.error||msg.result?.isError)fallback()
  }
 }
 function message(e:MessageEvent){
  if(e.source!==win.parent||e.data?.jsonrpc!=='2.0'||(target!=='*'&&target!==e.origin))return
  handle(e.data,e.origin)
 }
 link.onclick=open
 win.addEventListener('message',message)
 win.addEventListener('openai:set_globals',globals)
 globals()
 if(win.parent!==win)send('ui/initialize',{appInfo:{name:'KerfMesh Duct Planner',version:'0.27.0'},
  appCapabilities:{},protocolVersion:'2026-01-26'},1)
 return stop
}
