import type {Binding,Changes,Field,Studio} from '../../sdk/studio'
import {exampleCircuit,circuitFields,strokeFields,strokeValues,type Load,type Review,type Sweep} from '../../sdk/assembly-motion'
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
export function defaults(s:Sweep):Changes{
 const inertia=s.values[Math.round(-s.low/s.dq)*s.cols]*2700
 const amount=Number(inertia.toPrecision(3))
 return {...(s.controls?{...exampleCircuit,...strokeValues(s.controls.strokes)}:{}),friction:0,drag:0,drive:amount*(s.slide ? .05 : 1),density:2700,damping:amount,
  gravity:Math.abs(s.axis[2])>.99?'−Z':'−Y',fx:0,fy:0,fz:0,target:'Part '+(s.driver+1),ox:0,oy:0,oz:0}
}
export function loads(v:Changes,s:Sweep):Load{
 const axis=['−X','−Y','−Z'].indexOf(String(v.gravity))
 const gravity:Load['gravity']=[0,0,0]
 if(axis>=0)gravity[axis]=-9.80665
 return {gravity,friction:+v.friction,drag:+v.drag,density:+v.density,damping:+v.damping,force:[+v.fx,+v.fy,+v.fz],
  target:Number(String(v.target).slice(5))-1,offsetM:[+v.ox*.001,+v.oy*.001,+v.oz*.001],
  torque:s.slide?0:+v.drive,thrust:s.slide?+v.drive:0}
}
export const scale=(s:Sweep)=>s.slide?1000:180/Math.PI
export function bind(studio:Studio,document:string,review:Review,s:Sweep|undefined,start:Changes,update:(c:Changes)=>void){
 let revision=0,index=0
 const history=[start]
 const fields:Field[]=section('Connections',['plan','Motion study',review.names]).fields
 if(s?.controls)fields.push(...strokeFields(s.controls.rods),...circuitFields())
 if(s)fields.push(...settings(s),...section('Drive',['position',s.slide?'Travel':'Angle',s.slide?'mm':'°',s.low*scale(s),s.high*scale(s)]).fields)
 function select(i:number){if(history[i]){index=i;revision++;update(history[i]);studio.changed()}}
 const source:Binding={
  document,revision:()=>revision,fields:()=>fields.map(f=>({...f,target:document,path:['Motion Lab',...f.path]})),
  read:id=>history[index][id],locate:id=>window.document.getElementById(studio.instance+'-'+id)?.focus(),
  commit(changes){
   history.splice(index+1,history.length,{...history[index],...changes})
   if(history.length>80){history.shift();index--}
   select(index+1)
  },
  undo:()=>select(index-1),redo:()=>select(index+1)
 }
 studio.bind(source);studio.changed()
}
