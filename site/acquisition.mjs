export const landingPages=new Map(Object.entries({
 home:'Homepage','duct-planner':'Duct Planner','interior-designer':'Interior Designer',
 '3d-engine':'3D engine','step-file-viewer':'STEP viewer','assembly-motion':'Assembly motion',
 'duct-fabrication':'Duct fabrication','free-3d-room-planner':'3D room planner',
 '2d-floor-plan-creator':'Floor plan','interior-design-cost-calculator':'Interior cost',
 'virtual-furniture-placement':'Furniture placement','wardrobe-design-software':'Wardrobe design',
 'kitchen-design-planner':'Kitchen design','duct-area-calculator':'Duct area',
 'duct-sizing-calculator':'Duct sizing','exhaust-hood-designer':'Hood designer',
 'sheet-metal-cost-calculator':'Sheet metal cost','ductwork-estimation-software':'Ductwork estimate',
 'kitchen-exhaust-airflow-calculator':'Kitchen exhaust airflow','blower-selection-calculator':'Blower selection'
}))
const acquisitionSources=new Map(Object.entries({
 google:'Google',bing:'Bing','other-search':'Other search',referral:'Referral',direct:'Direct or unknown'
}))
export async function recordAcquisition(db,h,apps){
 const source=h.get('X-KerfMesh-Source'),landing=h.get('X-KerfMesh-Page'),app=h.get('X-KerfMesh-App')??''
 if(!acquisitionSources.has(source)||!landingPages.has(landing)||(app&&!apps.has(app)))return false
 // A conversion just after midnight IST belongs to the preceding landing day.
 // The server bounds any adjustment to the first half hour of the day.
 const prior=app&&h.get('X-KerfMesh-Prior')==='1'
 await db.prepare(`INSERT INTO acquisition(day_ist,source,landing,app,hits) VALUES(date('now',?),?,?,?,1)
  ON CONFLICT(day_ist,source,landing,app) DO UPDATE SET hits=hits+1`)
  .bind(prior?'+300 minutes':'+330 minutes',source,landing,app).run()
 return true
}

export async function acquisitionReport(db,start,end,apps){
 const {results}=await db.prepare(`SELECT source,landing,app,SUM(hits) AS hits FROM acquisition
   WHERE day_ist BETWEEN ? AND ? GROUP BY source,landing,app`).bind(start,end).all()
 const sources=new Map(),pages=new Map(),destinations=new Map()
 const total={visits:0,opens:0}
 function add(group,label,metric,count){
  if(!group.has(label))group.set(label,{visits:0,opens:0})
  group.get(label)[metric]+=count
 }
 for(const {source,landing,app,hits} of results){
  if(!acquisitionSources.has(source)||!landingPages.has(landing)||(app&&!apps.has(app)))continue
  const metric=app?'opens':'visits'
  add(sources,acquisitionSources.get(source),metric,hits)
  if(source==='direct'||source==='referral')continue
  total[metric]+=hits
  add(pages,landingPages.get(landing),metric,hits)
  if(app)destinations.set(apps.get(app),(destinations.get(apps.get(app))??0)+hits)
 }
 const rank=map=>[...map].sort((a,b)=>b[1].visits-a[1].visits||a[0].localeCompare(b[0]))
 return {...total,sources:rank(sources),pages:rank(pages),destinations:[...destinations].sort((a,b)=>b[1]-a[1])}
}
