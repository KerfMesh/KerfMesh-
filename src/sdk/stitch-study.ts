import { CylinderGeometry, Matrix4, Vector3 } from 'three'
import { createClipPlayer, type ClipPose } from './clip-player'
import type { ClipData } from './clip-data'
import type { Part } from './document'
import { makeStitchCloth } from './stitch-cloth'
import { makeStitchSupport } from './stitch-support'
import { makeStitchYarn } from './stitch-yarn'
import { ramp, pitch, yarnRoute, type Point } from '../lib/stitch/path'
import { sourcePen, type PressFrame, type StitchSettings } from '../lib/stitch/press'

export * from '../lib/stitch/press'
export { createFilament, filamentDefaults, type FilamentSettings } from '../lib/physics/filament'
export { fabricProbe } from '../lib/physics/puncture'

export const views=['Needles','Pickup','Below','Seam','Reel','Pen'] as const
export type Viewpoint=typeof views[number]

export function pickupTarget([x,y]:Point):Point {
  return [x-.55,y-.48,0]
}

export function studyView(view:Viewpoint,aspect:number,feed:number,jaw:Point=[.5,-6,0]) {
  function look(dir:Point,target:Point,halfMM:number) {
    const at=new Vector3(...target).multiplyScalar(.001)
    const eye=new Vector3(...dir).normalize().multiplyScalar(.36).add(at)
    return {targetM:at.toArray(),eyeM:eye.toArray(),halfSpanM:halfMM/1000,zoom:1}
  }
  const height=Math.min(1,aspect)
  if(view==='Pickup') return look([.64,.06,1],pickupTarget(jaw),Math.max(3.15,3.55*height))
  if(view==='Below') return look([.65,-.68,1],[0,-3.5,0],5.8)
  if(view==='Seam') return look([1,1.55,-.05],[0,0,-feed*.5],Math.max(10,(feed+12)*.58/Math.max(1,aspect)))
  if(view==='Reel') return look([-.38,.05,1],[-3.5,67,4],Math.max(15,60*height))
  if(view==='Pen') return look([.32,.11,1],[0,64,0],Math.max(31,83*height))
  return look([.52,.29,1],[.15,-.6,-1.5],Math.max(8.7,10.2*height))
}

const translation=(x:number,y:number,z:number)=>new Matrix4().makeTranslation(x/1000,y/1000,z/1000).elements
function roller(id:string,radius:number,depth:number,color:number) {
  const cylinder=new CylinderGeometry(radius/1000,radius/1000,depth/1000,24)
  const solid=cylinder.rotateX(Math.PI/2).toNonIndexed()
  const positions=solid.getAttribute('position').array as Float32Array
  cylinder.dispose()
  solid.dispose()
  const part:Part={positions,id,name:id,lift:0,shade:color,appearance:{name:id,color}}
  return {part,matrix:translation(0,0,0),deformed:false}
}

// The supply route in the solver includes 64 mm inside the case plus the
// length currently stored by the dancer. Use the same polyline length here.
function wind(path:Point[],stored:number) {
  const turn=Math.PI/12
  const base=(64-Math.hypot(.2,20)-1.5-24*Math.sin(turn/2)-Math.hypot(1,36.65,2.8)-Math.hypot(2.35,.35,.1))/2
  const y=43-base-stored/2
  path.push([-6,43,6.1],[-7.5,43,6.1])
  for(let i=0;i<=12;i++) path.push([-8.5+Math.cos(turn*i),y-Math.sin(turn*i),6.1])
  path.push([-9.5,43,6.1],[-8.5,79.65,3.3],[-6.15,80,3.4])
  return y
}

function foot(t:number,feed:number,left:boolean) {
  const transfer=ramp(t,.851,.87)-ramp(t,.985,1)
  if (left) return translation(0,-.1+.6*transfer,0)
  const retract=ramp(t,.02,.135)
  const z=-pitch*(1-retract+feed)
  return translation(0,.5-.6*(ramp(t,.825,.85)-ramp(t,.985,1)),z)
}

// Spring relief on both blade noses while below the cloth and during
// extraction. Bring the seat back in with a raised insert and compressible
// lining. This is a proposed profile, not a calculated blade deflection.
function channel(blade:Part,insert:ClipPose,side:number,s:PressFrame,p:StitchSettings) {
  if(s.mode==='original') return
  const t=s.phase, [x,y]=s.pose.jaw
  const deploy=ramp(t,.207,.228)-ramp(t,.874,.908)
  const lift=.22*deploy
  const vertices=blade.positions
  for(let i=0;i<vertices.length;i+=3) {
    const h=.25882*(vertices[i]*1000-x)+.96593*(vertices[i+1]*1000-y)
    vertices[i+2]+=.001*side*lift*(1-ramp(h,.08,.9))
  }
  const open=ramp(t,.207,.228)-ramp(t,.274,.309)+ramp(t,.788,.822)-ramp(t,.874,.908)
  const gap=sourcePen.seatMM+open*(sourcePen.openMM-sourcePen.seatMM)
  const face=Math.max(sourcePen.strandMM/2,gap/2-p.padMM)
  const reach=(gap/2+lift-face)*deploy
  const position=translation(x+p.offsetMM,y,side*(face+reach/2))
  position[10]=reach
  position[0]=position[5]=deploy
  insert.matrix=position
}

function orient(frame:ClipPose[],s:PressFrame,settings:StitchSettings) {
  const angle=-s.thread.paidM/.007
  const spin=new Matrix4().makeRotationY(angle).elements
  for(const pose of frame) {
    const id=Number(pose.part.id)
    if(id>=55 && id<=58) pose.matrix=spin
    if(id>=23 && id<=26){
      if(s.mode!=='original') pose.matrix=foot(s.phase,s.pose.feed,id%2===1)
    }
    if(id>=6 && id<=12 && settings.offsetMM){
      const shifted=[...pose.matrix]
      shifted[12]+=settings.offsetMM/1000
      pose.matrix=shifted
    }
  }
}

function hiddenMetal(id:number,view:Viewpoint) {
  if(view==='Seam') return id>0
  if(view==='Reel') return id>=36 && id<42
  return view!=='Pen' && id>=36
}
export function createStitchScene(source:readonly Part[],data:ClipData) {
  const support=makeStitchSupport()
  const pen=createClipPlayer(source.filter(p=>Number(p.id)<=58),data)
  if(pen.parts.length!==58 || pen.parts[0].name!=='A | Feed needle') throw Error('Open the stitching pen example')
  // The exported red material combines the 141 bands of 36 quads on the
  // spool with a fixed feed line. Keep only the winding in this viewport.
  const winding=pen.parts.find(p=>p.id==='42')!
  winding.positions=winding.positions.slice(0,141*36*2*9)
  const pads=[roller('Rear pad',.081,1,0x364e60),roller('Front pad',.081,1,0x364e60)]
  const cloth=makeStitchCloth(),yarn=makeStitchYarn()
  const pulley=roller('Take-up',.909,1.12,0xf5b642)
  const hub=roller('Take-up hub',.42,1.45,0x405763)
  const dynamic=(part:Part):ClipPose=>({part,matrix:translation(0,0,0),deformed:true})
  const fabric=cloth.parts.map(dynamic)
  const frame:ClipPose[]=[...pen.sample(0,0).map(p=>({...p})),pulley,hub,...pads,...support.poses,...fabric,...yarn.parts.map(dynamic)]
  const parts=frame.map(p=>p.part)
  function sample(s:PressFrame,settings:StitchSettings,cut:boolean,seamOnly=false) {
    const keys=pen.sample(0,s.phase*data.clips[0].duration)
    for(let i=0;i<keys.length;i++) frame[i].matrix=keys[i].matrix
    orient(frame,s,settings)
    support.update(frame)
    channel(keys[5].part,pads[0],-1,s,settings)
    channel(keys[6].part,pads[1],1,s,settings)
    const [a,b]=s.contact
    const through=s.phase>=.55
    const changed=cloth.update(s.feedMM,s.pose.flex,s.cycle+Number(through),
      pitch,settings.thicknessMM,[a.pierced && !through,b.pierced && !through],cut)
    for(const pose of fabric) pose.uvChanged=pose.deformed=changed
    const route=yarnRoute(s.cycle,s.phase,settings.thicknessMM,s.pose)
    const y=wind(route.path,s.thread.takeUpM*1000)
    hub.matrix=pulley.matrix=translation(-8.5,y,6.1)
    if(seamOnly) route.path.length=route.eyeAt
    yarn.update(route,seamOnly?0:s.thread.slackM*1000,s.thread.tensionN)
    return frame
  }
  function hidden(view:Viewpoint,mode:PressFrame['mode']) {
    const bare=mode==='original'||view==='Seam'
    const ids=new Set<string>()
    for(const part of parts){
      const id=Number(part.id)
      if(bare && part.id.startsWith('support-')) ids.add(part.id)
      if(hiddenMetal(id,view)) ids.add(part.id)
    }
    if(mode==='loose'||bare) {
      ids.add(hub.part.id)
      ids.add(pulley.part.id)
    }
    if(bare) for(const pad of pads) ids.add(pad.part.id)
    return ids
  }
  return {parts,sample,hidden}
}
