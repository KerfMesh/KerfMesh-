import { BoxGeometry, CylinderGeometry, LatheGeometry, Matrix4, Vector2, type BufferGeometry } from 'three'
import type { ClipPose } from './clip-player'

// Presentation geometry for the bundled pen, in mm with Y up. The yoke seats
// on the bottom annulus of the existing collar (8.62 to 9.83 mm radius).
// Three sliders follow the imported guides. The two compression springs
// illustrate the available travel, not a measured spring force.
const steel=0x9caeb9, gunmetal=0x354959, bronze=0xc49653
const box=(x:number,y:number,z:number,w:number,h:number,d:number)=>
  new BoxGeometry(w,h,d).translate(x,y,z)
const pin=(x:number,y:number,z:number,r:number,h:number)=>
  new CylinderGeometry(r,r,h,12).translate(x,y,z)
function ring(x:number,y:number,z:number,profile:[number,number][],segments=14) {
  return new LatheGeometry(profile.map(([r,h])=>new Vector2(r,h)),segments).translate(x,y,z)
}

// Merge geometry with the same finish and transform to bound draw calls.
// Preserve smooth side normals on the shafts and crisp machined edges.
function batch(name:string,color:number,shapes:BufferGeometry[]):ClipPose {
  const positions:number[]=[],normals:number[]=[]
  for(const shape of shapes){
    const geo=shape.toNonIndexed()
    positions.push(...geo.scale(.001,.001,.001).getAttribute('position').array)
    normals.push(...geo.getAttribute('normal').array)
    geo.dispose()
    shape.dispose()
  }
  return pose(name,color,new Float32Array(positions),new Float32Array(normals))
}
function pose(name:string,color:number,positions:Float32Array,normals:Float32Array):ClipPose {
  const part={id:'support-'+name,name,positions,normals,lift:0,shade:color,
    appearance:{name,color,surface:{alphaMode:'OPAQUE' as const,alpha:1,cutoff:.5,metallic:.66,roughness:.34}}}
  return {part,matrix:new Matrix4().elements,deformed:false}
}

function yoke() {
  const housing:BufferGeometry[]=[
    box(0,8.94,-1.52,18.56,.92,1.08),
    box(0,8.9,.56,3.82,1.24,3.08),
    box(8.98,8.94,.05,.96,.92,3.97),
    box(7.33,8.94,-3.9,.8,.92,6.17),
    box(8.03,8.94,-3.28,1.88,.92,.92),
    box(8.98,8.94,-2.29,.96,.92,2.38),
  ]
  const rails:BufferGeometry[]=[]
  for(const side of [-1,1]){
    const x=side*8.98, z=side*1.56
    rails.push(pin(x,12.25,z,.446,6.5))
    housing.push(pin(x,15.12,z,.59,.76),pin(x,9.45,z,.58,.88))
  }
  // A fixed left sleeve and the track for the right walking foot.
  housing.push(box(-6.2,8.81,-1.83,1.56,.88,1.5))
  rails.push(box(6.2,8.83,-3.93,1.57,.69,6.02))
  return [batch('yoke',gunmetal,housing),batch('guide',steel,rails)]
}

function forkGuide() {
  // Pick up the outer end of the crosshead, clear of the two moving tines.
  // One transverse pin runs in a linear bearing beside the right shoe.
  const rail=new CylinderGeometry(.26,.26,6.98,12).rotateX(Math.PI/2).translate(8.98,1.8,5.05)
  const holder=ring(0,0,0,[[.27,0],[.445,0],[.49,.065],[.49,.72],[.445,.8],[.27,.8],[.27,0]])
  holder.rotateX(Math.PI/2).translate(8.98,1.8,5.24)
  const link=batch('fork-link',gunmetal,[holder,box(6.48,1.8,5.64,4.22,.32,.39)])
  const frame=batch('fork-guide',steel,[rail,pin(8.98,5.19,1.56,.38,7.24)])
  const ends=batch('fork-stops',bronze,[box(8.98,1.8,1.56,.92,.92,.93),
    new CylinderGeometry(.408,.408,.2,12).rotateX(Math.PI/2).translate(8.98,1.8,8.47)])
  return {poses:[link,frame,ends],update(m:readonly number[]){ (link.matrix as number[])[14]=m[14] }}
}

function spring(name:string,x:number) {
  // Helix with a fixed upper seat and a travelling lower seat. The coil
  // axis is local Y, so an affine transform can vary its pitch each frame.
  const points:number[]=[],normals:number[]=[]
  const steps=52, sides=6, height=3.42, radius=.693, wire=.091
  function vertex(i:number,j:number) {
    const angle=9*Math.PI*i/steps, phi=Math.PI/2+2*Math.PI*j/sides
    const nx=Math.cos(angle), nz=Math.sin(angle), sin=Math.sin(phi), cos=Math.cos(phi)
    const r=radius+wire*cos
    points.push((x+nx*r)/1000,(wire+(height-2*wire)*i/steps+wire*sin)/1000,(-1.83+nz*r)/1000)
    normals.push(nx*cos,sin,nz*cos)
  }
  for(let i=0;i<steps;i++) for(let j=0;j<sides;j++){
    vertex(i,j); vertex(i,j+1); vertex(i+1,j)
    vertex(i+1,j); vertex(i,j+1); vertex(i+1,j+1)
  }
  const coil=pose(name,steel,new Float32Array(points),new Float32Array(normals))
  return {coil,height}
}

function strut(name:string,x:number) {
  const z=-1.83
  const sleeve=batch(name+'-sleeve',gunmetal,[
    ring(x,5.76,z,[[.516,0],[.775,0],[.844,.09],[.844,.24],[.68,.32],[.68,2.08],[.516,2.08],[.516,0]]),
    box(x,8.135,z,1.49,.72,1.48),
  ])
  const seat=batch(name+'-seat',bronze,[
    ring(x,1.15,z,[[.51,0],[.85,0],[.85,.19],[.64,.28],[.64,.85],[.84,.94],[.84,1.19],[.51,1.19],[.51,0]]),
    pin(x,1.206,2.55,.42,.102),
  ])
  const {coil,height}=spring(name+'-spring',x)
  const guide=sleeve.matrix as number[], springPose=coil.matrix as number[]
  function update(m:readonly number[]) {
    seat.matrix=m
    guide[14]=springPose[14]=m[14]
    springPose[13]=.00234+m[13]
    springPose[5]=1-m[13]*1000/height
  }
  return {poses:[sleeve,seat,coil],update}
}

export function makeStitchSupport() {
  const left=strut('left',-6.2), right=strut('right',6.2), fork=forkGuide()
  const poses=[...yoke(),...left.poses,...right.poses,...fork.poses]
  function update(frame:readonly ClipPose[]) {
    // Bundled GLB occurrences 25, 26 and 35 after the scene's foot transforms.
    left.update(frame[24].matrix)
    right.update(frame[25].matrix)
    fork.update(frame[34].matrix)
  }
  return {poses,update}
}

// Shared millimetre primitives for the drive cassette.
export { box, pin, ring, batch, steel, gunmetal, bronze }
