import type {StudyDoc} from '../../sdk/studies'
import type {Changes} from '../../sdk/studio'
import {directions,vertical} from './site-fields'
import {drawing,extend,type Site} from './site-plan'
import {selectTurn,turns} from './pipe-edit'

export function destination(way:string){
 if(way==='Up')return 'Ceiling'
 if(way==='Down')return 'Floor'
 return way+' wall'
}
// SVG angles run clockwise from the positive X axis. The relative joint icons
// are drawn with the entering pipe travelling towards the top of the plan.
export function angle(way:string){return directions.indexOf(way)*90}
export function jointAngle(heading:string,way:string){
 return vertical(heading)||vertical(way)?0:(angle(heading)+90)%360
}
export function aimWall(dx:number,dz:number){
 if(Math.abs(dx)>Math.abs(dz))return dx>0?'Right':'Left'
 return dz>0?'Front':'Back'
}
export type Draft={base:StudyDoc;changes:Changes}
export function editedSite(doc:StudyDoc,s:Site,draft?:Draft):Site{
 if(draft?.base!==doc)return s
 return {...s,v:{...s.v,...draft.changes}}
}
export function stageTurn(doc:StudyDoc,s:Site,way:string):Draft{
 if(!turns(s).some(t=>t.way===way))throw Error('Choose a side wall or continue straight. The pipe cannot turn back on itself.')
 if(way===s.prior||way===s.v.nextWay){
  return {base:doc,changes:{nextWay:way,nextLength:way===s.v.nextWay?s.v.nextLength:doc.values.nextLength}}
 }
 const nextLength=vertical(s.v.nextWay)&&!vertical(way)?doc.values.nextLength:s.v.nextLength
 return {base:doc,changes:{nextLength,...selectTurn(s,way)}}
}
export function append(s:Site,bypass=false):Changes{
 return {...extend(s,bypass),nextWay:s.v.nextWay,nextLength:s.v.nextLength}
}
export type Preview={site?:Site;problem:string}
export function previewTurn(doc:StudyDoc,s:Site):Preview|undefined{
 if(!s.prior||s.v.station!=='Run'||s.prior===s.v.nextWay)return
 try{
  const site=drawing({...doc,values:{...doc.values,...append(s)}})
  return {site,problem:site.issues[0]??''}
 }catch(e){return {problem:(e as Error).message}}
}
// Only reverse the free horizontal tail. Never move earlier pipework or equipment.
export function oppositeTail(doc:StudyDoc,s:Site){
 const n=s.v.legCount,from=String(doc.values['way'+(n-1)])
 if(n<2||s.v.station!=='Run'||vertical(from)||vertical(s.prior)||from===s.prior)return
 const way=directions[(directions.indexOf(s.prior)+2)%4]
 return {way,changes:{['way'+n]:way,nextWay:way}}
}
