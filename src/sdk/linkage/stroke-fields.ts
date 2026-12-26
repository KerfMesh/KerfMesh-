import type {Strokes} from './actuators'
import type {Changes,Field} from '../studio'
export function strokeFields(rods:number[]):Field[]{
 return rods.map((rod,i)=>({id:'stroke'+i,type:'number',target:'rod-'+rod,path:['Swashplate','Actuators'],
  label:'Stroke '+ 'ABC'[i]+' · #'+(rod+1),unit:'mm',min:-5,max:5,scope:'tool'}))
}
export const strokeValues=(values:Strokes):Changes=>Object.fromEntries(values.map((v,i)=>['stroke'+i,v*1000]))
export const strokeTargets=(c:Changes):Strokes=>[+c.stroke0/1000,+c.stroke1/1000,+c.stroke2/1000]
export function circuitFields():Field[]{
 const base={target:'actuators',path:['Swashplate','Hydraulics'],type:'number',scope:'tool'} as const
 return [
  {...base,path:[...base.path],id:'areaMm2',label:'Piston area',unit:'mm²',min:1,max:1e5},
  {...base,path:[...base.path],id:'flowMlS',label:'Flow per leg',unit:'mL/s',min:.01,max:1e4},
  {...base,path:[...base.path],id:'pressureBar',label:'Pressure limit',unit:'bar',min:0,max:1000}
 ]
}
export const circuit=(v:Changes)=>({areaMm2:+v.areaMm2,flowMlS:+v.flowMlS,pressureBar:Number(v.pressureBar??0)})
