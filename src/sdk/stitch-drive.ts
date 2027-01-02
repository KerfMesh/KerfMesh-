import { BufferGeometry, Float32BufferAttribute, Matrix4, Vector2 } from 'three'
import { stopTopMM } from '../lib/stitch/drive'
import { camLift } from '../lib/stitch/path'
import type { PressFrame } from '../lib/stitch/press'
import type { ClipPose } from './clip-player'
import { box, pin, ring, batch, steel, gunmetal, bronze } from './stitch-support'

// Geometry in millimetres, imported world coordinates in metres. The crank
// and both face cams share one spindle. For each cam a slotted rocker
// amplifies the radial lift onto the vertically guided follower. A crosshead
// lets the inclined needle pin travel horizontally relative to that follower.
const cx=.88,cy=48,pivotY=42.8,arm=5.2
const cos=Math.cos(Math.PI/12), half=5.25
const green=0x158f88,orange=0xd7872d
export const shift=(x:number,y:number,z:number)=>new Matrix4().makeTranslation(x/1000,y/1000,z/1000)
const rotation=(x:number,y:number,angle:number)=>shift(x,y,0).multiply(new Matrix4().makeRotationZ(angle)).multiply(shift(-x,-y,0))
const axle=(x:number,y:number,z:number,r:number,h:number)=>pin(0,0,0,r,h).rotateX(Math.PI/2).translate(x,y,z)
type Side=-1|1
const ratio=(side:Side)=>arm/(arm+5.3-cx*side)

// Invert the spindle rotation to cut the track in the wheel's rest frame.
// Profile centres are samples of the same cam law used by the transmission.
// Two lips are offset along the local normal, not radially. A radial offset
// would pinch the 0.16 mm pin on the steep parts of the lift.
function track(side:Side,z:number) {
  const steps=360
  const centres=Array.from({length:steps},(_,i)=>{
    const t=i/steps,lift=camLift(t)
    const radius=cy-pivotY-((side<0?lift.a:lift.b)-half)*cos*ratio(side)
    return new Vector2(Math.sin(t*2*Math.PI),-Math.cos(t*2*Math.PI)).multiplyScalar(radius)
  })
  const rim=ring(0,0,0,[[.7,0],[8.17,0],[8.17,.22],[.7,.22],[.7,0]],80)
  rim.rotateX(Math.PI/2).translate(cx,cy,z-.22)
  const plate=batch((side<0?'A':'B')+' face cam',gunmetal,[rim])
  const rails=batch((side<0?'A':'B')+' cam groove',side<0?green:orange,[groove(centres,z,-1),groove(centres,z,1)])
  return [plate,rails]
}

function groove(points:Vector2[],z:number,side:number) {
  const n=points.length, xyz:number[]=[],faces:number[]=[]
  for(let i=0;i<n;i++){
    const p=points[i],dir=points[(i+1)%n].clone().sub(points[(i+n-1)%n]).normalize()
    for(const [offset,height] of [[.087,0],[.087,.25],[.139,.25],[.139,0]]){
      xyz.push(cx+p.x-side*offset*dir.y,cy+p.y+side*offset*dir.x,z+height)
    }
    for(let j=0;j<3;j++){
      const a=4*i+j,b=4*((i+1)%n)+j
      if(side>0) faces.push(a,b,a+1,b,b+1,a+1)
      else faces.push(a,a+1,b,b,a+1,b+1)
    }
  }
  const shape=new BufferGeometry()
  shape.setAttribute('position',new Float32BufferAttribute(xyz,3))
  shape.setIndex(faces)
  shape.computeVertexNormals()
  return shape
}

function rocker(side:Side,z:number) {
  const pivot=cx-side*arm,length=arm/ratio(side)
  const label=side<0?'A':'B'
  const span=Math.hypot(length,half*cos)+.45
  const rails=[axle(pivot,pivotY,z,.63,.4),box(pivot+side*span,pivotY,z,.3,1,.34)]
  for(const edge of [-1,1]) rails.push(box(pivot+side*span/2,pivotY+edge*.39,z,span,.25,.34))
  const lever=batch(label+' rocker',side<0?green:orange,rails)
  const roller=batch(label+' cam pin',bronze,[axle(cx,pivotY,z-.37,.08,.66),
    axle(cx,pivotY,z,.26,.46),axle(cx,pivotY,z+.27,.325,.16)])
  const mount=-side*8.34
  const socket=batch(label+' bearing',steel,[axle(pivot,pivotY,z,.34,.85),
    box((pivot+mount)/2,pivotY,z+.46,Math.abs(mount-pivot)+.42,.65,.3),
    box(mount,pivotY,(z-3.42)/2,.51,.65,z+4.34),
    box(pivot,pivotY+1.69,z+.46,.52,3.53,.28),
    box((pivot+cx)/2,pivotY+3.43,z+.46,arm+1.42,.39,.25),
    box(cx-.51,pivotY,z+.46,.35,6.58,.25),box(cx+.51,pivotY,z+.46,.35,6.58,.25),
    box(cx,pivotY-3.42,z+.46,1.37,.34,.25)])
  const shoes=batch(label+' roller guide',gunmetal,[box(cx,pivotY,z+.46,.65,.72,.25)])
  function update(dy:number) {
    const rise=(dy+half*cos)*ratio(side)
    roller.matrix=shoes.matrix=shift(0,rise,0).elements
    lever.matrix=rotation(pivot,pivotY,Math.atan(side*rise/arm)).elements
  }
  return {poses:[lever,roller,socket,shoes],update}
}

function branch(side:Side,frame:ClipPose[]) {
  const left=side===-1, index=left?18:20
  const name=left?'A':'B',color=left?green:orange
  const x=side*5.3,z=left?1.08:-1.03, rodX=left?-8.43:9.006
  const bottom=left?23.597:25.745,top=pivotY+half*cos
  const lever=rocker(side,z),cams=track(side,z-.76)
  const rod=frame[index],head=frame[index+1]
  const crosshead=batch(name+' crosshead',color,[
    box(7.14*side,bottom+.449,z,4.78,.275,.58),box(7.14*side,bottom-.449,z,4.78,.275,.58),
    box(9.46*side,bottom,z,.25,.87,.58),box(4.85*side,bottom,z,.25,.87,.58)])
  // Retain the GLB shanks. Replace their solid links with open slots.
  head.part={...crosshead.part,id:head.part.id,name:head.part.name}
  const slide=batch(name+' extension',steel,[pin(x,(29+top)/2,z+.45,.398,top-28.88),
    box(x,29,z+.21,.81,.64,1.27),axle(x,top,z+.18,.256,1.02),axle(x,top,z+.67,.59,.27)])
  const fastener=batch(name+' wrist pin',bronze,[axle(rodX,bottom,z/2,.307,Math.abs(z)+.63),
    axle(rodX,bottom,z-.406*side,.557,.2)])
  const guide=ring(x,30,z+.45,[[.41,0],[.85,0],[.85,.41],[.68,.5],[.68,4],[.85,4.1],[.85,4.5],[.41,4.5],[.41,0]])
  const bearing=batch(name+' follower guide',gunmetal,[guide,box(side*7.08,32.24,z+.45,2.66,1.48,.99)])
  function update(s:PressFrame,spin:readonly number[]) {
    const dy=cos*((left?s.drive.followerA:s.drive.followerB)-10.5)
    rod.matrix=shift(0,dy,z-1.05).elements
    head.matrix=slide.matrix=shift(0,dy,0).elements
    fastener.matrix=frame[left?4:11].matrix
    for(const cam of cams) cam.matrix=spin
    lever.update(dy)
  }
  return {poses:[...cams,...lever.poses,slide,fastener,bearing],update}
}

function housing() {
  const rails=[axle(cx,cy,-2.78,.75,9.8),axle(cx,cy,-7.41,1.42,1.04),
    box(0,48,-7.96,10,1.48,1.03),
    box(0,59.5,-8.54,1.48,23.5,.85)]
  for(const side of [-1,1]){
    const x=side*8.34,rail=cx+side*4.4
    // The rear stay and lower mounting flange bridge the same annulus
    // where the foot yoke ends. Keep these when cutting the shell away.
    rails.push(pin(x,31.75,-3.88,.48,32.5),
      box(x,32.23,-1.19,1,1.48,5.88),
      box(side*6.64,48,-4.02,4.4,1.44,.98),
      box(side*4.57,48,-6.02,1,1.44,4.24),
      // The opposite slot passes behind the right-hand needle. Route
      // its mounting arm around the outside of that swept envelope.
      box(side*8.98,15.94,side<0?-2.69:-3.72,1.36,.88,side<0?3.66:1.6),
      box(rail,34.52,3.43,.37,11.9,1.36),
      box((rail+x)/2,32.23,3.43,Math.abs(rail-x)+.11,.83,1.16),
      box(x,32.23,2.35,1,.97,2.45))
  }
  rails.push(box(9.69,15.94,-3.87,1.64,.88,.94),box(10.11,15.94,-1.11,.81,.88,6.46),
    box(9.38,15.94,1.56,2.16,.88,1.34))
  const jamY=stopTopMM
  const stop=batch('jam',0xd62817,[box(-5.57,jamY-.58,1.08,1.99,1.16,1.21),
    box(-7.48,jamY-.58,1.08,2.46,.74,.81),box(-8.34,jamY-.58,-1.4,.7,.82,5.19)])
  return [batch('drive frame',gunmetal,rails),stop]
}

export function makeStitchDrive(frame:ClipPose[]) {
  const a=branch(-1,frame),b=branch(1,frame)
  const crank=batch('crank pin',bronze,[axle(cx,39,4.65,.5,2.3)])
  function update(s:PressFrame) {
    const {angleRad,crankY}=s.drive
    const spin=rotation(cx,cy,-angleRad).elements
    const slope=-Math.asin(4.4*Math.sin(angleRad)/13.4)
    const slide=shift(0,crankY-39,0)
    const arm=slide.clone().multiply(rotation(cx,39,slope))
    for(let i=44;i<49;i++) frame[i].matrix=spin
    for(let i=49;i<52;i++) frame[i].matrix=arm.elements
    frame[52].matrix=frame[53].matrix=crank.matrix=slide.elements
    a.update(s,spin)
    b.update(s,spin)
  }
  return {poses:[...housing(),...a.poses,...b.poses,crank],update}
}
