import type {Changes} from '../../sdk/studio'
import {section} from '../../sdk/studies'
import {stockIds,panel,priceSkin,skinReport,hoodVisible,canopy,type Hood} from './hood'
import {crossSection} from './section'
import type {V} from './model'

export const transitionDefaults={inWidth:600,inDepth:300,outWidth:400,outDepth:300,axial:500,
 offsetX:0,offsetZ:0,lockX:'Centre',lockZ:'Centre'}
type Fit=typeof transitionDefaults & Hood
export const transitionKeys=new Set(Object.keys(transitionDefaults))
export const transitionFields=[
 section('Ends',['inWidth','Inlet width','mm',10,6000],['inDepth','Inlet depth','mm',10,6000],
  ['outWidth','Outlet width','mm',10,6000],['outDepth','Outlet depth','mm',10,6000],
  ['axial','Axial length','mm',10,10000]),
 section('Alignment',['lockX','Width',['Centre','Left','Right','Free']],['offsetX','Right offset','mm',-6000,6000],
  ['lockZ','Depth',['Centre','Front','Back','Free']],['offsetZ','Back offset','mm',-6000,6000])
]
export function transitionVisible(id:string,v:Changes){
 if(stockIds.has(id))return hoodVisible(id,v)
 if(id==='offsetX')return v.lockX==='Free'
 if(id==='offsetZ')return v.lockZ==='Free'
 return transitionKeys.has(id)
}
function offset(lock:string,manual:number,difference:number){
 if(lock==='Free')return manual
 if(lock==='Centre')return 0
 return ['Left','Front'].includes(lock)?difference/2:-difference/2
}
export function alignment(v:Fit){
 const dx=offset(v.lockX,v.offsetX,v.outWidth-v.inWidth)
 const dz=offset(v.lockZ,v.offsetZ,v.outDepth-v.inDepth)
 const left=(v.inWidth-v.outWidth)/2+dx,front=(v.inDepth-v.outDepth)/2+dz
 return {dx,dz,left,right:v.inWidth-v.outWidth-left,front,back:v.inDepth-v.outDepth-front}
}
export function choose(id:string,choice:string,values:Changes):Changes{
 const c={[id]:choice}
 if(choice!=='Free')return c
 const a=alignment(values as Fit)
 return id==='lockX'?{...c,offsetX:a.dx}:{...c,offsetZ:a.dz}
}
export function transition(v:Fit){
 const a=alignment(v)
 const {left,right,front,back}=a
 const panels=[
  panel('Front',v.inWidth,v.outWidth,v.axial,front,left),
  panel('Back',v.inWidth,v.outWidth,v.axial,back,right),
  panel('Left',v.inDepth,v.outDepth,v.axial,left,back),
  panel('Right',v.inDepth,v.outDepth,v.axial,right,front)
 ]
 return {...a,...priceSkin(v,panels)}
}
export function transitionReport(v:Fit){return skinReport(v,transition(v))}
export function snapshot(v:V){
 let opening
 try{opening=canopy(v).cut}catch{return}
 const p=crossSection(v)
 if(!opening||opening.type!=='Rectangle'||p.round)return
 return {inWidth:opening.w,inDepth:opening.d,outWidth:p.width,outDepth:p.height}
}
