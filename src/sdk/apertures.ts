import type {Point} from './survey'

// Wall coordinates run clockwise from the back-left corner in plan view.
export const faces=['Back','Right','Front','Left'] as const
export type Face=typeof faces[number]
export type Aperture={face:Face;start:number;width:number;bottom:number;height:number;evidence:number}
export type WallReview={face:Face;coverage:number;hints:Aperture[]}
export type Envelope={left:number;back:number;bottom:number;width:number;depth:number;height:number}
type Grid={face:Face;cols:number;rows:number;wall:Set<number>;behind:Set<number>}
const cell=(x:number,y:number)=>x*64+y
function projection(face:Face,x:number,z:number,w:number,d:number){
 switch(face){
  case 'Back':return [x,-z]
  case 'Right':return [z,x-w]
  case 'Front':return [w-x,z-d]
  case 'Left':return [d-z,-x]
 }
}
function add(g:Grid,u:number,y:number,offset:number){
 if(u<0||u>=g.cols||y<0||y>=g.rows)return
 const k=cell(u,y)
 if(Math.abs(offset)<=.075)g.wall.add(k)
 else if(offset>=.22&&offset<=2.5)g.behind.add(k)
}
function raster(points:readonly Point[],env:Envelope,face:Face){
 const {width:w,depth:d,height:h,left,back,bottom}=env
 const length=face==='Back'||face==='Front'?w:d
 const g:Grid={face,cols:Math.round(length*10),rows:Math.round(h*10),wall:new Set(),behind:new Set()}
 for(const [x,y,z] of points){
  const [u,offset]=projection(face,x-left,z-back,w,d)
  add(g,Math.floor(u*10),Math.floor((y-bottom)*10),offset)
 }
 for(const id of g.wall)g.behind.delete(id)
 return g
}
function region(set:Set<number>,seed:number){
 const queue=[seed]
 let x0=Infinity,x1=-1,y0=Infinity,y1=-1,count=0
 while(queue.length){
  const k=queue.pop()!
  if(!set.delete(k))continue
  const x=Math.floor(k/64),y=k%64
  count++
  x0=Math.min(x0,x);x1=Math.max(x1,x)
  y0=Math.min(y0,y);y1=Math.max(y1,y)
  queue.push(k-1,k+1,k-64,k+64)
 }
 return {x0,x1,y0,y1,count}
}
function edge(g:Grid,x:number,y:number,dx:number,dy:number,n:number){
 let hits=0
 for(let i=0;i<n;i++)if(g.wall.has(cell(x+dx*i,y+dy*i)))hits++
 return hits/n>=.55
}
function fitsGrid(g:Grid,box:ReturnType<typeof region>){
 return box.x0>=1&&box.x1<g.cols-1&&box.y1<g.rows-1&&box.x1-box.x0>=4&&box.y1-box.y0>=3
}
function suggest(g:Grid,box:ReturnType<typeof region>):Aperture|undefined{
 const {x0,x1,y0,y1,count}=box
 const width=x1-x0+1,height=y1-y0+1
 if(!fitsGrid(g,box))return
 const fill=count/(width*height)
 if(fill<.7)return
 if(!edge(g,x0-1,y0,0,1,height)||!edge(g,x1+1,y0,0,1,height))return
 if(!edge(g,x0,y1+1,1,0,width))return
 if(y0>2&&!edge(g,x0,y0-1,1,0,width))return
 // The depth worker excludes samples within 14 cm of the floor and ceiling.
 const low=y0<=2?0:y0
 return {face:g.face,start:x0/10,width:width/10,bottom:low/10,height:(y1+1-low)/10,evidence:count}
}
function review(g:Grid):WallReview{
 const hints:Aperture[]=[]
 for(const id of g.behind){
  const hint=suggest(g,region(g.behind,id))
  if(hint&&hints.length<8)hints.push(hint)
 }
 return {face:g.face,coverage:g.wall.size/(g.cols*g.rows),hints}
}
/** Require observed returns behind the plane. Missing returns alone are never
 * interpreted as openings. Grid coverage measures sampling, not confidence. */
export function reviewWalls(points:readonly Point[],env:Envelope){
 const {left,back,bottom,width,depth,height}=env
 if(![left,back,bottom,width,depth,height].every(Number.isFinite)||Math.min(width,depth,height)<1||
   Math.max(width,depth)>10||height>5||points.length>60000)throw Error('Unsupported wall survey.')
 return faces.map(face=>review(raster(points,env,face)))
}
