import {networkPrice,stock} from './network-price'
import {outletsFor,spanSize} from './network'
import type {StudyDoc,Report} from '../../sdk/studies'
import type {Changes} from '../../sdk/studio'
import type {XYZ} from '../../sdk/contracts'
import type {Obstruction} from '../../sdk/routing'
import {planPassage} from '../../sdk/lanes'
import {cutout} from '../../sdk/floor'
import {selection,equipmentReport} from './selection'
import {blowerRoute} from './blower'
import {canopy} from './hood'
import {crossSection,pricing} from './section'
import {hangers} from './hangers'
import {directions,limit,vertical} from './site-fields'
import type {V} from './model'

const delta=[[1,0],[0,1],[-1,0],[0,-1]]
const round=(x:number)=>Math.round(x*1e6)/1e6
export function advance(a:XYZ,way:string,length:number):XYZ{
 if(vertical(way))return [a[0],round(a[1]+(way==='Up'?length:-length)),a[2]]
 const [x,z]=delta[directions.indexOf(way)]
 return [round(a[0]+x*length),a[1],round(a[2]+z*length)]
}
function box(id:string,x:number,z:number,w:number,d:number,bottom:number,top:number):Obstruction{
 return {id,min:[x-w/2,bottom,z-d/2],max:[x+w/2,top,z+d/2]}
}
function inside(b:Obstruction,v:V){
 return b.min.every((n,i)=>n>=-1e-6&&b.max[i]<=[v.width,v.height,v.depth][i]+1e-6)
}
function touches(a:Obstruction,b:Obstruction,pad=0){
 return a.min.every((n,i)=>a.max[i]+pad>b.min[i]+1e-6&&n-pad<b.max[i]-1e-6)
}
function obstacles(doc:StudyDoc,v:V){
 const objects=[...(doc.room?.obstacles??[])]
 if(doc.room){
  const plan=doc.room.plan
  if(plan.width!==v.width||plan.depth!==v.depth||plan.height!==v.height)throw Error('Detach the room before resizing it.')
  const cut=cutout(plan)
  if(cut)objects.push(box('Room cut',cut.center[0],cut.center[2],cut.size[0],cut.size[2],0,v.height))
 }
 addFixtures(v,objects)
 return objects
}
function addFixtures(v:V,objects:Obstruction[]){
 if(v.siteBeam==='On'){
  const beam=box('Beam',v.beamX,v.beamZ,v.beamW,v.beamD,v.height-v.drop,v.height)
  if(!inside(beam,v))throw Error('Keep the beam inside the room.')
  objects.push(beam)
 }
 if(v.column==='On'){
  const column=box('Column',v.columnX,v.columnZ,v.columnW,v.columnD,0,v.height)
  if(!inside(column,v))throw Error('Move the column inside the room.')
  objects.push(column)
 }
}
function outlet(v:V,way:string,p:ReturnType<typeof crossSection>){
 const across=way==='Right'||way==='Left'
 return canopy({...v,holeMode:p.round?'Round':'Rectangle',holeDia:p.width,holeOffset:0,holeFront:0,
  holeWidth:across?p.height:p.width,holeDepth:across?p.width:p.height})
}
function equipment(v:V,end:XYZ,way:string,prior:string,p:ReturnType<typeof crossSection>){
 if(v.station==='Run')return
 if(!v.legCount)throw Error('Place a section before the hood.')
 if(prior==='Up')throw Error('Turn horizontally before connecting down to the top outlet.')
 const hood=outlet(v,way,p)
 const top=v.rimLevel+hood.h/1000,drop=round(end[1]-top)
 checkDrop(prior,drop,p.height)
 const z=end[2]+(hood.d/2-hood.back-hood.depth/2)/1000
 const shell=box('Hood',end[0],z,hood.l/1000,hood.d/1000,v.rimLevel,top)
 const bench=v.station==='Grill'?box('Grill table',end[0],z,v.benchWidth/1000,v.benchDepth/1000,0,v.benchHeight/1000+.15):undefined
 if(bench&&bench.max[1]>=v.rimLevel)throw Error('The grill intersects the hood.')
 const neck=box('Drop',end[0],end[2],hood.cut!.w/1000,hood.cut!.d/1000,top,end[1])
 return {hood,shell,bench,neck,top,drop}
}
function spanData(a:XYZ,b:XYZ,i:number,v:V,objects:Obstruction[],heading:string,p:ReturnType<typeof crossSection>){
 const lengthM=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])
 const massKg=lengthM*p.kgM,id='S'+i
 if(a[1]!==b[1]){
  const across=heading==='Left'||heading==='Right'
  const bounds=box(id,a[0],a[2],(across?p.height:p.width)/1000,(across?p.width:p.height)/1000,
   Math.min(a[1],b[1]),Math.max(a[1],b[1])+(b[1]>a[1]?p.height/2000:0))
  return {a,b,lengthM,id,bounds,supports:[],extra:0,resolved:true}
 }
 const bounds=box(id,(a[0]+b[0])/2,(a[2]+b[2])/2,Math.abs(a[0]-b[0])+p.width/1000,
  Math.abs(a[2]-b[2])+p.width/1000,a[1]-p.height/2000,a[1]+p.height/2000)
 const supports=hangers({id,start:a,end:b,lengthM,massKg},{height:v.height,spacing:v.spacing,gap:v.gap,level:a[1],sectionHeight:p.height},objects)
 return {a,b,lengthM,id,bounds,...supports}
}
function verifyPath(parts:ReturnType<typeof spanData>[],objects:Obstruction[],v:V){
 const issues:string[]=[]
 for(const [i,s] of parts.entries()){
  if(!inside(s.bounds,v))issues.push(s.id+' leaves the room.')
  for(const o of objects)if(touches(s.bounds,o,v.gap/1000))issues.push(s.id+' crosses '+o.id+' or its clearance.')
  if(!s.resolved)issues.push(s.id+' has blocked supports.')
  for(const other of parts.slice(0,Math.max(0,i-1))){
   if(touches(s.bounds,other.bounds))issues.push(s.id+' overlaps '+other.id+'.')
  }
 }
 return issues
}
function checkStation(e:ReturnType<typeof equipment>,objects:Obstruction[],v:V,issues:string[]){
 if(!e)return
 for(const part of [e.shell,e.neck,e.bench]){
  if(!part)continue
  if(!inside(part,v))issues.push(part.id+' extends outside the room.')
  for(const o of objects)if(touches(part,o))issues.push(part.id+' intersects '+o.id+'.')
 }
}
function headingAfter(prior:string,way:string,heading:string,p:ReturnType<typeof crossSection>){
 if(vertical(way))return heading
 if(vertical(prior)&&p.width!==p.height&&
  (directions.indexOf(way)-directions.indexOf(heading))%2!==0)throw Error('A rectangular riser needs a transition for that turn.')
 return way
}
function checkTurn(prior:string,way:string){
 if(!prior){
  if(vertical(way))throw Error('Start with a horizontal pipe.')
  return 0
 }
 const reverse=vertical(way)||vertical(prior)
  ?vertical(way)&&vertical(prior)&&prior!==way
  :Math.abs(directions.indexOf(way)-directions.indexOf(prior))===2
 if(reverse)throw Error('Use two 90° elbows to reverse direction.')
 return prior!==way?1:0
}
function quote(s:V,length:number,bends:number,count:number,issues:string[],hood=0){
 if(!length||issues.length)return
 return (pricing(s,crossSection(s),length,bends,count).total!+hood)/100
}
function siteTotal(v:V,length:number,bends:number,n:number,issues:string[],hood=0,extra=0){
 const base=quote(v,length,bends,n,issues,hood)
 return base===undefined?undefined:Math.round((base+extra)*100)/100
}
function assertClear(issues:string[]){if(issues.length)throw Error(issues[0])}
function sectionData(a:XYZ,b:XYZ,i:number,v:V,objects:Obstruction[],heading:string,size:ReturnType<typeof spanSize>){
 const {fromP,p,taperM}=size
 const line=spanData(a,b,i,v,objects,heading,p)
 if(taperM){
  // Include both ports in the clearance envelope, even on a reduction.
  const r=fromP.width/2000
  for(const j of [0,1,2]){
   const pad=j===1?fromP.height/2000:r
   line.bounds.min[j]=Math.min(line.bounds.min[j],a[j]-pad)
   line.bounds.max[j]=Math.max(line.bounds.max[j],a[j]+pad)
  }
 }
 return {...line,...size}
}
function trunk(doc:StudyDoc,v:V,p:ReturnType<typeof crossSection>,objects:Obstruction[]){
 const level=v.height-(v.ceilingGap+p.height/2)/1000
 const points:XYZ[]=[[v.startX,level,(v.wallGap+p.width/2)/1000]]
 const parts:ReturnType<typeof sectionData>[]=[]
 let bends=0,prior='',heading='',tip=p
 for(let i=1;i<=v.legCount;i++){
  const way=String(doc.values['way'+i]),length=Number(doc.values['span'+i])
  const a=points.at(-1)!,b=advance(a,way,length)
  const size=spanSize(v,doc.values,i,tip,vertical(way),length)
  bends+=checkTurn(prior,way)
  heading=headingAfter(prior,way,heading,tip)
  parts.push(sectionData(a,b,i,v,objects,heading,size))
  points.push(b);prior=way;tip=size.p
 }
 return {level,heading,prior,points,parts,bends,tip,end:points.at(-1)!}
}
function price(v:V,t:ReturnType<typeof trunk>,branches:ReturnType<typeof outletsFor>,fan:ReturnType<typeof blowerRoute>,
 e:ReturnType<typeof equipment>,count:number,issues:string[]){
 const drop=e?.drop??0,extra=fan?.length??0
 const bends=t.bends+(fan?.bends??0)+Number(!!e&&t.prior!=='Down')
 const length=round(extra+[...t.parts,...branches].reduce((n,s)=>n+s.lengthM,0)+drop)
 const mixed=branches.length||t.parts.some(l=>l.taperM)
 const network=mixed?networkPrice(v,t.parts,branches,extra,bends,count,drop):undefined
 const order=fan?selection(v,t.parts[0]?.fromP??t.tip,length,bends,fan,!!network):undefined
 return {bends,length,order,network,total:totalFor(v,network,length,bends,count,issues,e?.hood.total,order?.extra)}
}
function totalFor(v:V,network:ReturnType<typeof networkPrice>|undefined,length:number,bends:number,count:number,issues:string[],hood=0,extra=0){
 if(!network)return siteTotal(v,length,bends,count,issues,hood,extra)
 if(issues.length||network.missing.length)return
 return (network.total+hood+Math.round(extra*100))/100
}
export function drawing(doc:StudyDoc){
 const v=doc.values as V,p=crossSection(v),objects=obstacles(doc,v)
 const t=trunk(doc,v,p,objects)
 const equipmentSet=equipment(v,t.end,t.heading,t.prior,t.tip)
 const issues=verifyPath(t.parts,objects,v)
 checkStation(equipmentSet,objects,v,issues)
 const occupied=t.parts.map(s=>s.bounds)
 const obstaclesForBranch=[...objects]
 if(equipmentSet){
  occupied.push(equipmentSet.shell,equipmentSet.neck)
  obstaclesForBranch.push(equipmentSet.shell,equipmentSet.neck)
  if(equipmentSet.bench)obstaclesForBranch.push(equipmentSet.bench)
 }
 const branches=outletsFor(v,doc.values,t.parts,obstaclesForBranch,issues)
 const supports=[...t.parts,...branches].flatMap(s=>s.supports)
 occupied.push(...branches.map(s=>s.bounds))
 const fan=blowerRoute(v,p,t.points[0],String(doc.values.way1),objects,occupied)
 if(fan)assertClear(issues)
 const costs=price(v,t,branches,fan,equipmentSet,supports.length,issues)
 return {v,p,fan,...t,...costs,objects,branches,issues,supports,equipment:equipmentSet}
}
export type Site=ReturnType<typeof drawing>
function direction(a:XYZ,b:XYZ){
 if(a[1]!==b[1])return b[1]>a[1]?'Up':'Down'
 if(a[0]!==b[0])return b[0]>a[0]?'Right':'Left'
 return b[2]>a[2]?'Front':'Back'
}
function clearSize(values:Changes,n:number,changes:Changes){
 if(values['size'+n]||values['high'+n]){
  changes['size'+n]=0;changes['high'+n]=0
 }
}
export function extend(s:Site,bypass=false,way=s.v.nextWay){
 const {v,tip:p,end,objects}=s
 if(v.station!=='Run')throw Error('Remove end equipment before extending.')
 if(bypass&&vertical(way))throw Error('Route around obstacles on a horizontal section.')
 const to=advance(end,way,v.nextLength)
 const points=bypass?planPassage({...v,from:end,to,obstacles:objects,radiusM:p.width/2000,
   halfHeightM:p.height/2000,gapM:v.gap/1000}).points:[end,to]
 return spanChanges(s,points)
}
export function spanChanges(s:Site,points:XYZ[]):Changes&{legCount:number}{
 const {v}=s
 let count=v.legCount
 const changes:Changes={}
 for(const [i,b] of points.slice(1).entries()){
  const a=points[i]
  changes['way'+(++count)]=direction(a,b)
  clearSize(v,count,changes)
  const length=round(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]))
  if(length<.1)throw Error('Leave at least 100 mm for each section.')
  changes['span'+count]=length
 }
 if(count>limit)throw Error('This drawing supports 24 sections.')
 return {...changes,legCount:count}
}
export function place(doc:StudyDoc,changes:Changes){
 const proposed=drawing({...doc,values:{...doc.values,...changes}})
 if(proposed.issues.length)throw Error(proposed.issues[0])
 return changes
}
// A single example command so Undo returns to the original empty drawing.
export function shopExample(doc:StudyDoc){
 const base={blower:'Off',width:6,height:3,depth:4,profile:'Round sheet',diameter:250,wallGap:475,ceilingGap:150,
  column:'On',columnX:2.85,columnZ:.55,columnW:.5,columnD:.6,nextLength:2.6,nextWay:'Right',startX:.5,
  legCount:1,way1:'Right',span1:1.5,spacing:1.8,gap:75,hoodLength:2700,hoodDepth:1200,hoodRise:400,
  hoodSizing:'Automatic',hoodStyle:'Wall',rimLevel:2.05,benchHeight:900,benchWidth:1800,benchDepth:800}
 const changes=extend(drawing({...doc,values:{...doc.values,...base}}),true)
 return place(doc,{...base,...changes,station:'Grill'})
}
function sheet(p:Site['p'],length:number){return p.pipe?'':stock(p,length)}
function schedule(s:Site,rows:Report['rows']){
 for(const l of [...s.parts,...s.branches,...(s.fan?.spans??[])]){
  const p='p' in l?l.p:s.p,taper='taperM' in l?l.taperM:0
  const label='kind' in l?l.id+' · '+l.kind+' on '+l.parent:l.id
  const name=s.network?label+' · '+p.label:label
  rows.push([name,l.a[0],l.a[2],l.b[0],l.b[2],l.lengthM,l.supports.length,sheet(p,l.lengthM-taper),l.a[1],l.b[1]])
  if('fromP' in l&&taper)rows.push([l.id+' transition included · '+l.fromP.label+' to '+p.label+' · '+taper+' m','','','','','','','','',''])
 }
}
function totals(s:Site):Report['summary']{
 const count=s.order?s.supports.length+' / '+s.order.count:String(s.supports.length)
 return [['Centreline',s.length+' m'],['Bends',String(s.bends)],[s.order?'Supports · in / out':'Supports',count],
  [s.fan?'Partial subtotal':'Estimate',s.total===undefined?'—':'₹'+s.total.toFixed(2)]]
}
export function siteReport(doc:StudyDoc):Report{
 const s=drawing(doc)
 const rows:Report['rows']=[['Item','X m','Z m','End X m','End Z m','Length m','Supports','Sheet m²','Start height m','End height m']]
 schedule(s,rows)
 if(s.equipment){
  if(s.equipment.drop)rows.push(['Drop',s.end[0],s.end[2],s.end[0],s.end[2],s.equipment.drop,0,sheet(s.tip,s.equipment.drop),s.end[1],s.equipment.top])
  rows.push(['Hood',s.end[0],s.end[2],'','','','',s.equipment.hood.gross,s.v.rimLevel,s.equipment.top])
 }
 const warnings=[...s.issues,...(s.network?.missing??[])]
 if(s.fan){
  const [x,y,z]=s.fan.port
  rows.push(['Blower inlet',x,z,'','','','','',y,''])
  rows[0].push('Qty','Rate INR','Amount INR','Demand m³/h','Required Pa')
  equipmentReport(s.order!,rows,warnings,s.v.flow)
  for(const row of rows)while(row.length<rows[0].length)row.push('')
  if(!s.fan.cut.known)warnings.push('Verify opening dimensions on site.')
 }
 return {summary:totals(s),warnings,rows,details:s}
}
function checkDrop(prior:string,drop:number,height:number){
 if(prior==='Down'&&drop<0)throw Error('The pipe ends below the outlet. Shorten the drop or lower the hood rim.')
 if(prior!=='Down'&&drop<=height/2000)throw Error('Lower the hood rim or reduce the ceiling gap to leave room for a drop.')
}
