import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {homepage} from '../src/platform-home/markup'

const base='https://kerfmesh.com/'
const read=(file:string)=>readFileSync(file,'utf8')
const urls=[...read('public/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1])
const pages=new Map(urls.map(url=>[url,url===base?homepage:read('public'+new URL(url).pathname+'index.html')]))
function links(html:string){
 return new Set([...html.matchAll(/<a\b[^>]*\bhref="(\/[^"?#]*)"[^>]*>/g)].map(m=>new URL(m[1],base).href))
}
const main=(html:string)=>html.match(/<main>([\s\S]*?)<\/main>/)![1]

test('all canonical pages have direct HTML links from the homepage content and a route home',()=>{
 const direct=links(main(homepage))
 for(const [url,html] of pages){
  if(url===base)continue
  assert.ok(direct.has(url),url)
  assert.ok(links(html).has(base),url)
  const relevant=[...links(main(html))].filter(dest=>pages.has(dest)&&dest!==url&&dest!==base)
  assert.ok(relevant.length,'Missing contextual link on '+url)
  for(const dest of links(html)){
   if([base+'privacy',base+'account',base+'sdk-v1/'].includes(dest))continue
   assert.ok(pages.has(dest),url+' links to '+dest)
  }
 }
})
test('high-value next tasks connect guides without depending on the related grid, footer or client scripts',()=>{
 for(const [start,target] of [
  ['kitchen-design-planner','kitchen-exhaust-airflow-calculator'],
  ['duct-sizing-calculator','blower-selection-calculator'],
  ['sheet-metal-cost-calculator','duct-fabrication'],
  ['interior-designer','3d-engine'],
  ['3d-engine','step-file-viewer'],
  ['step-file-viewer','assembly-motion']
 ]){
  const content=main(pages.get(base+start+'/')!).split('<section class="related"')[0]
  assert.ok(links(content).has(base+target+'/'),start+' to '+target)
 }
})
test('preview metadata and ordered breadcrumbs resolve to canonical pages and local images',()=>{
 for(const [url,html] of pages){
  const head=url===base?read('site/metadata.html'):html
  const values=(property:string)=>[...head.matchAll(new RegExp('(?:property|name)="'+property+'" content="([^"]+)"','g'))].map(m=>m[1])
  assert.deepEqual(values('og:url'),[url])
  assert.deepEqual(values('og:type'),['website'])
  assert.deepEqual(values('og:site_name'),['KerfMesh'])
  const image=values('og:image')
  assert.equal(image.length,1)
  assert.ok(image[0].startsWith(base+'showcase/')&&existsSync('public'+new URL(image[0]).pathname))
  assert.ok(values('og:image:alt')[0].length>8)
  assert.deepEqual(values('twitter:image'),image)
  if(url===base)continue
  const schema=JSON.parse(head.match(/ld\+json">([^<]+)</)![1])
  assert.equal(schema.image,image[0])
  assert.equal(schema.breadcrumb['@type'],'BreadcrumbList')
  const trail=schema.breadcrumb.itemListElement
  assert.equal(trail[0].item,base)
  assert.equal(trail.at(-1).item,url)
  for(const [i,crumb] of trail.entries()){
   assert.equal(crumb.position,i+1)
   assert.ok(crumb.name&&pages.has(crumb.item))
   if(crumb.item!==url)assert.ok(links(html).has(crumb.item))
  }
 }
})
