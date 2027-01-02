import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {homepage} from '../src/platform-home/markup.ts'
import worker from '../site/worker.mjs'

const read=path=>readFileSync(path,'utf8')
const plugin='plugins/kerfmesh-duct-planner/'
const favicon=read('public/favicon.svg')
const shape=svg=>svg.match(/<path (?:id="letter"|fill="#041124")[^>]* d="([^"]+)"/)?.[1]

test('the plugin and browser use the same self-contained K3D engraving',()=>{
 const listing=JSON.parse(read(plugin+'.codex-plugin/plugin.json')).interface
 const logo=read(plugin+listing.logo)
 assert.equal(listing.logo,listing.composerIcon)
 assert.match(logo,/viewBox="0 0 48 48"/)
 assert.ok(shape(logo))
 assert.equal(shape(logo),shape(favicon))
 for(const svg of [logo,favicon]){
  assert.match(svg,/aria-label="KerfMesh K3D"/)
  assert.doesNotMatch(svg,/<(?:script|image|foreignObject)\b|href="(?!#)/i)
  for(const [,id] of svg.matchAll(/(?:href="#|url\(#)([\w-]+)/g))assert.ok(svg.includes('id="'+id+'"'),id)
 }
 const head=read('site/metadata.html')
 assert.match(head,/rel="icon"[^>]+href="\/favicon.svg"/)
 assert.match(head,/rel="apple-touch-icon"[^>]+href="\/apple-touch-icon.png"/)
 const png=readFileSync('public/apple-touch-icon.png')
 assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[180,180])
})

test('both home links, account pages and isolated duct preview retain accessible, inline marks',async()=>{
 const response=await worker.fetch(new Request('https://example.org/privacy'),{})
 assert.equal(response.status,200)
 const privacy=await response.text()
 const widget=read('src/addins/duct/chat-preview.html')
 const home=[...homepage.matchAll(/<a class="logo" href="\/" aria-label="KerfMesh home">([\s\S]*?)<\/a>/g)]
 assert.equal(home.length,2)
 for(const html of [home[0][1],home[1][1],privacy,widget]){
  const svg=html.match(/(<svg[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/svg>)KerfMesh/)?.[1]
  assert.ok(svg)
  assert.equal(shape(svg),shape(favicon))
  assert.doesNotMatch(svg,/<(?:image|script|use)\b/)
 }
})
