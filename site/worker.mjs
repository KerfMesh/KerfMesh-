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
function account(signedIn,member){
 if(!signedIn)return page('Sign up or sign in',`<p>Use your ChatGPT account to join KerfMesh. You can also create an account on the next screen.</p>
 <a class="primary" href="/signin-with-chatgpt?return_to=%2Faccount" target="_top">Continue with ChatGPT</a>
 <small>To use your Google account, select <b>Continue with Google</b> on the sign-in screen if available.</small>
 <small>Project files stay on your device. Return to your original tab to finish saving.</small>`)
 const logout='<p><a href="/signout-with-chatgpt?return_to=%2Faccount" target="_top">Sign out</a></p>'
 if(member)return page('You’re signed in','<p>Return to your original KerfMesh tab and choose <b>Save to device</b>. You can close this tab.</p>'+logout)
 return page('Join KerfMesh',`<p>Finish signup to skip the invitation on future saves. KerfMesh stores a site-specific account ID and signup date. Projects stay on your device.</p>
 <form method="post" action="/api/join"><button class="primary">Create KerfMesh account</button></form>`+logout)
}
const privacy=`<p>KerfMesh counts workspace page loads by day in India. The counter contains no visitor IDs, search terms, IP addresses or project content.</p>
 <p>ChatGPT manages sign-in. KerfMesh stores your site-specific ID and signup date only when you choose to join. The app does not save your email or password in its database.</p>
 <p>Projects and camera data stay on your device during local editing and saving. Signing up does not create a cloud backup. You can save without an account.</p>
 <p><a href="/account">Manage sign-in</a></p>`
function identity(request){
 const h=request.headers
 return h.get('oai-authenticated-user-email')?h.get('oai-authenticated-user-id'):null
}
async function registered(db,id){
 return !!id&&!!await db.prepare('SELECT 1 FROM members WHERE site_user_id = ?').bind(id).first()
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
  if(!['/account','/api/visit','/api/session','/api/join'].includes(path)){
   if(env.ASSETS&&(read||method==='HEAD'))return env.ASSETS.fetch(request)
   return json({error:'Not found'},404)
  }
  const write=path==='/api/visit'||path==='/api/join'
  if(method!==(write?'POST':'GET'))return json({error:'Method not allowed'},405)
  if(write&&h.get('Origin')!==origin)return json({error:'Invalid origin'},403)
  const id=identity(request)
  try{
   const db=env.DB
   if(path==='/api/join'){
    if(!id)return go('/account')
    await db.prepare('INSERT INTO members(site_user_id) VALUES (?) ON CONFLICT(site_user_id) DO NOTHING').bind(id).run()
    return go('/account')
   }
   if(path==='/api/visit'){
    if(h.get('X-KerfMesh')!=='1')return json({error:'Invalid request'},400)
    await db.prepare("INSERT INTO daily_visits(day_ist,hits) VALUES(date('now','+330 minutes'),1) ON CONFLICT(day_ist) DO UPDATE SET hits=hits+1").run()
   }
   const member=await registered(db,id)
   return path==='/account'?account(!!id,member):json({member})
  }catch{
   if(path==='/account'||path==='/api/join')return page('Account unavailable','<p>Return to the editor to save locally or <a href="/account">retry sign-in</a>.</p>',503)
   return json({error:'Service unavailable'},503)
  }
 }
}
