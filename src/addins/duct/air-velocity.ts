import type {XYZ} from '../../sdk/contracts'
import type {Changes} from '../../sdk/studio'
import {extent} from './blower'
import type {Site} from './site-plan'
import type {AirAnalysis} from './air-network'

type Main=Site['parts'][number]
type Reading=AirAnalysis['spans'][number]
type Section=Reading&{label:string;path:XYZ[];drop:boolean;over:boolean;taper?:boolean}

const near=(a:number,b:number)=>Math.abs(a-b)<1e-7
const speed=(flow:number,p:Site['p'])=>flow/3600/p.areaM2
function matches(reading:Reading|undefined,flow:number,p:Site['p']){
 return !!reading&&flow>0&&near(reading.flow,flow)&&near(reading.speedMps,speed(flow,p))
}
function section(target:number,id:string,label:string,path:XYZ[],flow:number,speedMps:number,drop=false):Section{
 return {id,label,path,flow,speedMps,drop,over:speedMps>target+1e-7}
}
function taper(l:Main,flow:number,target:number){
 const end=l.a.map((start,i)=>start+(l.b[i]-start)*l.taperM/l.lengthM) as XYZ
 const smaller=l.p.areaM2<l.fromP.areaM2?l.p:l.fromP
 return {...section(target,l.id,l.id+' taper',[l.a,end],flow,speed(flow,smaller)),taper:true}
}

// Traverse in site station order from the fan. At each junction the remaining
// main run carries less air. A single peak colour per span would hide that change.
function mainSections(site:Site,readings:Map<string,Reading>,initial:number,rows:Section[]){
 let flow=initial
 const target=site.v.target
 for(const l of site.parts){
  if(!matches(readings.get(l.id),flow,l.p))return false
  let start=l.a,label=l.id
  if(l.taperM){
   const r=taper(l,flow,target)
   rows.push(r)
   start=r.path[1]
  }
  const taps=site.branches.filter(b=>b.parent===l.id).sort((a,b)=>a.at-b.at)
  for(const b of taps){
   rows.push(section(target,l.id,label,[start,b.a],flow,speed(flow,l.p)))
   flow-=readings.get(b.id)!.flow
   start=b.a
   label=l.id+' after '+b.id
  }
  if(l.a[1]!==l.b[1])label+=l.b[1]>l.a[1]?' up':' down'
  const drop=l===site.parts.at(-1)&&!!site.equipment?.drop
  rows.push(section(target,l.id,label,[start,l.b],flow,speed(flow,l.p),drop))
 }
 return near(flow,site.v.flow)
}
export function velocitySections(site:Site,analysis:AirAnalysis):Section[]{
 const rows:Section[]=[]
 if(site.issues.length||!site.parts.length||analysis.spans.length!==site.parts.length+site.branches.length)return rows
 const {totalFlow}=analysis,target=site.v.target
 const readings=new Map(analysis.spans.map(s=>[s.id,s]))
 const outlets:Section[]=[]
 for(const b of site.branches){
  const flow=Number((site.v as Changes)['air'+b.id.slice(1)])
  if(!matches(readings.get(b.id),flow,b.p))return []
  const drop=site.branchHoods.some(h=>h.id===b.id)
  outlets.push(section(target,b.id,b.id,[b.a,b.b],flow,speed(flow,b.p),drop))
 }
 if(site.fan)rows.push(section(target,'Fan','Fan',site.fan.points,totalFlow,speed(totalFlow,site.p)))
 if(!mainSections(site,readings,totalFlow,rows))return []
 return rows.concat(outlets)
}

type Tag={x:number;y:number;half:number;value:string}
function placeTag(tags:Tag[],x:number,y:number,value:string,horizontal:boolean){
 const half=value.length*4+3
 const offsets=horizontal?[[0,-14],[0,14]]:[[half+7,0],[-half-7,0]]
 for(const [dx,dy] of offsets){
  const a=x+dx,b=y+dy
  if(a<half||a>296-half||b<10||b>170)continue
  if(tags.some(t=>Math.abs(t.y-b)<18&&Math.abs(t.x-a)<half+t.half))continue
  tags.push({x:a,y:b,half,value})
  break
 }
}
// Use the plan's X/Z orientation and include outdoor pipework. On a crowded
// plan omit overlapping labels. The numeric table still contains every reading.
export function velocityPlan(site:Site,sections:Section[]){
 const {low,high}=extent(site.v,site.fan)
 const scale=Math.min(276/(high[0]-low[0]),160/(high[2]-low[2]))
 const x=(value:number)=>148+(value-(high[0]+low[0])/2)*scale
 const y=(value:number)=>90+(value-(high[2]+low[2])/2)*scale
 const tags:Tag[]=[]
 const lines=sections.map(r=>{
  const start=r.path[0],end=r.path.at(-1)!
  const dx=end[0]-start[0],dz=end[2]-start[2]
  const vertical=!dx&&!dz
  if(!vertical&&r.path.length===2&&!r.taper){
   const branch=r.id.startsWith('B')
   const value=(branch?r.id+' ':'')+r.speedMps.toFixed(2)
   const anchor=branch?end:[start[0]+dx/2,0,start[2]+dz/2]
   placeTag(tags,x(anchor[0]),y(anchor[2]),value,!!dx)
  }
  const points=r.path.map(p=>x(p[0])+','+y(p[2])).join(' ')
  return {r,points,ring:vertical||r.drop,cx:x(end[0]),cy:y(end[2])}
 })
 const room={x:x(0),y:y(0),width:site.v.width*scale,height:site.v.depth*scale}
 return {room,lines,tags}
}
