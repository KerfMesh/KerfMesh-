import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {homepage} from '../src/platform-home/markup.ts'
import worker from '../site/worker.mjs'

const read=path=>readFileSync(path,'utf8')
const plugin='plugins/kerfmesh-duct-planner/'
const favicon=read('public/favicon.svg')

test('the plugin, composer and browser share the enlarged self-contained K3D engraving',()=>{
 const listing=JSON.parse(read(plugin+'.codex-plugin/plugin.json')).interface
 const logo=read(plugin+listing.logo)
 assert.equal(listing.logo,listing.composerIcon)
 assert.equal(logo,favicon)
 assert.doesNotMatch(logo,/<rect\b[^>]*width="128"[^>]*height="128"|#000622/i)
 assert.match(logo,/viewBox="0 0 48 48"/)
 assert.match(logo,/aria-label="KerfMesh K3D"/)
 assert.match(logo,/translate\(-2.4 -2.4\) scale\(\.4125\)/)
 for(const part of ['#01fcfd','url(#metal)','url(#bevel)','url(#engraving)','url(#well)'])assert.ok(logo.includes(part))
 assert.doesNotMatch(logo,/<(?:script|image|foreignObject)\b|href="(?!#)/i)
 for(const [,id] of logo.matchAll(/(?:href="#|url\(#)([\w-]+)/g))assert.ok(logo.includes('id="'+id+'"'),id)
 const head=read('site/metadata.html')
 assert.match(head,/rel="apple-touch-icon"[^>]+href="\/apple-touch-icon.png\?v=k3d3"/)
 const png=readFileSync('public/apple-touch-icon.png')
 assert.equal(png[25],6,'touch icon must be RGBA')
 assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[180,180])
})

test('all public pages request the new favicon and use the approved chip across themes',()=>{
 const pages=[...read('public/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)]
 for(const [,url] of pages){
  const path=new URL(url).pathname
  const html=path==='/'?read('site/metadata.html'):read('public'+path+'index.html')
  assert.match(html,/rel="icon"[^>]+href="\/favicon.svg\?v=k3d3"/)
  if(path!=='/'&&!html.includes('src="/k3d.webp?v=k3d3"')){
   assert.match(html,/class="brand"/)
   assert.match(html,/planner-guide.css/)
  }
 }
 assert.match(read('share/index.html'),/href="\/favicon\.svg\?v=k3d3"/)
 assert.match(read('public/planner-guide.css'),/\.brand:before[^}]*k3d\.webp/)
 assert.equal(homepage.match(/aria-label="KerfMesh home"><img src="\/k3d\.webp\?v=k3d3"/g)?.length,2)
 const css=read('src/platform-home/home.css')
 for(const old of [35,27,22,26])assert.ok(css.includes('.logo img{'+(old===35?'flex:none;':'')+'width:'+(old*1.1).toFixed(1)+'px'))
 assert.doesNotMatch(css,/--km-(braces|pins)|\.logo[^{}]*\{[^}]*filter:/)
})

test('the offline toolbar and every registered add-in show K3D and retain an accessible launcher',()=>{
 const toolbar=read('src/workspace/AppBar.svelte')
 assert.match(toolbar,/class="km-k3d" role="img" aria-label="KerfMesh" title="KerfMesh K3D"/)
 for(const old of [35,28,24])assert.ok(toolbar.includes('strong .km-k3d { width: '+(old*1.1).toFixed(1)+'px'))
 const mark=read('src/workspace/studio.css').match(/\.km-k3d\s*\{([^}]*)\}/)?.[1]
 assert.match(mark,/k3d\.webp/)
 assert.match(mark,/height:\s*auto;/)
 assert.match(mark,/border:\s*0;/)
 assert.match(mark,/aspect-ratio:\s*47\s*\/\s*36;/)
 const shared=read('src/sdk/ui/Study.svelte')
 for(const dir of readdirSync('src/addins')){
  const root='src/addins/'+dir+'/'
  const source=readdirSync(root).filter(file=>file.endsWith('.svelte')).map(file=>read(root+file)).join('\n')
  const header=source.includes('Study.svelte')?shared:source
  assert.match(header,/<button .*?aria-label="Apps and add-ins".*?<i class="km-k3d" aria-hidden="true">/,dir)
 }
})

test('privacy and the inline duct resource use the same lossless crop without tinting',async()=>{
 const mark=readFileSync('public/k3d.webp')
 assert.equal(mark.toString('ascii',8,16),'WEBPVP8L')
 assert.ok(mark[24]&0x10,'lossless WebP must use transparency')
 assert.ok(mark.length<20*1024)
 const response=await worker.fetch(new Request('https://example.org/privacy'),{})
 assert.equal(response.status,200)
 assert.match(response.headers.get('Content-Security-Policy'),/img-src 'self';/)
 const privacy=await response.text()
 assert.match(privacy,/<img src="\/k3d\.webp\?v=k3d3" width="33"/)
 const widget=read('src/addins/duct/chat-preview.html')
 assert.match(widget,/<img src="\/k3d.webp"/)
 assert.match(widget,/\.name img\{width:26\.4px/)
 assert.doesNotMatch(widget,/--km-(braces|pins)/)
})
