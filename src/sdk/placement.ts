import type {Definition} from './studio'
import type {SheetPoint,Occurrence} from './sheet'
export class Placement {
 private staged?:Occurrence
 constructor(private active:()=>boolean,private commit:(p:Occurrence)=>void){}
 get preview(){return this.staged&&structuredClone(this.staged)}
 begin(provider:string,d:Definition,size:number){
  if(!this.active()||!provider||!d.version||!d.id||!Number.isFinite(size)||size<=0)throw Error('Unavailable placement')
  this.staged={id:crypto.randomUUID(),provider,definition:structuredClone(d),x:0,y:0,angle:0,size}
 }
 move(p:SheetPoint,grid:number,angle=0){
  if(!this.active()||!this.staged||![p.x,p.y,angle,grid].every(Number.isFinite)||grid<1e-6)throw Error('Invalid placement')
  const snap=(n:number)=>Math.round(n/grid)*grid
  Object.assign(this.staged,{x:snap(p.x),y:snap(p.y),angle})
 }
 confirm(){
  if(!this.active()||!this.staged)throw Error('No active placement')
  this.commit(structuredClone(this.staged))
  this.cancel()
 }
 cancel(){this.staged=undefined}
}
