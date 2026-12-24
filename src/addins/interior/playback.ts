import {simulate} from '../../sdk/dynamics'
import {motion} from './joints'
import {pushStudy,position,safePosition} from './push'
import type {Direction} from './directions'
import type {Design,Item} from './design'
import type {Pose} from './scene'

export type Action=Pose['kind']|Direction
export type Step={pose?:Pose;displaced?:Item;message:string;more:boolean}
export async function playback(doc:Design,id:string,kind:Action,rev:number,signal:AbortSignal){
 signal.throwIfAborted()
 const joint=kind==='entry'||kind==='hinge'||kind==='slide'?kind:undefined
 const push=joint?undefined:pushStudy(doc,id,kind as Direction,rev)
 const study=push?push.study:motion(doc,id,joint!,rev)
 const solved=await simulate(study,signal)
 signal.throwIfAborted()
 const hit=solved.frames.find(f=>f.contact)
 const obstacle=hit?.hit===undefined?undefined:push?.labels[hit.hit]
 const contact=obstacle?'Contact with '+obstacle:hit?'Contact detected':'No obstruction'
 const end=push?safePosition(doc,push,solved.frames):undefined
 function step(elapsed:number):Step{
  const i=Math.min(solved.frames.length-1,Math.floor(Math.max(0,elapsed)*solved.hz/1000))
  const f=solved.frames[i],more=i<solved.frames.length-1
  const suffix=' · '+(more?'Simulating':contact)
  if(push){
   const displaced=more?position(push,f):end??push.selected
   const distance=Math.hypot(displaced.x-push.selected.x,displaced.z-push.selected.z)
   return {displaced,more,message:kind+' · '+(distance*1000).toFixed(0)+' mm'+suffix}
  }
  const value=joint==='slide'?Math.max(0,Math.min(study.joint!.travel,f.center[2]-study.body.center[2])):f.angle
  const measure=joint==='slide'?(value*1000).toFixed(1)+' mm':(value*180/Math.PI).toFixed(1)+'°'
  return {pose:{id,kind:joint!,value},more,message:measure+suffix}
 }
 return {solved,end,step}
}
