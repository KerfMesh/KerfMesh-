import type {Survey} from './survey'
type Room=NonNullable<Survey['room']>
const axes=['width','depth','height'] as const
/** Three new, complete observations must fit one 80 mm band on each axis.
 * This screens changing estimates. It is not an accuracy measurement. */
export class ScanReadiness{
 private recent:Pick<Room,'width'|'depth'|'height'>[]=[]
 private last=0
 reset(){
  this.recent=[]
  this.last=0
 }
 private stable(){
  return axes.every(key=>{
   const values=this.recent.map(p=>p[key])
   return Math.max(...values)-Math.min(...values)<=.080001
  })
 }
 accept(value:Survey):Survey{
  const {room,...summary}=value
  if(!room||value.frames<=this.last){
   this.reset()
   return summary
  }
  this.last=value.frames
  const {width,depth,height}=room
  this.recent=[...this.recent.slice(-2),{width,depth,height}]
  if(!this.stable())this.recent=[{width,depth,height}]
  if(this.recent.length<3)return {...summary,guidance:'Checking room dimensions · '+this.recent.length+' of 3 steady readings'}
  return value
 }
}
