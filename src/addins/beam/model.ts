import {bendingModes,nominalSteel,stressField} from '../../sdk/beam-report'
import {section,type StudyDoc,type Report,type StudySpec} from '../../sdk/studies'
import {analyzeMember,type MemberInput} from '../../sdk/member'
import manifest from './manifest'
const defaults={span:960,breadth:450,depth:18,seatA:200,seatB:200,
 name:'Uniform board',source:'KerfMesh sample',issue:'1',density:600,modulus:6,
 weight:'Include',uniform:0,loadA:98.0665,posA:480,loadB:0,posB:0}
type V=typeof defaults
const material=section('Material',['density','Density','kg/m³',1,30000],['modulus','Modulus','GPa',.01,1000])
for(const [id,label] of [['name','Name'],['source','Source'],['issue','Revision']]){
 material.fields.push({type:'text',target:'study',id,label,unit:'',path:['Material'],description:'1–160 characters. Saved in the project and report.'})
}
const sections=[
 section('Section',['span','Span','mm',100,30000],['breadth','Breadth','mm',1,3000],['depth','Depth','mm',1,3000],
  ['seatA','Left area','mm²',1,1e7],['seatB','Right area','mm²',1,1e7]),
 section('Loads',['weight','Self-weight',['Include','Exclude']],['uniform','Full span','N/m',0,1e6],
  ['loadA','Force A','N',0,1e7],['posA','A from left','mm',0,30000],
  ['loadB','Force B','N',0,1e7],['posB','B from left','mm',0,30000]),material]
export function solve(doc:StudyDoc){
 const v=doc.values as V
 const points=[{atM:v.posA/1000,downN:v.loadA},{atM:v.posB/1000,downN:v.loadB}].filter(p=>p.downN>0)
 if(points.some(p=>p.atM>v.span/1000))throw Error('A loaded point lies beyond the span. Edit span and position together in Inputs.')
 const input:MemberInput={id:doc.id,spanM:v.span/1000,breadthM:v.breadth/1000,depthM:v.depth/1000,
  seatsM2:[v.seatA/1e6,v.seatB/1e6],points,selfWeight:v.weight==='Include',uniformNpm:v.uniform,
  card:{schema:1,name:v.name,revision:v.issue,source:v.source,basis:'user',
   density:{value:v.density,unit:'kg/m³'},modulus:{value:v.modulus,unit:'GPa'}}}
 return analyzeMember(input)
}
export const display=(value:number)=>String(+value.toPrecision(5))
function calculate(doc:StudyDoc):Report{
 const r=solve(doc),warnings:string[]=[]
 if(r.slenderness<10)warnings.push('Short span relative to depth. Shear deformation is omitted.')
 if(r.sagRatio>.02)warnings.push('Large calculated displacement. Review the small-deflection assumption.')
 if(!r.forceN)warnings.push('No applied load. The resultant position is undefined.')
 const rows=r.rows.map(p=>[p.xM*1000,p.beforeN,p.afterN,p.bendingNm,p.downM*1000,p.slope*1000])
 return {details:{...r,stress:stressField(r),vibration:bendingModes(r)},summary:[['Left',display(r.reactionsN[0])+' N'],['Right',display(r.reactionsN[1])+' N'],
  ['Peak moment',display(r.bending.bendingNm)+' N·m'],['Peak sag',display(r.sag.downM*1000)+' mm']],
  warnings,rows:[['Position mm','Shear before N','Shear after N','Moment N·m','Sag mm','Slope mrad'],...rows]}
}
export const spec:StudySpec={manifest,defaults,sections,calculate,presets:{
 'Steel reference':{...defaults,...nominalSteel,span:2000,breadth:50,depth:100,loadA:1000,posA:1000},
 'Shelf':defaults,'Off-centre':{...defaults,loadA:120,posA:200,loadB:40,posB:720,uniform:45},
 'Third points':{...defaults,span:9000,breadth:1000,depth:100,seatA:50000,seatB:50000,
  density:7850,modulus:200,name:'Reference section',source:'Itasca 9.2 third points, density assumed',weight:'Exclude',
  loadA:10000,posA:3000,loadB:10000,posB:6000},
 'Distributed':{...defaults,loadA:0,posA:0,weight:'Exclude',uniform:100}}}
