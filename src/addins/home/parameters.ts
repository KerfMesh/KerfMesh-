import {shapes,offsets} from '../../sdk/floor'
import type {Changes,Field,Value} from '../../sdk/studio'
import type {Home,RoomNode} from './model'

type Param=Field&{value:Value;put:(value:Value)=>void}
function group(prefix:string,target:string,path:string[]){
 const id=(key:string)=>prefix+'.'+key
 function entry(obj:object,key:string,label:string,options:Partial<Field>):Param{
  const data=obj as Changes
  return {id:id(key),target,path,label,unit:'',type:'number',...options,
   value:data[key],put:v=>{data[key]=v}}
 }
 function number(obj:object,k:string,label:string,min:number,max:number,unit='m'){
  return entry(obj,k,label,{min,max,unit})
 }
 return {entry,number}
}
function openingParams(p:RoomNode){
 return (p.space.openings??[]).flatMap(o=>{
  const id=p.space.id,door=o.kind==='Door'
  const g=group(id+'.'+o.kind,id,['Home Designer',p.name,o.kind])
  const list=[g.number(o,'start',door?'Door from left':'Window from back',door?.1:.25,10),
   g.number(o,'width',o.kind+' width',door?.6:.5,door?1.5:8),
   g.number(o,'height',o.kind+' height',door?1.8:.4,door?3:4)]
  if(door)list.push(g.entry(o,'hinge','Hinge',{type:'choice',choices:['Left','Right']}))
  else list.push(g.number(o,'bottom','Sill',.1,3))
  return list
 })
}
function roomParams(p:RoomNode){
 const {space:s}=p,id=s.id
 const path=['Home Designer',p.name]
 const {entry,number}=group(id,id,[...path,'Placement'])
 const params=[
  entry(p,'name','Room name',{type:'text',description:'1–36 characters'}),
  number(p,'x','From left',-100,100),number(p,'z','From back',-100,100),
  entry(p,'level','Level index',{min:0,max:3,step:1,description:'Ground floor is 0'}),
  entry(p,'turn','Rotation',{min:0,max:270,step:90,unit:'°'})]
 if(!p.linked){
  const g=group(id,id,[...path,'Shell']),r=s.plan
  params.push(g.number(r,'width','Width',2,10),g.number(r,'depth','Depth',2,9),g.number(r,'height','Height',2.1,5),
   g.entry(r,'shape','Plan',{type:'choice',choices:[...shapes]}),
   g.number(r,'cutWidth','Cut width',.25,9.5),g.number(r,'cutDepth','Cut depth',.25,8.5),...openingParams(p))
  const {left,back}=offsets(r.shape)
  if(left)params.push({...g.number(r,'cutX','Cut from left',.5,9.5),value:r.cutX??.5})
  if(back)params.push({...g.number(r,'cutZ','Cut from back',.5,8.5),value:r.cutZ??.5})
 }
 return params
}
function parameters(d:Home){
 const {number}=group('home',d.id,['Home Designer','Finishes and section'])
 return [number(d.rates,'floor','Flooring',0,100000,'₹/m²'),number(d.rates,'paint','Wall finish',0,100000,'₹/m²'),
  number(d.rates,'waste','Waste',0,60,'%'),number(d.rates,'cut','Section at Z',-100,110),...d.rooms.flatMap(roomParams)]
}
export function fields(d:Home):Field[]{
 return parameters(d).map(({value,put,...f})=>f)
}
export function read(d:Home,id:string){
 const p=parameters(d).find(p=>p.id===id)
 if(!p)throw Error('Unknown room parameter.')
 return p.value
}
export function values(d:Home):Changes{
 return Object.fromEntries(parameters(d).map(p=>[p.id,p.value]))
}
function valid(p:Param){
 const v=p.value
 if(p.type==='choice')return typeof v==='string'&&p.choices!.includes(v)
 if(p.type==='text')return typeof v==='string'&&v.trim().length>0&&v.length<=36&&!/[\x00-\x1f\x7f]/.test(v)
 return numeric(p,v)
}
function numeric(p:Param,v:Value){
 return typeof v==='number'&&Number.isFinite(v)&&v>=p.min!&&v<=p.max!&&(!p.step||v%p.step===0)
}
export function checkFields(d:Home){
 for(const p of parameters(d))if(!valid(p))throw Error('Check '+p.label+' '+p.unit)
}
export function edit(d:Home,changes:Changes){
 const params=new Map(parameters(d).map(p=>[p.id,p]))
 const revised=new Set<string>()
 for(const [id,value] of Object.entries(changes)){
  const p=params.get(id)
  if(!p)throw Error('Unavailable or linked input.')
  if(p.value!==value&&['Shell','Door','Window'].includes(p.path.at(-1)!))revised.add(p.target)
  p.put(value)
 }
 for(const p of d.rooms)if(revised.has(p.space.id))p.space.revision++
}
