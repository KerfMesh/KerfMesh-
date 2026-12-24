import {section,type StudySpec,type StudyDoc,type Report} from '../../sdk/studies'
import {assemble,type Instance,type Block} from '../../sdk/assembly'
import type {Definition,Provider} from '../../sdk/studio'
import guide from './parts/guide.json'
import standard from './parts/standard.json'
import compact from './parts/compact.json'
import manifest from './manifest'
const key=(p:typeof guide)=>p.part+'@'+p.revision
function block(p:typeof guide,width=p.sizeMm[0]):Block{
 const {provider,part,revision,sizeMm}=p
 return {provider,part,revision,sizeM:[width/1000,sizeMm[1]/1000,sizeMm[2]/1000]}
}
const jaws=[standard,compact]
export function providers(select:(part:string,width:number)=>void):Provider[]{
 return jaws.map(p=>{
  const item:Definition={name:p.part+' jaw',mode:'3d',version:String(p.revision),id:p.part,
   symbol:'▰',category:'Workholding',tags:['jaw','clamp'],description:p.sizeMm.join(' × ')+' mm',supplier:p.provider}
  return {id:p.provider,items:[item],preview(){select(key(p),p.sizeMm[0])},cancel(){}}
 })
}
const defaults={rail:key(guide),part:key(standard),width:100,right:'Linked',copyPart:key(standard),copyWidth:80,leftX:160,rightX:440,turn:'90°',routeX:300,bore:20,clearance:5}
type V=typeof defaults
const sections=[
 section('Mates',['leftX','Left centre','mm',60,540],['rightX','Right centre','mm',60,540],['turn','Right orientation',['0°','90°']]),
 section('Parts',['rail','Fixed rail',[key(guide)]],['part','Jaw family',jaws.map(key)],['width','Linked width','mm',20,120],
  ['right','Right copy',['Linked','Independent']],['copyPart','Independent family',jaws.map(key)],['copyWidth','Independent width','mm',20,120]),
 section('Route',['routeX','Crossing position','mm',0,600],['bore','Outer diameter','mm',1,60],['clearance','Clearance','mm',0,40])]
function jaw(id:string,part:Block,turn:boolean,linked:boolean):Instance{
 const h=Math.SQRT1_2
 return {part,link:linked?'linked':'independent',frame:{id,parent:'rail',originM:[0,0,.01+part.sizeM[2]/2],
  orientation:turn?[0,0,h,h]:[0,0,0,1],joint:{kind:'slide',axis:turn?[0,-1,0]:[1,0,0],limits:[-.24,.24]}}}
}
export function fixture(doc:StudyDoc,revision=0){
 const v=doc.values as V,p=jaws.find(x=>key(x)===v.part)
 if(v.rail!==key(guide)||!p)throw Error('Missing catalog revision. Restore the source part.')
 const rail:Instance={part:block(guide),link:'linked',frame:{id:'rail',originM:[.3,0,.01],orientation:[0,0,0,1],joint:{kind:'fixed'}}}
 const left=jaw('left',block(p,v.width),false,true)
 const linked=v.right==='Linked'
 const other=linked?p:jaws.find(j=>key(j)===v.copyPart)
 if(!other)throw Error('Restore the independent definition.')
 const right=jaw('right',block(other,linked?v.width:v.copyWidth),v.turn==='90°',linked)
 return assemble([rail,left,right],{left:(v.leftX-300)/1000,right:(v.rightX-300)/1000},revision,
  {from:[v.routeX/1000,-.14,.05],to:[v.routeX/1000,.14,.05],radiusM:v.bore/2000,clearanceM:v.clearance/1000})
}
function calculate(doc:StudyDoc):Report{
 const details=fixture(doc),{bom,clearance,service}=details,gap=clearance[2]
 const warnings=[]
 if(!service.resolved)warnings.push('Service path blocked by '+service.blockers.join(', ')+'. Move the crossing or adjust its clearance.')
 if(gap.status==='interference')warnings.push('Jaw interference. Minimum separation move '+(1000*gap.overlapM).toFixed(2)+' mm.')
 return {details,summary:[['Occurrences','3'],['BOM rows',String(bom.length)],['Jaw gap',gap.status==='gap'?(gap.gapM*1000).toFixed(2)+' mm':gap.status],
  ['Route',service.resolved?'Clear':'Blocked']],warnings,
  rows:[['Reference','Count','Occurrences','Width mm','Depth mm','Height mm'],
   ...bom.map(row=>[row.reference,row.quantity,row.ids.join(', '),...row.part.sizeM.map(v=>v*1000)])]}
}
export const spec:StudySpec={manifest,defaults,sections,calculate,presets:{'Standard fixture':defaults,
 'Independent jaw':{...defaults,right:'Independent',turn:'0°'},'Clash example':{...defaults,leftX:280,rightX:320}}}
