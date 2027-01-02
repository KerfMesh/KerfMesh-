export type Phone={state:'Unpaired'|'Ready'|'Offline'|'Busy';publicKey?:string}
const utf8=new TextEncoder()
const encode=(b:ArrayBuffer)=>btoa(String.fromCharCode(...new Uint8Array(b)))
const decode=(s:string)=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))

// A fresh response key for each request. The relay holds ciphertext only.
export async function seal(publicKey:string,app:string,prompt:string){
 const rsa=await crypto.subtle.importKey('spki',decode(publicKey),{name:'RSA-OAEP',hash:'SHA-256'},false,['wrapKey'])
 const aes=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt'])
 const key=encode(await crypto.subtle.wrapKey('raw',aes,rsa,'RSA-OAEP'))
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf8.encode('kerfmesh-request-v1')},aes,
  utf8.encode(JSON.stringify({app,prompt})))
 return {payload:{key,iv:encode(iv.buffer),data:encode(data)},async read(id:string,result:{iv:string;data:string}){
  const message=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(result.iv),additionalData:utf8.encode(id)},aes,decode(result.data))
  return new TextDecoder('utf-8',{fatal:true}).decode(message)
 }}
}
async function send(body:object,signal:AbortSignal){
 const response=await fetch('/api/agent/phone',{method:'POST',mode:'same-origin',redirect:'error',cache:'no-store',
  headers:{'Content-Type':'application/json','X-KerfMesh':'1'},body:JSON.stringify(body),signal})
 const result=await response.json()
 if(!response.ok)throw Error(result.error||'Phone unavailable. Try a local command.')
 return result
}
function pause(signal:AbortSignal){
 signal.throwIfAborted()
 return new Promise<void>((resolve,reject)=>{
  const stop=()=>{clearTimeout(timer);reject(signal.reason)}
  const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve()},2500)
  signal.addEventListener('abort',stop,{once:true})
 })
}
export async function askPhone(publicKey:string|undefined,app:string,prompt:string,signal:AbortSignal){
 if(!publicKey)throw Error('Phone offline. Reopen the assistant and try again.')
 const {payload,read}=await seal(publicKey,app,prompt)
 const {job}=await send({action:'submit',publicKey,payload},signal)
 if(typeof job!=='string')throw Error('Could not start request.')
 try{
  for(;;){
   await pause(signal)
   const {result}=await send({action:'check',job},signal)
   if(result)return await read(job,result)
  }
 }catch(error){
  void send({action:'cancel',job},AbortSignal.timeout(5000)).catch(()=>{})
  throw error
 }
}
