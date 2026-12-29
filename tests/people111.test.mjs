import {googleClient,googleId,googleKeys,googleCookie} from './google-session.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import worker from '../site/worker.mjs'
import {peopleReport} from '../site/people.mjs'

const host='https://test.invalid'
const identity=(id,email,name)=>({'oai-authenticated-user-id':id,'oai-authenticated-user-email':email,
 'oai-authenticated-user-full-name':encodeURIComponent(name),'oai-authenticated-user-full-name-encoding':'percent-encoded-utf-8'})
const owner=identity('private-boss','boss@example.org','Site Manager')
const former=identity('private-subject','someone@example.org','سمير <Test> & Co.')
const person={cookie:googleCookie('private-subject','someone@example.org','سمير <Test> & Co.')}
const root='/analytics/users'
function fixture(){
 const db=new DatabaseSync(':memory:')
 for(const file of readdirSync('site/drizzle').sort())db.exec(readFileSync('site/drizzle/'+file,'utf8'))
 const DB={prepare(query){
  const statement=db.prepare(query)
  const bind=(...args)=>({bind,first:()=>statement.get(...args),run:()=>statement.run(...args),all:()=>({results:statement.all(...args)})})
  return bind()
 },batch:statements=>statements.map(s=>s.all())}
 const env={DB,GOOGLE_CLIENT_ID:googleClient,KERFMESH_OWNER_EMAIL:'boss@example.org'}
 const call=(path,headers={},method='GET',body)=>worker.fetch(new Request(host+path,{headers,method,body}),env)
 const post=(path,headers={},body)=>call(path,{origin:host,'X-KerfMesh':'1',...headers},'POST',body)
 const app=(key,user,open=true)=>post(open?'/api/open-app':'/api/presence',{...user,'X-KerfMesh-App':key})
 const manage=(id,action,h=owner)=>post(root+'/manage',{'Content-Type':'application/x-www-form-urlencoded',...h},new URLSearchParams({person:id,action}))
 const users=async(filter='all')=>(await peopleReport(DB,'private-boss',filter,1,25)).users
 return {db,env,call,post,app,manage,users}
}
test('private directory, export and account commands require an owner, including before any DB read',async t=>{
 googleKeys(t)
 const {call,manage,env}=fixture()
 env.DB=undefined
 for(const path of [root,root+'.xlsx']){
  for(const [headers,status] of [[{},401],[former,403],[{'oai-authenticated-user-email':'boss@example.org'},401]]){
   const r=await call(path,headers)
   assert.equal(r.status,status)
   assert.match(r.headers.get('cache-control'),/no-store/)
   assert.doesNotMatch(await r.text(),/someone@example|Export Excel/)
  }
 }
 assert.equal((await manage(1,'block',former)).status,403)
 assert.equal((await manage(1,'paid',{...owner,origin:'https://elsewhere.invalid'})).status,403)
 assert.equal((await call(root+'/manage',owner)).status,405)
 delete env.KERFMESH_OWNER_EMAIL
 assert.equal((await call(root,owner)).status,403)
})
test('sign-ins, membership and app activity stay separate with escaped owner-only records',async t=>{
 googleKeys(t)
 const {db,post,call,app,users}=fixture()
 await app('kerfmesh.duct',{})
 assert.equal((await users()).length,0)
 const first=await post('/api/visit',person)
 const cookie=first.headers.get('Set-Cookie').split(';')[0]
 assert.doesNotMatch(cookie,/someone|private-subject|example/)
 const logged={cookie:person.cookie+'; '+cookie}
 const session=await call('/api/session',logged)
 assert.deepEqual(await session.json(),{member:false,owner:false,provider:'Google'})
 await post('/api/visit',logged)
 await post('/api/save-check',logged)
 await call('/account',logged)
 assert.equal((await app('unknown',logged)).status,400)
 await app('kerfmesh.duct',logged)
 await app('kerfmesh.duct',logged)
 await app('kerfmesh.interior',logged)
 await app('kerfmesh.interior',logged,false)
 const [u]=await users('recent')
 assert.equal(u.display_name,'سمير <Test> & Co.')
 assert.equal(u.login_count,1)
 assert.equal(u.history.length,1)
 assert.equal(u.joined,null)
 assert.equal(u.last,'Interior Designer')
 assert.deepEqual(u.apps.map(a=>[a.name,a.count]),[['Duct Planner',2],['Interior Designer',1]])
 assert.equal(db.prepare('SELECT sum(opens) AS total FROM application_opens').get().total,4)
 await post('/api/join',logged)
 assert.ok((await users('joined'))[0].joined)
 const html=await (await call(root,owner)).text()
 assert.match(html,/سمير &lt;Test&gt; &amp; Co\./)
 assert.match(html,/someone@example.org/)
 assert.doesNotMatch(html,/private-subject|private-boss|<Test>/)
 assert.doesNotMatch(await (await call('/analytics',owner)).text(),/someone@example/)
 assert.match((await call('/account',{cookie})).headers.get('Set-Cookie'),/Max-Age=0/)
 await call('/account',person)
 assert.equal((await users('recent'))[0].login_count,2)
 db.exec("UPDATE user_profiles SET app_seen=datetime('now','-3 minutes')")
 assert.equal((await users('recent')).length,0)
})
test('legacy membership preserves registration, empty values, per-account billing labels and access restrictions',async t=>{
 googleKeys(t)
 const {db,call,post,manage,users}=fixture()
 db.prepare("INSERT INTO members VALUES(?,'2026-09-02 18:40:00')").run(googleId('private-subject'))
 const [legacy]=await users()
 assert.equal(legacy.joined,'2026-09-03 00:10:00')
 assert.equal(legacy.email,null)
 assert.equal(legacy.login,null)
 const first=await call('/account',person)
 const logged={cookie:person.cookie+'; '+first.headers.get('Set-Cookie').split(';')[0]}
 const id=legacy.person
 assert.equal((await manage(id,'paid')).status,303)
 assert.equal((await users('paid'))[0].email,'someone@example.org')
 assert.equal((await manage(id,'owner')).status,400)
 assert.equal((await manage(id,'block')).status,303)
 assert.equal((await users('blocked')).length,1)
 assert.equal((await call('/account',logged)).status,403)
 const r=await post('/api/save-check',logged)
 assert.equal(r.status,403)
 assert.equal((await r.json()).blocked,true)
 await manage(id,'unblock')
 await manage(id,'free')
 assert.equal((await post('/api/save-check',logged)).status,200)
 assert.equal((await users('paid')).length,0)
 await call('/account',owner)
 const self=(await users()).find(u=>u.self)
 assert.equal((await manage(self.person,'block')).status,400)
 assert.equal((await manage(self.person,'paid')).status,400)
})
test('blocked nonmembers cannot join and guest app activity remains aggregate',async t=>{
 googleKeys(t)
 const {db,app,post,manage,users}=fixture()
 await post('/api/visit',person)
 const [u]=await users()
 await manage(u.person,'block')
 await post('/api/join',person)
 await app('kerfmesh.duct',person)
 assert.equal(db.prepare('SELECT count(*) AS n FROM members').get().n,0)
 assert.equal((await users())[0].apps.length,0)
})
test('login list is bounded, filters and pagination are validated, Excel uses literal cells',async t=>{
 googleKeys(t)
 const {call,post,db,env}=fixture()
 const input={cookie:googleCookie('private-subject','a@example.org','=SUM(2,3)')}
 for(let i=0;i<23;i++)await post('/api/visit',input)
 assert.equal(db.prepare('SELECT count(*) AS n FROM user_logins').get().n,20)
 for(let i=0;i<27;i++)db.prepare('INSERT INTO members(site_user_id) VALUES (?)').run('prior-'+i)
 const report=await peopleReport(env.DB,'private-boss','all',2,25)
 assert.equal(report.users.length,3)
 assert.equal(report.pages,2)
 const page=await call(root+'?show=constructor&page=-5',owner)
 assert.equal(page.status,200)
 assert.match(await page.text(),/Page 1 of 2/)
 const x=await call(root+'.xlsx',owner)
 assert.match(x.headers.get('Content-Disposition'),/attachment.*xlsx/)
 assert.match(x.headers.get('Cache-Control'),/no-store/)
 const data=Buffer.from(await x.arrayBuffer())
 assert.equal(data.readUInt32LE(0),0x04034b50)
 assert.match(data.toString(),/xml:space="preserve">=SUM\(2,3\)<\/t>/)
 assert.doesNotMatch(data.toString(),/private-subject|<f>/)
})
