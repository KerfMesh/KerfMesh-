import {PlaneVotes} from './scan-planes'
import {reviewWalls,type WallReview} from './apertures'
// Depth in metres along the optical axis. Transform each view sample into
// a gravity-aligned reference space. No RGB buffers enter the depth worker.
export type Point=[number,number,number]
export type Bounds={x:number;z:number;width:number;depth:number;height:number;seat:boolean}
export type WallSample=Pick<WallReview,'face'|'coverage'>
export type Survey={coverage?:WallSample[];guidance?:string;frames:number;walls:number;floor:boolean;ceiling:boolean;
  room?:{width:number;depth:number;height:number;objects:Bounds[];review?:WallReview[]}}
export function cloud(p:ArrayLike<number>,m:ArrayLike<number>,depth:(u:number,v:number)=>number){
 const out:number[]=[]
 for(let j=0;j<24;j++)for(let i=0;i<32;i++){
  const u=(i+.5)/32,v=(j+.5)/24,d=depth(u,v)
  if(!(d>.18&&d<10))continue
  const x=(2*u-1+p[8])*d/p[0],y=(1-2*v+p[9])*d/p[5]
  for(let a=0;a<3;a++)out.push(m[12+a]+x*m[a]+y*m[4+a]-d*m[8+a])
 }
 return new Float32Array(out)
}
const cm=(v:number)=>Math.round(v*100)/100
function rotate(points:Point[],angle:number):Point[]{
 const c=Math.cos(angle),s=Math.sin(angle)
 return points.map(([x,y,z])=>[x*c-z*s,y,x*s+z*c])
}
// Find a common orthogonal wall frame by voting for concentrated vertical
// planes. Use a bounded subsample so long sweeps do not increase search work.
function align(points:Point[]){
 const stride=Math.max(1,Math.ceil(points.length/3000))
 const sample=new Float64Array(2*Math.ceil(points.length/stride))
 const bins=new Uint16Array(640)
 for(let j=0,k=0;j<points.length;j+=stride){
  sample[k++]=points[j][0];sample[k++]=points[j][2]
 }
 let best=-1,yaw=0
 for(let a=-45;a<45;a+=1){
  const r=a*Math.PI/180,c=Math.cos(r),s=Math.sin(r)
  bins.fill(0)
  let score=0
  for(let j=0;j<sample.length;j+=2){
   const x=sample[j],z=sample[j+1]
   score+=bins[160+Math.round((x*c-z*s)*8)]++
   score+=bins[480+Math.round((z*c+x*s)*8)]++
  }
  if(score>best){yaw=r;best=score}
 }
 return rotate(points,yaw)
}
function clusters(points:Point[],left:number,back:number,bottom:number,w:number,d:number,h:number){
 const cells=new Map<number,Point[]>(),objects:Bounds[]=[]
 for(const [a,b,c] of points){
  const x=a-left,y=b-bottom,z=c-back
  if(x<.14||x>w-.14||z<.14||z>d-.14||y<.16||y>Math.min(h-.2,2.42))continue
  const id=Math.floor(x*8)*128+Math.floor(z*8)
  if(!cells.has(id))cells.set(id,[])
  cells.get(id)!.push([x,y,z])
 }
 for(const [key,cell] of cells)if(cell.length<2)cells.delete(key)
 for(const key of cells.keys()){
  const queue=[key],group:Point[]=[]
  while(queue.length){
   const id=queue.pop()!,cell=cells.get(id)
   if(!cell)continue
   cells.delete(id)
   for(const p of cell)group.push(p)
   for(const a of [-128,0,128])for(const b of [-1,0,1])if(cells.has(id+a+b))queue.push(id+a+b)
  }
  if(group.length<22)continue
  const range=(i:number)=>{const vals=group.map(p=>p[i]);return [Math.min(...vals),Math.max(...vals)]}
  const [x0,x1]=range(0),[z0,z1]=range(2),[,height]=range(1)
  if(x1-x0<.27||z1-z0<.27||height<.28)continue
  const seat=group.filter(([,y])=>y>=.36&&y<=.56)
  const upper=group.filter(([,y])=>y>.65)
  objects.push({x:cm((x0+x1)/2),z:cm((z0+z1)/2),width:cm(x1-x0+.06),depth:cm(z1-z0+.06),
   height:cm(height),seat:seat.length>=10&&upper.length>=5&&seat.length>group.length*.12})
 }
 return objects.slice(0,32)
}
export class DepthMap {
 private planes=new PlaneVotes()
 private cached?:Survey
 private voxels=new Map<number,{p:Point;last:number;seen:number}>()
 frames=0
 add(data:Float32Array){
  if(data.length%3||data.length>4096*3)throw Error('Invalid depth packet')
  if(this.frames>=1200)return
  this.frames++
  for(let i=0;i<data.length;i+=3){
   const x=data[i],y=data[i+1],z=data[i+2]
   if(!(Math.abs(x)<12&&Math.abs(y)<6&&Math.abs(z)<12))continue
   const k=(Math.round(x*16)*512+Math.round(y*16))*512+Math.round(z*16)
   const voxel=this.voxels.get(k)
   if(voxel){
    if(voxel.last!==this.frames){
      // Only the first confirmation changes the point set used in reports.
      if(voxel.seen===1)this.cached=undefined
      voxel.seen++;voxel.last=this.frames
    }
   }else if(this.voxels.size<60000)this.voxels.set(k,{p:[x,y,z],last:this.frames,seen:1})
  }
 }
 report():Survey{
  // Before frame twelve even a complete room must remain unavailable.
  if(this.frames<12)return this.compute()
  this.cached??=this.compute()
  return {...structuredClone(this.cached),frames:this.frames}
 }
 private compute():Survey{
  const raw:Point[]=[]
  for(const v of this.voxels.values())if(v.seen>1)raw.push(v.p)
  // One median buffer serves all six planes and dies with this report.
  const scratch=new Float64Array(raw.length)
  const find=(ps:Point[],axis:0|1|2,side:1|-1)=>this.planes.find(ps,axis,side,scratch)
  const low=find(raw,1,-1),high=find(raw,1,1)
  const points=align(raw.filter(([,y])=>y>(low??-6)+.14&&y<(high??6)-.14))
  const l=find(points,0,-1),r=find(points,0,1),b=find(points,2,-1),f=find(points,2,1)
  const summary={frames:this.frames,walls:[l,r,b,f].filter(v=>v!==undefined).length,floor:low!==undefined,ceiling:high!==undefined}
  if(l===undefined||r===undefined||b===undefined||f===undefined||low===undefined||high===undefined||this.frames<12)return summary
  const width=cm(r-l),depth=cm(f-b),height=cm(high-low)
  if(width<2||width>10||depth<2||depth>9||height<2.1||height>5)return summary
  const review=reviewWalls(points,{left:l,back:b,bottom:low,width,depth,height})
  const coverage=review.map(({face,coverage})=>({face,coverage}))
  const weakest=coverage.reduce((a,b)=>a.coverage<b.coverage?a:b)
  if(weakest.coverage<.18)return {...summary,coverage,guidance:'Sweep the '+weakest.face.toLowerCase()+' wall again. Too few depth samples.'}
  return {...summary,coverage,room:{width,depth,height,review,objects:clusters(points,l,b,low,width,depth,height)}}
 }
}
