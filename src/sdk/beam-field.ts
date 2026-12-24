import type {MemberReport} from './member'

// Nominal reference values only. Never infer resistance or grade from a name.
export const nominalSteel=Object.freeze({
 name:'Structural steel',source:'SCI steel properties and CFT design guide',issue:'KM-SCI-1',
 density:7850,modulus:210
})
const references=[
 {property:'modulusPa',value:210e9,url:'https://steelconstruction.info/topics/design/steel-material-properties/'},
 {property:'densityKgM3',value:7850,url:'https://www.steelconstruction.info/images/archive/8/85/20140311164422%21CFT_Design_Guide_March_2014.pdf#page=85'}
] as const
export function materialRecord(r:MemberReport){
 const {card,densityKgM3,modulusPa}=r.material
 const declared=card.source===nominalSteel.source&&card.name===nominalSteel.name&&card.revision===nominalSteel.issue
 const matched=declared&&densityKgM3===references[1].value&&modulusPa===references[0].value
 return {name:card.name,source:card.source,revision:card.revision,densityKgM3,modulusPa,
  status:matched?'Reference values match':declared?'Reference values changed':'Unverified inputs',
  references:matched?structuredClone(references):[],capacity:null,limits:'Elastic properties only. Grade and strength are unknown.'}
}
export function stressField(r:MemberReport){
 const {inertiaM4}=r.study.section,h=r.input.depthM
 const rows=r.rows.map(({xM,bendingNm})=>{
  const surfacePa=bendingNm*(h/2)/inertiaM4
  if(!Number.isFinite(surfacePa))throw Error('Stress outside numeric range.')
  return {xM,surfacePa}
 })
 const fibres=Array.from({length:9},(_,i)=>{
  const ordinate=(4-i)/4
  return {yM:ordinate*h/2,stressPa:rows.map(p=>-ordinate*p.surfacePa)}
 })
 return {version:1,solver:r.solver,document:r.input.id,stationsM:rows.map(p=>p.xM),fibres,maximumPa:r.flexurePa,
  peakM:r.bending.xM,material:materialRecord(r),units:'SI',
  convention:'Longitudinal normal stress. Positive tension. Top positive y. No capacity or fatigue model.'}
}
