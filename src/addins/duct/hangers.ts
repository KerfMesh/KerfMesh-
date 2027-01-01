import type {XYZ} from '../../sdk/contracts'
import type {Obstruction} from '../../sdk/routing'
import {tableCSV} from '../../sdk/studies'

type Span={id:string;start:XYZ;end:XYZ;lengthM:number;massKg:number}
type Config={spacing:number;level:number;height:number;sectionHeight:number;gap:number}
function intersections(x:number,z:number,v:Config,obstacles:Obstruction[]){
 const pad=v.gap/1000,base=v.level+v.sectionHeight/2000
 return obstacles.filter(o=>o.max[1]>=base-pad&&o.min[1]<=v.height+pad&&
  x>=o.min[0]-pad&&x<=o.max[0]+pad&&z>=o.min[2]-pad&&z<=o.max[2]+pad).map(o=>o.id)
}
function positions(span:Span,v:Config,obstacles:Obstruction[],count:number){
 const {id,start:a,end:b,lengthM,massKg}=span
 return Array.from({length:count},(_,j)=>{
  const t=(j+.5)/count,x=a[0]+t*(b[0]-a[0]),z=a[2]+t*(b[2]-a[2])
  return {id:id+'-'+(j+1),x,z,sectionHeight:v.sectionHeight,dropM:v.height-v.level-v.sectionHeight/2000,tributaryM:lengthM/count,
   steelN:massKg*9.80665/count,blockers:intersections(x,z,v,obstacles)}
 })
}
// Bounded equal-spacing alternatives. Keeping the original conflicted layout
// on failure makes it possible to see exactly what needs manual attention.
export function hangers(span:Span,v:Config,obstacles:Obstruction[]){
 const count=Math.ceil(span.lengthM/v.spacing)
 if(!Number.isInteger(count)||count<1||count>60||!Number.isFinite(span.massKg)||span.massKg<=0)
  throw Error('Invalid support span.')
 const initial=positions(span,v,obstacles,count)
 for(let extra=0;extra<=8;extra++){
  const supports=extra?positions(span,v,obstacles,count+extra):initial
  if(supports.every(p=>!p.blockers.length))return {supports,extra,resolved:true}
 }
 return {supports:initial,extra:0,resolved:false}
}
type Hanger=ReturnType<typeof hangers>['supports'][number]
export function scheduleCSV(supports:Hanger[]){
 if(!supports.length||supports.some(p=>p.blockers.length))throw Error('Resolve the support conflicts first.')
 return tableCSV([['Candidate','X m','Z m','Drop m','Tributary m','Straight material only N','Review'],
  ...supports.map(p=>[p.id,p.x,p.z,p.dropM,p.tributaryM,p.steelN,'Unverified. Excludes fittings, attachments and capacity.'])])
}
