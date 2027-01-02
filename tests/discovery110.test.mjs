import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const read=file=>readFileSync(file,'utf8')
const base='https://kerfmesh.com/'
const guides=['duct-planner/','interior-designer/']

test('the public sitemap includes both guides and excludes account, analytics and query variants',()=>{
 const urls=[...read('public/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1])
 assert.equal(urls.length,20)
 assert.deepEqual(urls.slice(0,3),[base,...guides.map(p=>base+p)])
 const robots=read('public/robots.txt')
 assert.match(robots,/User-agent: \*\s+Allow: \/\s/)
 assert.ok(robots.includes('Sitemap: '+base+'sitemap.xml'))
})

guides.forEach((slug,i)=>test(slug+' contains a static example and links to its own app',()=>{
 const html=read('public/'+slug+'index.html')
 const data=JSON.parse(html.match(/application\/ld\+json">([\s\S]*?)<\/script>/)[1])
 assert.equal(data.url,base+slug)
 assert.ok(html.includes('rel="canonical" href="'+data.url+'"'))
 assert.ok(html.includes('<title>'+data.name+' | KerfMesh</title>'))
 assert.equal(html.match(/<h1>/g).length,1)
 assert.doesNotMatch(html,/noindex/i)
  assert.deepEqual(html.match(/<script\b[^>]*\bsrc=[^>]*>/gi)??[],
   ['<script type="module" src="/src/addins/'+(!i?'duct':'interior')+'/calculator-page.ts">'])
 assert.ok(html.includes(i?'60 cm on each side':'6.50 m²'))
 assert.ok(html.includes('href="/'+guides[1-i]+'"'))
 const app='?app=kerfmesh.'+(i?'interior':'duct&site=start')
 assert.equal(data.about.url,base+app)
 assert.ok(html.includes('href="/'+app.replace('&','&amp;')+'"'))
 for(const file of ['src/platform-home/markup.ts','src/workspace/Profile.svelte'])assert.ok(read(file).includes('href="/'+slug+'"'))
}))

test('homepage footer links to both guides and each sitemap page is within two clicks',()=>{
 const home=read('src/platform-home/markup.ts')
 const footer=home.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/)?.[1]??''
 const links=html=>[...html.matchAll(/<a\b[^>]*\bhref="(\/[^"?#]*\/)"[^>]*>/g)].map(m=>new URL(m[1],base).href)
 const direct=links(footer)
 const reachable=new Set([base,...direct])
 for(const slug of guides){
  assert.ok(direct.includes(base+slug),'Missing homepage link to '+slug)
  for(const url of links(read('public/'+slug+'index.html')))reachable.add(url)
 }
 for(const [,url] of read('public/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)){
  assert.ok(reachable.has(url),'Unreachable sitemap URL '+url)
 }
})
