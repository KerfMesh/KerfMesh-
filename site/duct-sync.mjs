// The worker supplies the verified account. Device copies carry only an opaque binding.
async function ductOwner(id){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('duct-sync-v1/'+id))
 return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
}
function ductPayload(data){
 if(typeof data?.file!=='string'||data.file.length>64000)return false
 const doc=JSON.parse(data.file)
 return doc.application==='kerfmesh.duct'&&doc.values&&Array.isArray(data.history)&&data.history.length<=20&&
  data.history.every((r,i)=>r?.number===i+1&&Number.isSafeInteger(r.customer?.total)&&Array.isArray(r.items))
}
export async function ductSync(request,db,id,json){
 if(!id)return json({error:'Sign in to sync.'},401)
 const owner=await ductOwner(id)
 const raw=await request.text()
 if(raw.length>300000)return json({},413)
 let input
 try{input=JSON.parse(raw)}catch{return json({},400)}
 if(input?.action==='list'){
  const rows=await db.prepare('SELECT job_id AS key, modified, version FROM duct_jobs WHERE owner_key=? ORDER BY modified DESC LIMIT 50').bind(owner).all()
  return json({owner,rows:rows.results})
 }
 if(input?.owner!==owner)return json({error:'Use the original account.'},403)
 const key=input.key
 if(typeof key!=='string'||!/^[-a-f0-9]{36}$/.test(key))return json({},400)
 const old=await db.prepare('SELECT version,payload FROM duct_jobs WHERE owner_key=? AND job_id=?').bind(owner,key).first()
 if(input.action==='get')return old?json({version:old.version,data:JSON.parse(old.payload)}):json({},404)
 if(input.action!=='put')return json({},400)
 if(input.version!==(old?.version??0))return json({},409)
 const data=input.data
 try{if(!ductPayload(data))return json({},400)}catch{return json({},400)}
 if(old){
  const previous=JSON.parse(old.payload)
  if(previous.history.some((r,i)=>JSON.stringify(r)!==JSON.stringify(data.history[i])))return json({},409)
 }else{
  const count=await db.prepare('SELECT count(*) AS n FROM duct_jobs WHERE owner_key=?').bind(owner).first()
  if(count.n>=50)return json({},429)
 }
 const payload=JSON.stringify(data),now=Date.now()
 const write=old?db.prepare('UPDATE duct_jobs SET payload=?,modified=?,version=version+1 WHERE owner_key=? AND job_id=? AND version=?')
  .bind(payload,now,owner,key,input.version):
  db.prepare('INSERT OR IGNORE INTO duct_jobs(owner_key,job_id,version,modified,payload) VALUES(?,?,1,?,?)').bind(owner,key,now,payload)
 const result=await write.run()
 return result.meta.changes===1?json({version:input.version+1}):json({},409)
}
