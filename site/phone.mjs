const phoneReset='job=NULL,actor=NULL,deadline=NULL,payload=NULL,result=NULL,state=NULL'
const phoneLife=115000
const phoneOnline=30000
const phoneId=/^[0-9a-f-]{36}$/
const phoneKey=/^[A-Za-z0-9+/]{392}$/
async function phoneHash(text){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
 return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')
}
async function phoneBody(request){
 if(!request.headers.get('content-type')?.startsWith('application/json')||!request.body)throw Error()
 const reader=request.body.getReader(),decoder=new TextDecoder()
 let bytes=0,text=''
 for(;;){
  const {done,value}=await reader.read()
  if(done)break
  bytes+=value.length
  if(bytes>4096){void reader.cancel();throw Error()}
  text+=decoder.decode(value,{stream:true})
 }
 const data=JSON.parse(text+decoder.decode())
 if(!data||typeof data!=='object')throw Error()
 return data
}
function packet(value,request){
 const valid=(s,min,max)=>typeof s==='string'&&s.length>=min&&s.length<=max&&s.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(s)
 if(!valid(value?.iv,16,16)||!valid(value?.data,24,2048)||request&&!valid(value.key,344,344))return
 return JSON.stringify({iv:value.iv,data:value.data,...request?{key:value.key}:{}})
}
export async function phoneStatus(db){
 const row=await db.prepare('SELECT device IS NOT NULL AS paired,seen,public_key,state,deadline FROM phone_agent WHERE singleton=?').bind(1).first()
 if(!row?.paired)return {state:'Unpaired'}
 if(row.deadline>Date.now()&&row.state)return {state:'Busy'}
 if(!row.public_key||row.seen<Date.now()-phoneOnline)return {state:'Offline'}
 return {state:'Ready',publicKey:row.public_key}
}
export async function phoneAdmin(db,path,page){
 if(path.endsWith('/revoke')){
  await db.prepare('DELETE FROM phone_agent WHERE singleton=?').bind(1).run()
  return page('Phone disconnected','<p>The device and pending code have been revoked.</p><a href="/analytics/phone">Phone server</a>')
 }
 if(path.endsWith('/pair')){
  const code=crypto.randomUUID().replaceAll('-','')
  await db.prepare('INSERT INTO phone_agent(singleton,pair_hash,pair_until) VALUES(1,?,?) ON CONFLICT(singleton) DO UPDATE SET pair_hash=excluded.pair_hash,pair_until=excluded.pair_until')
   .bind(await phoneHash(code),Date.now()+600000).run()
  return page('Pair this phone','<p>Paste this single-use code into the KerfMesh prompt in Termux within 10 minutes. Keep it private. Successful pairing replaces the previous device.</p><code style="overflow-wrap:anywhere;user-select:all">'+code+'</code><a class="primary" href="/analytics/phone">Check connection</a>')
 }
 const status=await phoneStatus(db)
 return page('Phone server',`<p>Ollama · ${status.state}</p>
 <p>Serve one request at a time for signed-in KerfMesh users. The phone receives their request text and app name. Keep the phone private and avoid logging prompts.</p>
 <p>On ARM64 Android, install <a href="https://f-droid.org/packages/com.termux/">Termux</a>. Run this in Termux over Wi-Fi. The local model takes about 986 MB plus software.</p>
 <code style="display:block;white-space:pre-wrap;overflow-wrap:anywhere;user-select:all">pkg install -y curl ollama &amp;&amp; curl -fsS https://kerfmesh.com/phone/install.sh -o km-install.sh &amp;&amp; bash km-install.sh</code>
 <p>When the terminal asks, create a code here. To restart later, run <code>kerfmesh</code>. Keep Termux active. Android may pause it in the background.</p>
 <form method="post" action="/analytics/phone/pair"><button class="primary">Create pairing code</button></form>
 <form method="post" action="/analytics/phone/revoke"><button class="primary">Revoke phone and pending code</button></form>
 <p><a href="/analytics/phone">Refresh status</a> · <a href="/analytics">Analytics</a></p>`)
}
async function phonePoll(db,device,key,json){
 if(typeof key!=='string'||!phoneKey.test(key))return json({},400)
 const now=Date.now()
 // The returned row is claimed once. Clear a stale packet on timeout or restart.
 const ok=await db.prepare(`UPDATE phone_agent SET seen=?, public_key=? WHERE device=? AND (job IS NULL OR (deadline>? AND public_key=?)) RETURNING state`)
  .bind(now,key,device,now,key).first()
 if(!ok){
  const reset=await db.prepare(`UPDATE phone_agent SET seen=?,public_key=?,${phoneReset} WHERE device=? AND (deadline<=? OR public_key<>?) RETURNING singleton`)
   .bind(now,key,device,now,key).first()
  return json({},reset?200:403)
 }
 if(ok.state!=='waiting')return json({})
 const job=await db.prepare("UPDATE phone_agent SET state='running' WHERE device=? AND public_key=? AND state='waiting' AND deadline>? RETURNING job,payload")
  .bind(device,key,now).first()
 if(!job)return json({})
 await db.prepare('UPDATE phone_agent SET payload=NULL WHERE job=?').bind(job.job).run()
 return json({id:job.job,payload:JSON.parse(job.payload)})
}
export async function phoneWorker(request,db,json){
 const token=request.headers.get('X-KerfMesh-Phone')
 if(request.method!=='POST'||!token||!/^[A-Za-z0-9_-]{43}$/.test(token))return json({},403)
 const device=await phoneHash(token)
 let data
 try{data=await phoneBody(request)}catch{return json({},400)}
 if(data.action==='pair'){
  if(typeof data.code!=='string'||!/^[0-9a-f]{32}$/.test(data.code))return json({},403)
  const ok=await db.prepare(`UPDATE phone_agent SET device=?,pair_hash=NULL,pair_until=NULL,seen=NULL,public_key=NULL,${phoneReset} WHERE pair_hash=? AND pair_until>? RETURNING singleton`)
   .bind(device,await phoneHash(data.code),Date.now()).first()
  return json({paired:!!ok},ok?200:403)
 }
 if(data.action==='stop'){
  await db.prepare(`UPDATE phone_agent SET seen=NULL,public_key=NULL,${phoneReset} WHERE device=?`).bind(device).run()
  return json({})
 }
 if(data.action==='poll')return phonePoll(db,device,data.publicKey,json)
 if(data.action!=='finish'||!phoneId.test(data.id))return json({},400)
 const value=data.result===null?'null':packet(data.result,false)
 if(!value)return json({},400)
 const ok=await db.prepare("UPDATE phone_agent SET state='done',result=?,seen=? WHERE device=? AND job=? AND state='running' AND deadline>? RETURNING singleton")
  .bind(value,Date.now(),device,data.id,Date.now()).first()
 return json({accepted:!!ok},ok?200:409)
}
export async function phoneSubmit(db,id,data,reserve,json){
 const payload=packet(data.payload,true)
 if(!payload||typeof data.publicKey!=='string'||!phoneKey.test(data.publicKey))return json({error:'Invalid design request.'},400)
 const job=crypto.randomUUID(),actor=await phoneHash(job+id),now=Date.now()
 const held=await db.prepare(`UPDATE phone_agent SET job=?,actor=?,deadline=?,state='held',payload=?,result=NULL
 WHERE public_key=? AND seen>? AND (job IS NULL OR deadline<=?) RETURNING singleton`)
  .bind(job,actor,now+phoneLife,payload,data.publicKey,now-phoneOnline,now).first()
 if(!held)return json({error:'Phone busy or offline. Try a local command.'},409)
 let queued=false
 try{
  const denied=await reserve()
  if(denied)return denied
  queued=!!await db.prepare("UPDATE phone_agent SET state='waiting' WHERE job=? AND state='held' RETURNING singleton").bind(job).first()
  return queued?json({job},202):json({error:'Phone disconnected.'},409)
 }finally{
  if(!queued)await db.prepare('UPDATE phone_agent SET '+phoneReset+' WHERE job=?').bind(job).run()
 }
}
export async function phoneUser(request,db,id,reserve,json){
 if(!id)return json({error:'Sign in to request a design.'},401)
 let data
 try{data=await phoneBody(request)}catch{return json({},400)}
 if(data.action==='submit')return phoneSubmit(db,id,data,reserve,json)
 const job=data.job
 if(typeof job!=='string'||!phoneId.test(job)||!['check','cancel'].includes(data.action))return json({},400)
 const actor=await phoneHash(job+id)
 const row=await db.prepare('SELECT state,result FROM phone_agent WHERE job=? AND actor=? AND deadline>?').bind(job,actor,Date.now()).first()
 if(!row)return json({error:'Request expired or phone disconnected.'},410)
 if(data.action==='check'&&row.state!=='done')return json({},202)
 await db.prepare('UPDATE phone_agent SET '+phoneReset+' WHERE job=? AND actor=?').bind(job,actor).run()
 if(data.action==='cancel')return json({})
 return row.result==='null'?json({error:'No usable design. Try a simpler request with dimensions.'},422):json({result:JSON.parse(row.result)})
}
