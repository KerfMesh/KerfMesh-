// Inline, hosted only. Carry one public entry across same-tab guide links.
;(()=>{
 const page=document.currentScript.dataset.kmAcquisition
 const query=new URLSearchParams(location.search)
 if(query.has('offline')||location.hostname==='www.kerfmesh.com'||location.hostname==='kerfmesh.ideallily8192.chatgpt.site')return
 const key='km.acquisition.v1'
 const workspace=page==='home'&&['app','demo','guide','display','section','site','sample','feature'].some(k=>query.has(k))
 function source(){
  if(!document.referrer)return 'direct'
  const url=new URL(document.referrer)
  if(url.origin===location.origin)return
  const host=url.hostname.replace(/^www\./,'')
  if(/^google\.(com|co\.in|co\.uk|com\.au|co\.jp|co\.nz|co\.za|com\.br|com\.sg|com\.hk|com\.sa|com\.pk|ae|ca|de|es|fr|in|it|nl|sa|sg)$/.test(host))return 'google'
  if(host==='bing.com'||host==='cn.bing.com')return 'bing'
  if(['duckduckgo.com','search.yahoo.com','search.brave.com','ecosia.org','yandex.com'].includes(host))return 'other-search'
  return 'referral'
 }
 function count(entry,app){
  const headers={'X-KerfMesh':'1','X-KerfMesh-Page':entry.page,'X-KerfMesh-Source':entry.source}
  if(app){
   headers['X-KerfMesh-App']=app
   const day=t=>Math.floor((t+19800000)/86400000)
   if(day(entry.at)<day(Date.now()))headers['X-KerfMesh-Prior']='1'
  }
  void fetch('/api/acquisition',{method:'POST',headers,credentials:'omit',mode:'same-origin',
   referrerPolicy:'origin',keepalive:true,cache:'no-store'}).then(response=>{
   if(!response.ok)console.warn('KerfMesh acquisition counter unavailable',response.status)
  }).catch(()=>{})
 }
 function open(event){
  try{
   const entry=JSON.parse(sessionStorage.getItem(key))
   sessionStorage.removeItem(key)
   if(entry&&entry.at<=Date.now()&&Date.now()-entry.at<=1800000)count(entry,event.detail)
  }catch{/* Storage is optional. */}
 }
 function start(){
  if(workspace)window.addEventListener('km-app-open',open,{once:true})
  if(['reload','back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type))return
  const from=source()
  if(!from)return
  const entry={page,source:from,at:Date.now()}
  if(!workspace)count(entry)
  try{
   sessionStorage.removeItem(key)
   if(!workspace)sessionStorage.setItem(key,JSON.stringify(entry))
  }catch{/* Private browsing can deny storage. */}
 }
 if(document.prerendering)document.addEventListener('prerenderingchange',start,{once:true})
 else start()
})()
