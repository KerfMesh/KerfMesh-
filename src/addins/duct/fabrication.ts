import {crossSection} from './section'
import {canopy,type Canopy} from './hood'
import {transition} from './transition'
import type {V} from './model'
import type {Site} from './site-plan'
import {blank,rect,skin,wrap,type Blank,type Stock} from './fabrication-flat'
export type {Blank} from './fabrication-flat'

type Job={parts:Blank[];notes:string[]}
type Duct=ReturnType<typeof crossSection>
function ductStock(v:V,p:Duct):Stock{
 return {material:v.material,gauge:v.gauge,rate:p.unitRate}
}
function hoodStock(v:V):Stock{
 const rate=v.hoodBasis==='Per kg'?v.hoodKg*v.hoodDensity*v.hoodGauge/1000:v.hoodRate
 return {material:v.hoodMaterial,gauge:v.hoodGauge,rate}
}
function straight(parts:Blank[],v:V,id:string,p:Duct,lengthM:number){
 if(!p.pipe&&lengthM>0)parts.push(blank(ductStock(v,p),id,p.label+' duct',wrap(v,p,lengthM*1000)))
}
type Skin=Canopy|ReturnType<typeof transition>
function faces(parts:Blank[],v:V,prefix:string,g:Skin,stock:Stock,axial:number){
 const side='side' in g
 const insets=[g.front,g.back,side?g.side:g.left,side?g.side:g.right]
 for(const [i,p] of g.panels.slice(0,4).entries()){
  parts.push(blank(stock,prefix+'-'+p.name,(side?'Hood ':'Transition ')+p.name,
   skin(v,stock.gauge,p,axial,insets[i],!side)))
 }
}
function hood(parts:Blank[],v:V,id:string,g:Canopy){
 const stock=hoodStock(v),h=g.cut
 if(h&&v.shopJoint==='Up'&&Math.min(h.x,h.y,g.top-h.x-h.w,g.depth-h.y-h.d)<v.shopTab)
  throw Error(id+' opening conflicts with the flange. Reduce the flange or check the opening.')
 faces(parts,v,id,g,stock,g.h)
 const hole=h?{type:h.type,x:h.x,y:h.y,w:h.w,d:h.d}:undefined
 parts.push(blank(stock,id+'-Top','Hood top',{outline:rect(g.top,g.depth),folds:[],hole}))
}
function reducer(job:Job,v:V,l:Site['parts'][number]){
 if(!l.taperM)return
 if(l.p.round){
  job.notes.push(l.id+' round transition needs a separate pattern.')
  return
 }
 const axial=l.taperM*1000
 const g=transition({...v,inWidth:l.fromP.width,inDepth:l.fromP.height,outWidth:l.p.width,
  outDepth:l.p.height,lockX:'Centre',lockZ:'Centre',axial})
 faces(job.parts,v,l.id+'-T',g,ductStock(v,l.p),axial)
}
function connections(job:Job,v:V,s:Site){
 for(const [i,l] of (s.fan?.spans??[]).entries())straight(job.parts,v,'F'+(i+1),s.p,l.lengthM)
 for(const e of [...s.branchHoods,s.equipment])if(e){
  const prefix=e.id||'Main'
  straight(job.parts,v,prefix+'-Drop',e.p,e.drop)
  hood(job.parts,v,prefix+'-H',e.hood)
 }
}
function network(job:Job,v:V,s:Site){
 if(s.issues.length)throw Error(s.issues[0])
 if(!s.parts.length)throw Error('Place a run before preparing blanks.')
 for(const l of s.parts){
  straight(job.parts,v,l.id,l.p,l.lengthM-l.taperM)
  reducer(job,v,l)
 }
 for(const b of s.branches)straight(job.parts,v,b.id,b.p,b.lengthM)
 connections(job,v,s)
 if(s.bends)job.notes.push('Centreline lengths include no elbow takeout deductions. Detail elbows separately.')
 if(s.branches.length)job.notes.push('Lay out junction openings and T/Y pieces separately.')
}
function validate(v:V){
 if(![v.shopRadius,v.shopK,v.shopTab].every(n=>Number.isFinite(n)&&n>=0)||v.shopK>.5||v.shopRadius>50||v.shopTab>100)
  throw Error('Check the inside radius, flange width and K factor.')
 if(!['Up','Down'].includes(v.shopJoint))throw Error('Choose a fold direction.')
}
export function fabricate(v:V,site?:Site):Job{
 validate(v)
 const job:Job={parts:[],notes:['Review a physical sample before cutting. Check bend settings, reliefs and joining details.']}
 switch(v.task){
 case 'Site drawing':
  if(!site)throw Error('Open a site drawing to prepare blanks.')
  network(job,v,site)
  break
 case 'By length':straight(job.parts,v,'S1',crossSection(v),v.straightLength);break
 case 'Hood sheets':hood(job.parts,v,'H',canopy(v));break
 case 'Transition':faces(job.parts,v,'T',transition(v),hoodStock(v),v.axial);break
 default:throw Error('Choose Site drawing, By length, Hood sheets or Transition.')
 }
 if(v.profile==='Round pipe'&&['By length','Site drawing'].includes(v.task))
  job.notes.push('Purchased pipe is excluded from sheet blanks.')
 return job
}
