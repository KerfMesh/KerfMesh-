import test from 'node:test'
import assert from 'node:assert/strict'
import {connectPreview} from '../src/addins/duct/chat-host.ts'
import {chatPlan} from '../src/addins/duct/chat-plan.ts'
import service from '../site/worker.mjs'
import {focus,fitZoom} from '../src/addins/duct/chat-camera.ts'
import {siteMesh} from '../src/addins/duct/site-mesh.ts'
import {orbit} from '../src/sdk/spatial.ts'

const input={segments:[{direction:'Right',lengthM:2}],diameterMm:400}
const origin='https://chatgpt.com'
function fixture(t,openai){
 const messages=[],shown=[],alerts=[],timers=new Map()
 let seq=0,observer
 const prior=globalThis.ResizeObserver
 globalThis.ResizeObserver=class{
  constructor(fn){observer=fn}
  observe(){observer()}
  disconnect(){observer=null}
 }
 t.after(()=>{globalThis.ResizeObserver=prior})
 const parent={postMessage:(msg,target)=>messages.push({...msg,target})}
 const win=Object.assign(new EventTarget(),{openai,parent,
  document:{body:{getBoundingClientRect:()=>({height:512.5})}},
  setTimeout(fn){timers.set(++seq,fn);return seq},clearTimeout(id){timers.delete(id)}})
 const link={href:'https://kerfmesh.com/?app=kerfmesh.duct',hasAttribute:()=>true}
 const stop=connectPreview(win,link,{show:args=>shown.push(chatPlan(args).input),notice:text=>alerts.push(text),
  invalid:()=>alerts.push('invalid'),dispose:()=>alerts.push('disposed')})
 const send=(data,o=origin,source=parent)=>win.dispatchEvent(Object.assign(new Event('message'),{
  source,origin:o,data:{jsonrpc:'2.0',...data}}))
 const globals=i=>win.dispatchEvent(new CustomEvent('openai:set_globals',{detail:{globals:{toolOutput:{input:i}}}}))
 return {messages,shown,alerts,timers,link,stop,send,globals,expire:()=>[...timers.values()].forEach(fn=>fn()),
  click:()=>link.onclick({preventDefault(){}})}
}
test('mobile compatibility output available before mount, subsequent updates and native link',t=>{
 const links=[]
 const f=fixture(t,{toolOutput:{input},openExternal:x=>links.push(x)})
 assert.deepEqual(f.shown,[input])
 f.globals(input)
 assert.equal(f.shown.length,1)
 f.globals({...input,diameterMm:350})
 assert.equal(f.shown[1].diameterMm,350)
 f.click()
 assert.deepEqual(links,[{href:f.link.href,redirectUrl:false}])
 f.globals({...input,extra:1})
 assert.deepEqual(f.alerts,['invalid'])
 f.stop()
 f.globals(input)
 assert.equal(f.shown.length,2)
})
test('MCP handles resize, parent origin, duplicate initial output, open and teardown',t=>{
 const f=fixture(t)
 const result={method:'ui/notifications/tool-result',params:{structuredContent:{input}}}
 f.send(result,origin,{})
 f.send({id:1,result:{}})
 assert.deepEqual(f.messages.map(x=>x.method),['ui/initialize','ui/notifications/initialized','ui/notifications/size-changed'])
 assert.equal(f.messages.at(-1).params.height,513)
 f.send(result,'https://example.org')
 assert.equal(f.shown.length,0)
 f.send(result)
 f.globals(input)
 assert.equal(f.shown.length,1)
 f.click()
 const {method,params,target,id}=f.messages.at(-1)
 assert.equal(method,'ui/open-link')
 assert.equal(params.url,f.link.href)
 assert.equal(target,origin)
 f.send({id,result:{}})
 assert.equal(f.timers.size,0)
 f.send({id:3,method:'ui/resource-teardown'})
 f.send(result)
 assert.deepEqual(f.alerts,['disposed'])
 assert.equal(f.link.onclick,null)
 assert.equal(f.messages.at(-1).id,3)
})
test('missing output, a late route and host link failures offer an accessible fallback',async t=>{
 const f=fixture(t,{openExternal:async()=>{throw Error('unsupported')}})
 f.expire()
 assert.match(f.alerts[0],/3D preview link/)
 f.globals(input)
 f.click()
 await Promise.resolve()
 assert.match(f.alerts[1],/press and hold/)
 assert.equal(f.link.onclick,null)
 assert.ok(f.link.href)
 f.stop()
 const second=fixture(t)
 second.send({id:1,result:{}})
 second.globals(input)
 second.click()
 second.expire()
 assert.match(second.alerts[0],/Tap again/)
 second.stop()
})
test('listing pages do not access accounts and a verification challenge needs explicit configuration',async()=>{
 const get=(path,env={})=>service.fetch(new Request('https://kerfmesh.com/'+path),env)
 for(const key of ['privacy','terms','support']){
  const res=await get('duct-plugin/'+key)
  assert.equal(res.status,200)
  assert.equal(res.headers.has('set-cookie'),false)
  assert.doesNotMatch(await res.text(),/<script/i)
 }
 const path='.well-known/openai-apps-challenge'
 const env={KERFMESH_OPENAI_CHALLENGE:'test-challenge'}
 assert.equal(await (await get(path,env)).text(),env.KERFMESH_OPENAI_CHALLENGE)
 assert.notEqual(await (await get(path)).text(),env.KERFMESH_OPENAI_CHALLENGE)
})

test('reset frames round, vertical and rooftop geometry inside the actual orbit camera',t=>{
 const prior=globalThis.window
 globalThis.window={devicePixelRatio:1}
 t.after(()=>{globalThis.window=prior})
 const ctx={createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(){}}
 const canvas={clientHeight:196,clientWidth:320,getContext:k=>k==='2d'?ctx:null}
 const viewer=orbit(canvas)
 for(const args of [input,{...input,segments:[...input.segments,{direction:'Down',lengthM:1.5}]},
  {segments:[{direction:'Right',lengthM:8},{direction:'Front',lengthM:4},{direction:'Left',lengthM:3}],
   widthMm:600,heightMm:400,roofHeightM:4}]){
  const model=focus(siteMesh(chatPlan(args).site,false).data)
  for(const [yaw,pitch] of [[.51,.49],[0,Math.PI/2]]){
   const zoom=fitZoom(model,yaw,pitch,canvas.clientWidth/canvas.clientHeight)
   assert.ok(zoom>0&&zoom<=1.65)
   viewer.render(model.data,model.center,model.radius,yaw,pitch,zoom)
   let limit=0
   for(let i=0;i<model.data.length;i+=7){
    const pt=viewer.project(model.data.slice(i,i+3))
    limit=Math.max(limit,Math.abs(pt[0]*2-1),Math.abs(pt[1]*2-1))
   }
   assert.ok(limit>0&&limit<=.841,'projected extent '+limit)
  }
 }
 viewer.dispose()
})
