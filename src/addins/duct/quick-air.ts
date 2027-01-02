import {section} from '../../sdk/studies'
import type {Changes} from '../../sdk/studio'
import {airFields} from './run-base'

// These are calculator references, not duct losses or saved project fields.
export const dutyInputs=section('Design basis',
 ['exhaustRate','Specified rate','L/s per m',.1,10000],
 ['staticPa','Static pressure','Pa',0,10000])
export const dutyDefaults={exhaustRate:250,staticPa:100}
const demand=airFields.fields.find(f=>f.id==='flow')!
export function exhaustFlow(v:Changes){
 return Number(v.hoodLength)/1000*Number(v.exhaustRate)*3.6
}
export function flowProblem(key:string,v:Changes){
 if(key!=='exhaust')return
 const q=exhaustFlow(v)
 if(q<demand.min!||q>demand.max!)return 'Planner range is 1–20,000 m³/h. Check the hood length and rate.'
}
export function designBasis(key:string,v:Changes){
 if(key==='exhaust')return {flow:exhaustFlow(v),detail:v.hoodLength+' mm hood × '+v.exhaustRate+' L/s per metre'}
 if(key==='blower')return {flow:Number(v.flow),detail:v.staticPa+' Pa static · '+v.rho+' kg/m³'}
}
