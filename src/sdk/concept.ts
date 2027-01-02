import {feature,type Feature} from './concept-features'
import {BoxGeometry,CylinderGeometry,SphereGeometry,ExtrudeGeometry,Path,Shape,type BufferGeometry} from 'three'
import type {Part} from './document'

const slots={box:3,cylinder:2,sphere:1,tube:3,flange:3,cone:2}
type ShapeName=keyof typeof slots
type Description={kind:ShapeName;size:number[];at:number[];axis:string}
const scale={mm:1,cm:10,m:1000,in:25.4,ft:304.8}
function values(text:string,unit:string,count:number,position=false){
 const tokens=text.trim().split(/\s*(?:x|×|by|,)\s*|\s+/)
 const out=tokens.map(n=>Number(n)*scale[unit as keyof typeof scale])
 if(tokens.length!==count||tokens.some(n=>!/^[-+]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(n))||
    out.some(v=>!Number.isFinite(v)||Math.abs(v)>100000||!position&&v<.1))
  throw Error('Check dimensions. Use '+count+' values in mm, cm, m, in or ft.')
 return out
}
export function describePart(text:string):Description{
 const match=text.trim().toLowerCase().match(/^(?:create |make |design |draw |build )?(?:a |an )?([a-z]+) (.+?)\s*(mm|cm|m|in|ft)(?: at (.+?)\s*(mm|cm|m|in|ft))?(?: axis ([xyz]))?$/)
 if(!match||!Object.hasOwn(slots,match[1]))throw Error('Try “box 120 x 80 x 10 mm” or “tube 60 x 40 x 150 mm”.')
 const kind=match[1] as ShapeName
 const size=values(match[2],match[3],slots[kind])
 const at=match[4]?values(match[4],match[5],3,true):[0,0,0]
 if((kind==='tube'||kind==='flange')&&size[0]-size[1]<.2)throw Error('Allow at least 0.1 mm radial wall thickness.')
 return {kind,size,at,axis:match[6]||'y'}
}
function operation(text:string){
 const suffix=text.trim().toLowerCase().match(/(?: at (.+?)\s*(mm|cm|m|in|ft))?(?: axis ([xyz]))?$/)
 const base=feature(text.trim().slice(0,suffix?.index))
 if(!base||!suffix?.[0])return base??describePart(text)
 const at=suffix[1]?values(suffix[1],suffix[2],3,true):[0,0,0]
 const axis=suffix[3]??'y'
 const placed:Feature={...base,notes:[...base.notes,['Local Y axis / offset',axis.toUpperCase()+' · '+at.join(' ')+' mm']],
  make(){
   const pieces=base.make()
   for(const {mesh} of pieces){
    if(axis==='x')mesh.rotateZ(-Math.PI/2)
    if(axis==='z')mesh.rotateX(Math.PI/2)
    mesh.translate(at[0],at[1],at[2])
   }
   return pieces
  }}
 return placed
}
export function operations(descriptions:string[]){
 if(!descriptions.length||descriptions.length>8)throw Error('Use one to eight operations.')
 const specs=descriptions.map(operation)
 const count=specs.reduce((n,d)=>n+(d.kind==='feature'?d.count:1),0)
 if(count>64)throw Error('Limit this design to 64 generated parts.')
 return {specs,count}
}
function annular(kind:string,outer:number,bore:number,length:number){
 const outline=new Shape()
 outline.absarc(0,0,outer/2,0,Math.PI*2,false)
 function drill(x:number,z:number,r:number){
  const hole=new Path()
  hole.absarc(x,z,r,0,Math.PI*2,true)
  outline.holes.push(hole)
 }
 drill(0,0,bore/2)
 if(kind==='flange'){
  const pitch=(outer+bore)/4
  const radius=Math.min((outer-bore)/10,outer/24)
  for(let i=0;i<6;i++)drill(pitch*Math.cos(i*Math.PI/3),pitch*Math.sin(i*Math.PI/3),radius)
 }
 return new ExtrudeGeometry(outline,{depth:length,bevelEnabled:false,curveSegments:24})
  .translate(0,0,-length/2).rotateX(-Math.PI/2)
}
function geometry({kind,size:[a,b,c]}:Description):BufferGeometry{
 switch(kind){
  case 'box':return new BoxGeometry(a,b,c)
  case 'sphere':return new SphereGeometry(a/2,32,20)
  case 'cone':return new CylinderGeometry(0,a/2,b,48)
  case 'cylinder':return new CylinderGeometry(a/2,a/2,b,48)
  default:return annular(kind,a,b,c)
 }
}
// Tessellation can emit zero-area caps where a polygon and a hole have
// collinear vertices. Cull these after Float32 rounding, before OBJ export.
function triangles(p:Float32Array){
 let end=0
 for(let i=0;i<p.length;i+=9){
  const ax=p[i+3]-p[i],ay=p[i+4]-p[i+1],az=p[i+5]-p[i+2]
  const bx=p[i+6]-p[i],by=p[i+7]-p[i+1],bz=p[i+8]-p[i+2]
  if(ay*bz===az*by&&az*bx===ax*bz&&ax*by===ay*bx)continue
  if(end!==i)p.copyWithin(end,i,i+9)
  end+=9
 }
 if(!end)throw Error('Geometry below mesh precision.')
 return end===p.length?p:p.slice(0,end)
}
// Render metres. Match the OBJ reader's part IDs and store that same triangle
// stream as the source for normal .km saves. Never run model-generated code.
export function concept(descriptions:string[]){
 const {specs}=operations(descriptions)
 const rows:string[]=[]
 let serial=0
 const parts:Part[]=[]
 for(const [index,d] of specs.entries()){
  if(d.kind==='feature'){
   for(const item of d.make())write(item.name+' · '+(index+1),item.mesh,item.shade)
   continue
  }
  const g=geometry(d),name=d.kind+' '+(index+1)
  if(d.axis==='x')g.rotateZ(-Math.PI/2)
  if(d.axis==='z')g.rotateX(Math.PI/2)
  write(name,g.translate(d.at[0],d.at[1],d.at[2]))
 }
 function write(name:string,g:BufferGeometry,shade=0x999999){
  g.scale(.001,.001,.001)
  const mesh=g.index?g.toNonIndexed():g
  const positions=triangles(Float32Array.from(mesh.getAttribute('position').array))
  mesh.dispose()
  if(g!==mesh)g.dispose()
  if(serial+positions.length/3>270000)throw Error('Reduce the part count or tooth count to fit the mesh budget.')
  rows.push('o '+name)
  for(let k=0;k<positions.length;k+=3){
   rows.push('v '+positions[k]+' '+positions[k+1]+' '+positions[k+2])
   if(++serial%3===0)rows.push('f '+(serial-2)+' '+(serial-1)+' '+serial)
  }
  parts.push({id:String(parts.length+1),name,positions,shade,lift:0})
 }
 return {parts,source:new File([rows.join('\n')],'Concept.obj',{type:'text/plain'})}
}
