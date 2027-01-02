import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {startDuctWorkspace} from '../src/addins/duct/feature-start'
import {spec} from '../src/addins/duct/model'
import {saveStudy} from '../src/sdk/studies'
import {interiorStart} from '../src/addins/interior/feature-start'
import {fits,validate,quote} from '../src/addins/interior/design'

const base='https://kerfmesh.com/'
const interior=[
 ['free-3d-room-planner','room-3d','Room'],
 ['2d-floor-plan-creator','plan-2d','Plan room'],
 ['interior-design-cost-calculator','budget','Budget'],
 ['virtual-furniture-placement','place','Sofa'],
 ['wardrobe-design-software','wardrobe','Front Wardrobe'],
 ['kitchen-design-planner','kitchen','Kitchen island']
]
const duct=[
 ['kitchen-exhaust-airflow-calculator','exhaust','Duct run','Air','5.05 m/s'],
 ['blower-selection-calculator','blower','Duct run','Air','5.05 m/s'],
 ['duct-area-calculator','area','By length','Section','6.500 m²'],
 ['duct-sizing-calculator','sizing','Duct run','Air','6.63 m/s'],
 ['exhaust-hood-designer','hood','Hood sheets','Hood','4.998 m²'],
 ['sheet-metal-cost-calculator','sheet-cost','By length','Rates','₹5720.00'],
 ['ductwork-estimation-software','estimate','Estimate','Scope','₹5130.00']
]
const read=(path:string)=>readFileSync('public/'+path,'utf8')

test('static pages, parent links, launch URLs, metadata and sitemap agree',()=>{
 execFileSync(process.execPath,['scripts/feature-pages.mjs','--check'])
 const urls=[...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1])
 const hubs=['interior-designer','duct-planner','3d-engine','step-file-viewer','assembly-motion','duct-fabrication']
 assert.deepEqual(urls.sort(),[base,...[...hubs,...[...interior,...duct].map(([slug])=>slug)].map(s=>base+s+'/')].sort())
 const names=new Set(),descriptions=new Set()
 for(const [i,tools] of [interior,duct].entries()){
  const hub=hubs[i]
  for(const [slug,key] of tools){
   const html=read(slug+'/index.html')
   const data=JSON.parse(html.match(/application\/ld\+json">([\s\S]*?)<\/script>/)![1])
   const launch='?app=kerfmesh.'+(i?'duct':'interior')+'&feature='+key
   assert.equal(data.url,base+slug+'/')
   assert.equal(data.about.url,base+launch)
   assert.ok(html.includes('rel="canonical" href="'+data.url+'"'))
   assert.ok(html.includes('<title>'+data.name+' | KerfMesh</title>'))
   assert.equal(html.match(/<h1>/g)?.length,1)
   assert.match(html,/<svg /)
   assert.doesNotMatch(html,/noindex/i)
   assert.deepEqual(html.match(/<script\b[^>]*\bsrc=[^>]*>/gi)??[],
    ['<script type="module" src="/src/addins/'+(i?'duct':'interior')+'/calculator-page.ts">'])
   assert.equal(html.split('href="/'+launch.replace('&','&amp;')+'"').length,3)
   assert.ok(read(hub+'/index.html').includes('href="/'+slug+'/"'))
   assert.ok(html.includes('href="/'+hub+'/"'))
   names.add(data.name)
   descriptions.add(data.description)
  }
 }
 assert.equal(names.size,13)
 assert.equal(descriptions.size,13)
})
for(const [slug,key,expected] of interior)test(slug+' opens the intended view or selection',async()=>{
 const launch=await interiorStart(key)
 assert.ok(launch)
 const {initial,start}=launch
 validate(initial)
 const actions:string[]=[]
 start({
  changeView:v=>actions.push(v),setTab:t=>actions.push(t),
  select:id=>actions.push(initial.parts.find(p=>p.id===id)?.kind??id),
  arrange:p=>{assert.ok(fits(initial,p));actions.push(p.kind)}
 })
 assert.equal(actions.join(' '),expected)
 if(key==='kitchen')assert.equal(initial.parts.length,5)
 if(key==='budget')assert.ok((quote(initial).total??0)>0)
 if(key==='plan-2d'||key==='place')assert.equal(initial.parts.length,0)
})
for(const [slug,key,task,section,value] of duct)test(slug+' uses the planner calculation and correct controls',()=>{
 const {data,initialSection}=startDuctWorkspace('?app=kerfmesh.duct&feature='+key)
 assert.equal(data.values.task,task)
 assert.equal(initialSection,section)
 assert.ok(spec.sections.some(s=>s.name===section&&s.fields.some(f=>spec.visible?.(f.id,data.values)??true)))
 assert.ok(spec.calculate(data).summary.some(row=>row[1]===value))
})
test('unrecognized links, existing site links and saved drawings keep normal behavior',async()=>{
 assert.equal(await interiorStart('unknown'),undefined)
 for(const q of ['?app=kerfmesh.duct&feature=unknown','?app=kerfmesh.interior&feature=hood','?app=kerfmesh.duct&site=start&feature=hood'])
  assert.equal(startDuctWorkspace(q).initialSection,undefined)
 const {data}=startDuctWorkspace('?app=kerfmesh.duct&feature=area')
 data.values.straightLength=9
 const saved=saveStudy(spec,data)
 const opened=startDuctWorkspace('?app=kerfmesh.duct&feature=hood',saved)
 assert.equal(opened.initialSection,undefined)
 assert.equal(saveStudy(spec,opened.data),saved)
})
