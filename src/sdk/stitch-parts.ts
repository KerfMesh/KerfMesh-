import { CylinderGeometry, Matrix4 } from 'three'
import { ramp, noseMM } from '../lib/stitch/path'
import { sourcePen, type PressFrame, type StitchSettings } from '../lib/stitch/press'
import type { Part } from './document'
import type { ClipPose } from './clip-player'
import { shift } from './stitch-drive'
import { batch, box, bronze, gunmetal, pin, ring, steel } from './stitch-support'

const sin=Math.sin(Math.PI/12),cos=Math.cos(Math.PI/12)
const along=(side:number,q:number,x=0)=>shift(x+sin*side*q,cos*q,0).elements
// Strip the old motor pod and fixed line out of compound housing primitives.
// Only the bundled pen uses this adaptation. Never write to the GLB document.
function removePod(part:Part,id:number) {
  const keep:number[]=[],p=part.positions
  for(let i=0;i<p.length;i+=9){
    const y=p[i+1]*1000
    if(y<(id===37?30:40) || y>56)
      for(let j=0;j<9;j++) keep.push(i+j)
  }
  const copy=(a:Float32Array)=>Float32Array.from(keep,i=>a[i])
  part.positions=copy(p)
  if(part.normals) part.normals=copy(part.normals)
}
function clonePart(original:Part,index:number):ClipPose {
  const id=index+1
  if(id!==Number(original.id)) throw Error('Missing stitching pen component')
  const part:Part={...original,repeat:undefined,navigation:undefined,animation:undefined}
  const deformed=id===6 || id===7
  if(deformed) {
    part.positions=original.positions.slice()
    part.normals=undefined
  }
  if([37,38,41].includes(id)) removePod(part,id)
  if(id===42) {
    // The winding precedes the fixed feed line in this merged primitive.
    part.positions=part.positions.slice(0,141*36*2*9)
    part.normals=part.normals?.slice(0,part.positions.length)
  }
  return {part,matrix:new Matrix4().elements,deformed}
}

// Flexure of the blade is a function of position along the blade and of
// sleeve travel. The back of each blade stays fixed to the axial rod.
function jaw(frame:ClipPose,rest:Part,pad:ClipPose,side:number,s:PressFrame,p:StitchSettings,open:number) {
  const t=s.mode==='cutB'?0:s.phase
  const deploy=ramp(t,.207,.228)-ramp(t,.874,.908)
  const lift=s.mode==='original'?0:.22*deploy
  const out=frame.part.positions,base=rest.positions
  for(let i=0;i<out.length;i+=3) {
    const h=sin*(base[i]*1000-.5)+cos*(base[i+1]*1000+6)-10.5
    const shank=Math.min(1,Math.max(0,(2.68-h)/2.5))
    const nose=Math.min(1,Math.max(0,(h+.41)/.25))
    const delta=shank*(.104*deploy*nose*(1-open)+.410*open)+lift*(1-ramp(h,.08,.9))
    out[i+2]=base[i+2]+.001*side*delta
  }
  const gap=sourcePen.seatMM+open*(sourcePen.openMM-sourcePen.seatMM)
  const face=Math.max(sourcePen.strandMM/2,gap/2-p.padMM)
  const reach=(gap/2+lift-face)*deploy
  const [x,y]=s.pose.jaw
  const position=shift(x+p.offsetMM,y,side*(face+reach/2)).elements
  position[10]=reach
  position[0]=position[5]=deploy
  pad.matrix=position
}

function nose(side:number) {
  // Offset the point inwards. When closed the two leading points meet
  // on the centreline while the shoulders remain a full 0.47 mm apart.
  const cone=new CylinderGeometry(0,.139,noseMM+.106,12).rotateX(-Math.PI/2)
  const xyz=cone.getAttribute('position')
  for(let k=0;k<xyz.count;k++) if(xyz.getZ(k)<0) xyz.setX(k,-side*.235)
  cone.computeVertexNormals()
  cone.translate(2.59+1.32*side,1.8,.69+(.106-noseMM)/2)
  return batch(side<0?'Left wedge':'Right wedge',bronze,[cone])
}

function supports() {
  const spindle=batch('spindle',steel,[pin(0,97,0,1.37,54),
    box(0,71,-4.56,2.06,1.26,10.54),box(0,119,-4.56,2.06,1.26,10.54),box(0,95,-9.03,.9,48,.58)])
  const rail=batch('dancer rail',gunmetal,[pin(-8.5,33.2,5.08,.26,23.4),
    box(-8.5,22.05,4.13,.84,.91,2.3),box(-7.28,43.43,5.08,3.23,.67,.68),
    box(-8.34,43.43,.6,.54,.67,9.24)])
  const carriage=batch('dancer',steel,[new CylinderGeometry(.30,.30,1.2,12).rotateX(Math.PI/2).translate(-8.5,0,5.58)])
  return {poses:[spindle,rail,carriage],carriage}
}
export function makeStitchParts(source:readonly Part[]) {
  if(source.length<58 || source[0].name!=='A | Feed needle') throw Error('Open the stitching pen example')
  const frame=source.slice(0,58).map(clonePart)
  // Carry the supply eye on the dancer bracket instead of leaving the
  // imported fixed decorative rings at their old, unthreaded locations.
  const eye=batch('supply eye',bronze,[ring(-5.91,34.5,6.1,
    [[.56,0],[.94,0],[1,.1],[1,.8],[.94,.9],[.56,.9],[.56,0]]),
    box(-7.56,34.9,6.1,1.7,.49,.76),box(-8.34,34.9,1.08,.66,.5,10.37)])
  frame[39].part={...eye.part,id:'40'}
  const wedges=[nose(-1),nose(1)]
  const fixed=supports()
  function update(s:PressFrame,p:StitchSettings,pads:ClipPose[],y:number) {
    const open=s.drive.open
    const a=along(-1,s.pose.a-10.5),b=along(1,s.pose.b-10.5,p.offsetMM)
    const sleeve=along(1,s.pose.b-10.5+1.48*open,p.offsetMM)
    for(const index of [0,1,2,3,4,17]) frame[index].matrix=a
    for(const index of [5,6,7,11]) frame[index].matrix=b
    for(const index of [8,9,10]) frame[index].matrix=sleeve
    jaw(frame[5],source[5],pads[0],-1,s,p,open)
    jaw(frame[6],source[6],pads[1],1,s,p,open)
    const z=s.drive.forkMM,dx=1.32-s.pose.span
    const left=shift(dx,0,z).elements,right=shift(-dx,0,z).elements
    wedges[0].matrix=left
    wedges[1].matrix=right
    for(let i=26;i<29;i++) frame[i].matrix=left
    for(let i=29;i<32;i++) frame[i].matrix=right
    const bracket=shift(0,0,z).elements
    for(let i=32;i<35;i++) frame[i].matrix=bracket
    const spool=new Matrix4().makeRotationY(-s.thread.paidM/.007).elements
    for(let i=54;i<58;i++) frame[i].matrix=spool
    fixed.carriage.matrix=shift(0,y,0).elements
  }
  return {frame,poses:[...wedges,...fixed.poses],update}
}
