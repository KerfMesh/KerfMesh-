import {selectionDefaults} from './selection'
import {section} from '../../sdk/studies'
import type {Changes} from '../../sdk/studio'
import {profileFields,priceFields,visible} from './section'
import {hoodKeys,hoodVisible} from './hood'

export const directions=['Right','Front','Left','Back']
export const vertical=(way:string)=>way==='Up'||way==='Down'
const axes=[...directions,'Up','Down']
export const limit=24
const slots=Array.from({length:limit},(_,i)=>i+1)
const lengths:Record<string,number>={},headings:Record<string,string>={}
for(const i of slots){lengths['span'+i]=1;headings['way'+i]='Right'}
export const routes=['Through roof','Wall to roof','Outside wall']
export const routeDefaults={blower:'Off',exitWall:'Back',roofLevel:0,fanReach:1,roofInlet:.75,openingWidth:0,openingHeight:0}
export const blowerDefaults={...routeDefaults,...selectionDefaults}
export const blowerFields=section('Blower',
 ['blower','Blower route',['Off',...routes]],['exitWall','Exit wall',directions],
 ['roofLevel','Roof above floor','m',0,50],['roofInlet','Inlet above roof','m',.15,5],
 ['fanReach','Horizontal reach','m',.15,30],
 ['openingWidth','Opening width (0 = unknown)','mm',0,5000],['openingHeight','Opening height (0 = unknown)','mm',0,5000])

export const indoorDefaults={startX:.5,wallGap:475,ceilingGap:150,legCount:0,nextLength:1.5,nextWay:'Right',
 column:'Off',columnX:2.85,columnZ:.55,columnW:.5,columnD:.6,station:'Run',rimLevel:2.05,
 benchWidth:1800,benchDepth:800,benchHeight:900,...lengths,...headings}
export const siteDefaults={...indoorDefaults,...blowerDefaults}
export const siteSections=[
 section('Set out',['startX','Start from left','m',0,30],['wallGap','Back wall to duct edge','mm',0,30000],
  ['ceilingGap','Ceiling to duct top','mm',0,5000],['nextWay','Next direction',axes],
  ['nextLength','Next span','m',.1,30],['legCount','Placed spans','',0,limit,1]),
 section('Column',['column','Column',['Off','On']],['columnX','Centre from left','m',0,30],
  ['columnZ','Centre from back','m',0,30],['columnW','Column width','m',.05,10],['columnD','Column depth','m',.05,10]),
 section('Equipment',['station','At endpoint',['Run','Hood','Grill']],['rimLevel','Rim above floor','m',.5,9],
  ['benchWidth','Table width','mm',300,6000],['benchDepth','Table depth','mm',300,3000],['benchHeight','Worktop height','mm',400,1800]),
 section('Placed spans',...slots.flatMap(i=>[
  ['way'+i,'S'+i+' direction',axes] as [string,string,string[]],
  ['span'+i,'S'+i+' length','m',.1,30] as [string,string,string,number,number]
 ]))]
const shared=new Set(['width','depth','height','gap','spacing',...profileFields.fields.map(f=>f.id),...priceFields.fields.map(f=>f.id)])
export function siteVisible(id:string,v:Changes){
 if(shared.has(id))return visible(id,v)
 if(hoodKeys.has(id))return !id.startsWith('hole')&&hoodVisible(id,v)
 if(!Object.hasOwn(siteDefaults,id))return false
 if(id==='legCount')return false
 if(/^(span|way)/.test(id))return Number(id.replace(/\D/g,''))<=Number(v.legCount)
 return true
}
