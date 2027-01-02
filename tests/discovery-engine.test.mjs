import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8')
const base='https://kerfmesh.com/'
const urls=[...read('public/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1])
test('canonical pages use the public domain and expose distinct titles, descriptions and structured data',()=>{
 const titles=new Set(),summaries=new Set()
 for(const url of urls){
  const path=new URL(url).pathname
  const html=read(path==='/'?'site/metadata.html':'public'+path+'index.html')
  assert.ok(url.startsWith(base)&&html.includes('rel="canonical" href="'+url+'"'))
  assert.doesNotMatch(html,/ideallily8192|noindex/)
  titles.add(html.match(/<title>([^<]+)<\/title>/)[1])
  summaries.add(html.match(/name="description" content="([^"]+)"/)[1])
  const schema=JSON.parse(html.match(/ld\+json">([^<]+)</)[1])
  assert.equal(schema.url,url)
  if(path!=='/')assert.equal(html.match(/<h1>/g).length,1)
  for(const [,asset] of html.matchAll(/(?:src|href)="(\/[^?#"]+?)"/g)){
   if(['/sdk-v1/','/privacy','/account'].includes(asset))continue
   const source=['duct','interior'].some(app=>asset==='/src/addins/'+app+'/calculator-page.ts')?asset.slice(1):'public'+asset
   assert.ok(existsSync(source),asset)
  }
 }
 assert.equal(titles.size,20)
 assert.equal(summaries.size,20)
})
