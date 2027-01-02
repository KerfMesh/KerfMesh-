import test from 'node:test'
import assert from 'node:assert/strict'
import {gzipSync,gunzipSync} from 'node:zlib'
import {designLink,readLink,whatsapp,type Snapshot} from '../src/sdk/design-link'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {ductSnapshot,readDuct} from '../src/addins/duct/share'
import {siteMesh} from '../src/addins/duct/site-mesh'
import {drawing} from '../src/addins/duct/site-plan'
import {scene} from '../src/addins/duct/solid'
import {quote} from '../src/addins/duct/quote'
import {sample,quote as roomPrice} from '../src/addins/interior/design'
import {roomSnapshot,readRoom} from '../src/addins/interior/share'
import {compose} from '../src/addins/interior/scene'

const origin='https://kerfmesh.com'
const raw=(url:string)=>gunzipSync(Buffer.from(url.split('#v1.')[1],'base64url')).toString()
async function link(s:Snapshot,priced=true){
 const url=await designLink(s,priced,origin)
 assert.ok(url.startsWith(origin+'/share/#v1.'))
 assert.equal(new URL(url).search,'')
 assert.equal(new URL(whatsapp(url,priced)).searchParams.get('text')!.split('\n')[1],url)
 return url
}
test('WhatsApp links preserve the committed site mesh, including real branch hoods, tapers and the outdoor blower',async()=>{
 for(const example of ['join','shop','network','blower','air','balance','fabrication']){
  const d=launchDuct('?site='+example)
  const url=await link(ductSnapshot(d),false)
  const restored=readDuct((await readLink(new URL(url).hash)).geometry)
  assert.deepEqual(siteMesh(drawing(restored)).data,siteMesh(drawing(d)).data,example)
  assert.ok(url.length<1800,example+' link too long')
 }
})
test('Duct customer snapshot excludes private rates and uncommitted turns, design-only omits the entire quote',async()=>{
 const d=launchDuct('?site=shop')
 Object.assign(d.values,{marginPct:21.84,taxPct:18,quoteBusiness:'पुणे Works',material:'Secret Metal',span24:27.765,nextLength:8.321})
 const q=drawing(d),expected=quote(q.v,q).customer!
 const s=ductSnapshot(d)
 const url=await link(s)
 assert.doesNotMatch(raw(url),/margin|21\.84|Secret Metal|metal|supportRate|27\.765|8\.321|private|cost|quoteBusiness/i)
 assert.deepEqual((await readLink(new URL(url).hash)).quote,expected)
 const geometry=await link(s,false)
 assert.doesNotMatch(raw(geometry),/Works|total|tax|beforeTax|customer/i)
 assert.equal((await readLink(new URL(geometry).hash)).quote,undefined)
 d.values.hoodRate=0
 assert.equal(ductSnapshot(d).quote,undefined)
 await assert.rejects(link(ductSnapshot(d)),/Complete/)
 assert.deepEqual((await readLink(new URL(url).hash)).quote,expected)
})
test('Standalone design modes preserve their actual geometry, material quotes and tax',async()=>{
 const d=launchDuct('')
 for(const task of ['Duct run','By length','Hood sheets','Transition','Estimate']){
  Object.assign(d.values,{task,taxPct:18,marginPct:15,straightLength:7.014})
  const url=await link(ductSnapshot(d))
  const decoded=await readLink(new URL(url).hash)
  const doc=readDuct(decoded.geometry)
  assert.equal(doc.values.task,task)
  if(task!=='Estimate')assert.deepEqual(scene(doc).data,scene(d).data)
  assert.ok(decoded.quote!.total>0)
 }
})
test('room rendering, opening sizes, colors and charged totals survive without private observations or budget',async()=>{
 const d=sample()
 Object.assign(d.room,{wallTone:'#756327',useColours:true})
 Object.assign(d,{budget:987654,discount:5,contingency:2.5,tax:18,installation:1001})
 Object.assign(d.parts[0],{existing:true,contactSource:'secret inspection'})
 d.pricing.supplier='secret supplier'
 const url=await link(roomSnapshot(d))
 assert.ok(url.length<1800)
 assert.doesNotMatch(raw(url),/secret|987654|budget|pricing|variance|lounge|observation|prices|allocation/i)
 const s=await readLink(new URL(url).hash)
 assert.equal(s.quote!.total,roomPrice(d).total)
 const restored=await readRoom(s.geometry)
 assert.deepEqual(compose(restored),compose(d))
 assert.equal(restored.parts[0].existing,true)
 assert.doesNotMatch(raw(await link(roomSnapshot(d),false)),/total|tax|Labour|Before tax/i)
})
test('truncated, oversized, forged quantities and unsupported inputs cannot open a partial design',async()=>{
 const url=await link(roomSnapshot(sample()))
 const hash=new URL(url).hash
 for(const data of ['',hash.slice(0,-4),'#v2.'+hash.slice(4),'#v1.'+'z'.repeat(15000),
  '#v1.'+gzipSync('a'.repeat(33000)).toString('base64url')])await assert.rejects(readLink(data))
 const s=ductSnapshot(launchDuct('?site=shop'))
 s.quote!.total++
 await assert.rejects(link(s))
 assert.throws(()=>readDuct({values:{task:'Site drawing',legCount:1000000}}))
 assert.throws(()=>readDuct({values:{task:'By length',marginPct:90}}))
 await assert.rejects(readRoom([[],Array(33).fill([])]))
})
test('a room imported into Duct Planner publishes bounds without source identifiers or room metadata',async()=>{
 const doc=launchDuct('?site=shop')
 doc.room={format:'km.space',version:1,units:'m',id:'private-house',revision:83764,
  plan:{width:Number(doc.values.width),depth:Number(doc.values.depth),height:Number(doc.values.height),shape:'Rectangle',cutWidth:1,cutDepth:1},
  obstacles:[{id:'private-counter',min:[.2,0,.2],max:[.5,.4,.5]}]}
 Object.assign(doc.room.plan,{notes:'secret address'})
 const url=await link(ductSnapshot(doc),false)
 assert.doesNotMatch(raw(url),/private|secret|83764/)
 const restored=readDuct((await readLink(new URL(url).hash)).geometry)
 assert.deepEqual(restored.room?.obstacles,[{...doc.room.obstacles[0],id:'o0'}])
})
