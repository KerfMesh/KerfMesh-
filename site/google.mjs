// Direct Google Identity Services for visitors only. No Google credential
// authorizes the owner's dashboard. Never forward bearer tokens for validation.
const jwksUrl='https://www.googleapis.com/oauth2/v3/certs'
const googleToken='__Host-km-google'
const challenge='__Host-km-nonce'
const utf8=new TextEncoder()
const unpack=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))
const parse=s=>JSON.parse(new TextDecoder().decode(unpack(s)))
const cookie=(name,value,seconds)=>name+'='+value+'; Max-Age='+seconds+'; Path=/; Secure; HttpOnly; SameSite=Lax'
function field(r,name){
 return r.headers.get('Cookie')?.split(/;\s*/).find(c=>c.startsWith(name+'='))?.slice(name.length+1)
}
let keys=[],expires=0,inflight
async function loadKeys(){
 const r=await fetch(jwksUrl,{redirect:'error',signal:AbortSignal.timeout(4500)})
 if(!r.ok)throw Error('Google unavailable')
 const data=await r.json()
 if(!Array.isArray(data.keys)||!data.keys.length)throw Error('No signing keys')
 keys=data.keys
 const ttl=Number(r.headers.get('Cache-Control')?.match(/max-age=(\d+)/)?.[1]??120)
 expires=Date.now()+1000*Math.min(ttl,21600)
}
async function googleKey(kid){
 if(Date.now()>=expires)await (inflight??=loadKeys().finally(()=>{inflight=undefined}))
 return keys.find(k=>k.kid===kid&&k.alg==='RS256'&&k.kty==='RSA'&&k.use==='sig')
}
export async function verifyGoogle(token,client,nonce,keyFor=googleKey){
 if(!client||typeof token!=='string'||token.length>3800||!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token))return
 const [h,p,s]=token.split('.'),header=parse(h)
 if(header.alg!=='RS256'||typeof header.kid!=='string'||header.crit)return
 const cert=await keyFor(header.kid)
 if(!cert)return
 const key=await crypto.subtle.importKey('jwk',cert,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,unpack(s),utf8.encode(h+'.'+p)))return
 const claims=parse(p),now=Math.floor(Date.now()/1000)
 if(!['https://accounts.google.com','accounts.google.com'].includes(claims.iss)||claims.aud!==client||
  (claims.azp!==undefined&&claims.azp!==client)||typeof claims.sub!=='string'||!claims.sub||claims.sub.length>255||
  !Number.isSafeInteger(claims.exp)||claims.exp<=now||!Number.isSafeInteger(claims.iat)||claims.iat>now+60||
  (claims.nbf!==undefined&&(!Number.isSafeInteger(claims.nbf)||claims.nbf>now))||
  !/^[a-f0-9-]{36}$/.test(claims.nonce)||nonce!==undefined&&claims.nonce!==nonce)return
 const digest=await crypto.subtle.digest('SHA-256',utf8.encode(client+'\n'+claims.sub))
 const id='gis:'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
 return {id,ttl:Math.min(3600,claims.exp-now),nonce:claims.nonce,
  email:claims.email_verified===true?claims.email:null,name:claims.name}
}
export function hasGoogleToken(request){return !!field(request,googleToken)}
export async function googleProfile(request,client){
 try{return await verifyGoogle(field(request,googleToken),client)}
 catch{return undefined}
}
export function googleButton(client,page){
 const nonce=crypto.randomUUID()
 const response=page('Sign in to KerfMesh',`<p>Use your Google account across Motion Lab, Interior Designer and Duct Planner.</p>
 <div id="signin"></div>
 <p role="status" id="result">Loading Google…</p>
 <small>After signing in, return to your original tab to continue. Projects stay on your device.</small>
 <small>The site owner can see your Google name, verified email, sign-in times and app activity.</small>
 <noscript>Enable JavaScript to sign in with Google.</noscript>
 <script nonce="${nonce}">
 const result=document.getElementById('result')
 window.receiveGoogle=async ({credential})=>{
  result.textContent='Verifying your account…'
  try{
   const r=await fetch('/api/google',{method:'POST',headers:{'Content-Type':'application/json','X-KerfMesh':'1'},body:JSON.stringify({credential})})
   if(r.ok){location.replace('/account');return}
  }catch{}
  result.textContent='Sign-in could not be verified. Reload this page to try again.'
 }
 const gis=document.createElement('script')
 gis.onload=()=>{
  google.accounts.id.initialize({client_id:'${client}',nonce:'${nonce}',callback:window.receiveGoogle,auto_select:false,ux_mode:'popup'})
  google.accounts.id.renderButton(document.getElementById('signin'),{type:'standard',theme:'outline',size:'large',text:'continue_with'})
  result.textContent=''
  setTimeout(()=>{if(!document.querySelector('#signin iframe')&&!result.textContent)result.textContent='If Google did not load, allow sign-in in your browser and reload.'},8000)
 }
 gis.onerror=()=>{result.textContent='Google is unavailable. Reload to try again.'}
 gis.src='https://accounts.google.com/gsi/client'
 document.head.append(gis)
 </script>`)
 response.headers.set('Cross-Origin-Opener-Policy','same-origin-allow-popups')
 response.headers.set('Content-Security-Policy',"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; script-src 'nonce-"+nonce+"' https://accounts.google.com/gsi/client; frame-src https://accounts.google.com/gsi/; connect-src 'self' https://accounts.google.com/gsi/; style-src 'unsafe-inline' https://accounts.google.com/gsi/style; img-src 'self' data: https://accounts.google.com https://*.googleusercontent.com")
 response.headers.append('Set-Cookie',cookie(challenge,nonce,600))
 return response
}
export async function exchangeGoogle(request,client,json,onVerified){
 const nonce=field(request,challenge)
 const deny=()=>json({error:'Sign-in failed'},401)
 if(!client||!nonce||!request.body||request.headers.get('X-KerfMesh')!=='1'||
  request.headers.get('Content-Type')!=='application/json'||Number(request.headers.get('Content-Length'))>4096)return deny()
 try{
  const input=request.body.getReader(),decoder=new TextDecoder()
  let text=''
  for(;;){
   const chunk=await input.read()
   if(chunk.done)break
   text+=decoder.decode(chunk.value)
   if(text.length>4096){await input.cancel();return deny()}
  }
  const {credential}=JSON.parse(text)
  const user=await verifyGoogle(credential,client,nonce)
  if(!user)return deny()
  const r=json({signedIn:true})
  if(onVerified)await onVerified(user,r)
  r.headers.append('Set-Cookie',cookie(challenge,'',0))
  r.headers.append('Set-Cookie',cookie(googleToken,credential,user.ttl))
  return r
 }catch{return deny()}
}
export function googleLogout(response){
 response.headers.append('Set-Cookie',cookie(googleToken,'',0))
 response.headers.append('Set-Cookie',cookie(challenge,'',0))
 return response
}
