// Owner-only, server-rendered preference. Never accept or render a client secret.
export function clientId(env){
 const key=env.GOOGLE_CLIENT_ID
 return typeof key==='string'&&/^\d{3,32}-[a-zA-Z0-9_-]{5,128}\.apps\.googleusercontent\.com$/.test(key)?key:''
}
export async function configuredClient(env){
 if(clientId(env))return clientId(env)
 const row=await env.DB.prepare('SELECT public_id FROM google_client WHERE singleton=1').first()
 return clientId({GOOGLE_CLIENT_ID:row?.public_id})
}
export function googlePreference(value=''){
 /** @type {import('../src/sdk/studio').Binding} */
 const binding={
  document:'kerfmesh.owner',revision:()=>0,
  fields:()=>[{id:'google.clientId',target:'owner.google',label:'Google Web client ID',type:'text',unit:'',
   path:['Owner','Authentication','Google'],scope:'preference',trackable:false,description:'Public Web application ID ending in .apps.googleusercontent.com'}],
  read:()=>value,
  validate:changes=>{if(!clientId({GOOGLE_CLIENT_ID:changes['google.clientId']}))throw Error('Invalid client ID')},
  commit:changes=>{value=String(changes['google.clientId'])},
  locate(){},undo(){},redo(){}
 }
 return binding
}
export async function setClient(request,env){
 if(clientId(env)||!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')||
  !request.body||Number(request.headers.get('Content-Length'))>512)return false
 const reader=request.body.getReader()
 let text=''
 for(;;){
  const item=await reader.read()
  if(item.done)break
  text+=new TextDecoder().decode(item.value)
  if(text.length>512){await reader.cancel();return false}
 }
 const form=new URLSearchParams(text)
 const preference=googlePreference()
 const id=preference.fields()[0].id
 const changes={[id]:(form.get(id)??'').trim()}
 try{preference.validate(changes);preference.commit(changes)}catch{return false}
 await env.DB.prepare('INSERT INTO google_client(singleton,public_id) VALUES (1,?) ON CONFLICT(singleton) DO UPDATE SET public_id=excluded.public_id').bind(preference.read(id)).run()
 return true
}
export function clientForm(client,locked,notice){
 const field=googlePreference().fields()[0]
 const message=notice==='saved'?'Client ID saved. Test sign-in from the account page.':notice==='invalid'?'Invalid client ID. Copy the public Web application ID.':''
 return `<details id="google" ${message||!client?'open':''}><summary>Direct Google sign-in · ${client?'Configured':'Setup required'}</summary>
 ${message?'<p role="status" class="note">'+message+'</p>':''}
 ${locked?'<p>Managed in hosting settings.</p>':`<p class="note">Create a Web application in <a href="https://console.cloud.google.com/auth/clients" target="_blank" rel="noreferrer">Google Cloud</a>. Add this authorized JavaScript origin <code>https://kerfmesh.ideallily8192.chatgpt.site</code>. Use only the public client ID. Keep your client secret private.</p>
 <form method="post" action="/analytics/google"><label for="client">${field.label}</label><div class="setup"><input required id="client" data-field="${field.id}" name="${field.id}" autocomplete="off" spellcheck="false" maxlength="189" value="${client}" placeholder="…apps.googleusercontent.com"><button>Save client ID</button></div></form>`}
 ${client?'<p class="note"><a href="/google" target="_blank" rel="noopener">Test direct Google sign-in ↗</a></p>':''}</details>`
}
