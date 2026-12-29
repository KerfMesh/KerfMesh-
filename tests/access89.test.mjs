import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync,readdirSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import worker from '../site/worker.mjs'
import {requestSave} from '../src/sdk/studio.ts'
const origin='https://planner.test'
const auth={'oai-authenticated-user-id':'test-37','oai-authenticated-user-email':'test@example.org'}
function fixture(){
 const db=new DatabaseSync(':memory:')
 for(const name of readdirSync('site/drizzle').sort())db.exec(readFileSync('site/drizzle/'+name,'utf8'))
 const DB={prepare(sql){
  const stmt=db.prepare(sql)
  return {first:()=>stmt.get(),run:()=>stmt.run(),bind:(...args)=>({first:()=>stmt.get(...args),run:()=>stmt.run(...args)})}
 }}
 const call=(path,method='GET',headers={})=>worker.fetch(new Request(origin+path,{method,headers}),{DB,KERFMESH_OWNER_EMAIL:'test@example.org'})
 const post=(path,headers={})=>call(path,'POST',{origin,'X-KerfMesh':'1',...headers})
 return {db,call,post}
}
test('simultaneous anonymous and signed-in page loads count once each, independently of membership',async()=>{
 const {db,call,post}=fixture()
 const results=await Promise.all(Array.from({length:32},(_,i)=>post('/api/visit',i%2?auth:{})))
 assert.ok(results.every(r=>r.ok))
 assert.equal((await call('/api/visit')).status,405)
 assert.equal((await post('/api/visit',{origin:'https://other.test'})).status,403)
 assert.equal((await call('/api/visit','POST',{origin})).status,400)
 assert.equal((await call('/api/session')).status,200)
 for(const path of ['/robots.txt','/assets/app.js','/account','/privacy','/'])await call(path)
 assert.deepEqual({...db.prepare('select * from daily_visits').get()},{day_ist:new Date(Date.now()+330*60000).toISOString().slice(0,10),hits:32})
 assert.equal(db.prepare('select * from members').get(),undefined)
})
test('protected join is explicit, same-origin, idempotent and only returns the current membership',async()=>{
 const {db,call,post}=fixture()
 const account=await call('/account')
 assert.equal(account.status,503)
 assert.doesNotMatch(await account.text(),/chatgpt/i)
 assert.match(account.headers.get('cache-control'),/no-store/)
 assert.equal((await post('/api/join')).status,303)
 assert.equal((await post('/api/join',{...auth,origin:'https://unrelated.test'})).status,403)
 assert.equal((await call('/api/join','GET',auth)).status,405)
 const session=h=>call('/api/session','GET',h).then(r=>r.json())
 assert.deepEqual(await session(auth),{member:false,provider:'ChatGPT',owner:true})
 assert.match(await (await call('/account','GET',auth)).text(),/Create KerfMesh account/)
 for(let i=0;i<2;i++)assert.equal((await post('/api/join',auth)).status,303)
 assert.deepEqual(await session(auth),{member:true,provider:'ChatGPT',owner:true})
 assert.deepEqual(await session({...auth,'oai-authenticated-user-email':'different@example.org'}),{member:false,provider:null,owner:false})
 assert.deepEqual(await session({}),{member:false,provider:null,owner:false})
 const rows=db.prepare('select * from members').all()
 assert.equal(rows.length,1)
 assert.deepEqual(Object.keys(rows[0]),['site_user_id','joined_at'])
 assert.doesNotMatch(await (await call('/account','GET',auth)).text(),/test@example|test-37/)
})
test('failure of storage degrades gracefully and signup is optional on local hosts',async()=>{
 const response=await worker.fetch(new Request(origin+'/api/visit',{method:'POST',headers:{origin,'X-KerfMesh':'1'}}),{})
 assert.equal(response.status,503)
 let saved=0,proceed
 requestSave(undefined,()=>saved++)
 requestSave({requestSave:f=>{proceed=f}},()=>saved++)
 assert.equal(saved,1)
 proceed()
 assert.equal(saved,2)
})
test('metadata uses one canonical URL, one sitemap and accurate structured data',()=>{
 const head=readFileSync('site/metadata.html','utf8')
 const template=readFileSync('index.html','utf8')
 const html=template.replace(/<title>[\s\S]*?<\/title>/,()=>head)
 const explicitHead=html.match(/<head>([\s\S]*?)<\/head>\s*<body\b/)
 assert.ok(explicitHead,'Google verification requires an explicit HTML head before the body')
 assert.ok(explicitHead[1].includes(head))
 const data=JSON.parse(head.match(/ld\+json">([^<]+)</)[1])
 assert.ok(head.includes('rel="canonical" href="'+data.url+'"'))
 assert.ok(readFileSync('public/sitemap.xml','utf8').includes('<loc>'+data.url+'</loc>'))
 assert.ok(readFileSync('public/robots.txt','utf8').includes(data.url+'sitemap.xml'))
 assert.match(head,/name="description"/)
 assert.match(head,/<meta name="google-site-verification" content="[A-Za-z0-9_-]+"/)
 assert.equal(data['@type'],'WebApplication')
})
