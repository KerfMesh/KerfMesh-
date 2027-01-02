import {ductPage} from './duct-pages.mjs'
import {ductMcp} from './mcp.mjs'
import {recordAcquisition} from './acquisition.mjs'
import {ductSync} from './duct-sync.mjs'
import {phoneWorker,phoneAdmin} from './phone.mjs'
import {agentRequest} from './agent.mjs'
import {peopleFilter,peopleReport,observe,managePerson,recordUserApp,sitePerson} from './people.mjs'
import {directory} from './directory.mjs'
import {exportUsers} from './workbook.mjs'
import {dashboard,report,recordOpen,guestActivity,applications} from './analytics.mjs'
import {clientId,configuredClient,setClient,clientForm} from './settings.mjs'
import {hasGoogleToken,exchangeGoogle,googleButton,googleProfile,googleLogout} from './google.mjs'
// Only mounted behind Sites dispatch. Never trust browser-provided user IDs.
const shell=/*HOSTED_HTML*/''
const accountHeaders={
 'Cache-Control':'private, no-store',
 'Referrer-Policy':'no-referrer',
 'X-Content-Type-Options':'nosniff',
 'X-Robots-Tag':'noindex, nofollow',
 'Content-Security-Policy':"default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
}
const json=(data,status=200)=>Response.json(data,{status,headers:accountHeaders})
const go=path=>new Response(null,{status:303,headers:{...accountHeaders,Location:path}})
function page(title,content,status=200){
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} | KerfMesh</title><link rel="icon" href="/favicon.svg?v=k3d3">
<style>
*{box-sizing:border-box}body{background:#f3f4f5;color:#191b1e;display:grid;place-items:center;min-height:100dvh;margin:0;padding:16px;font:16px/1.5 system-ui}
main{background:white;width:min(100%,450px);border-radius:22px;padding:clamp(22px,6vw,38px);box-shadow:0 12px 50px #1111}
strong{display:flex;gap:8px;align-items:center;font-size:21px;letter-spacing:-.06em}h1{font-size:30px;line-height:1.1;letter-spacing:-.045em;margin:36px 0 15px}
p,small{color:#52555a}small{display:block;margin-top:14px;font-size:14px}a{color:inherit}
.primary{display:block;background:#191b1e;color:white;text-align:center;border:0;border-radius:12px;padding:14px;width:100%;font:600 16px system-ui;cursor:pointer;margin-top:24px;text-decoration:none}
footer{border-top:1px solid #dedfe1;margin-top:28px;padding-top:19px;font-size:14px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
</style><main><strong><img src="/k3d.webp?v=k3d3" width="33" height="25" style="border-radius:15%" alt="">KerfMesh</strong><h1>${title}</h1>${content}
<footer><a href="/">Open KerfMesh</a><a href="/privacy">Privacy</a></footer></main></html>`,
 {status,headers:{...accountHeaders,'Content-Type':'text/html; charset=utf-8',
 'Referrer-Policy':'strict-origin-when-cross-origin'}})
}
function account(member,google,owner,blocked){
 const admin=owner?'<p><a href="/analytics">Owner analytics →</a> · <a href="/analytics/users">Users &amp; activity →</a></p>':''
 const logout=admin+(google?'<form method="post" action="/api/google/logout"><button class="primary">Sign out of Google on KerfMesh</button></form>':
  '<p><a href="/signout-with-chatgpt?return_to=%2Faccount" target="_top">Sign out</a></p>')
 if(blocked)return page('Account blocked','<p>Saving and registration are disabled for this account. Contact the site owner if you need help.</p>'+logout,403)
 if(member)return page('You’re signed in','<p>Return to your original KerfMesh tab and continue saving. You can close this tab.</p>'+logout)
 return page('Join KerfMesh',`<p>You’re signed in and can save to your device. Joining KerfMesh is optional. Joining records your signup date. The owner can see your sign-in details and app activity. Projects stay on your device unless you enable sync.</p>
 <form method="post" action="/api/join"><button class="primary">Create KerfMesh account</button></form>`+logout)
}
const privacy=`<p>Share 3D design creates a copy inside a link. It includes dimensions, visible objects and, if you choose, customer quantities, business name and quotation totals. The part after # is read by the browser and is not uploaded to KerfMesh. Anyone with the link can read, modify or forward the copy. It does not expire and cannot be revoked. Opening WhatsApp sends the link to WhatsApp. Check the preview before sharing.</p>
 <p>To measure how visitors reach our apps, we count public landing pages, broad referral sources such as Google, and first successful app opens. This tab can retain the page label, source category and entry time in session storage for attribution within 30 minutes. We send only categories, with a day adjustment around midnight. The totals exclude account details, full referring URLs, search terms, calculator inputs and guest identifiers.</p>
 <p>KerfMesh counts workspace page loads and application opens by day in India. Guest page loads and blocked save attempts are counted separately. A first-party cookie holds only today’s date until midnight in India to estimate guest browsers. The counter contains no visitor IDs, search terms, IP addresses or project content.</p>
 <p>Sign in to KerfMesh with Google. Google sign-in keeps a short-lived Google ID token in a secure, HTTP-only cookie until sign-out or expiry. Previous accounts from other providers remain separate. Only the site owner can use the hosting provider’s sign-in. Joining is optional and adds a registration date.</p>
 <p>When signed in, even without joining, your site-specific ID, name and email when provided, plan and access status are available to the site owner for account support and administration. We record the last 20 observed sign-in times and a running count. A secure session cookie helps distinguish a new sign-in from a page reload.</p>
 <p>For product analytics we record per-account app opens and the last app and time seen. A focused workspace periodically reports its app while signed in. The owner can export account and usage details to Excel. These records exclude camera data, designs, project names, passwords and search terms.</p>
 <p>The ChatGPT duct preview processes dimensions and route choices as a temporary calculation. KerfMesh does not save these requests to its database or link them to your account. Preview and editor links contain the measurements. Anyone with a link can see them. Your chat remains subject to your ChatGPT settings.</p>
 <p>Selecting Ask Ollama sends only your typed request and the app name to a phone operated by the KerfMesh owner. The phone processes this text in readable form. Do not send private or confidential material. The relay holds a single encrypted request or response. It expires after 115 seconds and is cleared on retrieval, cancellation, revocation or the next phone poll after expiry. If the phone disconnects, expired encrypted data can remain until reconnection or revocation. The relay checks sign-in and daily limits. No model runs automatically.</p>
 <p>Local assistant commands stay on your device. History keeps up to 20 answers and applied edits for the open design in memory. Clear it in the assistant or reload. Choosing a cloud provider sends your command and the active app type for interpretation. Do not include personal or confidential details. KerfMesh stores daily counts under a daily account hash and clears older counts when the next day’s first cloud request runs. The allowance resets at midnight UTC.</p>\n <p>Projects and camera data stay on your device during local editing and saving. Signing up does not create a cloud backup. Enabling Duct Planner sync stores that drawing, room geometry, private prices and quote revisions under your account on the server. A copy remains in this browser after sign-out for offline use. Use a private device and clear the local copy before sharing it. Clearing a device copy leaves the synced project in your account. Sign in to save a project. Guest editing is available without signing in.</p>
 <p><a href="/account">Manage sign-in</a></p>`
function identity(request){
 const h=request.headers
 return h.get('oai-authenticated-user-email')?h.get('oai-authenticated-user-id'):null
}
function markLogin(response,marker){
 if(marker)response.headers.append('Set-Cookie',marker)
 return response
}
async function accessState(db,id){
 if(!id)return {member:false,blocked:false}
 const row=await db.prepare(`SELECT EXISTS(SELECT 1 FROM members WHERE site_user_id=?) AS member,
   EXISTS(SELECT 1 FROM user_profiles WHERE site_user_id=? AND blocked=1) AS blocked`).bind(id,id).first()
 return {member:!!row.member,blocked:!!row.blocked}
}
function isOwner(request,env){
 const configured=env.KERFMESH_OWNER_EMAIL?.trim().toLowerCase()
 return !!configured&&!!identity(request)&&request.headers.get('oai-authenticated-user-email').trim().toLowerCase()===configured
}
// The host may forward any existing platform session, including a former member.
function ownerIdentity(request,env){
 return isOwner(request,env)?identity(request):null
}
async function analytics(request,env){
 const url=new URL(request.url)
 const phone=url.pathname.startsWith('/analytics/phone')
 const setup=phone?url.pathname!=='/analytics/phone':url.pathname==='/analytics/google'||url.pathname==='/analytics/users/manage'
 if(request.method!==(setup?'POST':'GET'))return json({error:'Method not allowed'},405)
 const returnTo=phone?'%2Fanalytics%2Fphone':url.pathname.startsWith('/analytics/users')?'%2Fanalytics%2Fusers':'%2Fanalytics'
 if(!identity(request))return page('Owner access','<p>Sign in with the site owner account to view analytics.</p><a class="primary" href="/signin-with-chatgpt?return_to='+returnTo+'" target="_top">Owner sign-in</a>',401)
 if(!isOwner(request,env))return page('Access denied','<p>Only the site owner can view analytics.</p>',403)
 try{
  const ownerId=identity(request)
  if(setup&&request.headers.get('Origin')!==url.origin)return json({error:'Invalid origin'},403)
  if(phone)return await phoneAdmin(env.DB,url.pathname,page)
  if(url.pathname.startsWith('/analytics/users')){
   const filter=peopleFilter(url)
   const index=Math.max(1,Math.min(1000000,Math.trunc(Number(url.searchParams.get('page')))||1))
   if(setup){
    if(!await managePerson(request,env.DB,ownerId))return page('Change unavailable','<p>Check the account and try again.</p><a href="/analytics/users">Users &amp; activity</a>',400)
    return go('/analytics/users?show='+filter+'&page='+index+'&saved=1')
   }
   const download=url.pathname==='/analytics/users.xlsx'
   const marker=download||hasGoogleToken(request)?null:await observe(request,env.DB,sitePerson(request,ownerId),false)
   const data=await peopleReport(env.DB,ownerId,filter,index,download?1000:25)
   if(download)return exportUsers(data,accountHeaders)
   return markLogin(directory(data,accountHeaders,url.searchParams.get('saved')==='1'),marker)
  }
  if(setup){
   return go('/analytics?setup='+(await setClient(request,env)?'saved':'invalid')+'#google')
  }
  const data=await report(env.DB,url.searchParams.get('days'))
  const marker=hasGoogleToken(request)?null:await observe(request,env.DB,sitePerson(request,ownerId),false)
  return markLogin(dashboard(data,accountHeaders,clientForm(await configuredClient(env),!!clientId(env),url.searchParams.get('setup'))),marker)
 }catch{return page('Analytics unavailable','<p>Please try again later.</p>',503)}
}
export default {
 async fetch(request,env){
  const route=new URL(request.url).pathname
  if(route==='/mcp'||route==='/api/duct-mcp')return ductMcp(request)
  const {pathname:path,origin}=new URL(request.url)
  const method=request.method,h=request.headers
  const read=method==='GET'
  if(read&&path.startsWith('/duct-plugin/')){
   const info=ductPage(path,page)
   if(info)return info
  }
  if(read&&path==='/.well-known/openai-apps-challenge'&&env.KERFMESH_OPENAI_CHALLENGE)
   return new Response(env.KERFMESH_OPENAI_CHALLENGE,{headers:{'Content-Type':'text/plain','Cache-Control':'no-store'}})
  if((path==='/'||path==='/index.html')&&(read||method==='HEAD')){
   return new Response(read?shell:null,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache',
    'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}})
  }
  if(path==='/api/acquisition'){
   if(method!=='POST'||h.get('Origin')!==origin||h.get('X-KerfMesh')!=='1')return json({},403)
   if(Number(h.get('Content-Length'))>0)return json({},400)
   try{
    // A proxy can supply a readable stream even for an empty POST.
    if(request.body){
     const reader=request.body.getReader()
     while(true){
      const {done,value}=await reader.read()
      if(done)break
      if(value.byteLength){void reader.cancel().catch(()=>{});return json({},400)}
     }
    }
    return json({},await recordAcquisition(env.DB,h,applications)?200:400)
   }catch{return json({},503)}
  }
  if(path==='/api/duct-sync'){
   if(method!=='POST'||h.get('Origin')!==origin||h.get('X-KerfMesh')!=='1')return json({},403)
   if(Number(h.get('Content-Length'))>300000)return json({},413)
   try{
    const google=hasGoogleToken(request)
    const id=google?(await googleProfile(request,await configuredClient(env)))?.id:ownerIdentity(request,env)
    if(!id)return json({},401)
    if((await accessState(env.DB,id)).blocked)return json({},403)
    return await ductSync(request,env.DB,id,json)
   }catch{return json({},503)}
  }
  if(path==='/api/phone'){
   try{return await phoneWorker(request,env.DB,json)}catch{return json({},503)}
  }
  if(path==='/api/agent'||path==='/api/agent/phone'){
   if(!read&&method!=='POST')return json({error:'Method not allowed'},405)
   if(!read&&(h.get('Origin')!==origin||h.get('X-KerfMesh')!=='1'))return json({error:'Invalid origin'},403)
   try{
    const google=hasGoogleToken(request)&&await googleProfile(request,await configuredClient(env))
    const id=google?.id||ownerIdentity(request,env)
    if(id&&(await accessState(env.DB,id)).blocked)return json({error:'Account blocked.'},403)
    return await agentRequest(request,env,id,json)
   }catch{return json({error:'Assistant unavailable.'},503)}
  }
  if(path==='/privacy'&&read)return page('Privacy',privacy)
  if(['/analytics','/analytics/phone','/analytics/phone/pair','/analytics/phone/revoke','/analytics/google','/analytics/users','/analytics/users/manage','/analytics/users.xlsx'].includes(path))return analytics(request,env)
  if(!['/google','/account','/api/visit','/api/session','/api/save-check','/api/join','/api/open-app','/api/presence','/api/google','/api/google/logout'].includes(path)){
   if(env.ASSETS&&(read||method==='HEAD'))return env.ASSETS.fetch(request)
   return json({error:'Not found'},404)
  }
  const write=path!=='/google'&&path!=='/account'&&path!=='/api/session'
  if(method!==(write?'POST':'GET'))return json({error:'Method not allowed'},405)
  if(write&&h.get('Origin')!==origin)return json({error:'Invalid origin'},403)
  if(path==='/api/google/logout')return markLogin(googleLogout(go('/account')),await observe(request,null,null))
  try{
   const db=env.DB
   const saving=path==='/api/save-check'
   const appEvent=path==='/api/open-app'||path==='/api/presence'
   if((appEvent||saving||path==='/api/visit')&&h.get('X-KerfMesh')!=='1')return json({error:'Invalid request'},400)
   const client=hasGoogleToken(request)||['/account','/google','/api/google'].includes(path)?await configuredClient(env):''
   if(path==='/api/google')return exchangeGoogle(request,client,json,async(user,r)=>{
    markLogin(r,await observe(request,db,user))
   })
   const google=client&&await googleProfile(request,client)
   if(hasGoogleToken(request)&&!google&&['/api/join','/account'].includes(path))return googleLogout(go('/account'))
   const person=google||sitePerson(request,ownerIdentity(request,env))
   const id=person?.id
   if(appEvent){
    const app=h.get('X-KerfMesh-App')
    if(!applications.has(app))return json({error:'Invalid application'},400)
    const open=path==='/api/open-app'
    if(open)await recordOpen(db,app)
    if(person)await recordUserApp(db,person,app,open)
    return json({recorded:true})
   }
   if(path==='/google'&&id)return go('/account')
   if(!id&&(path==='/account'||path==='/google')){
    const login=client?googleButton(client,page):page('Sign-in unavailable',
     '<p>Google sign-in is temporarily unavailable. Your work is still open. You can keep editing as a guest and try again later.</p><a href="/account">Try again</a>',503)
    return markLogin(login,await observe(request,db,null))
   }
   if(path==='/api/visit'){
    await db.prepare("INSERT INTO daily_visits(day_ist,hits) VALUES(date('now','+330 minutes'),1) ON CONFLICT(day_ist) DO UPDATE SET hits=hits+1").run()
   }
   const marker=await observe(request,db,person,path==='/account'||path==='/api/visit')
   if(!id&&(saving||path==='/api/visit')){
    const response=json({member:false,provider:null,owner:false},saving?401:200)
    try{await guestActivity(request,db,response,!saving)}catch{}
    return markLogin(response,marker)
   }
   const {member,blocked}=await accessState(db,id)
   if(path==='/api/join'){
    if(id&&!blocked)await db.prepare('INSERT INTO members(site_user_id) VALUES (?) ON CONFLICT(site_user_id) DO NOTHING').bind(id).run()
    return markLogin(go('/account'),marker)
   }
   const owner=isOwner(request,env)
   const provider=google?'Google':id?'ChatGPT':null
   // Session checks expose only access flags to the editor.
   const response=path==='/account'?account(member,!!google,owner,blocked):
    json({member,provider,owner,...(blocked?{blocked:true}:{})},blocked&&saving?403:200)
   return markLogin(response,marker)
  }catch{
   if(path==='/google'||path==='/account'||path==='/api/join')return page('Account unavailable','<p>Your project is still open in the editor. Please <a href="/account">retry sign-in</a>.</p>',503)
   return json({error:'Service unavailable'},503)
  }
 }
}
