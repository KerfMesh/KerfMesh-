import {phoneUser,phoneStatus} from './phone.mjs'
// Only called by the authenticated Sites dispatcher. No client-selected URLs,
// document snapshots, names, project files, API keys or conversation history.
const agentLimit=10,siteLimit=150
const cloudModel='@cf/openai/gpt-oss-20b'
const agentSyntax={
 'kerfmesh.viewer':'Use box 100 x 50 x 20 mm, cylinder 30 x 100 mm, sphere 80 mm, tube 60 x 40 x 50 mm, or flange 180 x 60 x 15 mm. Add optional center at X Y Z mm. Up to eight shapes separated by semicolons.',
 'kerfmesh.motion':'Commands for Motion Lab. Use drive in N·m for torque or N for axial force. Keep the requested unit. Force X, force Y, force Z in N. Density in kg/m³. Examples: "gravity off", "gravity -y", "drive 2 N·m", "force y -5 N", "collective 4 degrees".',
 'kerfmesh.duct':'Diameter, duct width, duct height, gauge, seam, hood length, hood depth and hood height in mm. Length and spacing in m. Airflow in m³/h. Waste in %. Examples: "length 8 m and diameter 250 mm", "rectangular duct 400 x 250 mm", "hood 2700 x 1200 x 450 mm", "round duct", "site drawing".',
 'kerfmesh.interior':'Room width, room depth, room height, door width, window width and sill height in m. Budget, delivery, installation and labor in INR. Discount, waste, contingency and tax in %. Examples: "room 6 x 5 m", "budget 150000", "rotate sofa 180 degrees", "sofa finish Linen", "show openings".'
}
function agentProviders(env){
 const providers=[]
 if(env.AI?.run||(/^[a-f0-9]{32}$/i.test(env.CLOUDFLARE_ACCOUNT_ID||'')&&env.CLOUDFLARE_AI_TOKEN))providers.push('Cloudflare')
 if(env.OPENAI_API_KEY&&env.KERFMESH_OPENAI_MODEL)providers.push('OpenAI')
 return providers
}
async function agentBody(request){
 if(!request.headers.get('content-type')?.startsWith('application/json')||!request.body)throw Error()
 const reader=request.body.getReader(),decoder=new TextDecoder()
 let bytes=0,text=''
 for(;;){
  const chunk=await reader.read()
  if(chunk.done)break
  bytes+=chunk.value.length
  if(bytes>1536){await reader.cancel();throw Error()}
  text+=decoder.decode(chunk.value,{stream:true})
 }
 const {app,prompt,provider}=JSON.parse(text+decoder.decode())
 if(typeof app!=='string'||!Object.hasOwn(agentSyntax,app)||typeof prompt!=='string'||
   !prompt.trim()||prompt.length>200||!['Cloudflare','OpenAI'].includes(provider))throw Error()
 return {app,prompt,provider}
}
async function agentFetch(url,token,body,signal){
 const r=await fetch(url,{method:'POST',redirect:'error',signal,headers:{
  'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)})
 if(!r.ok)throw Error()
 return r.json()
}
async function agentInterpret(env,{app,prompt,provider},signal){
 const system='Translate one design request to a short KerfMesh command. Output only the command, no quotes, markdown, explanations, code or invented measurements. For unrelated or unsupported operations return NONE. Use a field then value and unit. Join edits with " and ". Preserve requested numbers and units. '+agentSyntax[app]
 const messages=[{role:'system',content:system},{role:'user',content:prompt}]
 if(provider==='OpenAI'){
  const res=await agentFetch('https://api.openai.com/v1/responses',env.OPENAI_API_KEY,
   {model:env.KERFMESH_OPENAI_MODEL,input:messages,max_output_tokens:500,store:false},signal)
  if(res.status!=='completed')throw Error()
  return res.output?.find(item=>item.type==='message')?.content?.find(c=>c.type==='output_text')?.text
 }
 const args={messages,max_tokens:500}
 const result=env.AI?.run?await env.AI.run(cloudModel,args):
  (await agentFetch('https://api.cloudflare.com/client/v4/accounts/'+env.CLOUDFLARE_ACCOUNT_ID+'/ai/run/'+cloudModel,
   env.CLOUDFLARE_AI_TOKEN,args,signal)).result
 return result?.response??result?.choices?.[0]?.message?.content??result?.output_text??
  result?.output?.find(item=>item.type==='message')?.content?.find(c=>c.type==='output_text')?.text
}
export async function agentRequest(request,env,id,json){
 const providers=agentProviders(env)
 const day=new Date().toISOString().slice(0,10)
 const db=env.DB
 const actor=id?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(day+'|'+id))),
  n=>n.toString(16).padStart(2,'0')).join(''):''
 if(request.method==='GET'){
  const phone=await phoneStatus(db).catch(()=>({state:'Offline'}))
  if(phone.state==='Ready')providers.unshift('Ollama')
  const row=id&&providers.length?await db.prepare('SELECT calls FROM agent_usage WHERE day_utc=? AND actor=?').bind(day,actor).first():null
  return json({providers,phone:id?phone:{state:phone.state},limit:agentLimit,remaining:agentLimit-(row?.calls??0),signedIn:!!id})
 }
 if(!id)return json({error:'Sign in to use cloud commands.'},401)
 async function reserve(){
 // One atomic statement across every instance, add-in and provider. Reserve
 // before sending, since an upstream timeout can still consume inference.
 const reserved=await db.prepare(
  'INSERT INTO agent_usage(day_utc,actor,calls) SELECT ?,?,1 WHERE (SELECT coalesce(sum(calls),0) FROM agent_usage WHERE day_utc=?) < ? '+
  'ON CONFLICT(day_utc,actor) DO UPDATE SET calls=calls+1 WHERE calls < ? RETURNING calls'
 ).bind(day,actor,day,siteLimit,agentLimit).first()
 if(!reserved)return json({error:'Daily cloud allowance reached. Local commands are still available.'},429)
 if(reserved.calls===1)await db.prepare('DELETE FROM agent_usage WHERE day_utc < ?').bind(day).run()
 }
 if(new URL(request.url).pathname==='/api/agent/phone')return phoneUser(request,db,id,reserve,json)
 let input
 try{input=await agentBody(request)}catch{return json({error:'Invalid command.'},400)}
 if(!providers.includes(input.provider))return json({error:'Provider unavailable. Try a local command.'},503)
 const denied=await reserve()
 if(denied)return denied
 try{
  const signal=AbortSignal.any([request.signal,AbortSignal.timeout(18000)])
  const raw=await agentInterpret(env,input,signal)
  signal.throwIfAborted()
  const command=typeof raw==='string'?raw.trim():''
  if(!command||command==='NONE'||command.length>200)return json({error:'Try a more specific command with units.'},422)
  return json({command})
 }catch{return json({error:'Cloud request failed. Try a local command.'},503)}
}
