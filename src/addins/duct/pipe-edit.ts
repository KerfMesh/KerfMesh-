import {branchEdit,resizeEdit} from './network'
import type {Changes} from '../../sdk/studio'
import {openStudy,type StudyDoc} from '../../sdk/studies'
import {spec} from './model'
import {directions,vertical} from './site-fields'
import {drawing,extend,place,shopExample,type Site} from './site-plan'

export const shapes=[
 {id:'Round pipe',label:'Round pipe',path:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0'},
 {id:'Square sheet',label:'Square',path:'M4 4H20V20H4Z'},
 {id:'Rectangular sheet',label:'Rectangle',path:'M1 6H23V18H1Z'},
 {id:'Round sheet',label:'Round sheet',path:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 4V8'}
]
export function joints(heading:string){
 const i=directions.indexOf(heading)
 if(i<0)throw Error('Choose the first direction.')
 return [
  {name:'Straight',way:heading,path:'M12 21V3M7 8l5-5 5 5'},
  {name:'Left 90°',way:directions[(i+3)%4],path:'M19 21V12Q19 7 14 7H3M8 2L3 7l5 5'},
  {name:'Right 90°',way:directions[(i+1)%4],path:'M5 21V12Q5 7 10 7H21M16 2l5 5-5 5'}
 ]
}
export function nudge(value:number,step:number,min:number,max:number){
 return Math.max(min,Math.min(max,Math.round((value+step)*1e6)/1e6))
}
function siteLaunch(start:string|null,text?:string){
 return text===undefined&&!!start&&['start','join','shop','blower','network','detour','air','balance','fabrication','pdf'].includes(start)
}
// Links initialise a fresh study only. Project files always determine their own values.
export function launchDuct(query:string,text?:string):StudyDoc{
 const doc=openStudy(spec,text)
 const start=new URLSearchParams(query).get('site')
 if(!siteLaunch(start,text))return doc
 doc.values.task='Site drawing'
 if(start==='detour')Object.assign(doc.values,{legCount:1,span1:1.5,column:'On',nextLength:2.6})
 setupNetwork(doc,String(start))
 if(start==='blower')Object.assign(doc.values,shopExample(doc),{blower:'Wall to roof',roofLevel:4})
 if(start==='shop')Object.assign(doc.values,shopExample(doc))
 if(start==='join')startJoin(doc)
 return doc
}
function setupNetwork(doc:StudyDoc,start:string){
 const air=['air','balance','fabrication'].includes(start)
 if(start==='network'||air)Object.assign(doc.values,{legCount:2,span1:2,span2:2,wallGap:1875,nextLength:.7},
  resizeEdit(2,200,200),branchEdit(1,1,'T','Right',.85,1.3,160,160),branchEdit(2,2,'Y','Left',.8,1.5,125,125))
 if(air)Object.assign(doc.values,{station:'Hood',hoodStyle:'Island',hoodLength:1000,hoodDepth:600,
  rimLevel:1.9,hoodOn1:'On',hoodOn2:'On',air1:400,air2:350,teeK:.6,wyeK:.35,throughK:.15,transitionK:.2})
 if(start==='fabrication')Object.assign(doc.values,{profile:'Rectangular sheet',ductWidth:270,ductHeight:200,wallGap:1865})
 if(start==='balance')Object.assign(doc.values,{blower:'Through roof',roofLevel:4})
}
function startJoin(doc:StudyDoc){
 doc.values.profile='Round pipe'
 doc.values.wallGap=1875
 Object.assign(doc.values,place(doc,extend(drawing(doc))))
 doc.values.nextLength=1
}

const arrows=['M3 12H21L16 7M21 12L16 17','M12 3V21L7 16M12 21L17 16',
 'M21 12H3L8 7M3 12L8 17','M12 21V3L7 8M12 3L17 8']
// Outer arrows point towards their matching side of the plan.
export const firstDirections=['Left','Back','Front','Right'].map(way=>({way,path:arrows[directions.indexOf(way)]}))
export function turns(s:Site){
 if(!s.prior)return []
 if(vertical(s.prior)){
  const straight={name:'Straight',way:s.prior,path:arrows[s.prior==='Up'?3:1]}
  // A rectangular riser retains its long axis. A further quarter-roll needs a transition.
  const ways=directions.map((way,i)=>({name:way+' 90°',way,path:arrows[i]}))
  return [straight,...ways.filter(({way})=>s.tip.width===s.tip.height||
   (directions.indexOf(way)-directions.indexOf(s.heading))%2===0)]
 }
 return [...joints(s.prior),
  {name:'Up 90°',way:'Up',path:'M2 19H11Q16 19 16 14V3M11 8L16 3L21 8'},
  {name:'Down 90°',way:'Down',path:'M2 5H11Q16 5 16 10V21M11 16L16 21L21 16'}]
}
export function available(s:Site,way:string){
 const room=way==='Up'?s.v.height-s.end[1]-s.tip.height/2000:s.end[1]
 return Math.max(0,Math.floor(room*1000+1e-6)/1000)
}
export function selectTurn(s:Site,way:string):Changes{
 if(!vertical(way))return {nextWay:way}
 const room=available(s,way)
 const toHood=Math.round((s.end[1]-s.v.rimLevel-s.v.hoodRise/1000)*1000)/1000
 const target=way==='Down'&&toHood>=.1?toHood:.5
 return {nextWay:way,nextLength:Math.max(.1,Math.min(room,target))}
}
