import type {DocumentAdapter} from './documents'
import type {Definition} from './studio'
export type SheetPoint={x:number;y:number}
export type SheetViewport=SheetPoint&{version:1;scale:number;projection:'plan'|'axonometric'}
export type Occurrence=SheetPoint&{id:string;provider:string;definition:Definition;size:number;angle:number}
export type Sheet={version:1;units:'m';id:string;width:number;height:number;radius:number;holes:readonly (SheetPoint&{id:string;diameter:number})[];items:Occurrence[]}
export type Edit={kind:'place';item:Occurrence}|{kind:'remove';id:string}|{kind:'resize';id:string;size:number}
const finite=(n:number)=>Number.isFinite(n)&&Math.abs(n)<=1000
export const sheetAdapter:DocumentAdapter<Sheet,Edit>={
 format:'kerfmesh.sheet',version:1,
 validate(s){
  if(s.version!==1||s.units!=='m'||!s.id||typeof s.id!=='string'||![s.width,s.height,s.radius].every(finite)||
    Math.min(s.width,s.height)<=0||s.radius<0||s.radius*2>Math.min(s.width,s.height)||
    !Array.isArray(s.holes)||!Array.isArray(s.items)||s.holes.length+s.items.length>250)throw Error('Invalid sheet')
  if(s.holes.some(h=>'size' in h)||s.items.some(p=>'diameter' in p))throw Error('Invalid entity')
  const keys=new Set<string>()
  for(const p of [...s.holes,...s.items]){
   const size='size' in p?p.size:p.diameter
   if(!p.id||typeof p.id!=='string'||keys.has(p.id)||![size,p.x,p.y].every(finite)||size<=0||
    Math.abs(p.x)+size/2>s.width/2+1e-9||Math.abs(p.y)+size/2>s.height/2+1e-9)throw Error('Invalid or out-of-bounds occurrence')
   keys.add(p.id)
  }
  for(const i of s.items)if(typeof i.provider!=='string'||!i.provider||typeof i.definition?.version!=='string'||!i.definition.version||
    typeof i.definition.id!=='string'||!i.definition.id||typeof i.definition.name!=='string'||typeof i.size!=='number'||
    !Number.isFinite(i.angle)||!['2d','3d','hybrid'].includes(i.definition.mode))throw Error('Unresolved definition')
 },
 apply(s,c){
  if(c.kind==='place'){s.items.push(c.item);return}
  const i=s.items.findIndex(v=>v.id===c.id)
  if(i<0)throw Error('Unknown occurrence')
  if(c.kind==='remove')s.items.splice(i,1)
  else if(c.kind==='resize')s.items[i].size=c.size
  else throw Error('Unknown command')
 }
}
export function projectPoint(v:SheetViewport,p:SheetPoint){
 if(v.version!==1||!['plan','axonometric'].includes(v.projection)||![v.x,v.y,v.scale,p.x,p.y].every(Number.isFinite)||v.scale<=0)
  throw Error('Invalid viewport')
 const iso=v.projection==='axonometric'
 return {x:v.x+v.scale*(iso?(p.x-p.y)*Math.sqrt(3)/2:p.x),y:v.y-v.scale*(iso?(p.x+p.y)/2:p.y)}
}
export function billOfMaterials(sheet:Sheet){
 sheetAdapter.validate(sheet)
 const groups=new Map<string,{name:string;source:string;version:string;size:number;count:number}>()
 for(const p of sheet.items){
  const {name,version,id}=p.definition
  const key=JSON.stringify([p.provider,id,version,p.size])
  const entry=groups.get(key)??{name,source:p.provider,version,size:p.size,count:0}
  entry.count++
  groups.set(key,entry)
 }
 return [...groups.values()]
}
