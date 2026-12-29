import {googleClient,googleId,googleKeys,googleCookie} from './google-session.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readdirSync,readFileSync} from 'node:fs'
import worker from '../site/worker.mjs'
const origin='https://test.invalid'
function setup(t){
 googleKeys(t)
 const sql=new DatabaseSync(':memory:')
 for(const file of readdirSync('site/drizzle').sort())sql.exec(readFileSync('site/drizzle/'+file,'utf8'))
 const DB={prepare(query){
  const q=sql.prepare(query)
  return {bind:(...args)=>({run:()=>q.run(...args),first:()=>q.get(...args)})}
 }}
 const calls=[]
 const env={DB,GOOGLE_CLIENT_ID:googleClient,AI:{async run(model,args){calls.push({model,args});return {response:'diameter 400 mm'}}}}
 const ask=(user,values={},extra={},method='POST')=>worker.fetch(new Request(origin+'/api/agent',{method,
  headers:{origin,'content-type':'application/json','X-KerfMesh':'1',...user?{cookie:googleCookie(user,'private@example.org')}:{},...extra},
  body:method==='GET'?undefined:JSON.stringify({app:'kerfmesh.duct',prompt:'Set pipe diameter to 400 mm',provider:'Cloudflare',...values})}),env)
 return {ask,calls,env,sql}
}
test('hosted gate denies guests, blocked accounts, bad origin, invalid requests and disabled providers',async t=>{
 const {ask,env,calls,sql}=setup(t)
 assert.equal((await ask('')).status,401)
 assert.equal((await ask('a',{}, {origin:'https://example.org'})).status,403)
 assert.equal((await ask('a',{prompt:'a'.repeat(201)})).status,400)
 assert.equal((await ask('a',{app:'__proto__'})).status,400)
 assert.equal((await ask('a',{provider:'OpenAI'})).status,503)
 sql.prepare("INSERT INTO user_profiles(site_user_id,blocked) VALUES(?,1)").run(googleId('blocked'))
 assert.equal((await ask('blocked')).status,403)
 delete env.AI
 assert.deepEqual((await (await ask('a',{},{},'GET')).json()).providers,[])
 assert.equal((await ask('a')).status,503)
 assert.equal(calls.length,0)
})
test('ten requests shared by both apps, no project or identity sent to provider, atomic global cutoff',async t=>{
 const {ask,calls,sql}=setup(t)
 const res=await ask('a',{doc:'SENSITIVE'})
 assert.equal((await res.json()).command,'diameter 400 mm')
 assert.doesNotMatch(JSON.stringify(calls),/SENSITIVE|private@example/)
 assert.equal((await (await ask('a',{},{},'GET')).json()).remaining,9)
 const attempts=await Promise.all(Array.from({length:11},()=>ask('a',{app:'kerfmesh.interior'})))
 assert.equal(attempts.filter(r=>r.status===429).length,2)
 for(let i=0;i<14;i++)for(let n=0;n<10;n++)assert.equal((await ask('other'+i)).status,200)
 assert.equal((await ask('last')).status,429)
 assert.equal(calls.length,150)
 assert.doesNotMatch(JSON.stringify(sql.prepare('SELECT * FROM agent_usage').all()),/other|diameter|example/)
})
test('failed provider calls count and cannot cause automatic paid fallback',async t=>{
 const {ask,env}=setup(t)
 env.AI.run=async()=>{throw Error('private token')}
 const r=await ask('a')
 assert.equal(r.status,503);assert.doesNotMatch(await r.text(),/private token/)
 assert.equal((await (await ask('a',{},{},'GET')).json()).remaining,9)
})
test('REST transport and explicitly enabled OpenAI use fixed hosts and separate credentials',async t=>{
 const {ask,env}=setup(t)
 delete env.AI
 env.CLOUDFLARE_ACCOUNT_ID='a'.repeat(32)
 env.CLOUDFLARE_AI_TOKEN='test-cf'
 env.OPENAI_API_KEY='test-opt'
 env.KERFMESH_OPENAI_MODEL='fixture'
 const sent=[]
 const keys=globalThis.fetch
 t.mock.method(globalThis,'fetch',async (url,init)=>{
  if(url==='https://www.googleapis.com/oauth2/v3/certs')return keys(url,init)
  sent.push([new URL(url).hostname,init.headers.Authorization,init.redirect])
  if(url.startsWith('https://api.cloudflare.com/'))return Response.json({result:{response:'hood height 500 mm'}})
  return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'diameter 450 mm'}]}]})
 })
 assert.equal((await (await ask('a')).json()).command,'hood height 500 mm')
 assert.equal((await (await ask('a',{provider:'OpenAI'})).json()).command,'diameter 450 mm')
 assert.deepEqual(sent,[['api.cloudflare.com','Bearer test-cf','error'],['api.openai.com','Bearer test-opt','error']])
})
test('Motion Lab uses the same gated provider with its own command vocabulary',async t=>{
 const {ask,calls}=setup(t)
 const request={app:'kerfmesh.motion',prompt:'turn gravity off'}
 assert.equal((await ask('',request)).status,401)
 assert.equal((await ask('motion-user',request)).status,200)
 assert.match(JSON.stringify(calls),/Motion Lab/)
})
