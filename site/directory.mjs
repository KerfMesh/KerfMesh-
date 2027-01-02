import {analyticsCSS} from './analytics.mjs'

const directoryStyle=`
.topbar,.groups,.personHead,.actions,.pages,.appRow,.personFoot,.identity,.chips{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.topbar,.pages,.personHead,.personFoot,.appRow{justify-content:space-between}
.topbar{margin:26px 0 16px}.topbar p{max-width:52ch}.groups{gap:6px;margin:18px 0}
.button,.groups a,.manage button{min-height:44px;padding:11px 15px;border-radius:10px;font:600 14px/1.45 system-ui;border:1px solid #cfdad5;display:inline-flex;align-items:center;justify-content:center;background:white;text-decoration:none;color:#213633;cursor:pointer}
.button.solid,.groups [aria-current]{background:#173730;color:white;border-color:#173730}
.groups a{border-radius:24px;padding:9px 13px}.groups b{margin-left:8px;font-weight:450}
.people{display:grid;gap:14px;grid-template-columns:repeat(2,minmax(0,1fr))}
.person{padding:20px;display:flex;flex-direction:column;gap:15px;box-shadow:0 2px 3px #10292005}
.identity{flex-wrap:nowrap;min-width:0;flex:1 1 220px}.identity>div{min-width:0;overflow-wrap:anywhere}
.person h2{font-size:18px;line-height:1.3}.identity p{font-size:14px}.portrait{width:42px;height:42px;border-radius:50%;background:#e5efec;color:#205647;display:grid;place-items:center;font-size:17px;flex:none}
.chips{gap:5px}.chip{display:inline-block;border-radius:7px;padding:4px 8px;font-weight:600;font-size:12px;background:#edf1ef;color:#4b5e57}
.chip.live{background:#d7f4e6;color:#105c41}.chip.paid{color:#304f84;background:#e9effe}.chip.bad,.manage .bad{color:#962b1a;background:#fff0ed}
dl{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:0;border-top:1px solid #e7ece9;padding-top:14px}
dt{color:#596b65;font-size:12px}dd{margin:2px 0 0;font-weight:600;font-size:14px;overflow-wrap:anywhere}
dd small{display:block;font-weight:400}.personFoot{margin-top:auto;color:#55675f;font-size:13px}
.person details{border-radius:10px;margin:0;padding:0;border:0}
.person summary{padding:12px;background:#f3f6f5;color:#1a4038;border-radius:9px;min-height:44px}
.person details[open] summary{margin-bottom:12px}.person h3{font-size:14px;margin:18px 0 6px}
.appRow{padding:8px 0;border-bottom:1px solid #e9eeeb}.manage{margin:12px 0 0;display:flex;gap:8px;flex-wrap:wrap}
.history{max-height:160px;overflow:auto;padding-left:22px;margin:6px 0}.history li{padding:4px}
.pages{margin:18px 0}.hint,.notice{font-size:13px;margin:10px 0 16px;max-width:85ch}
.notice{padding:12px;border-radius:10px;background:#e0f4e9;color:#0c5439}.empty{padding:28px}
.downloads{margin-top:16px}.downloads a{display:inline-block;padding:12px}
@media(max-width:840px){.people{grid-template-columns:1fr}.person{padding:16px}.topbar{margin-top:18px}}
@media(max-width:400px){.person{padding:13px}dd{font-size:13px}.groups a,.button{padding:9px 11px}dl{gap:10px}.identity{flex-basis:100%}}
`
const safeText=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const shortTime=t=>t?safeText(t.slice(0,16)):'—'
const userPath=(filter,index)=>'/analytics/users?show='+filter+'&amp;page='+index
const downloadPath=(filter,index)=>'/analytics/users.xlsx?show='+filter+'&amp;page='+index
function userCard(u,filter,page){
 const label=u.display_name||u.email||(u.login_count?'Name unavailable':'Earlier registration')
 const initial=(Array.from(label)[0]||'?').toUpperCase()
 const favorite=u.apps[0]
 const usage=u.apps.map(a=>`<div class="appRow"><span>${safeText(a.name)}<br><small>${shortTime(a.time)}</small></span><b>${a.count} ${a.count===1?'open':'opens'}</b></div>`).join('')
 const logins=u.history.map(t=>'<li>'+safeText(t)+'</li>').join('')
 const manage=u.self?'<p>Owner access is protected.</p>':`
 <p class="hint">Plan changes only update the account label. Blocking disables saves and joining. Public guest editing remains available.</p>
 <form class="manage" method="post" action="/analytics/users/manage?show=${filter}&amp;page=${page}">
 <input type="hidden" name="person" value="${u.person}">
 <button name="action" value="${u.plan==='Free'?'paid':'free'}">Mark as ${u.plan==='Free'?'Paid':'Free'}</button>
 <button class="${u.blocked?'':'bad'}" name="action" value="${u.blocked?'unblock':'block'}">${u.blocked?'Unblock':'Block'} account</button>
 </form>`
 return `<section class="person" aria-label="${safeText(label)}">
 <div class="personHead"><div class="identity"><b class="portrait" aria-hidden="true">${safeText(initial)}</b>
 <div><h2>${safeText(label)}</h2><p>${u.display_name?safeText(u.email||'Email unavailable'):u.email?'Name unavailable':u.login_count?'Email unavailable':'Profile available after next visit'}</p></div></div>
 <div class="chips">${u.self?'<span class="chip">Owner</span>':''}
 ${u.blocked?'<span class="chip bad">Blocked</span>':u.recent?'<span class="chip live">Active recently</span>':''}
 <span class="chip ${u.plan==='Paid'?'paid':''}">${u.plan}</span></div></div>
 <dl>
 <div><dt>Last login</dt><dd>${shortTime(u.login)}</dd></div>
 <div><dt>Total logins</dt><dd>${u.login_count||'—'}</dd></div>
 <div><dt>Last app</dt><dd>${safeText(u.last||'—')}<small>${shortTime(u.app_time)}</small></dd></div>
 <div><dt>Most used</dt><dd>${favorite?safeText(favorite.name)+'<small>'+favorite.count+(favorite.count===1?' open':' opens')+'</small>':'—'}</dd></div>
 <div><dt>Registered</dt><dd>${u.joined?shortTime(u.joined):'Not joined'}</dd></div>
 <div><dt>Last seen</dt><dd>${shortTime(u.seen)}</dd></div></dl>
 <div class="personFoot"><span>${u.provider} · #${u.person}</span><span>${u.apps.reduce((sum,a)=>sum+a.count,0)} app opens</span></div>
 <details><summary>Activity &amp; account</summary>
 <h3>Applications</h3>${usage||'<p>No signed-in app opens recorded.</p>'}
 <h3>Recent logins · IST</h3>${logins?'<ol class="history">'+logins+'</ol>':'<p>No observed sign-ins yet.</p>'}
 <h3>Account access</h3>${manage}</details>
 </section>`
}
export function directory(data,headers,saved){
 const {users,page,pages,stats:s,filter}=data
 const tabs=[['all','All',s.total],['recent','Active recently',s.recent],['joined','Registered',s.joined],['paid','Paid',s.paid],['blocked','Blocked',s.blocked]]
 const filters=tabs.map(([key,title,n])=>`<a href="${userPath(key,1)}" ${key===filter?'aria-current="page"':''}>${title} <b>${n}</b></a>`).join('')
 const files=Math.ceil(s.matches/1000)
 const exports=files<=1?'':'<details class="downloads" id="export"><summary>Download Excel files · 1,000 users per file</summary>'+
  Array.from({length:files},(_,i)=>`<a href="${downloadPath(filter,i+1)}">${i*1000+1}–${Math.min(s.matches,(i+1)*1000)}</a>`).join('')+'</details>'
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>Users and activity | KerfMesh</title><link rel="icon" href="/favicon.svg?v=k3d3"><style>${analyticsCSS}${directoryStyle}</style>
 <header><div><div><strong><img src="/k3d.webp?v=k3d3" width="33" height="25" alt=""> KerfMesh</strong><span>Owner only</span></div><a href="/analytics">← Analytics</a></div></header>
 <main><div class="topbar"><div><h1>Users &amp; activity</h1><p>Sign-ins and optional registrations · Times in IST</p></div>
 <div class="actions"><a class="button" href="${userPath(filter,page)}">Refresh</a>
 <a class="button solid" href="${files>1?'#export':downloadPath(filter,1)}">Export Excel ↓</a></div></div>
 ${saved?'<p role="status" class="notice">Account updated.</p>':''}
 <div class="groups" role="navigation" aria-label="Account filters">${filters}</div>
 <p class="hint">Active recently means an app reported activity within two minutes. Login counts reflect observed browser sessions. Each sign-in provider has its own account. A dash means no recorded data.</p>
 ${exports}
 <div class="people">${users.map(u=>userCard(u,filter,page)).join('')||'<section class="empty"><h2>No users in this view</h2><p>Profiles appear after sign-in. Guest visits are counted separately in Analytics.</p></section>'}</div>
 <div class="pages">${page>1?'<a class="button" href="'+userPath(filter,page-1)+'">← Previous</a>':''}
 <span>Page ${page} of ${pages} · ${s.matches} accounts</span>${page<pages?'<a class="button" href="'+userPath(filter,page+1)+'">Next →</a>':''}</div>
 <p class="hint">Exports contain personal information for the selected filter. Keep them private. Only new activity since this feature launched can be shown.</p>
 </main></html>`,{headers:{...headers,'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'same-origin'}})
}
