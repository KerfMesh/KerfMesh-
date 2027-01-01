import type {Changes} from '../../sdk/studio'
import {sizes} from './model'
import {resizeEdit} from './network'
import {crossSection} from './section'
import type {Site} from './site-plan'

type Section=ReturnType<typeof crossSection>
type Main=Site['parts'][number]
type Span=Pick<Main,'id'|'p'>
type Flow={id:string;flow:number}
type Row={id:string;current:string;suggested:string;locked:boolean}
type Plan={flow:Map<string,number>;chosen:Map<string,Section>;issues:string[]}
const locked=(s:Site,id:string)=>(s.v as Changes)['lock'+id]==='On'
const adequate=(p:Section,flow:number,target:number)=>flow/3600<=target*p.areaM2+1e-12

// The same nominal round list as Duct run. Fabricated sides step by 25 mm.
// Keep rectangular height fixed so a second pass cannot drift in aspect ratio.
function candidate(s:Site,p:Section,flow:number){
 const {target}=s.v
 const area=flow/3600/target*1e6
 if(p.round){
  const diameter=sizes.find(d=>Math.PI*d*d/4>=area-1e-6)
  return diameter?crossSection(s.v,{width:diameter,height:diameter}):undefined
 }
 const rectangle=s.v.profile==='Rectangular sheet'
 const minimum=rectangle?area/p.height:Math.sqrt(area)
 const width=Math.max(100,25*Math.ceil(minimum/25-1e-9))
 if(width<=1600)return crossSection(s.v,{width,height:rectangle?p.height:width})
}
function noMatch(s:Site,span:Span){
 if(span.p.round)return span.id+' needs more than the largest stocked diameter (800 mm) at this speed.'
 const reason=s.v.profile==='Rectangular sheet'?' Increase the height or review the target.':' Review the target.'
 return span.id+' needs a side over 1600 mm.'+reason
}
function choose(s:Site,group:Span[],plan:Plan){
 const flow=Math.max(...group.map(l=>plan.flow.get(l.id)!))
 const fixed=group.filter(l=>locked(s,l.id))
 const first=group[0]
 const p=fixed[0]?.p??candidate(s,first.p,flow)
 if(!p){plan.issues.push(noMatch(s,first));return}
 if(fixed.some(l=>l.p.label!==p.label)){
  plan.issues.push(first.id+' needs space for a transition between locked sizes.')
  return
 }
 if(fixed.length&&!adequate(p,flow,s.v.target)){
  const speed=flow/3600/p.areaM2
  plan.issues.push(fixed[0].id+' locked at '+p.label+' requires '+speed.toFixed(2)+' m/s on this run, above target.')
  return
 }
 for(const l of group)plan.chosen.set(l.id,p)
}

// A riser, a short span, or a junction near the inlet cannot start a taper.
// Size it together with its upstream neighbour using the higher flow.
function groups(s:Site,plan:Plan){
 const blocked=new Set<string>()
 for(const b of s.branches){
  const p=plan.chosen.get(b.id)??b.p
  const pad=p.width/2000*(b.kind==='T'?1:Math.SQRT2)
  if(b.at<.3+pad)blocked.add(b.parent)
 }
 const result:Main[][]=[]
 for(const l of s.parts){
  if(!result.length||(l.a[1]===l.b[1]&&l.lengthM>=.4&&!blocked.has(l.id)))result.push([])
  result.at(-1)!.push(l)
 }
 return result
}
function inlet(s:Site,plan:Plan,edits:Changes){
 const first=s.parts[0],p=plan.chosen.get(first.id)!
 if(locked(s,first.id)){
  if(!adequate(s.p,plan.flow.get(first.id)!,s.v.target))plan.issues.push('Unlock S1 to enlarge the inlet for this flow.')
  return s.p
 }
 if(p.label===s.p.label)return s.p
 // Preserve the measured centreline and all branch stations when changing
 // the inlet. Gaps in the project are edge clearances in millimetres.
 const wallGap=s.v.wallGap+(s.p.width-p.width)/2
 const ceilingGap=s.v.ceilingGap+(s.p.height-p.height)/2
 if(wallGap<0||ceilingGap<0||wallGap>30000||ceilingGap>5000)
  plan.issues.push('S1 needs more room. Check the inlet wall and ceiling gaps.')
 if(p.round)edits.diameter=p.width
 else edits.ductWidth=p.width
 if(s.v.profile==='Rectangular sheet')edits.ductHeight=p.height
 Object.assign(edits,{wallGap,ceilingGap})
 return p
}
function updateMains(s:Site,plan:Plan,edits:Changes){
 let prior=inlet(s,plan,edits)
 const values=s.v as Changes
 for(const [i,l] of s.parts.entries()){
  const p=plan.chosen.get(l.id)!
  const w=Number(values['size'+(i+1)])||prior.width
  const h=Number(values['high'+(i+1)])||prior.height
  // A locked, previously inherited dimension may need an explicit override
  // if the upstream size changes. Vertical spans always inherit.
  if(w!==p.width||(s.v.profile==='Rectangular sheet'&&h!==p.height)){
   const inherit=p.label===prior.label
   Object.assign(edits,resizeEdit(i+1,inherit?0:p.width,inherit?0:p.height))
  }
  prior=p
 }
}
function updates(s:Site,plan:Plan){
 const edits:Changes={}
 if(plan.issues.length)return edits
 updateMains(s,plan,edits)
 for(const l of s.branches){
  const p=plan.chosen.get(l.id)!,i=l.id.slice(1)
  if(p.label===l.p.label)continue
  edits['outlet'+i]=p.width
  edits['tall'+i]=p.height
 }
 const values=s.v as Changes
 for(const id in edits)if(edits[id]===values[id])delete edits[id]
 return plan.issues.length?{}:edits
}

function flowIssues(s:Site,all:Span[],plan:Plan){
 if(!s.parts.length)plan.issues.push('Place a main span before sizing.')
 if(!Number.isFinite(s.v.target)||s.v.target<=0)plan.issues.push('Set a positive target speed.')
 for(const l of all){
  const n=plan.flow.get(l.id)
  if(!n||!Number.isFinite(n)||n<0)plan.issues.push('Enter a positive airflow for '+l.id+'.')
 }
}

// Propose only. The editor checks the complete drawing, including canopy
// openings and obstructions, before offering one undoable command.
export function sizeAir(s:Site,spans:Flow[]):{changes:Changes;rows:Row[];issues:string[]}{
 const all=[...s.parts,...s.branches]
 const flow=new Map(spans.map(l=>[l.id,l.flow]))
 const plan:Plan={flow,chosen:new Map(),issues:[]}
 const rows:Row[]=[]
 flowIssues(s,all,plan)
 if(plan.issues.length)return {changes:{},rows,issues:plan.issues}
 for(const b of s.branches)choose(s,[b],plan)
 for(const g of groups(s,plan))choose(s,g,plan)
 for(const l of all)rows.push({id:l.id,current:l.p.label,suggested:plan.chosen.get(l.id)?.label??'No match',locked:locked(s,l.id)})
 return {changes:updates(s,plan),rows,issues:plan.issues}
}
