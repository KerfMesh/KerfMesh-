import {acquisitionReport} from './acquisition.mjs'
export const applications=new Map(Object.entries({
 'kerfmesh.motion':'Motion Lab','kerfmesh.interior':'Interior Designer','kerfmesh.viewer':'Viewer','kerfmesh.drawing':'Drawing',
 'kerfmesh.home':'Home Designer','kerfmesh.assembly':'Assembly Lab','kerfmesh.beam':'Beam Lab',
 'kerfmesh.cabinet':'Cabinet Studio','kerfmesh.climate':'Climate Lab','kerfmesh.duct':'Duct Planner',
 'kerfmesh.layout':'Layout Lab','kerfmesh.services':'Room Services','kerfmesh.sketch':'Sketch Workshop'
}))
export async function recordOpen(db,key){
 if(!applications.has(key))return false
 await db.prepare("INSERT INTO application_opens(day_ist,app,opens) VALUES(date('now','+330 minutes'),?,1) ON CONFLICT(day_ist,app) DO UPDATE SET opens=opens+1").bind(key).run()
 return true
}
const dateKey=ms=>new Date(ms).toISOString().slice(0,10)
// Every guest receives the same date stamp. No visitor identifier or account link.
export async function guestActivity(request,db,response,visit,now=Date.now()){
 const local=now+330*60000,day=dateKey(local)
 const stamp='__Host-km-guest-day='+day
 const seen=request.headers.get('Cookie')?.split(/;\s*/).includes(stamp)
 const first=visit&&!seen
 await db.prepare('INSERT INTO guest_activity(day_ist,browsers,hits,blocked) VALUES (?,?,?,?) ON CONFLICT(day_ist) DO UPDATE SET browsers=browsers+excluded.browsers,hits=hits+excluded.hits,blocked=blocked+excluded.blocked')
  .bind(day,Number(first),Number(visit),Number(!visit)).run()
 if(first){
  const seconds=Math.ceil((86400000-local%86400000)/1000)
  response.headers.append('Set-Cookie',stamp+'; Max-Age='+seconds+'; Secure; HttpOnly; SameSite=Lax; Path=/')
 }
 return response
}
const number=n=>Number(n).toLocaleString('en-IN')
const ratio=(n,d)=>d?(100*n/d).toFixed(2)+'%':'—'
const label=key=>new Date(key+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
export async function report(db,range,instant=Date.now()){
 const n=range==='7'?7:range==='90'?90:30
 const now=instant+330*60000
 const days=Array.from({length:n},(_,i)=>({key:dateKey(now-(n-1-i)*86400000),hits:0,joins:0,opens:0,browsers:0,guestHits:0,blocked:0}))
 const start=days[0].key,end=days[n-1].key
 const query=sql=>db.prepare(sql).bind(start,end)
 const [visits,joins,opens,totals,guests,recent]=await db.batch([
  query('SELECT day_ist AS day,hits FROM daily_visits WHERE day_ist BETWEEN ? AND ?'),
  query("SELECT date(joined_at,'+330 minutes') AS day,count(*) AS joins FROM members WHERE joined_at>=datetime(?,'-330 minutes') AND joined_at<datetime(?,'+1 day','-330 minutes') GROUP BY day"),
  query('SELECT day_ist AS day,app,opens FROM application_opens WHERE day_ist BETWEEN ? AND ?'),
  db.prepare('SELECT count(*) AS users FROM members'),
  query('SELECT day_ist AS day,browsers,hits,blocked FROM guest_activity WHERE day_ist BETWEEN ? AND ?'),
  query(`SELECT datetime(joined_at,'+330 minutes') AS joined,
    CASE WHEN substr(site_user_id,1,4)='gis:' THEN 'Google' ELSE 'ChatGPT' END AS provider
    FROM members WHERE joined_at>=datetime(?,'-330 minutes') AND joined_at<datetime(?,'+1 day','-330 minutes')
    ORDER BY joined_at DESC LIMIT 50`)
 ])
 const dates=new Map(days.map(d=>[d.key,d]))
 for(const r of visits.results)dates.get(r.day).hits=r.hits
 for(const r of joins.results)dates.get(r.day).joins=r.joins
 for(const r of guests.results)Object.assign(dates.get(r.day),{browsers:r.browsers,guestHits:r.hits,blocked:r.blocked})
 const apps=new Map()
 for(const row of opens.results){
  if(!applications.has(row.app))continue
  dates.get(row.day).opens+=row.opens
  const name=applications.get(row.app)
  apps.set(name,(apps.get(name)??0)+row.opens)
 }
 const sum=key=>days.reduce((a,d)=>a+d[key],0)
 const acquisition=await acquisitionReport(db,start,end,applications).catch(()=>null)
 return {days,start,end,acquisition,recent:recent.results,users:totals.results[0].users,hits:sum('hits'),guestHits:sum('guestHits'),blocked:sum('blocked'),joins:sum('joins'),opens:sum('opens'),
  ranked:[...apps].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))}
}
function conversionPanel(data){
 if(!data)return '<section><h2>Search to app</h2><p>Conversion data unavailable.</p></section>'
 const {visits,opens,sources,pages,destinations}=data
 const table=(title,rows)=>`<div class="scroll"><table class="conversion"><thead><tr><th>${title}</th><th>Landings</th><th>Opens</th><th>Rate</th></tr></thead>
 <tbody>${rows.map(([name,r])=>`<tr><td>${name}</td><td>${number(r.visits)}</td><td>${number(r.opens)}</td><td>${ratio(r.opens,r.visits)}</td></tr>`).join('')}</tbody></table></div>`
 return `<section style="margin-bottom:14px"><h2>Search to app · ${ratio(opens,visits)}</h2>
 <p>Search landings · ${number(visits)} &nbsp; First app opens · ${number(opens)}</p><p>First successful launch in the same tab within 30 minutes of landing.</p>
 ${destinations.length?'<p>'+destinations.map(([name,count])=>name+' '+number(count)).join(' · ')+'</p>':''}
 ${pages.length?table('Search landing page',pages):'<p>No search referrals recorded for this period.</p>'}
 ${sources.length?'<details><summary>Compare all sources</summary>'+table('Source',sources)+'</details>':''}
 <p class="note">Estimated from browser referrers on public pages. Missing referrers count as direct or unknown. Storage restrictions and blocked requests can affect the rate. Landings are separate from workspace hits.</p></section>`
}
export const analyticsCSS=`
*{box-sizing:border-box}body{font:14px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#202521;background:#f5f6f5;margin:0}
main,header>div{max-width:1200px;margin:auto;padding:0 4vw}header{background:white;border-bottom:1px solid #dfe3e1}
header>div,.flex,nav,.row,.ticks{display:flex;align-items:center;justify-content:space-between;gap:12px}
header>div{height:68px}header strong img{vertical-align:middle;border-radius:15%;margin-right:4px}header strong{font-size:21px;letter-spacing:-1px}header span{font-size:12px;background:#eef1ef;padding:5px 10px;border-radius:8px;margin-left:10px;color:#3b514a}
a{color:inherit;text-underline-offset:4px}h1,h2,p{margin:0}h1{font-size:clamp(28px,4vw,38px);letter-spacing:-.05em}h2{font-size:18px;letter-spacing:-.03em}
p,small,.ticks,summary,th{color:#53615d}small,.ticks,th{font-size:12px}main{padding-bottom:56px}.flex{margin:32px 0 22px;flex-wrap:wrap}
nav{background:white;padding:4px;border-radius:12px;border:1px solid #dfe3e1;gap:2px}nav a{padding:10px 14px;text-decoration:none;font-weight:550;border-radius:9px}
nav a[aria-current]{color:white;background:#192522}nav a:hover:not([aria-current]){background:#edf2ef}
.cards,.plots{display:grid;gap:14px;grid-template-columns:repeat(4,1fr);margin-bottom:14px}
article,section,details{padding:22px;background:white;border:1px solid #dfe3e1;border-radius:16px;min-width:0}
article strong{font-size:clamp(24px,3vw,36px);letter-spacing:-.045em;display:block;margin:8px 0 2px}article:first-child{background:#162c28;color:white}
article:first-child :is(p,small){color:#c5d7d0}.plots{grid-template-columns:1.5fr 1fr}section>p{font-size:13px;margin:3px 0 12px}
.bars{display:flex;align-items:end;height:181px;gap:clamp(1px,.25vw,4px);border-bottom:1px solid #bbc8c2;background:repeating-linear-gradient(0deg,#eaf0ed 0 1px,transparent 1px 25%)}
.bars div{flex:1;max-height:100%;background:#277b68;border-radius:3px 3px 0 0}.bars div:hover{background:#112e29}.ticks{margin-top:7px}
.rank{max-height:284px;overflow:auto;padding-right:5px}.row{margin:12px 0 5px;gap:6px}.row b{font-weight:600}.track{height:7px;border-radius:5px;background:#eef1ef}.track div{height:100%;background:#254940;border-radius:5px}
details{margin-top:14px}summary{font-weight:600;cursor:pointer}table{width:100%;text-align:right;border-collapse:collapse;white-space:nowrap;margin-top:12px}
td,th{border-bottom:1px solid #e6ebe8;padding:10px}td:first-child,th:first-child{text-align:left}.scroll{overflow:auto;max-height:370px}th{position:sticky;top:0;background:white}
.note{font-size:13px;margin:20px 2px}.empty{padding:40px 0;font-size:15px}code{overflow-wrap:anywhere}.setup{display:flex;flex-wrap:wrap;gap:10px;margin-top:6px}.setup input,.setup button{padding:12px 14px;border:1px solid #c3cfca;border-radius:9px;font:inherit}.setup input{flex:1;min-width:170px}.setup button{color:white;background:#192522;cursor:pointer}footer{margin-top:20px;display:flex;gap:18px;flex-wrap:wrap}
@media(max-width:820px){.cards{grid-template-columns:repeat(2,minmax(0,1fr))}.plots{grid-template-columns:1fr}.cards,.plots{gap:10px}article,section,details{padding:15px}.flex{margin:20px 0 14px}article p{font-size:13px}}
@media(max-width:600px){.conversion :is(th,td){padding:8px 4px;font-size:12px}.conversion :is(th,td):first-child{white-space:normal;overflow-wrap:anywhere}}
@media(max-width:390px){header span{display:none}article{padding:11px}nav a{padding:9px 12px}article strong{font-size:22px}}`
export function dashboard(data,headers,settings){
 const {days,start,end,users,hits,joins,opens,ranked}=data
 const peak=Math.max(...days.map(d=>d.hits))
 const card=(title,value,note)=>`<article><p>${title}</p><strong>${value}</strong><small>${note}</small></article>`
 const chart=days.map(d=>`<div title="${d.key} · ${d.hits} hits" style="height:${d.hits?Math.max(1,d.hits/peak*100):0}%"></div>`).join('')
 const list=ranked.map(([name,count])=>`<div class="row"><span>${name}</span><b>${number(count)} <small>· ${Math.round(count/opens*100)}%</small></b></div><div class="track"><div style="width:${count/ranked[0][1]*100}%"></div></div>`).join('')
 const registrations=data.recent.map(r=>`<tr><td>${r.joined}</td><td>${r.provider}</td></tr>`).join('')
 const rows=days.slice().reverse().map(d=>`<tr><td>${d.key}</td><td>${number(d.hits)}</td><td>${number(d.browsers)}</td><td>${number(d.guestHits)}</td><td>${number(d.blocked)}</td><td>${number(d.joins)}</td><td>${ratio(d.joins,d.hits)}</td><td>${number(d.opens)}</td></tr>`).join('')
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Owner analytics | KerfMesh</title><link rel="icon" href="/favicon.svg?v=k3d3"><style>${analyticsCSS}</style>
<header><div><div><strong><img src="/k3d.webp?v=k3d3" width="33" height="25" alt=""> KerfMesh</strong><span>Owner only</span></div><a href="/">Open workspace ↗</a></div></header>
<main><div class="flex" style="margin:18px 0"><nav aria-label="Owner tools"><a aria-current="page" href="/analytics">Overview</a><a href="/analytics/users">Users &amp; activity →</a><a href="/analytics/phone">Phone server</a></nav></div><div class="flex"><div><h1>Site analytics</h1><p>${label(start)} – ${label(end)} ${end.slice(0,4)} · IST · Includes today</p></div>
<nav aria-label="Reporting period">${[7,30,90].map(n=>`<a href="/analytics?days=${n}" ${n===days.length?'aria-current="page"':''}>${n} days</a>`).join('')}</nav></div>
<div class="cards">${card('Page hits',number(hits),number(days.at(-1).hits)+' today')}${card('Registered users',number(users),'All time')}${card('New signups',number(joins),number(days.at(-1).joins)+' today')}${card('Signup conversion',ratio(joins,hits),'Signups per 100 hits')}</div>
<div class="plots"><section><h2>Daily hits</h2><p>Peak of ${number(peak)} · ${number(Math.round(hits/days.length))} daily average</p>
<div class="bars" role="img" aria-label="Hits per day. Exact values in daily breakdown.">${chart}</div><div class="ticks"><span>${label(start)}</span><span>${label(days[Math.floor(days.length/2)].key)}</span><span>${label(end)}</span></div></section>
<section><h2>Most used applications</h2><p>${number(opens)} opens · Share of all opens</p><div class="rank">${list||'<p class="empty">No application opens recorded in this period.</p>'}</div></section></div>
${conversionPanel(data.acquisition)}
<section><h2>Guest activity</h2>
<p>Estimated browsers per day. The same browser can count again tomorrow or after clearing cookies.</p>
<div class="cards">${card('Guest browsers',number(days.at(-1).browsers),'Today · IST')}${card('Guest hits',number(data.guestHits),'Selected period')}${card('Guest share',ratio(data.guestHits,hits),'Of all page hits')}${card('Blocked saves',number(data.blocked),'Guest attempts')}</div>
<p>Guest tracking starts with v92. Blocked saves count attempts, including retries. No guest names or identifiers are stored.</p></section>
<details open><summary>Daily breakdown</summary><div class="scroll"><table><thead><tr><th>Date (IST)</th><th>Hits</th><th>Guest browsers</th><th>Guest hits</th><th>Blocked saves</th><th>Signups</th><th>Conversion</th><th>App opens</th></tr></thead><tbody>${rows}</tbody></table></div></details>
<details open><summary>Recent registrations</summary><p class="note">Latest 50 accounts in this period. A registration counts when someone chooses Create KerfMesh account. Open Users &amp; activity for sign-in and usage details.</p>
${registrations?'<div class="scroll"><table><thead><tr><th>Signed up (IST)</th><th>Provider</th></tr></thead><tbody>'+registrations+'</tbody></table></div>':'<p class="empty">No registrations in this period.</p>'}</details>
<p class="note">Hits include reloads. Conversion compares signups with page loads, so repeat visits affect the rate. A dash means zero hits. App opens count successful launches and switches from v90 onward. Earlier days have no app data. Dates before tracking began show zero recorded activity.</p>
${settings}<footer><a href="/account">Account</a><a href="/analytics?days=${days.length}">Refresh</a></footer></main></html>`,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'same-origin'}})
}
