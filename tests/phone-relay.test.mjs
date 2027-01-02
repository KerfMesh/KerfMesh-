import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readdirSync,readFileSync} from 'node:fs'
import worker from '../site/worker.mjs'
import {googleClient,googleKeys,googleCookie} from './google-session.mjs'
import {seal} from '../src/workspace/phone-agent.ts'

const origin='https://example.org'
const owner={'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.org'}
const token='a'.repeat(43)
const base64=b=>Buffer.from(b).toString('base64')
const utf8=s=>new TextEncoder().encode(s)
function setup(t){
 googleKeys(t)
 const sql=new DatabaseSync(':memory:')
 t.after(()=>sql.close())
 for(const f of readdirSync('site/drizzle').sort())sql.exec(readFileSync('site/drizzle/'+f,'utf8'))
 const DB={prepare(query){
  const q=sql.prepare(query)
  return {bind:(...args)=>({run:()=>q.run(...args),first:()=>q.get(...args)})}
 }}
 const env={DB,GOOGLE_CLIENT_ID:googleClient,KERFMESH_OWNER_EMAIL:owner['oai-authenticated-user-email']}
 const post=(path,headers,body)=>worker.fetch(new Request(origin+path,{method:body?'POST':'GET',
  headers:{origin,'content-type':'application/json','X-KerfMesh':'1',...headers},body:body?JSON.stringify(body):undefined}),env)
 const user=(body,id='a')=>post(body?'/api/agent/phone':'/api/agent',id?{cookie:googleCookie(id,'user@example.org')}:{},body)
 const phone=(body,key=token)=>post('/api/phone',{'X-KerfMesh-Phone':key},body)
 const admin=action=>post('/analytics/phone/'+action,owner,{})
 const row=()=>sql.prepare('SELECT * FROM phone_agent').get()
 return {sql,phone,user,admin,post,row}
}
async function connect(t){
 const api=setup(t),{phone,admin,row}=api
 const code=(await (await admin('pair')).text()).match(/>([a-f0-9]{32})<\/code>/)?.[1]
 assert.ok(code)
 assert.equal((await phone({action:'pair',code})).status,200)
 assert.equal((await phone({action:'pair',code})).status,403)
 assert.notEqual(row().device,token)
 const key=await crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,hash:'SHA-256',publicExponent:new Uint8Array([1,0,1])},true,['encrypt','decrypt'])
 const publicKey=base64(await crypto.subtle.exportKey('spki',key.publicKey))
 const poll=()=>phone({action:'poll',publicKey})
 assert.equal((await poll()).status,200)
 const sealed=await seal(publicKey,'kerfmesh.viewer','create a sphere of diameter 35 mm')
 const body={action:'submit',publicKey,payload:sealed.payload}
 return {...api,key,publicKey,body,poll,sealed}
}
test('owner gate, origin, authentication, single use pairing and revocation',async t=>{
 const {post,user,phone,admin,poll}=await connect(t)
 assert.equal((await post('/analytics/phone',{})).status,401)
 assert.equal((await post('/analytics/phone/pair',{...owner,origin:'https://other.invalid'},{})).status,403)
 assert.equal((await post('/analytics/phone/pair',{'oai-authenticated-user-id':'a','oai-authenticated-user-email':'x@example.net'},{})).status,403)
 assert.equal((await user({action:'submit'},'')).status,401)
 assert.equal((await phone({action:'poll',publicKey:'x'.repeat(392)},'z'.repeat(43))).status,403)
 assert.equal((await admin('revoke')).status,200)
 assert.equal((await poll()).status,403)
 assert.deepEqual((await (await user()).json()).providers,[])
})
test('single slot, scoped encrypted response, replay denial and disposal',async t=>{
 const {user,poll,row,phone,body,key,sealed,sql}=await connect(t)
 const status=await (await user()).json()
 assert.deepEqual(status.providers,['Ollama'])
 const res=await user(body)
 assert.equal(res.status,202)
 const {job}=await res.json()
 assert.equal((await user(body,'b')).status,409)
 assert.equal((await user({action:'check',job},'b')).status,410)
 assert.equal((await user({action:'cancel',job},'b')).status,410)
 assert.equal((await user({action:'check',job})).status,202)
 assert.doesNotMatch(JSON.stringify(row()),/sphere|diameter|example.org|viewer/)
 const {id,payload}=await (await poll()).json()
 assert.equal(id,job)
 assert.equal(row().payload,null)
 assert.deepEqual(await (await poll()).json(),{})
 const raw=await crypto.subtle.decrypt({name:'RSA-OAEP'},key.privateKey,Buffer.from(payload.key,'base64'))
 const aes=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
 const contents=await crypto.subtle.decrypt({name:'AES-GCM',iv:Buffer.from(payload.iv,'base64'),additionalData:utf8('kerfmesh-request-v1')},aes,Buffer.from(payload.data,'base64'))
 assert.deepEqual(JSON.parse(new TextDecoder().decode(contents)),{app:'kerfmesh.viewer',prompt:'create a sphere of diameter 35 mm'})
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf8(job)},aes,utf8('sphere 35 mm'))
 const reply={action:'finish',id,result:{iv:base64(iv),data:base64(data)}}
 assert.equal((await phone(reply)).status,200)
 assert.equal((await phone(reply)).status,409)
 const {result}=await (await user({action:'check',job})).json()
 assert.equal(await sealed.read(job,result),'sphere 35 mm')
 await assert.rejects(sealed.read('wrong-job',result))
 assert.equal(row().result,null)
 assert.equal((await user({action:'check',job})).status,410)
 assert.equal(sql.prepare('SELECT sum(calls) AS n FROM agent_usage').get().n,1)
})
test('cancel, offline detection, timeout, quota cleanup and bad envelopes',async t=>{
 const {user,poll,phone,row,sql,body}=await connect(t)
 assert.equal((await user({...body,payload:{}})).status,400)
 let {job}=await (await user(body)).json()
 await poll()
 assert.equal((await user({action:'cancel',job})).status,200)
 assert.equal((await phone({action:'finish',id:job,result:null})).status,409)
 assert.equal(row().job,null)
 job=(await (await user(body)).json()).job
 sql.exec('UPDATE phone_agent SET deadline=0,seen=0')
 assert.equal((await user({action:'check',job})).status,410)
 assert.equal((await user(body)).status,409)
 await poll()
 assert.equal(row().payload,null)
 sql.exec('UPDATE agent_usage SET calls=10')
 assert.equal((await user(body)).status,429)
 assert.equal(row().job,null)
 await phone({action:'stop'})
 assert.equal((await (await user()).json()).phone.state,'Offline')
})
