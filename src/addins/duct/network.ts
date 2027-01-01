import {section} from '../../sdk/studies'
import type {Changes} from '../../sdk/studio'
import type {XYZ} from '../../sdk/contracts'
import type {Obstruction} from '../../sdk/routing'
import type {V} from './model'
import {crossSection} from './section'
import {limit} from './site-fields'
import {hangers} from './hangers'

type Profile=ReturnType<typeof crossSection>
type Part={a:XYZ;b:XYZ;p:Profile;taperM:number;id:string;lengthM:number;bounds:Obstruction}
export const branchSlots=[1,2,3,4,5,6,7,8]
const sizes=section('Span sizes'),outlets=section('Branches')
const fields:Changes={}
for(let i=1;i<=limit;i++){
 sizes.fields.push(...section(sizes.name,['size'+i,'S'+i+' width / diameter (0 inherits)','mm',0,1600],
  ['high'+i,'S'+i+' height (0 inherits)','mm',0,1600]).fields)
 Object.assign(fields,resizeEdit(i,0,0))
}
for(const i of branchSlots){
 const name='B'+i+' '
 outlets.fields.push(...section(outlets.name,['parent'+i,name+'parent span (0 off)','',0,limit,1],
  ['kind'+i,name+'junction',['T','Y']],['side'+i,name+'side',['Left','Right']],
  ['at'+i,name+'distance from span start','m',.05,30],['reach'+i,name+'length','m',.1,30],
  ['outlet'+i,name+'width / diameter','mm',80,1600],['tall'+i,name+'height','mm',80,1600]).fields)
 Object.assign(fields,clearBranch(i))
}
export const networkDefaults={...fields,siteBeam:'Off',teeRate:0,wyeRate:0,reducerRate:0}
export const networkSections=[sizes,outlets,section('Fitting rates',['teeRate','T junction','₹',0,1000000],
 ['wyeRate','Y junction','₹',0,1000000],['reducerRate','Transition','₹',0,1000000]),section('Site beam',['siteBeam','Site beam',['Off','On']])]
export function resizeEdit(span:number,width:number,height:number):Changes{
 return {['size'+span]:width,['high'+span]:height}
}
export function branchEdit(slot:number,parent:number,kind:'T'|'Y',side:'Left'|'Right',atM:number,lengthM:number,width:number,height:number):Changes{
 return {['parent'+slot]:parent,['kind'+slot]:kind,['side'+slot]:side,['at'+slot]:atM,['reach'+slot]:lengthM,
  ['outlet'+slot]:width,['tall'+slot]:height}
}
export function clearBranch(i:number){return branchEdit(i,0,'T','Right',.5,1,160,160)}
export function networkVisible(id:string,v:Changes){
 if(!Object.hasOwn(networkDefaults,id))return
 if(v.task!=='Site drawing')return false
 if(!/\d$/.test(id))return true
 const i=Number(id.replace(/\D/g,''))
 if(/^(high|tall)/.test(id)&&v.profile!=='Rectangular sheet')return false
 if(/^(high|size)/.test(id))return i<=Number(v.legCount)
 return Number(v['parent'+i])>0
}

function local(v:V,width:number,height:number){
 if(width<80||width>(v.profile.startsWith('Round')?800:1600))throw Error('Check local size. Round diameters are 80–800 mm and sheet sides are 80–1600 mm.')
 if(v.profile==='Rectangular sheet'&&(height<80||height>1600))throw Error('Use a height of 80–1600 mm.')
 return crossSection(v,{width,height})
}
export function spanSize(v:V,values:Changes,i:number,fromP:Profile,vertical:boolean,length:number){
 const w=Number(values['size'+i]),h=Number(values['high'+i])
 if(!w&&!h)return {p:fromP,fromP,taperM:0}
 if(vertical)throw Error('Change size on a horizontal span before the riser.')
 const p=local(v,w||fromP.width,h||fromP.height)
 const taperM=p.label===fromP.label?0:.3
 if(taperM&&length<.4)throw Error('S'+i+' needs at least 0.4 m for a 300 mm transition and straight outlet.')
 return {p,fromP,taperM}
}
// Stationing a takeoff on its parent preserves the original S IDs and counts the trunk once.
function axis(parent:Part,at:number,side:string,kind:string){
 const {a,b,lengthM}=parent,dx=(b[0]-a[0])/lengthM,dz=(b[2]-a[2])/lengthM
 if(a[1]!==b[1])throw Error('Select a horizontal span for the junction.')
 const sign=side==='Right'?1:-1,forward=kind==='Y'?Math.SQRT1_2:0,lateral=sign*(forward||1)
 const origin:XYZ=[a[0]+dx*at,a[1],a[2]+dz*at]
 return {origin,x:forward*dx-lateral*dz,z:forward*dz+lateral*dx}
}
function limits(id:string,a:XYZ,b:XYZ,p:Profile):Obstruction{
 const half=p.width/2000,h=p.height/2000
 return {id,min:[Math.min(a[0],b[0])-half,a[1]-h,Math.min(a[2],b[2])-half],
  max:[Math.max(a[0],b[0])+half,a[1]+h,Math.max(a[2],b[2])+half]}
}
function branch(i:number,v:V,values:Changes,parent:Part,objects:Obstruction[]){
 const id='B'+i,kind=values['kind'+i] as 'T'|'Y',side=String(values['side'+i])
 const p=local(v,Number(values['outlet'+i]),Number(values['tall'+i]))
 const lengthM=Number(values['reach'+i]),at=Number(values['at'+i])
 const pad=p.width/2000*(kind==='T'?1:Math.SQRT2)
 if(at<parent.taperM+pad||at>parent.lengthM-pad)throw Error(id+' needs space clear of the transition and both ends of '+parent.id+'.')
 if(lengthM<(parent.p.width/2000+pad)*(kind==='T'?1:Math.SQRT2))throw Error(id+' is too short to clear its parent pipe.')
 const {origin:a,x,z}=axis(parent,at,side,kind)
 const b:XYZ=[a[0]+x*lengthM,a[1],a[2]+z*lengthM]
 const mount=hangers({id,start:a,end:b,lengthM,massKg:lengthM*p.kgM},{height:v.height,spacing:v.spacing,gap:v.gap,level:a[1],sectionHeight:p.height},objects)
 return {id,kind,side,parent:parent.id,a,b,p,lengthM,at,pad,bounds:limits(id,a,b,p),...mount}
}
type Branch=ReturnType<typeof branch>
// Clip the actual T or diagonal Y centreline against the expanded obstacle.
export function intersects(l:Branch,o:Obstruction,gap=0){
 let lo=0,hi=1
 for(let i=0;i<3;i++){
  const delta=l.b[i]-l.a[i],r=(i===1?l.p.height:l.p.width)/2000+gap-1e-6
  const left=o.min[i]-r-l.a[i],right=o.max[i]+r-l.a[i]
  if(!delta){if(left>0||right<0)return false;continue}
  lo=Math.max(lo,Math.min(left/delta,right/delta))
  hi=Math.min(hi,Math.max(left/delta,right/delta))
 }
 return lo<=hi
}
function overlap(a:Branch,b:Branch){
 if(!intersects(a,b.bounds)||!intersects(b,a.bounds))return false
 // Parallel diagonal outlets also need a separating axis normal to the run.
 for(const [s,t] of [[a,b],[b,a]]){
  const nx=(s.a[2]-s.b[2])/s.lengthM,nz=(s.b[0]-s.a[0])/s.lengthM
  const distances=[t.a,t.b].map(p=>nx*(p[0]-s.a[0])+nz*(p[2]-s.a[2]))
  const pad=(a.p.width+b.p.width)/2000
  if(Math.min(...distances)>=pad||Math.max(...distances)<=-pad)return false
 }
 return true
}
function checkBranch(l:Branch,others:Branch[],parts:Part[],objects:Obstruction[],v:V,issues:string[]){
 if(l.bounds.min.some((n,i)=>n< -1e-6||l.bounds.max[i]>[v.width,v.height,v.depth][i]+1e-6))issues.push(l.id+' leaves the room.')
 for(const o of objects)if(intersects(l,o,v.gap/1000))issues.push(l.id+' crosses '+o.id+' or its clearance.')
 for(const part of parts)if(part.id!==l.parent&&intersects(l,part.bounds))issues.push(l.id+' overlaps '+part.id+'.')
 for(const other of others)if(overlap(l,other))issues.push(l.id+' overlaps '+other.id+'.')
 if(!l.resolved)issues.push(l.id+' has blocked supports.')
}
export function outletsFor(v:V,values:Changes,parts:Part[],objects:Obstruction[],issues:string[]){
 const branches:Branch[]=[]
 for(const i of branchSlots){
  const index=Number(values['parent'+i])
  if(!index)continue
  const parent=parts[index-1]
  if(!parent)throw Error('Remove B'+i+' before deleting its parent S'+index+'.')
  const l=branch(i,v,values,parent,objects)
  checkBranch(l,branches,parts,objects,v,issues)
  branches.push(l)
 }
 return branches
}
