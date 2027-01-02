// Shared by the landing tools and the editor. No scene, routing or workspace imports.
import {section} from '../../sdk/studies'
import {crossSection,pricing} from './section'
import type {V} from './model'

export const legacy={width:6,depth:4,height:3,fromX:.5,fromZ:2,toX:5.5,toZ:2,level:2.45,diameter:250,gap:75,
 beam:'On',beamX:3,beamZ:2,beamW:.4,beamD:2,drop:.65,flow:750,darcy:.02,rho:1.2,elbow:.35,terminal:1,
 target:5,fanPa:200,free:1250,gauge:.8,seam:25,spacing:1.8,metal:110,elbowRate:500,supportRate:300}

export const lengthFields=section('Length',['straightLength','Measured length','m',.001,1000])
export const airFields=section('Air',['flow','Demand','m³/h',1,20000],['target','Speed target','m/s',.1,30],['rho','Air density','kg/m³',.5,2],
  ['darcy','Darcy factor','',.001,.2],['elbow','Elbow K','',0,10],['terminal','Terminal K','',0,100],
  ['fanPa','Fan shutoff','Pa',0,10000],['free','Free flow','m³/h',0,50000])
export const unitField:[string,string,string[]]=['airUnit','Display flow',['m³/h','CFM']]

// Store demand in m³/h. Changing the display unit never converts saved inputs.
const metricPerCfm=60*.3048**3
export function toMetric(n:number,unit:string){return unit==='CFM'?n*metricPerCfm:n}
export function displayFlow(n:number,unit:string){return unit==='CFM'?n/metricPerCfm:n}

export const sizes=[100,125,150,160,180,200,225,250,280,315,355,400,450,500,560,630,710,800]
export function suggestDiameter(flow:number,target:number){
 return sizes.find(d=>flow/3600/(Math.PI*(d/2000)**2)<=target)
}

export function straight(v:V){
 const profile=crossSection(v),lengthM=v.straightLength
 return {profile,v,route:{lengthM},sheetM2:profile.blankMm/1000*lengthM,massKg:profile.kgM*lengthM,
  cost:pricing(v,profile,lengthM,0,0)}
}
