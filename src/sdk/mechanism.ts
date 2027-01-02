import {Matrix4,Quaternion,Vector3} from 'three'
import {surfaceQuery,type PartPair} from './geometry/clearance'
import {solidClearance} from './geometry/solid'
import type {Vec} from './dynamics'
type Coupling={from:string;ratio:number;offset?:number}
type Actuator={kind:'revolute'|'slide';axis:Vec;limits:[number,number];drive?:Coupling}
export type LocalBody={
 id:string;parent?:string;originM:Vec;orientation:[number,number,number,number]
 joint:Actuator|{kind:'fixed'};positions?:Float32Array
}
export type Mechanism={version:1;units:'SI';revision:number;bodies:LocalBody[]}
const valid=(n:number)=>Number.isFinite(n)&&Math.abs(n)<=1e5
const vector=(v:number[],count:number)=>Array.isArray(v)&&v.length===count&&Array.from(v).every(valid)
function resolve<T>(compute:(key:string)=>T){
 const values=new Map<string,T>(),stack=new Set<string>()
 return (key:string):T=>{
  if(stack.has(key))throw Error('Conflicting cycle')
  if(values.has(key))return values.get(key)!
  stack.add(key)
  const value=compute(key)
  stack.delete(key);values.set(key,value)
  return value
 }
}
/** Compose independent attachment and transmission graphs. Distances in m and angles in rad. */
export function mechanismPose(m:Mechanism,commands:Record<string,number>,pairs:PartPair[]=[]){
 if(m.version!==1||m.units!=='SI'||!Number.isSafeInteger(m.revision)||m.revision<0||
   !m.bodies.length||m.bodies.length>256)throw Error('Invalid mechanism')
 const index=new Map(m.bodies.map(b=>[b.id,b]))
 if(index.size!==m.bodies.length)throw Error('Duplicate body')
 function body(id:string){
  const b=index.get(id)
  if(!b||typeof id!=='string'||!id||!vector(b.originM,3)||!vector(b.orientation,4)||
    Math.abs(Math.hypot(...b.orientation)-1)>1e-7)throw Error('Invalid body frame')
  return b
 }
 for(const id of Object.keys(commands)){
  const j=body(id).joint
  if(j.kind==='fixed'||j.drive||!valid(commands[id]))throw Error('Conflicting command')
 }
 const amount:(id:string)=>number=resolve<number>(id=>{
  const j=body(id).joint
  if(j.kind==='fixed')return 0
  if(!['revolute','slide'].includes(j.kind)||!vector(j.axis,3)||Math.abs(Math.hypot(...j.axis)-1)>1e-7||
    !vector(j.limits,2)||j.limits[0]>j.limits[1])throw Error('Invalid joint')
  const d=j.drive
  if(d&&(!valid(d.ratio)||!d.ratio||!valid(d.offset??0)||body(d.from).joint.kind==='fixed'))throw Error('Invalid transmission')
  const n=d?amount(d.from)*d.ratio+(d.offset??0):Object.hasOwn(commands,id)?commands[id]:0
  if(!valid(n)||n<j.limits[0]||n>j.limits[1])throw Error('Joint limit exceeded')
  return n
 })
 const frame:(id:string)=>Matrix4=resolve<Matrix4>(id=>{
  const b=body(id),j=b.joint
  const base=new Matrix4().makeRotationFromQuaternion(new Quaternion(...b.orientation)).setPosition(...b.originM)
  if(j.kind!=='fixed'){
   const axis=new Vector3(...j.axis),v=amount(id)
   base.multiply(j.kind==='slide'?new Matrix4().makeTranslation(axis.multiplyScalar(v)):new Matrix4().makeRotationAxis(axis,v))
  }
  return b.parent===undefined?base:base.premultiply(frame(b.parent))
 })
 const poses=m.bodies.map(b=>({id:b.id,value:amount(b.id),world:frame(b.id).toArray()}))
 if(pairs.length>12)throw Error('Too many pairs')
 let count=0
 const parts=[...new Set(pairs.flat())].map(id=>{
  const data=body(id).positions
  if(!data||!(data instanceof Float32Array)||data.length%9||(count+=data.length)>900000)throw Error('Missing or oversized mesh')
  const positions=data.slice(),matrix=frame(id)
  for(let i=0;i<data.length;i+=3)new Vector3().fromArray(data,i).applyMatrix4(matrix).toArray(positions,i)
  return {id,positions}
 })
 return {revision:m.revision,poses,clearance:pairs.length?solidClearance(surfaceQuery(parts,pairs)):[]}
}

export * from '../lib/physics/mechanism'
