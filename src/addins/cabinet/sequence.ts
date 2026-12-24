import type {CutPlan} from '../../sdk/panel-planner'
import {tableCSV} from '../../sdk/studies'
const noMissing=(p:CutPlan)=>{if(p.oversize.length)throw Error('Plan incomplete. Resolve oversize panels first.')}
export function passes(plan:CutPlan,margin:number){
 noMissing(plan)
 return tableCSV([['Order','Part','Sheet','Parent X mm','Parent Y mm','Parent width mm','Parent height mm','Axis','Near edge mm','Travel mm','Material loss mm'],
  ...plan.operations.map(({part,sheet,axis,atMm,parent:p,lengthMm,lossMm},i)=>
   [i+1,part,sheet,p.x+margin,p.y+margin,p.w,p.h,axis,atMm+margin,lengthMm,lossMm])])
}
export function remnants(plan:CutPlan,margin:number){
 noMissing(plan)
 return tableCSV([['Offcut','Sheet','X mm','Y mm','Width mm','Height mm','Area m²','Grain constraint'],
  ...plan.remnants.map((p,i)=>[i+1,p.sheet,p.x+margin,p.y+margin,p.w,p.h,p.w*p.h/1e6,plan.locked?'Along X':'Free'])])
}
