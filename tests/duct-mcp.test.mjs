import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {ductMcp} from '../site/mcp.mjs'
import {inputSchema,outputSchema,preview} from '../src/addins/duct/chat-tool.ts'
import {readPlan,chatPlan} from '../src/addins/duct/chat-plan.ts'
import {startDuctWorkspace} from '../src/addins/duct/feature-start.ts'
import {siteMesh} from '../src/addins/duct/site-mesh.ts'
import {drawing} from '../src/addins/duct/site-plan.ts'
import {spec} from '../src/addins/duct/model.ts'
import {saveStudy} from '../src/sdk/studies.ts'

const segment=(direction,lengthM)=>({direction,lengthM})
const job={segments:[segment('Right',8),segment('Front',4),segment('Left',3)],widthMm:600,heightMm:400,
 airflowM3h:3600,roofHeightM:4}
const plugin={preview,inputSchema,outputSchema,html:'<p>resource</p>'}
const name='preview_duct_route',version='2026-07-28'
const rpc=(method,params={})=>({jsonrpc:'2.0',method,params,id:42})
const request=(body,extra={},method='POST')=>ductMcp(new Request('https://kerfmesh.com/mcp',{
 method,headers:{'Content-Type':'application/json',...extra},body:typeof body==='string'?body:JSON.stringify(body)
}),plugin)
async function invoke(method,params){
 const response=await request(rpc(method,params))
 assert.equal(response.status,200)
 assert.equal(response.headers.get('cache-control'),'no-store')
 assert.equal(response.headers.get('set-cookie'),null)
 const body=await response.json()
 assert.equal(body.id,42)
 assert.equal(body.jsonrpc,'2.0')
 return body
}

test('discover, initialize, notifications and resource linkage',async()=>{
 const {result}=await invoke('server/discover')
 assert.ok(result.supportedVersions.includes(version))
 assert.ok(result.capabilities.resources&&result.capabilities.tools)
 assert.equal((await invoke('initialize',{protocolVersion:'2025-06-18'})).result.protocolVersion,'2025-06-18')
 assert.equal((await request({jsonrpc:'2.0',method:'notifications/initialized'})).status,202)
 const {tools}= (await invoke('tools/list')).result
 assert.equal(tools.length,1)
 assert.equal(tools[0].name,name)
 assert.equal(tools[0].annotations.readOnlyHint,true)
 assert.deepEqual(tools[0].inputSchema,inputSchema)
 const {uri,icons}= (await invoke('resources/list')).result.resources[0]
 assert.deepEqual(icons,[{src:'https://kerfmesh.com/apple-touch-icon.png?v=k3d3',mimeType:'image/png',sizes:['180x180']}])
 assert.deepEqual(result.serverInfo.icons,icons)
 assert.deepEqual(tools[0].icons,icons)
 assert.equal(uri,'ui://widget/kerfmesh-duct-v4.html')
 for(const old of ['ui://widget/kerfmesh-duct-v2.html','ui://widget/kerfmesh-duct-v3.html']){
  const [previous]=(await invoke('resources/read',{uri:old})).result.contents
  assert.equal(previous.uri,old)
  assert.equal(previous.text,plugin.html)
 }
 assert.equal(tools[0]._meta.ui.resourceUri,uri)
 const [resource]=(await invoke('resources/read',{uri})).result.contents
 assert.equal(resource.mimeType,'text/html;profile=mcp-app')
 assert.equal(resource.text,plugin.html)
 assert.deepEqual(resource._meta.ui.csp.connectDomains,[])
 assert.equal((await invoke('resources/read',{uri:'https://invalid.example/'})).error.code,-32002)
 assert.equal((await invoke('tools/call',{name:'save'})).error.code,-32602)
 assert.equal((await invoke('unknown')).error.code,-32601)
})
test('bounded HTTP requests reject malformed input, origin and protocol mismatches',async()=>{
 assert.equal((await request(undefined,{},'GET')).status,405)
 assert.equal((await request('{')).status,400)
 assert.equal((await request(' '.repeat(16385))).status,413)
 assert.equal((await request({},{'content-type':'text/plain'})).status,415)
 assert.equal((await request(rpc('ping'),{Origin:'https://kerfmesh.com.invalid'})).status,403)
 assert.equal((await request([])).status,400)
 const req=rpc('tools/call',{name,arguments:job,_meta:{'io.modelcontextprotocol/protocolVersion':version}})
 const headers={'Mcp-Method':'tools/call','Mcp-Name':name,'MCP-Protocol-Version':version}
 const result=await (await request(req,headers)).json()
 assert.equal(result.result.structuredContent.totalM,18.1)
 for(const wrong of [{'Mcp-Name':'save'},{'Mcp-Method':'tools/list'},{'MCP-Protocol-Version':'2025-06-18'}]){
  const reply=await request(req,{...headers,...wrong})
  assert.equal(reply.status,400)
  assert.equal((await reply.json()).error.code,-32020)
 }
 assert.equal((await (await request(rpc('ping'),{'MCP-Protocol-Version':'2000-01-01'})).json()).error.code,-32022)
})
test('15 m indoor and 3.1 m roof path match the editable site drawing, quantities and mesh',async()=>{
 const {result}=await invoke('tools/call',{name,arguments:job})
 const r=result.structuredContent
 assert.equal(r.indoorM,15)
 assert.equal(r.totalM,18.1)
 assert.equal(r.bends,4)
 assert.equal(r.speedMps,4.17)
 assert.equal(r.section,'600 × 400 mm')
 assert.match(result.content[0].text,/Open in KerfMesh/)
 const url=new URL(r.plannerUrl),previewUrl=new URL(r.previewUrl)
 assert.equal(url.origin,'https://kerfmesh.com')
 assert.equal(previewUrl.hash,url.hash)
 assert.equal(url.search,'?app=kerfmesh.duct&feature=duct-preview')
 const {data}=startDuctWorkspace(url.search,undefined,url.hash)
 assert.notEqual(data.id,'duct-preview')
 assert.deepEqual(data.values,readPlan(url.hash).doc.values)
 assert.ok(saveStudy(spec,data))
 const s=drawing(data)
 assert.equal(s.v.nextWay,s.prior)
 assert.equal(s.length,r.totalM)
 assert.equal(s.v.flow,r.airflowM3h)
 assert.equal(s.supports.length,10)
 assert.ok(s.fan)
 const mesh=siteMesh(s,false).data
 assert.ok(mesh.length>0&&mesh.every(Number.isFinite))
 assert.deepEqual(mesh,siteMesh(chatPlan(job).site,false).data)
})
test('round and vertical routes, explicit defaults and text-only fallback',()=>{
 const r=preview({segments:[segment('Left',3),segment('Down',1),segment('Back',1)],diameterMm:300}).structuredContent
 assert.equal(r.section,'Ø300 mm')
 assert.equal(r.bends,2)
 assert.equal(r.totalM,5)
 assert.equal(r.speedMps,2.95)
 assert.match(r.assumptions.join(' '),/750 m³\/h/)
 assert.equal(preview({segments:[segment('Right',2)]}).structuredContent.section,'400 × 250 mm')
})
test('reject invalid dimensions, hidden keys, reversing, overlapping and out-of-room spans',async()=>{
 const cases=[{},null,{...job,quoteBusiness:'test'},{...job,widthMm:'600'},{...job,heightMm:0},{...job,diameterMm:100},
  {...job,roofHeightM:2},{...job,roomWidthM:5},{...job,airflowM3h:20001},{segments:[]},
  {segments:[segment('Down',1)]},{segments:[segment('Right',.1001)]},
  {segments:[{...segment('Right',1),secret:1}]},{segments:[segment('Right',2),segment('Left',1)]},
  {segments:[segment('Right',2),segment('Front',1),segment('Left',1),segment('Back',2)]},
  {segments:Array(13).fill(segment('Right',1))}]
 for(const args of cases){
  const {result}=await invoke('tools/call',{name,arguments:args})
  assert.equal(result.isError,true,JSON.stringify(args))
  assert.equal(result.structuredContent,undefined)
 }
})
test('malformed, saved, offline and other starts cannot overwrite a study',()=>{
 const url=new URL(preview(job).structuredContent.plannerUrl)
 const base=startDuctWorkspace('').data
 const saved=saveStudy(spec,base)
 assert.equal(saveStudy(spec,startDuctWorkspace(url.search,saved,url.hash).data),saved)
 for(const hash of [url.hash+'=',url.hash+'x',url.hash+'&foo',url.hash.slice(0,-4),'#duct1='+('Q'.repeat(2048))]){
  assert.equal(readPlan(hash),undefined)
  assert.deepEqual(startDuctWorkspace(url.search,undefined,hash).data.values,base.values)
 }
 for(const query of [url.search+'&offline=1',url.search+'&site=start',url.search.replace('duct&','interior&')])
  assert.notEqual(startDuctWorkspace(query,undefined,url.hash).data.values.legCount,3)
})
test('guest discovery is limited to one read-only calculator with the same output contract',async()=>{
 const call=async(method,params={})=>{
  const req=new Request('https://kerfmesh.com/api/duct-mcp',{method:'POST',
   headers:{'content-type':'application/json'},body:JSON.stringify(rpc(method,params))})
  const response=await ductMcp(req,plugin)
  assert.equal(response.headers.has('set-cookie'),false)
  return response.json()
 }
 const {tools}=(await call('tools/list')).result
 const [tool]=tools
 assert.equal(tools.length,1)
 assert.deepEqual(tool.securitySchemes,[{type:'noauth'}])
 assert.deepEqual(tool._meta.securitySchemes,tool.securitySchemes)
 assert.equal((await invoke('tools/list')).result.tools[0].securitySchemes,undefined)
 assert.deepEqual(tool.outputSchema,outputSchema)
 assert.equal(tool.annotations.openWorldHint,false)
 const {result}=await call('tools/call',{name,arguments:job})
 assert.deepEqual(Object.keys(result.structuredContent).sort(),[...outputSchema.required].sort())
 assert.match(result.content[0].text,/15 m indoors · 18.1 m with blower/)
 assert.equal((await call('tools/call',{name:'save',arguments:job})).error.code,-32602)
})

test('all five submission examples match the tool, widget input and a fresh editor drawing',async()=>{
 const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'))
 const manifest=read('../plugins/kerfmesh-duct-planner/.codex-plugin/plugin.json')
 const cases=manifest.extensions['com.openai'].review.test_cases
 const fixtures=read('./fixtures/duct-review.json')
 assert.equal(manifest.version,(await invoke('server/discover')).result.serverInfo.version)
 assert.equal(cases.negative.length,3)
 assert.equal(cases.positive.length,5)
 assert.equal(fixtures.length,5)
 for(const [i,{input,expected}] of fixtures.entries()){
  const c=cases.positive[i]
  const {result}=await invoke('tools/call',{name:c.tools_triggered,arguments:input})
  const out=result.structuredContent
  for(const [k,v] of Object.entries(expected))assert.equal(out[k],v,c.description+' / '+k)
  assert.deepEqual(out.input,input)
  const link=new URL(out.plannerUrl)
  const study=startDuctWorkspace(link.search,undefined,link.hash).data
  const s=drawing(study)
  assert.equal(s.length,expected.totalM)
  assert.equal(s.bends,expected.bends)
  assert.deepEqual(siteMesh(s,false).data,siteMesh(chatPlan(out.input).site,false).data)
 }
})
