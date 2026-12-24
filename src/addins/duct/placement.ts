import {Skin} from '../../sdk/spatial'
import type {Hit} from '../../sdk/tracking'
import {surface,mounted,drawRun,type Mark,type Run3,type Profile} from './solid'

// Keep these local to one live XR reference space. Only reviewed length may leave the session.
export class RunPlacement {
 readonly placed:Run3[]=[]
 private first?:Mark
 private aim?:Mark
 private candidate?:Run3
 private last=-Infinity
 private tracking=false
 mesh=new Float32Array()
 guide='Find a wall or ceiling.'
 constructor(readonly profile:Profile,readonly gapMm:number){}
 get started(){return !!this.first}
 get ready(){return !!this.aim&&(!this.first||!!this.candidate)}
 get total(){return this.placed.reduce((sum,r)=>sum+r.length,0)}
 get visible(){return this.tracking}
 private build(){
  const skin=new Skin()
  for(const part of this.placed)drawRun(skin,part)
  if(this.candidate)drawRun(skin,this.candidate,-1)
  this.mesh=skin.finish()
 }
 private clearAim(){
  this.aim=undefined;this.candidate=undefined;this.last=-Infinity
 }
 receive(hit:Hit|undefined,tracked:boolean,now:number){
  const previous=this.candidate
  this.clearAim()
  this.tracking=tracked
  if(!tracked)this.guide='Tracking paused. Hold still to recover.'
  else if(this.placed.length>=24)this.guide='24 sections placed. Finish or undo a section.'
  else if(!hit)this.guide='Hold the centre mark steady on a wall or ceiling.'
  else {
   try{
    const mark=surface(hit)
    if(this.first)this.candidate=mounted(this.first,mark,this.profile,this.gapMm)
    this.aim=mark;this.last=now
    this.guide=mark.kind+' · '+(this.candidate?this.candidate.length.toFixed(3)+' m':'mark the first end')
   }catch(e){this.guide=(e as Error).message}
  }
  if(previous||this.candidate)this.build()
 }
 mark(now:number){
  if(!this.ready||!this.tracking||now-this.last>350||now<this.last)return false
  if(this.candidate){
   this.placed.push(this.candidate);this.first=undefined
   this.guide='Placed. Walk around the section or mark another.'
  }else{
   this.first=this.aim;this.guide='Aim along the same surface to preview the run.'
  }
  this.clearAim();this.build()
  return true
 }
 undo(){
  if(!this.tracking)return
  if(this.first)this.first=undefined
  else this.placed.pop()
  this.clearAim();this.build()
 }
}
