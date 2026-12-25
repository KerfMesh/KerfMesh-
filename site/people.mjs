import {applications} from './analytics.mjs'

// The marker identifies a previously observed login, never an authenticated user.
// Access is always recomputed from the provider and the server-side block flag.
const markerName='__Host-km-login'
const markerAttrs='; Path=/; Secure; HttpOnly; SameSite=Lax'
const cleanField=(value,limit)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,limit)||null:null
export function sitePerson(request,id){
 if(!id)return null
 const headers=request.headers
 let name=headers.get('oai-authenticated-user-full-name')
 if(name&&headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8'){
  try{name=decodeURIComponent(name)}catch{name=null}
 }
 return {id,name,email:headers.get('oai-authenticated-user-email')}
}
export async function observe(request,db,person,update=true){
 const current=request.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith(markerName+'='))
 if(!person)return current?markerName+'=; Max-Age=0'+markerAttrs:null
 const {id,nonce}=person
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([id,nonce||''])))
 const marker=markerName+'='+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
 const start=marker!==current
 if(!start&&!update)return null
 await db.prepare(`INSERT INTO user_profiles(site_user_id,display_name,email,last_login,login_count,last_seen)
   VALUES(?,?,?,CASE WHEN ? THEN CURRENT_TIMESTAMP END,?,CURRENT_TIMESTAMP)
   ON CONFLICT(site_user_id) DO UPDATE SET
    display_name=excluded.display_name,email=excluded.email,
    last_login=coalesce(excluded.last_login,user_profiles.last_login),
    login_count=user_profiles.login_count+excluded.login_count,last_seen=CURRENT_TIMESTAMP`)
  .bind(id,cleanField(person.name,160),cleanField(person.email,320),Number(start),Number(start)).run()
 if(!start)return null
 await db.prepare('INSERT INTO user_logins(site_user_id) VALUES (?)').bind(id).run()
 await db.prepare(`DELETE FROM user_logins WHERE site_user_id=? AND event < (
  SELECT event FROM user_logins WHERE site_user_id=? ORDER BY event DESC LIMIT 1 OFFSET 19)`).bind(id,id).run()
 return marker+markerAttrs
}

export async function recordUserApp(db,person,app,open){
 if(!person||!applications.has(app))return
 const {id}=person
 // A focus signal refreshes the last app, without counting another launch.
 const profile=db.prepare(`INSERT INTO user_profiles(site_user_id,display_name,email,last_seen,last_app,app_seen)
   VALUES(?,?,?,CURRENT_TIMESTAMP,?,CURRENT_TIMESTAMP)
   ON CONFLICT(site_user_id) DO UPDATE SET last_app=excluded.last_app,
     app_seen=CURRENT_TIMESTAMP,last_seen=CURRENT_TIMESTAMP WHERE blocked=0`)
   .bind(id,cleanField(person.name,160),cleanField(person.email,320),app)
 if(!open){await profile.run();return}
 await db.batch([profile,db.prepare(`INSERT INTO user_app_usage(site_user_id,app,opens)
   SELECT site_user_id,?,1 FROM user_profiles WHERE site_user_id=? AND blocked=0
   ON CONFLICT(site_user_id,app) DO UPDATE SET opens=opens+1,last_open=CURRENT_TIMESTAMP`).bind(app,id)])
}

const filters={all:'1',recent:"p.blocked=0 AND p.app_seen>=datetime('now','-2 minutes')",paid:"p.plan='Paid'",blocked:'p.blocked=1',joined:'m.joined_at IS NOT NULL'}
export function peopleFilter(url){
 const key=url.searchParams.get('show')
 return Object.hasOwn(filters,key)?key:'all'
}
export async function peopleReport(db,owner,filter,page,size){
 // Older members have no profile until the first owner report or their next visit.
 // Leave their personal details, sign-in dates and usage empty.
 await db.prepare(`INSERT OR IGNORE INTO user_profiles(site_user_id)
  SELECT m.site_user_id FROM members m WHERE NOT EXISTS
  (SELECT 1 FROM user_profiles p WHERE p.site_user_id=m.site_user_id)`).run()
 const from='FROM user_profiles p LEFT JOIN members m USING(site_user_id)'
 const where=filters[filter]
 const stats=await db.prepare(`SELECT count(*) AS total,count(m.joined_at) AS joined,
  count(CASE WHEN ${filters.recent} THEN 1 END) AS recent,
  count(CASE WHEN ${filters.paid} THEN 1 END) AS paid,
  count(CASE WHEN p.blocked THEN 1 END) AS blocked,
  count(CASE WHEN ${where} THEN 1 END) AS matches ${from}`).first()
 const pages=Math.max(1,Math.ceil(stats.matches/size))
 page=Math.min(page,pages)
 const {results}=await db.prepare(`SELECT p.person,p.display_name,p.email,p.plan,p.blocked,p.login_count,
   CASE WHEN p.site_user_id=? THEN 1 ELSE 0 END AS self,
   CASE WHEN substr(p.site_user_id,1,4)='gis:' THEN 'Google' ELSE 'ChatGPT' END AS provider,
   datetime(m.joined_at,'+330 minutes') AS joined,datetime(p.last_login,'+330 minutes') AS login,
   datetime(p.last_seen,'+330 minutes') AS seen,p.last_app,datetime(p.app_seen,'+330 minutes') AS app_time,
   CASE WHEN ${filters.recent} THEN 1 ELSE 0 END AS recent,
   (SELECT json_group_array(json_object('app',app,'count',opens,'time',datetime(last_open,'+330 minutes')))
    FROM user_app_usage a WHERE a.site_user_id=p.site_user_id) AS usage,
   (SELECT json_group_array(signed) FROM (SELECT datetime(signed_in,'+330 minutes') AS signed
     FROM user_logins l WHERE l.site_user_id=p.site_user_id ORDER BY event DESC LIMIT 20)) AS logins
   ${from} WHERE ${where} ORDER BY p.last_seen DESC,p.person DESC LIMIT ? OFFSET ?`)
  .bind(owner,size,(page-1)*size).all()
 const users=results.map(row=>{
  const apps=JSON.parse(row.usage).filter(a=>applications.has(a.app)).map(a=>({...a,name:applications.get(a.app)}))
   .sort((a,b)=>b.count-a.count||b.time.localeCompare(a.time)||a.name.localeCompare(b.name))
  return {...row,apps,history:JSON.parse(row.logins),last:applications.get(row.last_app)||''}
 })
 return {stats,users,page,pages,filter}
}

// Only explicit, idempotent server commands may mutate plan and access.
// The browser receives a numeric directory key, never a provider subject.
const commands=new Map([['block','blocked=1'],['unblock','blocked=0'],['paid',"plan='Paid'"],['free',"plan='Free'"]])
export async function managePerson(request,db,owner){
 if(request.headers.get('Content-Type')?.split(';')[0]!=='application/x-www-form-urlencoded'||
    !request.body||Number(request.headers.get('Content-Length'))>160)return false
 const reader=request.body.getReader()
 let body=''
 for(;;){
  const {value,done}=await reader.read()
  if(done)break
  if(value.byteLength+body.length>160){await reader.cancel();return false}
  body+=new TextDecoder().decode(value)
 }
 const data=new URLSearchParams(body)
 const id=data.get('person'),cmd=commands.get(data.get('action'))
 if(!cmd||data.size!==2||!/^\d{1,15}$/.test(id))return false
 const changed=await db.prepare('UPDATE user_profiles SET '+cmd+' WHERE person=? AND site_user_id<>? RETURNING person')
  .bind(Number(id),owner).first()
 return !!changed
}
