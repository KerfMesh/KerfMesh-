import {tableCSV} from '../../sdk/studies'
import {analyzeAir,type AirAnalysis} from './air-network'
import type {AirBalance} from './air-balance'
import type {Site} from './site-plan'

// Run just the air calculation for the predicted open flows. Keep the
// drawing, original demand, saved project and all prices unchanged.
export function beforeBalance(site:Site,balance:AirBalance){
 if(!balance.rows.length||balance.issue)return
 const flows:Record<string,number>={}
 for(const row of balance.rows){
  if(row.unbalancedFlow===undefined)return
  flows[row.id==='Main'?'flow':'air'+row.id.slice(1)]=row.unbalancedFlow
 }
 const open={...site,v:{...site.v,...flows}}
 return {site:open,analysis:analyzeAir(open)}
}
export function balanceCSV(site:Site,a:AirAnalysis,b:AirBalance){
 if(b.issue||!b.rows.length||!a.critical||a.missing.length)throw Error('Complete the balance inputs before export.')
 return tableCSV([
  ['Outlet','Predicted open m³/h','Design m³/h','Path Pa','Add Pa','Equivalent K','Balanced Pa','Critical','Total m³/h','Density kg/m³'],
  ...b.rows.map(r=>[r.id,r.unbalancedFlow!,r.flow,r.balancedPa-r.trimPa,r.trimPa,r.trimK,r.balancedPa,
   r.id===a.critical?'Yes':'',a.totalFlow,site.v.rho])
 ])
}
