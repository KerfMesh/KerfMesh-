import {BufferGeometry,Float32BufferAttribute,ExtrudeGeometry,Path,Shape,CylinderGeometry} from 'three'
import {extrusions,profileAdapter,type Profile} from './profile'
import {revolution} from './turn'

// Preview and tessellation share one specification. Sizes are millimetres.
// A feature may produce many independent, selectable parts in one transaction.
type Piece={name:string;mesh:BufferGeometry;shade?:number}
export type Feature={kind:'feature';label:string;count:number;notes:[string,string][];make:()=>Piece[]}
const tau=2*Math.PI
const accurate=(v:number)=>Number(v.toFixed(4))
function expect(ok:boolean,reason:string){if(!ok)throw Error(reason)}
function size(n:string){
 const v=Number(n)
 expect(/^\d+(?:\.\d+)?$/.test(n)&&v>=.1&&v<=10000,'Use dimensions from 0.1 to 10000 mm.')
 return v
}
function hole(s:Shape,x:number,y:number,d:number){
 const h=new Path()
 h.absarc(x,y,d/2,0,tau,true)
 s.holes.push(h)
}
function disc(d:number,bore:number){
 const s=new Shape()
 s.absarc(0,0,d/2,0,tau,false)
 hole(s,0,0,bore)
 return s
}
function solid(s:Shape,t:number){
 return new ExtrudeGeometry(s,{depth:t,bevelEnabled:false,curveSegments:16}).translate(0,0,-t/2).rotateX(-Math.PI/2)
}
const cylinder=(d:number,length:number,n=64)=>new CylinderGeometry(d/2,d/2,length,n)
function polygon(n:number,r:number){
 const s=new Shape()
 for(let i=0;i<n;i++){
  const x=r*Math.cos(i*tau/n),y=r*Math.sin(i*tau/n)
  if(i)s.lineTo(x,y)
  else s.moveTo(x,y)
 }
 s.closePath()
 return s
}
// Standard full-depth spur teeth. The lower flank below the base circle
// is radial. This is a sampled design envelope without a tool root fillet.
function spur(teeth:number,m:number,bore:number,face:number,phase:number){
 const s=new Shape(),pitch=m*teeth/2,base=pitch*Math.cos(Math.PI/9)
 const root=pitch-1.25*m,tip=pitch+m,low=Math.max(base,root)
 const inv=(r:number)=>{const t=Math.sqrt(Math.max(0,(r/base)**2-1));return t-Math.atan(t)}
 const half=(r:number)=>Math.PI/(2*teeth)+inv(pitch)-inv(r)
 function vertex(angle:number,r:number,first=false){
  const x=r*Math.cos(angle),y=r*Math.sin(angle)
  if(first)s.moveTo(x,y)
  else s.lineTo(x,y)
 }
 for(let i=0;i<teeth;i++){
  const a=phase+tau*i/teeth
  vertex(a-Math.PI/teeth,root,i===0)
  if(root<low)vertex(a-half(low),root)
  for(let j=0;j<=6;j++){const r=low+(tip-low)*j/6;vertex(a-half(r),r)}
  vertex(a,tip)
  for(let j=6;j>=0;j--){const r=low+(tip-low)*j/6;vertex(a+half(r),r)}
  if(root<low)vertex(a+half(low),root)
 }
 s.closePath()
 hole(s,0,0,bore)
 return solid(s,face)
}
function gears(a:number,b:number,m:number,face:number,bore:number):Feature{
 expect([a,b].every(z=>Number.isInteger(z)&&z>=18&&z<=96)&&m>=.5&&m<=12,'Use 18–96 teeth per gear and module 0.5–12 mm.')
 expect(bore+2*m<=(Math.min(a,b)-2.5)*m,'Reduce the shaft diameter to leave a full module below the root.')
 const distance=(a+b)*m/2,length=face+2*bore
 return {kind:'feature',label:'Spur gear pair',count:4,notes:[
  ['Drive / driven',a+'T / '+b+'T · '+accurate(b/a)+' : 1 · opposite rotation'],
  ['Pitch diameters',accurate(a*m)+' / '+accurate(b*m)+' mm · 20° pressure angle'],
  ['Shaft centres',accurate(distance)+' mm · parallel axes'],
  ['Two shafts','Ø'+bore+' × '+accurate(length)+' mm · nominal bore fit'],
  ['Tooth profile','Sampled involute · radial roots · no backlash or strength calculation']
 ],make:()=>[a,b].flatMap((z,i)=>{
   const x=(i-.5)*distance
   // Oppose the pinion tooth on +X with a gap centred on -X.
   return [{name:(i?'Driven gear ':'Pinion ')+z+'T',mesh:spur(z,m,bore,face,i?Math.PI-Math.PI/z:0).translate(x,0,0),shade:i?0xb3bcc7:0x70849a},
    {name:i?'Output shaft':'Input shaft',mesh:cylinder(bore,length).translate(x,0,0),shade:0x596068}]
  })}
}
function joint(d:number,bore:number,t:number,n:number,bolt:number,pcd:number,paired:boolean):Feature{
 const clearance=paired?bolt*1.1:bolt,envelope=paired?bolt*2:bolt
 expect(Number.isInteger(n)&&n>=3&&n<=16,'Use 3–16 equally spaced holes.')
 expect(pcd-envelope>bore&&pcd+envelope<d&&pcd*Math.sin(Math.PI/n)>envelope,'Hole pattern or fastener heads overlap the bore, rim or each other.')
 const notes:[string,string][]=[['Bolt circle',n+' × Ø'+accurate(clearance)+' mm through · PCD '+pcd+' mm']]
 if(paired)notes.push(['Assembly','2 mating flanges · 2 shafts · '+n+' bolts and nuts'],
  ['Fasteners','Ø'+bolt+' mm shank · 10% diametral clearance · unthreaded'],
  ['Shaft ends','Ø'+bore+' × '+accurate(t+bore)+' mm · meet at centre'])
 return {kind:'feature',label:paired?'Flange coupling':'Drilled flange',count:paired?4+2*n:1,notes,make(){
  const outline=disc(d,bore),pieces:Piece[]=[]
  for(let i=0;i<n;i++){
   const x=pcd/2*Math.cos(i*tau/n),z=pcd/2*Math.sin(i*tau/n)
   hole(outline,x,-z,clearance)
   if(!paired)continue
   const nut=polygon(6,bolt)
   hole(nut,0,0,bolt)
   const head=cylinder(bolt*2,bolt*.65,6).translate(x,t+bolt*.325,z)
   const shank=cylinder(bolt,2*t+bolt).translate(x,-bolt/2,z)
   pieces.push({name:'Bolt '+(i+1),mesh:joined(head,shank),shade:0x526170},
    {name:'Nut '+(i+1),mesh:solid(nut,.8*bolt).translate(x,-t-.4*bolt,z),shade:0x526170})
  }
  if(!paired)return [{name:'Drilled flange',mesh:solid(outline,t)}]
  for(const dir of [-1,1])pieces.push(
   {name:dir<0?'Input flange':'Output flange',mesh:solid(outline,t).translate(0,dir*t/2,0),shade:dir<0?0x8997a7:0xb5bec8},
   {name:dir<0?'Input shaft':'Output shaft',mesh:cylinder(bore,t+bore).translate(0,dir*(t+bore)/2,0),shade:0x636d77})
  return pieces
 }}
}
function joined(...pieces:BufferGeometry[]){
 const points:number[]=[]
 for(const g of pieces){
  const mesh=g.index?g.toNonIndexed():g
  for(const v of mesh.getAttribute('position').array)points.push(v)
  if(mesh!==g)mesh.dispose()
  g.dispose()
 }
 return new BufferGeometry().setAttribute('position',new Float32BufferAttribute(points,3))
}
function plate(w:number,z:number,t:number,nx:number,nz:number,bore:number,px:number,pz:number):Feature{
 expect(Number.isInteger(nx)&&Number.isInteger(nz)&&nx*nz<=36&&nx>=1&&nz>=1,'Use 1–36 holes in the grid.')
 const edge=Math.min(w-(nx-1)*px,z-(nz-1)*pz)/2-bore/2
 expect(edge>0&&(nx===1||px>bore)&&(nz===1||pz>bore),'Hole grid overlaps or breaks the plate edge.')
 return {kind:'feature',label:'Drilled plate',count:1,notes:[
  ['Through holes',nx*nz+' × Ø'+bore+' mm · centred X/Z grid'],
  ['Minimum edge ligament',accurate(edge)+' mm']
 ],make(){
  const p=new Shape()
  p.moveTo(-w/2,-z/2);p.lineTo(w/2,-z/2);p.lineTo(w/2,z/2);p.lineTo(-w/2,z/2);p.closePath()
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)hole(p,(i-(nx-1)/2)*px,(j-(nz-1)/2)*pz,bore)
  return [{name:'Drilled plate',mesh:solid(p,t)}]
 }}
}
function profileFeature(kind:string,points:Profile['points'],depth=0,count=1,pitch=0):Feature{
 const lathe=kind!=='extrude'
 const p:Profile={id:'section',plane:'XY',closed:true,gridM:1e-6,points,rules:[],
  features:lathe?[]:[{id:'pad',count,depthM:depth/1000,pitchM:pitch/1000}]}
 profileAdapter.validate(p)
 if(lathe)revolution(p,8)
 const width=Math.max(...points.map(a=>a.x))-Math.min(...points.map(a=>a.x))
 expect(count<=16&&(count===1||pitch>width*1000),'Use at most 16 copies with pitch greater than the sketch width.')
 const label=kind==='shaft'?'Stepped shaft':lathe?'Revolution':'Extrusion'
 return {kind:'feature',label,count,notes:[
  ['Profile',points.length+' points · XY in mm'],
  [label,lathe?'360° about Y':depth+' mm along Z · '+count+' copies']
 ],make:()=> (lathe?[revolution(p)]:extrusions(p)).map(({positions},i)=>({
  name:label+' '+(i+1),mesh:new BufferGeometry().setAttribute('position',new Float32BufferAttribute(positions,3)).scale(1000,1000,1000)
 }))}
}
function stepped(stages:string){
 const list=stages.split(/\s*\/\s*/).map(s=>s.split(/\s*x\s*/).map(size))
 expect(list.length>=2&&list.length<=10&&list.every(a=>a.length===2),'Use 2–10 shaft stages as diameter × length.')
 const length=list.reduce((n,[,l])=>n+l,0)
 let y=-length/2000
 const points=[{x:0,y}]
 for(const [d,l] of list){
  points.push({x:d/2000,y})
  y+=l/1000
  points.push({x:d/2000,y})
 }
 points.push({x:0,y})
 return profileFeature('shaft',points)
}
export function feature(text:string):Feature|undefined{
 const line=text.toLowerCase().trim().replace(/^(?:please )?(?:create|design|build|make|draw) (?:a |an )?/,'').replaceAll('×','x').replace(/\s+/g,' ')
 let a=line.match(/^(?:spur )?gear(?:s| pair) (\d+)\s*t?\s*(?:x|\/|:|and)\s*(\d+)\s*t? module ([\d.]+)(?: mm)? (?:face|width) ([\d.]+)\s*mm (?:shaft|bore) ([\d.]+)\s*mm$/)
 if(a)return gears(+a[1],+a[2],size(a[3]),size(a[4]),size(a[5]))
 a=line.match(/^(coupling|flange) ([\d.]+)\s*x\s*([\d.]+)\s*x\s*([\d.]+)\s*mm (\d+) (bolts|holes) ([\d.]+)\s*mm pcd ([\d.]+)\s*mm$/)
 if(a){
  expect((a[1]==='coupling')===(a[6]==='bolts'),'Use bolts for a coupling and holes for a flange.')
  return joint(size(a[2]),size(a[3]),size(a[4]),+a[5],size(a[7]),size(a[8]),a[1]==='coupling')
 }
 a=line.match(/^(?:drilled )?plate ([\d.]+)\s*x\s*([\d.]+)\s*x\s*([\d.]+)\s*mm (\d+)\s*x\s*(\d+) holes ([\d.]+)\s*mm pitch ([\d.]+)\s*x\s*([\d.]+)\s*mm$/)
 if(a)return plate(size(a[1]),size(a[2]),size(a[3]),+a[4],+a[5],size(a[6]),size(a[7]),size(a[8]))
 a=line.match(/^(?:stepped )?shaft ([\d. x/]+?)\s*mm$/)
 if(a)return stepped(a[1])
 a=line.match(/^(extrude|revolve) ([-\d. /]+?)\s*mm(?: depth ([\d.]+)\s*mm(?: repeat (\d+) pitch ([\d.]+)\s*mm)?)?$/)
 if(a){
  expect((a[1]==='extrude')===!!a[3],'Only extrusion requires a depth.')
  const points=a[2].split('/').map(pair=>{
   const xy=pair.trim().split(' ')
   expect(xy.length===2&&xy.every(v=>/^-?\d+(?:\.\d+)?$/.test(v)),'Give XY pairs separated by a slash.')
   return {x:+xy[0]/1000,y:+xy[1]/1000}
  })
  return profileFeature(a[1],points,a[3]?size(a[3]):0,a[4]?+a[4]:1,a[5]?size(a[5]):0)
 }
}
