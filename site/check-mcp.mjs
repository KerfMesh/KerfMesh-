// Run in the deployment checkout after node site/build.mjs.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import service from '../dist/server/index.js'

async function rpc(method,params={},path='/mcp'){
 const r=await service.fetch(new Request('https://kerfmesh.com'+path,{
  method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json, text/event-stream'},
  body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})
 }),{})
 assert.equal(r.status,200)
 const {result}=await r.json()
 assert.ok(result&&!result.isError,method)
 return result
}
assert.ok(JSON.parse(readFileSync('.openai/hosting.json')).capabilities.includes('mcp'))
assert.ok((await rpc('server/discover')).supportedVersions.includes('2026-07-28'))
const [tool]=(await rpc('tools/list')).tools
const uri=tool._meta.ui.resourceUri
assert.equal(uri,'ui://widget/kerfmesh-duct-v3.html')
assert.equal(tool.icons[0].src,'https://kerfmesh.com/apple-touch-icon.png?v=k3d2')
const [resource]=(await rpc('resources/read',{uri})).contents
assert.equal(resource.mimeType,'text/html;profile=mcp-app')
for(const tag of ['ui/initialize','ui/notifications/tool-result','ui/open-link','Open in KerfMesh','<canvas'])
 assert.ok(resource.text.includes(tag),tag)
assert.doesNotMatch(resource.text,/<script[^>]*\ssrc=/i)
const mark=readFileSync('dist/client/k3d.webp').toString('base64')
assert.ok(resource.text.includes('src="data:image/webp;base64,'+mark+'"'))
assert.ok(!resource.text.includes('src="/k3d.webp"'))
const input={segments:[{direction:'Right',lengthM:8},{direction:'Front',lengthM:4},{direction:'Left',lengthM:3}],
 widthMm:600,heightMm:400,roofHeightM:4,airflowM3h:3600}
const {structuredContent:r}=await rpc('tools/call',{name:tool.name,arguments:input})
assert.equal(r.indoorM,15)
assert.equal(r.totalM,18.1)
assert.equal(r.speedMps,4.17)
assert.equal(new URL(r.previewUrl).hash,new URL(r.plannerUrl).hash)
assert.ok(readFileSync('dist/client/duct-preview/index.html','utf8').includes('ui/initialize'))
console.log('Packaged Worker · discovery, tool, UI resource and planner handoff passed')
const guest='/api/duct-mcp'
const listing=await rpc('tools/list',{},guest)
assert.equal(listing.tools.length,1)
assert.deepEqual(listing.tools[0].securitySchemes,[{type:'noauth'}])
assert.equal(tool.securitySchemes,undefined)
assert.ok(tool.outputSchema.required.includes('plannerUrl'))
assert.deepEqual((await rpc('tools/call',{name:tool.name,arguments:input},guest)).structuredContent,r)
assert.match((await rpc('resources/read',{uri},guest)).contents[0].text,/openai:set_globals/)
for(const path of ['support','terms','privacy']){
 const page=await service.fetch(new Request('https://kerfmesh.com/duct-plugin/'+path),{})
 assert.equal(page.status,200)
 assert.equal(page.headers.has('Set-Cookie'),false)
 assert.match(await page.text(),/Duct/)
}
console.log('Public calculator, compatibility bridge and listing pages passed')
