// A new, bounded site drawing. No document IDs, stored jobs or arbitrary Study fields.
import {studyAdapter,type StudyDoc} from '../../sdk/studies'
import type {Changes} from '../../sdk/studio'
import type {XYZ} from '../../sdk/contracts'
import {airSpeed} from '../../sdk/airflow'
import {spec} from './model'
import {advance,drawing} from './site-plan'
import {directions} from './site-fields'

const axes=[...directions,'Up','Down']
const limit=12
const numeric=(minimum:number,maximum:number)=>({type:'number',minimum,maximum})
const fields={
 diameterMm:numeric(80,800),widthMm:numeric(80,1600),heightMm:numeric(80,1600),
 airflowM3h:numeric(1,20000),roomWidthM:numeric(2,30),roomDepthM:numeric(2,30),
 roomHeightM:numeric(2,10),roofHeightM:numeric(2,50)
}
const span=numeric(.1,30)
export const inputSchema={
 type:'object',additionalProperties:false,required:['segments'],properties:{
  segments:{type:'array',minItems:1,maxItems:limit,
   description:'Ordered indoor centreline spans from the start (blower side). Begin horizontally. Absolute room directions, Right is +X and Front is +Z. Use metres to 1 mm.',
   items:{type:'object',required:['direction','lengthM'],additionalProperties:false,
    properties:{direction:{type:'string',enum:axes},lengthM:span}}},
  ...fields,
  diameterMm:{...fields.diameterMm,description:'Round duct. Omit both rectangular sizes.'},
  widthMm:{...fields.widthMm,description:'Rectangular duct. Supply with heightMm, omit diameterMm.'},
  roofHeightM:{...fields.roofHeightM,description:'Only for a rooftop blower. Roof elevation from the room floor. Adds a riser and a roof run at the start.'}
 }
}

type Segment={direction:string;lengthM:number}
type Input=Partial<Record<keyof typeof fields,number>>&{segments:Segment[]}
function record(value:unknown,keys:string[]):asserts value is Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!keys.includes(k)))
  throw Error('Use only the listed duct and room measurements.')
}
function number(key:string,value:unknown,range:typeof span){
 const {minimum,maximum}=range
 if(typeof value!=='number'||!Number.isFinite(value)||value<minimum||value>maximum)
  throw Error(key+' must be between '+minimum+' and '+maximum+'.')
 return value
}
function segment(value:unknown):Segment{
 record(value,['direction','lengthM'])
 const {direction}=value
 if(typeof direction!=='string'||!axes.includes(direction))throw Error('Use Right, Front, Left, Back, Up or Down.')
 const lengthM=number('lengthM',value.lengthM,span)
 if(Math.round(lengthM*1000)/1000!==lengthM)throw Error('Give span lengths to the nearest millimetre.')
 return {direction,lengthM}
}
function parse(raw:unknown):Input{
 record(raw,['segments',...Object.keys(fields)])
 const {segments}=raw
 if(!Array.isArray(segments)||segments.length<1||segments.length>limit)throw Error('Give 1 to 12 duct spans.')
 const data:Input={segments:segments.map(segment)}
 for(const key of Object.keys(fields) as (keyof typeof fields)[]){
  if(Object.hasOwn(raw,key))data[key]=number(key,raw[key],fields[key])
 }
 if(!!data.widthMm!==!!data.heightMm||data.diameterMm&&data.widthMm)
  throw Error('Use diameterMm alone or supply both widthMm and heightMm.')
 return data
}
function profile(data:Input):Changes{
 if(data.diameterMm)return {profile:'Round sheet',diameter:data.diameterMm}
 return {profile:'Rectangular sheet',ductWidth:data.widthMm??400,ductHeight:data.heightMm??250}
}
function layout(data:Input){
 const points:XYZ[]=[[0,0,0]]
 const changes:Changes={task:'Site drawing',legCount:data.segments.length,...profile(data)}
 for(const [i,{direction,lengthM}] of data.segments.entries()){
  changes['way'+(i+1)]=direction
  changes['span'+(i+1)]=lengthM
  points.push(advance(points.at(-1)!,direction,lengthM))
 }
 // The editor previews the next bend only after the user picks a new direction.
 changes.nextWay=data.segments.at(-1)!.direction
 return {...changes,...fit(data,points)}
}
function fit(data:Input,points:XYZ[]){
 const bounds=(axis:number)=>{
  const p=points.map(a=>a[axis]),min=Math.min(...p),max=Math.max(...p)
  return {min,max,size:max-min}
 }
 const x=bounds(0),y=bounds(1),z=bounds(2)
 const w=data.diameterMm??data.widthMm??400,h=data.diameterMm??data.heightMm??250
 const margin=data.roofHeightM?2.1:Math.max(1,Math.max(w,h)/1000+.1)
 return position(data,{x,y,z,w,h,margin})
}
type Bounds={min:number;max:number;size:number}
function position(data:Input,{x,y,z,w,h,margin}:{x:Bounds;y:Bounds;z:Bounds;w:number;h:number;margin:number}){
 const width=data.roomWidthM??Math.min(30,Math.max(6,x.size+2*margin))
 const depth=data.roomDepthM??Math.min(30,Math.max(4,z.size+2*margin))
 const height=data.roomHeightM??Math.max(3,y.size+h/1000+.5)
 const startX=(width-x.size)/2-x.min,wallGap=((depth-z.size)/2-z.min)*1000-w/2
 if(startX<0||wallGap<0||height>10)throw Error('The route exceeds the room. Check span lengths and room dimensions.')
 return {width,depth,height,startX,wallGap,ceilingGap:150+y.max*1000,...equipment(data,w,h)}
}
function equipment(data:Input,w:number,h:number):Changes{
 const flow=data.airflowM3h??750
 if(!data.roofHeightM)return {flow}
 return {flow,blower:'Through roof',roofLevel:data.roofHeightM,roofInlet:Math.max(.75,Math.max(w,h)/2000+.15)}
}

export function chatPlan(raw:unknown){
 const input=parse(raw)
 const doc:StudyDoc={id:'duct-preview',values:{...spec.defaults}}
 const adapter=studyAdapter(spec)
 adapter.apply(doc,{changes:layout(input)})
 adapter.validate(doc)
 const site=drawing(doc)
 if(site.issues.length)throw Error(site.issues[0]+' Adjust the route or room dimensions.')
 const speedMps=+airSpeed(site.v.flow/3600,site.p.areaM2).toFixed(2)
 return {input,site,doc,speedMps}
}

// The URL contains only a canonical encoding of the validated ASCII input. It is not a secret.
const prefix='#duct1='
export function planHash(input:Input){
 return prefix+btoa(JSON.stringify(input)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function readPlan(hash:string){
 if(!hash.startsWith(prefix)||hash.length>2048)return
 try{
  const plan=chatPlan(JSON.parse(atob(hash.slice(prefix.length).replaceAll('-','+').replaceAll('_','/'))))
  if(planHash(plan.input)===hash)return plan
 }catch{ /* Do not partially apply a malformed or out-of-range link. */ }
}
export function plannerURL(input:Input){
 return 'https://kerfmesh.com/?app=kerfmesh.duct&feature=duct-preview'+planHash(input)
}
