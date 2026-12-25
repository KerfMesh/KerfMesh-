import {openStudy,type StudyDoc} from '../../sdk/studies'
import {spec} from './model'
import {directions} from './site-fields'
import {drawing,extend,place,shopExample} from './site-plan'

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
// Links initialise a fresh study only. Project files always determine their own values.
export function launchDuct(query:string,text?:string):StudyDoc{
 const doc=openStudy(spec,text)
 const start=new URLSearchParams(query).get('site')
 if(text!==undefined||!start||!['start','join','shop'].includes(start))return doc
 doc.values.task='Site drawing'
 if(start==='shop')Object.assign(doc.values,shopExample(doc))
 if(start==='join'){
  doc.values.profile='Round pipe'
  doc.values.wallGap=1875
  Object.assign(doc.values,place(doc,extend(drawing(doc))))
  doc.values.nextLength=1
 }
 return doc
}
