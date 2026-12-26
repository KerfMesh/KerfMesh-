import type {Strokes} from './actuators'
import type {Changes,Field} from '../studio'
export function strokeFields(rods:number[]):Field[]{
 return rods.map((rod,i)=>({id:'stroke'+i,type:'number',target:'rod-'+rod,path:['Swashplate','Actuators'],
  label:'Stroke '+ 'ABC'[i]+' · #'+(rod+1),unit:'mm',min:-5,max:5,scope:'tool'}))
}
export const strokeValues=(values:Strokes):Changes=>Object.fromEntries(values.map((v,i)=>['stroke'+i,v*1000]))
export const strokeTargets=(c:Changes):Strokes=>[+c.stroke0/1000,+c.stroke1/1000,+c.stroke2/1000]
