import {tableCSV,type StudyDoc} from '../../sdk/studies'
import type {Changes} from '../../sdk/studio'
import {spec} from './model'
import {drawing,type Site} from './site-plan'
import {analyzeAir,kLabels,type AirAnalysis} from './air-network'
import {sizeAir} from './air-sizing'

export const airInputs=new Map(spec.sections.flatMap(g=>g.fields).map(f=>[f.id,f]))
const lossLabels=new Map(Object.entries(kLabels))

// Numeric edits stay in the preview until their original registered commands are applied.
function check(changes:Changes){
 for(const [key,value] of Object.entries(changes)){
  const f=airInputs.get(key)
  if(!f)throw Error('Unknown field.')
  if(f.type!=='number')continue
  const n=Number(value)
  if(lossLabels.has(key)&&n<0&&n!==-1)throw Error('Enter a non-negative loss coefficient or leave it blank.')
  if(!Number.isFinite(n)||n<f.min!||n>f.max!)throw Error('Check '+f.label+' ('+f.min+'–'+f.max+' '+f.unit+').')
 }
}
function trial(doc:StudyDoc,changes:Changes){
 check(changes)
 const site=drawing({...doc,values:{...doc.values,...changes}})
 if(site.issues.length)throw Error(site.issues[0])
 return site
}
export function reviewAir(doc:StudyDoc,changes:Changes){
 try{
  const site=trial(doc,changes)
  return {site,analysis:analyzeAir(site),problem:''}
 }catch(e){return {problem:(e as Error).message}}
}
export function reviewSizes(doc:StudyDoc,changes:Changes,site:Site,a:AirAnalysis){
 if(!a.spans.length)return {rows:[],problem:'Enter airflow for every outlet before sizing.'}
 const {rows,issues,changes:sizes}=sizeAir(site,a.spans)
 if(issues.length)return {rows,problem:issues.join(' ')}
 const proposed={...changes,...sizes}
 try{
  const plan=trial(doc,proposed)
  const after=analyzeAir(plan)
  if(after.spans.some(l=>l.speedMps>site.v.target+1e-7))throw Error('A span is still above target. Review the size locks.')
  return {rows,problem:'',proposed,plan,after,changed:Object.keys(sizes).length>0}
 }catch(e){return {rows,problem:'Proposed sizes do not fit. '+(e as Error).message}}
}
export function pressureCSV(site:Site,a:AirAnalysis){
 if(!a.critical||a.missing.length)throw Error('Complete the path inputs before export.')
 const {v}=site
 const headers=['Path','Flow m³/h','Peak m/s','Friction Pa','Fittings Pa','Other Pa','Total Pa','Critical','Hood']
 const hoods=new Set(site.branchHoods.map(e=>e.id))
 if(site.equipment)hoods.add('Main')
 const rows=a.paths.map(p=>[p.id,p.flow,p.peakMps,p.straightPa,p.fittingsPa,p.additionalPa,p.totalPa,
  p.id===a.critical?'Yes':'',hoods.has(p.id)?'Yes':''])
 const assumptions=[['Total m³/h',a.totalFlow],['Density kg/m³',v.rho],['Darcy factor',v.darcy],['Elbow K',v.elbow],['Terminal K',v.terminal]]
 for(const [id,label] of lossLabels){
  const n=Number((v as Changes)[id])
  if(n>=0)assumptions.push([label,n])
 }
 return tableCSV([headers,...rows,...assumptions.map(r=>[...r,...Array(headers.length-r.length).fill('')])])
}
