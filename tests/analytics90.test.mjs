import assert from 'node:assert/strict'
import test from 'node:test'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {report} from '../site/analytics.mjs'
import worker from '../site/worker.mjs'
import {googlePreference} from '../site/settings.mjs'
import {Inputs} from '../src/sdk/studio.ts'
const origin='https://test.invalid'
const owner={'oai-authenticated-user-email':'admin@example.org','oai-authenticated-user-id':'site-owner'}
const user={...owner,'oai-authenticated-user-email':'reader@example.org','oai-authenticated-user-id':'reader'}
const client='123456789-exampleclient.apps.googleusercontent.com'
function fixture(){
 const sql=new DatabaseSync(':memory:')
 for(const f of readdirSync('site/drizzle').sort())sql.exec(readFileSync('site/drizzle/'+f,'utf8'))
 const DB={prepare(q){
  const stmt=sql.prepare(q)
  const bind=(...args)=>({bind,first:()=>stmt.get(...args),run:()=>stmt.run(...args),all:()=>({results:stmt.all(...args)})})
  return bind()
 },batch:statements=>statements.map(s=>s.all())}
 const env={DB,KERFMESH_OWNER_EMAIL:'ADMIN@example.org'}
 const call=(path,headers={},method='GET',body)=>worker.fetch(new Request(origin+path,{method,headers,body}),env)
 const post=(path,h={},body)=>call(path,{origin,'X-KerfMesh':'1',...h},'POST',body)
 return {sql,call,post,env}
}
test('dashboard access is denied before database reads and fails closed without owner configuration',async()=>{
 const {call,env}=fixture()
 env.DB=undefined
 for(const [identity,status] of [[{},401],[user,403],[{cookie:'__Host-km-google=unused'},401],[{'oai-authenticated-user-email':'admin@example.org'},401]]){
  const r=await call('/analytics?owner=1',identity)
  assert.equal(r.status,status)
  assert.doesNotMatch(await r.text(),/Daily hits|Registered users/)
  assert.match(r.headers.get('Cache-Control'),/no-store/)
 }
 delete env.KERFMESH_OWNER_EMAIL
 assert.equal((await call('/analytics',owner)).status,403)
})
test('owner receives only aggregates. Daily totals, conversion, local midnight and app order reconcile',async()=>{
 const {sql,env,call}=fixture()
 sql.exec(`INSERT INTO daily_visits VALUES('2026-12-23',10),('2026-12-24',15),('2026-12-13',50);
 INSERT INTO members VALUES('prior','2026-12-01 12:00:00'),('new1','2026-12-23 18:29:59'),('new2','2026-12-23 18:30:00');
 INSERT INTO application_opens VALUES('2026-12-23','kerfmesh.viewer',2),('2026-12-23','kerfmesh.interior',1),('2026-12-24','kerfmesh.interior',4);`)
 const data=await report(env.DB,'7',Date.parse('2026-12-24T03:30:00Z'))
 assert.deepEqual([data.days.length,data.users,data.hits,data.joins,data.opens],[7,3,25,2,7])
 assert.deepEqual(data.days.map(d=>d.joins),[0,0,0,0,0,1,1])
 assert.deepEqual(data.ranked,[['Interior Designer',5],['Viewer',2]])
 assert.equal((await report(env.DB,'90')).days.length,90)
 assert.equal((await report(env.DB,'bad')).days.length,30)
 const r=await call('/analytics?days=7',owner)
 assert.equal(r.status,200)
 assert.match(r.headers.get('Cache-Control'),/no-store/)
 const text=await r.text()
 assert.match(text,/Registered users<\/p><strong>3</)
 assert.doesNotMatch(text,/admin@example|new1|new2|site-owner/)
})
test('only valid opens count. Hits remain independent and guest responses do not expose analytics',async()=>{
 const {post,call}=fixture()
 const open=app=>post('/api/open-app',{'X-KerfMesh-App':app})
 for(const key of ['kerfmesh.viewer','kerfmesh.interior','kerfmesh.viewer'])assert.ok((await open(key)).ok)
 for(const key of ['constructor','kerfmesh.interior.instance7','other'])assert.equal((await open(key)).status,400)
 assert.equal((await post('/api/open-app',{origin:'https://other.test','X-KerfMesh-App':'kerfmesh.home'})).status,403)
 await post('/api/visit')
 await post('/api/visit')
 await post('/api/join',owner)
 await post('/api/join',owner)
 const html=await (await call('/analytics?days=7',owner)).text()
 assert.match(html,/50.00%/)
 assert.match(html,/3 opens/)
 assert.match(html,/Viewer<\/span><b>2/)
 assert.match(await (await call('/account',owner)).text(),/Owner analytics/)
 assert.doesNotMatch(await (await call('/account',user)).text(),/Owner analytics/)
})
test('the public Google client setting is validated and writable only by the site owner',async()=>{
 const {post,call}=fixture()
 const setup=(id,h)=>post('/analytics/google',{'Content-Type':'application/x-www-form-urlencoded',...h},new URLSearchParams({'google.clientId':id}).toString())
 const input=new Inputs('owner.auth',googlePreference(),()=>true)
 input.apply(input.propose({'google.clientId':client}))
 assert.equal(input.read('google.clientId'),client)
 assert.throws(()=>input.apply(input.propose({'google.clientId':'wrong'})))
 assert.equal((await setup(client,user)).status,403)
 assert.equal((await setup(client,{...owner,origin:'https://other.invalid'})).status,403)
 assert.match((await setup('not-a-client',owner)).headers.get('location'),/invalid/)
 assert.equal((await call('/google')).status,503)
 assert.match((await setup(client,owner)).headers.get('location'),/saved/)
 assert.match(await (await call('/account')).text(),/Sign in to KerfMesh/)
 const page=await call('/google')
 assert.match(page.headers.get('Set-Cookie'),/HttpOnly/)
 assert.match(await page.text(),/accounts.google.com\/gsi\/client/)
 assert.equal((await post('/api/google')).status,401)
})
test('a verified Google sign-in works without ChatGPT, has an independent membership and no owner privileges',async t=>{
 const {env,call,post}=fixture()
 env.GOOGLE_CLIENT_ID=client
 const login=await call('/account',user)
 const challenge=login.headers.get('Set-Cookie').split(';')[0]
 const nonce=challenge.split('=')[1]
 const alg={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'}
 const key=await crypto.subtle.generateKey({...alg,modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['sign','verify'])
 const jwk=await crypto.subtle.exportKey('jwk',key.publicKey)
 t.mock.method(globalThis,'fetch',async url=>{
  assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs')
  return Response.json({keys:[{...jwk,kid:'example',use:'sig'}]})
 })
 const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url')
 const now=Math.floor(Date.now()/1000)
 async function loginWith(values){
  const claims={aud:client,iss:'https://accounts.google.com',iat:now,exp:now+3600,sub:'123',nonce,email:'admin@example.org',...values}
  const data=encode({alg:'RS256',kid:'example'})+'.'+encode(claims)
  const signature=Buffer.from(await crypto.subtle.sign(alg,key.privateKey,new TextEncoder().encode(data))).toString('base64url')
  return post('/api/google',{'Content-Type':'application/json',cookie:challenge},JSON.stringify({credential:data+'.'+signature}))
 }
 for(const invalid of [{aud:'wrong'},{exp:now-1},{nonce:'other'},{iss:'other'}])assert.equal((await loginWith(invalid)).status,401)
 const r=await loginWith({name:'Google Tester',email_verified:true})
 const record=env.DB.prepare("SELECT display_name,email,login_count FROM user_profiles WHERE site_user_id LIKE 'gis:%'").first()
 assert.deepEqual({...record},{display_name:'Google Tester',email:'admin@example.org',login_count:1})
 assert.equal(r.status,200)
 const cookie=r.headers.getSetCookie().filter(c=>/^__Host-km-(google|login)=/.test(c)).map(c=>c.split(';')[0]).join('; ')
 assert.equal((await call('/analytics',{cookie})).status,401)
 assert.equal((await call('/analytics/users',{cookie})).status,401)
 for(const app of ['kerfmesh.motion','kerfmesh.interior','kerfmesh.duct']){
  const headers={...user,cookie,'X-KerfMesh-App':app}
  assert.equal((await post('/api/open-app',headers)).status,200)
  assert.equal((await (await post('/api/save-check',headers)).json()).provider,'Google')
  assert.equal((await (await call('/api/agent',headers)).json()).signedIn,true)
 }
 assert.match(await (await call('/analytics/users',owner)).text(),/Google Tester/)
 assert.equal((await post('/api/save-check',{cookie})).status,200)
 assert.match(await (await call('/account',{cookie})).text(),/Create KerfMesh account/)
 assert.deepEqual(await (await call('/api/session',{cookie})).json(),{member:false,provider:'Google',owner:false})
 assert.equal((await call('/google',{cookie})).headers.get('Location'),'/account')
 await post('/api/join',{cookie})
 assert.deepEqual(await (await call('/api/session',{cookie})).json(),{member:true,provider:'Google',owner:false})
 assert.deepEqual(await (await call('/api/session',owner)).json(),{member:false,provider:'ChatGPT',owner:true})
 assert.equal(env.DB.prepare("SELECT login_count FROM user_profiles WHERE site_user_id LIKE 'gis:%'").first().login_count,1)
 assert.match((await post('/api/google/logout',{cookie})).headers.get('Set-Cookie'),/Max-Age=0/)
})

test('profile controls follow verified sessions before and after registration',async()=>{
 const {call,post,env}=fixture()
 env.GOOGLE_CLIENT_ID=client
 for(const [headers,provider,isOwner] of [[{},null,false],[user,null,false],[owner,'ChatGPT',true]]){
  const r=await post('/api/visit',headers)
  assert.match(r.headers.get('Cache-Control'),/no-store/)
  assert.deepEqual(await r.json(),{member:false,provider,owner:isOwner})
  const account=await (await call('/account',headers)).text()
  assert.equal(account.includes('google.accounts.id.renderButton'),!provider)
  if(!provider)assert.doesNotMatch(account,/chatgpt/i)
  assert.equal(account.includes('Owner analytics'),isOwner)
  if(provider){
   assert.equal((await call('/google',headers)).headers.get('Location'),'/account')
   await post('/api/join',headers)
   assert.deepEqual(await (await call('/api/session',headers)).json(),{member:true,provider,owner:isOwner})
  }
 }
})

test('guest saves fail closed, count attempts independently and count date-stamped browsers once',async()=>{
 const {call,post,sql,env}=fixture()
 const path='/api/save-check'
 assert.equal((await call(path)).status,405)
 assert.equal((await post(path,{'X-KerfMesh':'0'})).status,400)
 assert.equal((await post(path,{origin:'https://other.invalid'})).status,403)
 const first=await post('/api/visit')
 const stamp=first.headers.get('Set-Cookie')
 assert.match(stamp,/^__Host-km-guest-day=\d{4}-\d{2}-\d{2}; Max-Age=\d+; Secure; HttpOnly; SameSite=Lax; Path=\/$/)
 const cookie=stamp.split(';')[0]
 assert.equal((await post('/api/visit',{cookie})).headers.get('Set-Cookie'),null)
 await post('/api/visit',{cookie:'__Host-km-guest-day=2000-01-01'})
 const signedCookies=(await post('/api/visit',owner)).headers.get('Set-Cookie')
 assert.doesNotMatch(signedCookies,/__Host-km-guest-day/)
 assert.match(signedCookies,/__Host-km-login=.*HttpOnly/)
 for(const credentials of [{cookie},{cookie:'__Host-km-google=invalid'}]){
  const denied=await post(path,credentials)
  assert.equal(denied.status,401)
  assert.equal((await denied.json()).provider,null)
 }
 const signed=await post(path,owner)
 assert.equal(signed.status,200)
 assert.deepEqual(await signed.json(),{member:false,provider:'ChatGPT',owner:true})
 assert.equal(sql.prepare('SELECT count(*) AS n FROM members').get().n,0)
 const data=await report(env.DB,'7')
 assert.deepEqual([data.hits,data.guestHits,data.days.at(-1).browsers,data.blocked],[4,3,2,2])
 const html=await (await call('/analytics',owner)).text()
 assert.match(html,/Guest browsers/)
 assert.match(html,/Blocked saves<\/p><strong>2</)
 assert.match(html,/No registrations in this period/)
 assert.doesNotMatch(html,/__Host-km-guest-day/)
})
test('owner registration details show only signup time in IST and provider',async()=>{
 const {call,sql}=fixture()
 sql.exec("INSERT INTO members(site_user_id) VALUES('gis:neverpublish'),('private-account')")
 const html=await (await call('/analytics',owner)).text()
 assert.match(html,/Recent registrations/)
 assert.match(html,/Signed up \(IST\)/)
 assert.match(html,/\d\d:\d\d:\d\d<\/td><td>Google</)
 assert.match(html,/\d\d:\d\d:\d\d<\/td><td>ChatGPT</)
 assert.doesNotMatch(html,/neverpublish|private-account/)
 assert.doesNotMatch(await (await call('/analytics',user)).text(),/Recent registrations/)
})

test('only the managed owner can use platform sign-in, including legacy members and cloud commands',async()=>{
 const {call,post,env,sql}=fixture()
 env.GOOGLE_CLIENT_ID=client
 sql.exec("INSERT INTO members(site_user_id) VALUES('reader')")
 assert.match(await (await call('/analytics')).text(),/signin-with-chatgpt\?return_to=%2Fanalytics/)
 for(const path of ['/account','/google']){
  const page=await call(path,user)
  const html=await page.text()
  assert.equal(page.status,200)
  assert.match(html,/Sign in to KerfMesh/)
  assert.match(html,/Motion Lab, Interior Designer and Duct Planner/)
  assert.doesNotMatch(html,/chatgpt|signout-with|another method/i)
  assert.match(html,/google.accounts.id.renderButton/)
  assert.match(page.headers.get('Set-Cookie'),/__Host-km-nonce=.*HttpOnly/)
  assert.equal(page.headers.get('Cross-Origin-Opener-Policy'),'same-origin-allow-popups')
 }
 for(const headers of [user,{...user,cookie:'__Host-km-google=invalid'}]){
  assert.deepEqual(await (await call('/api/session',headers)).json(),{member:false,provider:null,owner:false})
  assert.equal((await post('/api/save-check',headers)).status,401)
  assert.equal((await post('/api/agent',headers)).status,401)
  assert.equal((await (await call('/api/agent',headers)).json()).signedIn,false)
  for(const app of ['kerfmesh.motion','kerfmesh.interior','kerfmesh.duct']){
   for(const path of ['/api/open-app','/api/presence'])assert.ok((await post(path,{...headers,'X-KerfMesh-App':app})).ok)
  }
 }
 await post('/api/join',{...user,'oai-authenticated-user-id':'other'})
 assert.equal(sql.prepare('SELECT count(*) AS n FROM members').get().n,1)
 assert.equal(sql.prepare('SELECT count(*) AS n FROM user_profiles').get().n,0)
 assert.equal((await (await call('/api/agent',owner)).json()).signedIn,true)
 delete env.KERFMESH_OWNER_EMAIL
 assert.equal((await post('/api/save-check',owner)).status,401)
 assert.equal((await post('/api/agent',owner)).status,401)
})

test('search conversions use allowlisted anonymous counters, separate from page loads, users and application activity',async()=>{
 const {sql,post,call,env}=fixture()
 const path='/api/acquisition'
 const event={'X-KerfMesh-Page':'kitchen-exhaust-airflow-calculator','X-KerfMesh-Source':'google'}
 const app={'X-KerfMesh-App':'kerfmesh.duct'}
 assert.equal((await call(path,event)).status,403)
 assert.equal((await call(path,{...event,origin},'POST')).status,403)
 assert.equal((await post(path,{...event,origin:'https://other.test'})).status,403)
 for(const extra of [{'X-KerfMesh-Source':'https://google.com?q=private'},{'X-KerfMesh-Page':'/index.html?amount=100'},
  {'X-KerfMesh-Page':'constructor'},{'X-KerfMesh-App':'kerfmesh.duct.instance1'}])
  assert.equal((await post(path,{...event,...extra})).status,400)
 assert.equal((await post(path,event,'private')).status,400)
 for(const extra of [{},user,app,{'X-KerfMesh-Source':'direct'},{...app,'X-KerfMesh-Source':'direct'}]){
  const r=await post(path,{...event,...extra})
  assert.equal(r.status,200)
  assert.equal(r.headers.get('Set-Cookie'),null)
  assert.deepEqual(await r.json(),{})
 }
 sql.exec("INSERT INTO acquisition VALUES('2000-01-01','google','home','',95)")
 const reportData=await report(env.DB,'7')
 const {visits,opens,pages,destinations,sources}=reportData.acquisition
 assert.deepEqual([visits,opens,reportData.hits,reportData.opens,reportData.users],[2,1,0,0,0])
 assert.deepEqual(pages,[['Kitchen exhaust airflow',{visits:2,opens:1}]])
 assert.deepEqual(destinations,[['Duct Planner',1]])
 assert.equal(sources.length,2)
 assert.equal((await call('/analytics',user)).status,403)
 const html=await (await call('/analytics',owner)).text()
 assert.match(html,/Search to app · 50.00%/)
 assert.match(html,/Duct Planner 1/)
 assert.doesNotMatch(html,/reader@example|q=private|site-owner/)
 assert.match(await (await call('/privacy')).text(),/30 minutes/)
})
test('legacy analytics stay available while the acquisition migration is pending',async()=>{
 const {sql,call,post}=fixture()
 sql.exec('DROP TABLE acquisition')
 assert.equal((await post('/api/acquisition',{'X-KerfMesh-Page':'home','X-KerfMesh-Source':'direct'})).status,503)
 const response=await call('/analytics',owner)
 assert.ok(response.ok)
 assert.match(await response.text(),/Conversion data unavailable/)
})
test('empty POST streams from a hosting proxy still count and nonempty streams are ignored',async()=>{
 const {env,sql}=fixture()
 const headers={origin,'X-KerfMesh':'1','X-KerfMesh-Source':'direct','X-KerfMesh-Page':'home'}
 const send=body=>worker.fetch(new Request(origin+'/api/acquisition',{headers,method:'POST',body,duplex:'half'}),env)
 assert.equal((await send(new ReadableStream({start(c){c.close()}}))).status,200)
 assert.equal((await send(new Uint8Array(0))).status,200)
 assert.equal((await send(new Uint8Array([1]))).status,400)
 assert.equal(sql.prepare("SELECT hits FROM acquisition").get().hits,2)
})
