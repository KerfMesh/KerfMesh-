import type {Binding,Changes,Field,Studio} from '../../sdk/studio'
import {circuit,moveStrokes,adjustMotion,type DriveContext,type Strokes,bladeModel,outerBody,type TessellatedPart,exampleCircuit,circuitFields,strokeFields,strokeValues,type Load,type Review,type Sweep} from '../../sdk/assembly-motion'
import {section} from '../../sdk/studies'

export function settings(s:Sweep){
 const units=s.slide?'N':'N·m'
 return [
  ...section('Drive',['drive',s.slide?'Axial force':'Drive torque',units,-1e6,1e6],
   ['damping','Damping',s.slide?'N·s/m':'N·m·s/rad',0,1e6],['density','Density','kg/m³',.01,1e5]).fields,
  ...(s.slide?[]:section('Shaft losses',['friction','Bearing friction','N·m',0,1e5],['drag','Air drag factor','N·m·s²/rad²',0,1e5]).fields),
  ...section('World loads',['gravity','Gravity',['−Y','−Z','−X','Off']],
   ['fx','Force X','N',-1e6,1e6],['fy','Force Y','N',-1e6,1e6],['fz','Force Z','N',-1e6,1e6],
   ['target','Load on',s.members.map(i=>'Part '+(i+1))],['ox','Offset X','mm',-1e6,1e6],
   ['oy','Offset Y','mm',-1e6,1e6],['oz','Offset Z','mm',-1e6,1e6]).fields,
 ]
}
export function contactFields(s:Sweep,n:number){
 return section('Dynamic contact',['bodyA','Moving part',s.members.map(i=>'Part '+(i+1))],
  ['bodyB','Against',['Test stop',...Array.from({length:n},(_,i)=>'Part '+(i+1))]],
  ['stopAt','Stop at','% travel',0,100],['stopSize','Stop radius','mm',.1,1e5],
  ['bounce','Restitution','',0,1]).fields
}
export const aeroFields=section('Blade aerodynamics',['airMode','Blade model',['Off','Axial flow']],
 ['airKg','Air density','kg/m³',.01,10],['radius','Tip radius','mm',1,1e5],['hub','Root','% radius',0,99],
 ['chord','Chord','mm',.1,1e4],['collective','Collective','°',-45,45],['inflow','Inflow ratio','',0,1]).fields
export function defaults(s:Sweep,parts:readonly TessellatedPart[]=[]):Changes{
 const inertia=s.values[Math.round(-s.low/s.dq)*s.cols]*2700
 const amount=Number(inertia.toPrecision(3))
 return {bodyA:'Part '+(outerBody(s,parts)+1),bodyB:'Test stop',stopAt:s.cycle?12.5:80,stopSize:10,bounce:0,
  ...(s.geometry?{airMode:'Off',airKg:1.225,radius:300,hub:40,chord:32,collective:6,inflow:.04}:{}),
  ...(s.controls?{...exampleCircuit,...strokeValues(s.controls.strokes)}:{}),friction:0,drag:0,drive:amount*(s.slide ? .05 : 1),density:2700,damping:amount,
  gravity:Math.abs(s.axis[2])>.99?'−Z':'−Y',fx:0,fy:0,fz:0,target:'Part '+(s.driver+1),ox:0,oy:0,oz:0}
}
export function loads(v:Changes,s:Sweep):Load{
 const axis=['−X','−Y','−Z'].indexOf(String(v.gravity))
 const gravity:Load['gravity']=[0,0,0]
 if(axis>=0)gravity[axis]=-9.80665
 const blades=s.geometry&&v.airMode==='Axial flow'?bladeModel({
  rootM:+v.radius*.001*(+v.hub/100),radiusM:+v.radius*.001,chordM:+v.chord*.001,
  airKgM3:+v.airKg,collectiveRad:+v.collective*Math.PI/180,inflowRatio:+v.inflow}):undefined
 return {gravity,blades,friction:+v.friction,drag:+v.drag,density:+v.density,damping:+v.damping,force:[+v.fx,+v.fy,+v.fz],
  target:Number(String(v.target).slice(5))-1,offsetM:[+v.ox*.001,+v.oy*.001,+v.oz*.001],
  torque:s.slide?0:+v.drive,thrust:s.slide?+v.drive:0}
}
export const scale=(s:Sweep)=>s.slide?1000:180/Math.PI
export function bind(studio:Studio,document:string,review:Review,s:Sweep|undefined,start:Changes,update:(c:Changes)=>void,n=0){
 let revision=0,index=0
 const history=[start]
 const fields:Field[]=section('Connections',['plan','Motion study',review.names]).fields
 if(s)fields.push(...contactFields(s,n))
 if(s?.geometry)fields.push(...aeroFields)
 if(s?.controls)fields.push(...strokeFields(s.controls.rods),...circuitFields())
 if(s)fields.push(...settings(s),...section('Drive',['position',s.slide?'Travel':'Angle',s.slide?'mm':'°',s.low*scale(s),s.high*scale(s)]).fields)
 function select(i:number){if(history[i]){index=i;revision++;update(history[i]);studio.changed()}}
 const source:Binding={
  document,revision:()=>revision,fields:()=>fields.map(f=>({...f,target:document,path:['Motion Lab',...f.path]})),
  summary:changes=>{
   if(!s)return [['Study','Select a motion study first']]
   const values={...history[index],...changes}
   return [['Moving parts',s.members.length+' of '+n],['Driver','Part '+(s.driver+1)],
    [s.slide?'Axial force':'Drive torque',values.drive+(s.slide?' N':' N·m')],
    ['Gravity',String(values.gravity)],['Density',values.density+' kg/m³'],
    ...(s.geometry?[['Blade model',String(values.airMode)] as [string,string]]:[])]
  },
  read:id=>history[index][id],locate:id=>{
   const input=window.document.getElementById(studio.instance+'-'+id)
   const panel=input?.closest('details')
   if(panel)panel.open=true
   input?.focus()
  },
  commit(changes){
   history.splice(index+1,history.length,{...history[index],...changes})
   if(history.length>80){history.shift();index--}
   select(index+1)
  },
  undo:()=>select(index-1),redo:()=>select(index+1)
 }
 studio.bind(source);studio.changed()
}

export async function runStroke(start:Sweep,stroke:Strokes,signal:AbortSignal,config:Changes,
 context:()=>DriveContext,show:(s:Sweep)=>void){
 const solve=async (target:Strokes,from?:Strokes)=>{
  const result=await adjustMotion(signal,target,from)
  if(!result)throw Error('Reopen the assembly to restore its motion study.')
  return result
 }
 const settings=circuit(config)
 const end=await solve(stroke,start.controls!.strokes)
 return moveStrokes(start,end,signal,settings,show,{context,lock:held=>solve(held.controls!.strokes)})
}
