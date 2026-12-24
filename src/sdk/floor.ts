import type {Room} from './space'
import type {Box} from './dynamics'

export type Footplan=Room&{shape:string;cutWidth:number;cutDepth:number;cutX?:number;cutZ?:number}
export const shapes=['Rectangle','L-shaped','Front notch','Right notch','Central column',
 'Offset front notch','Offset right notch','Offset column']
export function offsets(shape:string){
 return {left:shape==='Offset front notch'||shape==='Offset column',
  back:shape==='Offset right notch'||shape==='Offset column'}
}
function position(v:number|undefined){
 if(v===undefined)return .5
 if(!Number.isFinite(v)||v<.5||v>1000)throw Error('Leave at least 0.5 m beside the cut.')
 return v
}
export function allowance(r:Footplan){
 const {left,back}=offsets(r.shape)
 const x=left||r.shape==='Front notch'||r.shape==='Central column'
 const z=back||r.shape==='Right notch'||r.shape==='Central column'
 const maxW=r.width-(left?position(r.cutX)+.5:x?1:.5)
 const maxD=r.depth-(back?position(r.cutZ)+.5:z?1:.5)
 return {x,z,maxW,maxD}
}
function origin(r:Footplan){
 const {x,z}=allowance(r),{left,back}=offsets(r.shape)
 return {l:left?position(r.cutX):(r.width-r.cutWidth)/(x?2:1),
  t:back?position(r.cutZ):(r.depth-r.cutDepth)/(z?2:1)}
}
export function cutout(r:Footplan):Box|undefined{
 if(r.shape==='Rectangle')return
 const {l,t}=origin(r)
 return {center:[l+r.cutWidth/2,r.height/2,t+r.cutDepth/2],size:[r.cutWidth,r.height,r.cutDepth]}
}
type Rect=[number,number,number,number]
/** Slabs use min X, min Z, width, depth. Walls run between two plan points. */
function checkPlan(r:Footplan){
 const {width:w,depth:d,cutWidth:a,cutDepth:b,height:h}=r
 if(!shapes.includes(r.shape)||![w,d,h,a,b].every(n=>Number.isFinite(n)&&n>0&&n<=1000))throw Error('Invalid plan')
 position(r.cutX);position(r.cutZ)
}
export function floorPlan(r:Footplan){
 checkPlan(r)
 const {width:w,depth:d,cutWidth:a,cutDepth:b}=r
 const cut=cutout(r),slabs:Rect[]=[],walls:Rect[]=[]
 if(!cut)return {slabs:[[0,0,w,d] as Rect],walls,floor:w*d,perimeter:2*(w+d)}
 const {x,z,maxW,maxD}=allowance(r)
 if(a>maxW+1e-8||b>maxD+1e-8)throw Error('Leave at least 0.5 m of floor beside the recess.')
 const {l,t}=origin(r),u=l+a,v=t+b
 slabs.push([0,0,w,t],[0,t,l,b])
 walls.push([l,t,u,t],[l,t,l,v])
 if(x){slabs.push([u,t,w-u,b]);walls.push([u,t,u,v])}
 if(z){slabs.push([0,v,w,d-v]);walls.push([l,v,u,v])}
 return {slabs,walls,floor:w*d-a*b,perimeter:2*(w+d+(x?b:0)+(z?a:0))}
}
export function wallRuns(r:Footplan){
 const {walls}=floorPlan(r),cut=cutout(r)
 const {width:w,depth:d}=r
 const edges:Rect[]=[[0,0,w,0],[0,0,0,d]]
 if(!cut)return [...edges,[0,d,w,d],[w,0,w,d]] as Rect[]
 const [[l,t,u],[,,,v]]=walls
 const {x,z}=allowance(r)
 edges.push([0,d,z?w:l,d],[w,0,w,x?d:t])
 if(x&&!z)edges.push([u,d,w,d])
 if(z&&!x)edges.push([w,v,w,d])
 return [...edges,...walls]
}
