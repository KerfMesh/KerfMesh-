import type {Changes,Field} from '../../sdk/studio'
import {product} from './stock'
import type {Starter} from './starters'
import type {Kind,Item} from './design'

const massDefaults:Record<Starter,number>={Sofa:60,Cabinet:45,Planter:12,Bench:15,Chair:7,Object:15,Table:20}
export function physical(kind:Kind,load=3){
 const mass=product(kind)?.mass??massDefaults[kind as Starter]
 return {mass,friction:.45,contactSource:'',duration:.4,offsetX:0,offsetZ:0,forceHeight:50,insetMm:kind==='Cabinet'?64:0,
  pushForce:Math.round(mass*7),...(kind==='Cabinet'?{load}:{})}
}
export function contactField(p:Item,path:string[]):Field{
 return {id:p.id+'.contactSource',target:p.id,type:'text',label:'Mass and friction source / revision',
  unit:'',path:['Interior',...path],trackable:false,description:'Local reference for the mass and floor contact assumptions.'}
}
export function invalidateSource(parts:Item[],changes:Changes){
 for(const p of parts){
  if(!p.contactSource||Object.hasOwn(changes,p.id+'.contactSource'))continue
  const dependent=['mass','friction','width','depth','height','finish'] as const
  if(dependent.some(k=>Object.hasOwn(changes,p.id+'.'+k)&&changes[p.id+'.'+k]!==p[k]))p.contactSource=''
 }
}
export function validContact(v:unknown){
 return typeof v==='string'&&v.length<=120&&!/[\x00-\x1f\x7f]/.test(v)
}
export function evidence(p:Item){
 if(!validContact(p.contactSource)||!p.finish||![p.mass,p.friction].every(Number.isFinite))
  throw Error('Missing contact inputs.')
 return {schema:1,basis:p.contactSource.trim()?'Local declaration':'Unspecified',
  source:p.contactSource.trim()||null,verification:'Unverified',finish:p.finish,
  component:{id:p.id,kind:p.kind,definition:p.definition?{...p.definition}:null},massKg:p.mass,
  floor:'Assumed uniform plane',coefficient:p.friction,gravityMps2:9.80665}
}
