import {allowance,cutout,offsets} from '../../sdk/floor'
import {hasDoor,hasWindow,door,windowOpening,type Design} from './design'
export type Axis='width'|'depth'|'windowBack'|'doorRight'|'cutWidth'|'cutDepth'
export type Handle={key:Axis;label:string;x:number;y:number;vertical:boolean;sign:number;min:number;max:number}
export function handles(d:Design){
 const r=d.room,w=r.width,h=r.depth
 const rows:Handle[]=[]
 function add(key:Axis,label:string,x:number,y:number,vertical:boolean,sign:number,min:number,max:number){
  rows.push({key,label,x,y,vertical,sign,min,max})
 }
 add('width','width',w/2,h,false,1,2,10)
 add('depth','depth',w,h/2,true,1,2,9)
 if(hasDoor(d))add('doorRight','Door',door(d).x,0,false,-1,.1,Math.min(9,w-r.doorWidth-.1))
 if(hasWindow(d))add('windowBack','Window',0,windowOpening(d).z,true,1,.25,Math.min(8,h-r.windowWidth-.25))
 const c=cutout(r)
 if(c){
  const {maxW,maxD}=allowance(r)
  const {left,back}=offsets(r.shape),sx=left?1:-1,sz=back?1:-1
  add('cutWidth','Cut W',c.center[0]+sx*r.cutWidth/2,c.center[2],false,sx,.25,maxW)
  add('cutDepth','Cut D',c.center[0],c.center[2]+sz*r.cutDepth/2,true,sz,.25,maxD)
 }
 return rows
}
export function snapped(d:Design,h:Handle,pixels:number,scale:number){
 if(!Number.isFinite(pixels)||!Number.isFinite(scale)||scale<=0)throw Error('Invalid plan scale')
 const {x,z}=allowance(d.room)
 const factor=h.sign===1?1:(h.key==='cutWidth'&&x)||(h.key==='cutDepth'&&z)?2:1
 const n=d.room[h.key]+Math.round(pixels*factor*h.sign/scale*20)/20
 return +Math.max(h.min,Math.min(h.max,n)).toFixed(6)
}
