import {tableCSV} from '../../sdk/studies'
import type {AirAnalysis} from './air-network'
import type {Site} from './site-plan'
import {compareFans,fanEdition,type FanComparison} from './fan-curves'
import {catalogue} from './selection'

type Review=FanComparison&{pa?:number}
export function screenFans(site:Site,analysis:AirAnalysis):Review{
 const critical=analysis.paths.find(p=>p.id===analysis.critical)
 if(site.issues.length)return {rows:[],issue:site.issues[0]}
 if(!critical||analysis.missing.length)return {rows:[],issue:'Needed for blower curves · '+(analysis.missing.join(', ')||'Check the pressure inputs.')}
 const pa=critical.totalPa
 return {...compareFans(analysis.totalFlow,pa,site.v.rho),pa}
}
export function blowerCSV(site:Site,a:AirAnalysis){
 const review=screenFans(site,a)
 if(review.issue||review.pa===undefined)throw Error('Complete the network inputs before export.')
 const headers=['Model','Status','Selected','Closest match','Design m³/h','Design Pa','Available m³/h',
  'Operating m³/h','Operating Pa','Shaft W','Motor hp','Density kg/m³','Blower route','Reference','Edition','PDF page']
 return tableCSV([headers,...review.rows.map(r=>[
  r.name,r.status,site.v.fanChoice===r.name?'Yes':'',review.suggested===r?'Yes':'',a.totalFlow,review.pa!,
  r.available??'',r.operating?.flow??'',r.operating?.pa??'',r.operating?.shaftW??'',r.motorHP,site.v.rho,
  site.fan?site.v.blower:'Connection excluded',catalogue,fanEdition,r.page
 ])])
}
