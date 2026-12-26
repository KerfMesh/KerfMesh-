import {startDuctWorkspace} from './feature-start'
import {straight,type V} from './model'

export type Tool='Room'|'Pipe'|'Elbow'|'Hood'
export type Target={task:string;group?:string;panel?:Tool}
type Step={title:string;topic:string;path:string;tips:string[];action:string;target:Target}
const site='Site drawing'
export const steps:Step[]=[
 {title:'Measure the room',topic:'Room',path:'Site drawing / Room',tips:[
  'Enter room width, depth and height in metres. Set the start in metres and wall and ceiling gaps in mm.',
  'Use Plan for tape measurements or Camera to check the fit. In an empty drawing, tap Try shop example to practise.'
 ],action:'Open room tools',target:{task:site,panel:'Room'}},
 {title:'Place the first pipe',topic:'Pipe size',path:'Site drawing / Pipe',tips:[
  'Pick Round pipe for purchased tube, or Square, Rectangle or Round sheet for fabricated duct. Enter the diameter or sides in mm.',
  'Set the first length in metres, choose the wall to head towards and tap Add pipe. The same shape and size apply to the whole route.'
 ],action:'Open pipe tools',target:{task:site,panel:'Pipe'}},
 {title:'Enter your supplier’s rates',topic:'Material rates',path:'Edit dimensions & rates / Section and Rates',tips:[
  'In Section, enter the material, sheet thickness and total seam in mm. In Rates, choose Per m² or Per kg and enter your price. Check density for weight pricing.',
  'Round pipe uses ₹/m instead. Add Extra stock (%), Installation (₹/m) and the price of each elbow and support. Replace the sample rates before quoting.'
 ],action:'Open duct rates',target:{task:site,group:'Rates'}},
 {title:'Check the sheet calculation',topic:'Sheet example',path:'By length / Length, Section and Rates',tips:[
  'For a rectangular duct, double the sum of width and height, add the seam, then multiply by length. Use metres throughout.',
  'This example uses zero seam and 10% extra stock. By length prices a straight section only. Opening it keeps your own dimensions and rates.'
 ],action:'Open By length',target:{task:'By length',group:'Length'}},
 {title:'Route around obstacles',topic:'Elbows & supports',path:'Site drawing / Column and Elbow',tips:[
  'Tap the plan to position a column. Set the next pipe length, then tap a dotted path in Plan or 3D. Left and right follow the pipe. An × marks a blocked path.',
  'Choose Up or Down for a vertical turn, then Add. Set Max spacing in Room and check the proposed rods in Mounting schedule.'
 ],action:'Open elbow tools',target:{task:site,panel:'Elbow'}},
 {title:'Connect the exhaust hood',topic:'Hood & grill',path:'Site drawing / Hood',tips:[
  'Set the hood length, depth, rise and rim height. End on a horizontal pipe or a downward drop, then connect the hood at the outlet.',
  'Choose Add grill table to place it below. Inspect the drop and clearances in 3D. Detach the hood before extending the route.'
 ],action:'Open hood tools',target:{task:site,panel:'Hood'}},
 {title:'Price the canopy separately',topic:'Hood sheet rate',path:'Hood sheets / Sheet',tips:[
  'Choose a wall, island or box hood. Review the shape, outlet and panel sketch. Under Sheet, set material, thickness, density, price per m² or kg and extra stock.',
  'Check billable area and sheet cost. The connected hood uses these sheet settings. Panel SVG and Panel DXF export the nominal patterns.'
 ],action:'Open canopy sheet rates',target:{task:'Hood sheets',group:'Sheet'}},
 {title:'Review the site total',topic:'Site total',path:'Site drawing / Estimate above the drawing',tips:[
  'Check centreline length, bends, supports and the sheet area for each span. Resolve drawing warnings if the total shows a dash.',
  'The preliminary total includes the run, elbows, supports, installation and connected hood. Verify quantities and fixing positions on site. The grill table has no price.'
 ],action:'Show site total',target:{task:site}},
 {title:'Prepare an itemised quote',topic:'Quote & tax',path:'Estimate / Scope and Charges',tips:[
  'Estimate is a separate worksheet. It does not copy site spans, elbows or supports. Choose By length, Pipe + sheet or No run. Enter the measured lengths and include the canopy or fitting as needed.',
  'Check Rates, then enter labour, delivery, discount, contingency and tax in Charges. Account for any omitted items before sharing a price.'
 ],action:'Open estimate scope',target:{task:'Estimate',group:'Scope'}},
 {title:'Save and share your work',topic:'Save & export',path:'Save / Tools / Export CSV or Export report',tips:[
  'Return to Site drawing for the layout or Estimate for the quote. On a phone, tap Tools for exports. CSV contains the active table. Export report includes the model and results.',
  'Use Save for an editable .kmduct file. Sign in if prompted. Reopen it from Apps under Open project. Use Guide to revisit any step.'
 ],action:'Show export tools',target:{task:'current'}}
]

// Keep rate links in the current calculator whenever its rate fields are available.
export function destination(index:number,v:Pick<V,'task'|'selection'>):Target{
 const target=steps[index].target
 if(target.task==='current')return {task:v.task}
 if(target.group==='Rates'&&(['Duct run','By length'].includes(v.task)||
    (v.task==='Estimate'&&v.selection!=='No run')))return {...target,task:v.task}
 return target
}

// Calculate a separate example through the same preset and pricing code as the public calculator.
export function sheetExample(){
 const {data}=startDuctWorkspace('?app=kerfmesh.duct&feature=sheet-cost')
 const r=straight(data.values as V)
 return {width:r.profile.width,height:r.profile.height,length:r.route.lengthM,net:r.sheetM2,
  stock:r.v.waste,bill:r.cost.rows[0].bill,rate:r.profile.unitRate,total:r.cost.total!/100}
}

const key='km.duct.workflow.v1'
type Preference=Pick<Storage,'getItem'|'setItem'>
export function firstVisit(memory:()=>Preference){
 let seen=false
 return {
  offer(query:string){
   const q=new URLSearchParams(query)
   if(seen||q.get('assistant')==='1')return false
   if(q.get('guide')==='duct')return true
   if(q.has('feature')||(q.has('site')&&q.get('site')!=='start'))return false
   try{return !memory().getItem(key)}catch{return true}
  },
  dismiss(){
   seen=true
   try{memory().setItem(key,'seen')}catch{/* Keep this session quiet even without storage. */}
  }
 }
}
export const visit=firstVisit(()=>localStorage)
