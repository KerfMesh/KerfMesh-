import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import test from 'node:test'
import {landingPages} from '../site/acquisition.mjs'
import {workspaceKeys} from '../src/workspace/startup.ts'

const code=readFileSync('site/acquisition.js','utf8')
const base='https://kerfmesh.com'
const duct='?app=kerfmesh.duct&feature=blower'
const google='https://www.google.co.in/search?q=private'
const kitchen='kitchen-exhaust-airflow-calculator'
function tab(){
 let now=Date.parse('2027-01-01T18:29:00Z')
 const events=[],store=new Map()
 function load(page,referrer='',search='',type='navigate',prerendering=false,blocked=false){
  const listeners=new Map()
  const window={addEventListener(name,fn,{once}){
   assert.ok(once)
   listeners.set(name,fn)
  }}
  const sessionStorage={
   getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)
  }
  runInNewContext(code,{URL,URLSearchParams,window,location:new URL(base+'/'+search),Date:{now:()=>now},
   performance:{getEntriesByType:()=>[{type}]},
   document:{...window,referrer,prerendering,currentScript:{dataset:{kmAcquisition:page}}},
   get sessionStorage(){if(blocked)throw Error('Disabled');return sessionStorage},
   fetch:(path,init)=>{
    assert.equal(path,'/api/acquisition')
    assert.equal(init.credentials,'omit')
    assert.equal(init.referrerPolicy,'origin')
    assert.equal(init.body,undefined)
    events.push({...init.headers})
    return Promise.resolve({ok:true})
   }
  })
  function fire(name,detail){
   listeners.get(name)?.({detail})
   listeners.delete(name)
  }
  return {show:()=>fire('prerenderingchange'),launch:(app='kerfmesh.duct')=>fire('km-app-open',app)}
 }
 return {load,events,store,tick:n=>now+=n}
}
test('every public route has a fixed page label and every direct workspace key bypasses entry counting',()=>{
 const pages=[...readFileSync('public/sitemap.xml','utf8').matchAll(/<loc>(.*?)<\/loc>/g)]
 assert.deepEqual(new Set(pages.map(m=>new URL(m[1]).pathname.split('/')[1]||'home')),new Set(landingPages.keys()))
 const t=tab()
 for(const key of workspaceKeys)t.load('home',google,'?'+key+'=value').launch()
 assert.deepEqual(t.events,[])
})
test('prerenders, internal navigation, reload and switches leave one anonymous landing and one first open',()=>{
 const t=tab()
 const landing=t.load(kitchen,google,'?campaign=private','navigate',true)
 assert.equal(t.events.length,0)
 landing.show()
 t.load(kitchen,google,'','reload')
 t.load(kitchen,google,'','back_forward')
 t.load('blower-selection-calculator',base+'/'+kitchen+'/')
 t.tick(120000)
 const app=t.load('home',base+'/blower-selection-calculator/#flow=1999',duct)
 assert.equal(t.events.length,1)
 assert.doesNotMatch(JSON.stringify([...t.store]),/private|google\.co\.in|flow=/)
 app.launch()
 app.launch('kerfmesh.motion')
 t.load('home',base,duct,'reload').launch()
 const entry={'X-KerfMesh':'1','X-KerfMesh-Page':kitchen,'X-KerfMesh-Source':'google'}
 assert.deepEqual(t.events,[entry,{...entry,'X-KerfMesh-App':'kerfmesh.duct','X-KerfMesh-Prior':'1'}])
 assert.equal(t.store.size,0)
})
test('other referrers, spoofed search names, new external visits and absent storage',()=>{
 for(const [ref,source] of [['','direct'],['https://www.bing.com','bing'],['https://duckduckgo.com','other-search'],
  ['https://google.com.example.org/search','referral'],['https://example.net','referral']]){
  const t=tab()
  t.load(kitchen,google)
  t.load('home',ref)
  t.load('home',base,duct).launch()
  assert.equal(t.events.length,3)
  assert.equal(t.events.at(-1)['X-KerfMesh-Source'],source)
  assert.equal(t.events.at(-1)['X-KerfMesh-Page'],'home')
 }
 const t=tab()
 t.load(kitchen,google,'','navigate',false,true)
 t.load('home',base,duct,'navigate',false,true).launch()
 assert.equal(t.events.length,1)
})
test('expiry, offline usage and a direct external app visit cannot claim an old entry',()=>{
 for(const reason of ['expired','external','offline']){
  const t=tab()
  t.load(kitchen,google)
  if(reason==='expired')t.tick(1800001)
  t.load('home',reason==='external'?'https://example.org/':base,duct+(reason==='offline'?'&offline=1':'')).launch()
  assert.equal(t.events.length,1)
 }
})
