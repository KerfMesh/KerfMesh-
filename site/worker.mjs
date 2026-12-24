import {dashboard,report,recordOpen,guestActivity} from './analytics.mjs'
import {clientId,configuredClient,setClient,clientForm} from './settings.mjs'
import {hasGoogleToken,exchangeGoogle,googleButton,googleUser,googleLogout} from './google.mjs'
// Only mounted behind Sites dispatch. Never trust browser-provided user IDs.
const shell=/*HOSTED_HTML*/''
const accountHeaders={
 'Cache-Control':'private, no-store',
 'Referrer-Policy':'no-referrer',
 'X-Content-Type-Options':'nosniff',
 'X-Robots-Tag':'noindex, nofollow',
 'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
}
const json=(data,status=200)=>Response.json(data,{status,headers:accountHeaders})
const go=path=>new Response(null,{status:303,headers:{...accountHeaders,Location:path}})
function page(title,content,status=200){
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} | KerfMesh</title>
<style>
*{box-sizing:border-box}body{background:#f3f4f5;color:#191b1e;display:grid;place-items:center;min-height:100dvh;margin:0;padding:16px;font:16px/1.5 system-ui}
main{background:white;width:min(100%,450px);border-radius:22px;padding:clamp(22px,6vw,38px);box-shadow:0 12px 50px #1111}
strong{font-size:19px;letter-spacing:-.06em}h1{font-size:30px;line-height:1.1;letter-spacing:-.045em;margin:36px 0 15px}
p,small{color:#52555a}small{display:block;margin-top:14px;font-size:14px}a{color:inherit}
.primary{display:block;background:#191b1e;color:white;text-align:center;border:0;border-radius:12px;padding:14px;width:100%;font:600 16px system-ui;cursor:pointer;margin-top:24px;text-decoration:none}
footer{border-top:1px solid #dedfe1;margin-top:28px;padding-top:19px;font-size:14px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
</style><main><strong>KerfMesh</strong><h1>${title}</h1>${content}
<footer><a href="/">Open KerfMesh</a><a href="/privacy">Privacy</a></footer></main></html>`,
 {status,headers:{...accountHeaders,'Content-Type':'text/html; charset=utf-8',
 'Referrer-Policy':'strict-origin-when-cross-origin'}})
}
function account(signedIn,member,google,configured,owner){
 const admin=owner?'<p><a href="/analytics">Owner analytics →</a></p>':''
 const provider=configured&&!signedIn?'<a class="primary" href="/google">Continue with Google</a>':''
 if(!signedIn)return page('Sign up or sign in',provider+`
 <a class="primary" href="/signin-with-chatgpt?return_to=%2Faccount" target="_top">Continue with ChatGPT</a>
 <small>Project files stay on your device. Sign in to save. Return to the original tab to continue.</small>`)
 const logout=admin+(google?'<form method="post" action="/api/google/logout"><button class="primary">Sign out of Google on KerfMesh</button></form>':
  '<p><a href="/signout-with-chatgpt?return_to=%2Faccount" target="_top">Sign out</a></p>')
 if(member)return page('You’re signed in','<p>Return to your original KerfMesh tab and continue saving. You can close this tab.</p>'+logout)
 return page('Join KerfMesh',`<p>You’re signed in and can save to your device. Joining KerfMesh is optional. KerfMesh stores a site-specific account ID and signup date. Projects stay on your device.</p>
 <form method="post" action="/api/join"><button class="primary">Create KerfMesh account</button></form>`+logout)
}
const privacy=`<p>KerfMesh counts workspace page loads and application opens by day in India. Guest page loads and blocked save attempts are counted separately. A first-party cookie holds only today’s date until midnight in India to estimate guest browsers. The counter contains no visitor IDs, search terms, IP addresses or project content.</p>
 <p>Site sign-in uses ChatGPT or, when enabled, Google directly. Google sign-in keeps a short-lived Google ID token in a secure, HTTP-only cookie until sign-out or expiry. Each provider has a separate membership. KerfMesh stores your site-specific ID and signup date only when you choose to join. The app does not save your email or password in its database.</p>
 <p>Projects and camera data stay on your device during local editing and saving. Signing up does not create a cloud backup. Sign in to save a project. Guest editing is available without signing in.</p>
 <p><a href="/account">Manage sign-in</a></p>`
function identity(request){
 const h=request.headers
 return h.get('oai-authenticated-user-email')?h.get('oai-authenticated-user-id'):null
}
async function registered(db,id){
 return !!id&&!!await db.prepare('SELECT 1 FROM members WHERE site_user_id = ?').bind(id).first()
}
function isOwner(request,env){
 const configured=env.KERFMESH_OWNER_EMAIL?.trim().toLowerCase()
 return !!configured&&!!identity(request)&&request.headers.get('oai-authenticated-user-email').trim().toLowerCase()===configured
}
async function analytics(request,env){
 const url=new URL(request.url)
 const setup=url.pathname==='/analytics/google'
 if(request.method!==(setup?'POST':'GET'))return json({error:'Method not allowed'},405)
 if(!identity(request))return page('Owner access','<p>Sign in with the site owner account to view analytics.</p><a class="primary" href="/signin-with-chatgpt?return_to=%2Fanalytics" target="_top">Owner sign-in</a>',401)
 if(!isOwner(request,env))return page('Access denied','<p>Only the site owner can view analytics.</p>',403)
 try{
  if(setup){
   if(request.headers.get('Origin')!==url.origin)return json({error:'Invalid origin'},403)
   return go('/analytics?setup='+(await setClient(request,env)?'saved':'invalid')+'#google')
  }
  const data=await report(env.DB,url.searchParams.get('days'))
  return dashboard(data,accountHeaders,clientForm(await configuredClient(env),!!clientId(env),url.searchParams.get('setup')))
 }catch{return page('Analytics unavailable','<p>Please try again later.</p>',503)}
}
export default {
 async fetch(request,env){
  const {pathname:path,origin}=new URL(request.url)
  const method=request.method,h=request.headers
  const read=method==='GET'
  if((path==='/'||path==='/index.html')&&(read||method==='HEAD')){
   return new Response(read?shell:null,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache',
    'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}})
  }
  if(path==='/privacy'&&read)return page('Privacy',privacy)
  if(path==='/analytics'||path==='/analytics/google')return analytics(request,env)
  if(!['/google','/account','/api/visit','/api/session','/api/save-check','/api/join','/api/open-app','/api/google','/api/google/logout'].includes(path)){
   if(env.ASSETS&&(read||method==='HEAD'))return env.ASSETS.fetch(request)
   return json({error:'Not found'},404)
  }
  const write=path!=='/google'&&path!=='/account'&&path!=='/api/session'
  if(method!==(write?'POST':'GET'))return json({error:'Method not allowed'},405)
  if(write&&h.get('Origin')!==origin)return json({error:'Invalid origin'},403)
  if(path==='/api/google/logout')return googleLogout(go('/account'))
  try{
   const db=env.DB
   if(path==='/api/open-app'){
    if(h.get('X-KerfMesh')!=='1'||!await recordOpen(db,h.get('X-KerfMesh-App')))return json({error:'Invalid application'},400)
    return json({recorded:true})
   }
   const saving=path==='/api/save-check'
   if(saving&&h.get('X-KerfMesh')!=='1')return json({error:'Invalid request'},400)
   const client=hasGoogleToken(request)||['/account','/google','/api/google'].includes(path)?await configuredClient(env):''
   if(path==='/api/google')return exchangeGoogle(request,client,json)
   const google=client&&await googleUser(request,client)
   if(hasGoogleToken(request)&&!google&&['/api/join','/account'].includes(path))return googleLogout(go('/account'))
   const id=google||identity(request)
   if(path==='/google')return client&&!id?googleButton(client,page):go('/account')
   if(path==='/api/join'){
    if(!id)return go('/account')
    await db.prepare('INSERT INTO members(site_user_id) VALUES (?) ON CONFLICT(site_user_id) DO NOTHING').bind(id).run()
    return go('/account')
   }
   if(path==='/api/visit'){
    if(h.get('X-KerfMesh')!=='1')return json({error:'Invalid request'},400)
    await db.prepare("INSERT INTO daily_visits(day_ist,hits) VALUES(date('now','+330 minutes'),1) ON CONFLICT(day_ist) DO UPDATE SET hits=hits+1").run()
   }
   if(!id&&(saving||path==='/api/visit')){
    const response=json({member:false,provider:null,owner:false},saving?401:200)
    // Analytics is best effort and can never authorize saving.
    try{await guestActivity(request,db,response,!saving)}catch{}
    return response
   }
   const member=await registered(db,id)
   const owner=isOwner(request,env)
   // Authentication and explicit membership are independent. Never return identity headers.
   const provider=google?'Google':id?'ChatGPT':null
   return path==='/account'?account(!!id,member,!!google,!!client,owner):json({member,provider,owner})
  }catch{
   if(path==='/google'||path==='/account'||path==='/api/join')return page('Account unavailable','<p>Your project is still open in the editor. Please <a href="/account">retry sign-in</a>.</p>',503)
   return json({error:'Service unavailable'},503)
  }
 }
}
