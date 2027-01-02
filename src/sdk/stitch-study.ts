import { CylinderGeometry, Matrix4, Vector3 } from 'three'
import type { ClipPose } from './clip-player'
import type { ClipData } from './clip-data'
import type { Part } from './document'
import { makeStitchCloth } from './stitch-cloth'
import { makeStitchSupport } from './stitch-support'
import { makeStitchYarn } from './stitch-yarn'
import { pitch, yarnRoute, type Point } from '../lib/stitch/path'
import { makeStitchDrive } from './stitch-drive'
import { makeStitchParts } from './stitch-parts'
import type { PressFrame, StitchSettings } from '../lib/stitch/press'

export * from '../lib/stitch/press'
export * from '../lib/physics/strand'
export { createFilament, filamentDefaults, type FilamentSettings } from '../lib/physics/filament'
export { fabricProbe } from '../lib/physics/puncture'

export const views=['Drive','Needles','Pickup','Below','Seam','Reel','Pen'] as const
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
  if(view==='Drive') return look([.3,.04,1],[0,25,0],Math.max(15,40*height))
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

function feet(frame:ClipPose[],{drive}:PressFrame) {
  frame[22].matrix=frame[24].matrix=translation(0,drive.footA,0)
  frame[23].matrix=frame[25].matrix=translation(0,drive.footB,drive.walkMM)
}

function hiddenMetal(id:number,view:Viewpoint) {
  if(view==='Seam') return id>0
  if(view==='Drive') return id===15 || (id>=36 && id<=41)
  if(view==='Reel') return id>=36 && id<42
  return view!=='Pen' && id>=36
}
function hideAccessories(ids:Set<string>,mode:PressFrame['mode']) {
  if(mode!=='jam') ids.add('support-jam')
  if(mode==='cutA') {ids.add('support-A wrist pin');ids.add('20');ids.add('5')}
  if(mode==='cutB') {ids.add('support-B wrist pin');ids.add('22');ids.add('12')}
  if(mode==='noGuide') {ids.add('support-Left wedge');ids.add('support-Right wedge')}
  if(mode==='loose') {ids.add('support-dancer rail');ids.add('support-dancer')}
}
export function createStitchScene(source:readonly Part[],data:ClipData) {
  const support=makeStitchSupport()
  if(!data.bindings.length) throw Error('Open the stitching pen example')
  const pen=makeStitchParts(source),drive=makeStitchDrive(pen.frame)
  const pads=[roller('Rear pad',.081,1,0x364e60),roller('Front pad',.081,1,0x364e60)]
  const cloth=makeStitchCloth(),yarn=makeStitchYarn()
  const pulley=roller('Take-up',.909,1.12,0xf5b642)
  const hub=roller('Take-up hub',.42,1.45,0x405763)
  const dynamic=(part:Part):ClipPose=>({part,matrix:translation(0,0,0),deformed:true})
  const fabric=cloth.parts.map(dynamic)
  const frame:ClipPose[]=[...pen.frame,...pen.poses,...drive.poses,pulley,hub,...pads,...support.poses,...fabric,...yarn.parts.map(dynamic)]
  const parts=frame.map(p=>p.part)
  function sample(s:PressFrame,settings:StitchSettings,cut:boolean,seamOnly=false) {
    const route=yarnRoute(s.cycle,s.phase,settings.thicknessMM,s.pose)
    const y=wind(route.path,s.thread.takeUpM*1000)
    pen.update(s,settings,pads,y)
    drive.update(s)
    feet(frame,s)
    support.update(frame)
    const [a,b]=s.contact
    const through=s.phase>=.55
    const changed=cloth.update(s.feedMM,s.pose.flex,s.cycle+Number(through),
      pitch,settings.thicknessMM,[a.pierced && !through,b.pierced && !through],cut)
    for(const pose of fabric) pose.uvChanged=pose.deformed=changed
    hub.matrix=pulley.matrix=translation(-8.5,y,6.1)
    if(seamOnly) route.path.length=route.eyeAt
    yarn.update(route,seamOnly?0:s.thread.slackM*1000,s.thread.tensionN,settings.bendNm2)
    return frame
  }
  function hidden(view:Viewpoint,mode:PressFrame['mode']) {
    const bare=view==='Seam'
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
    hideAccessories(ids,mode)
    if(mode==='original'||bare) pads.forEach(pad=>ids.add(pad.part.id))
    return ids
  }
  return {parts,sample,hidden}
}
