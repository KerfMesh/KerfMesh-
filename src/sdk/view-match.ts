// Fixed-reference image registration. All coordinates refer to the visible video crop.
// Never integrate successive shifts: a bad frame cannot move the reference.
export type Frame={width:number;height:number;pixels:Uint8ClampedArray}
type Point={x:number;y:number}
type Feature=Point & {bits:Int32Array}
type Pair={from:Point;to:Point;distance:number}
export type Pose={a:number;b:number;x:number;y:number}
export type ViewResult={kind:'weak'}|{kind:'searching';candidate?:boolean}|{kind:'matched';pose:Pose}
const identity:Pose={a:1,b:0,x:0,y:0}

function pattern(){
 let seed=83219
 function offset(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return (seed>>>16)%21-10
 }
 return Int8Array.from({length:4*160},offset)
}
const samples=pattern()

// Smooth once, then use the smaller eigenvalue of the local gradient
// tensor to select points where both spatial directions are constrained.
function extract({width:w,height:h,pixels}:Frame):Feature[]{
 if(!Number.isInteger(w)||!Number.isInteger(h)||Math.min(w,h)<64||
    Math.max(w,h)>352||pixels.length!==w*h*4)throw Error('Invalid camera sample')
 const smooth=blur(pixels,w,w*h)
 const candidates=corners(smooth,w,h)
 return describe(candidates,smooth,w)
}
function blur(pixels:Uint8ClampedArray,w:number,n:number){
 const grey=new Uint8Array(n),smooth=new Uint8Array(n)
 for(let i=0;i<n;i++)grey[i]=(pixels[4*i]*77+pixels[4*i+1]*150+pixels[4*i+2]*29)>>8
 for(let i=w+1;i<n-w-1;i++){
  smooth[i]=(grey[i]*4+2*(grey[i-1]+grey[i+1]+grey[i-w]+grey[i+w])+
    grey[i-w-1]+grey[i-w+1]+grey[i+w-1]+grey[i+w+1])>>4
 }
 return smooth
}
function corners(smooth:Uint8Array,w:number,h:number){
 const score=new Float32Array(smooth.length)
 for(let y=12;y<h-12;y++)for(let x=12;x<w-12;x++){
  const i=y*w+x
  let xx=0,yy=0,xy=0
  for(let j=i-w;j<=i+w;j+=w)for(let k=j-1;k<=j+1;k++){
   const dx=smooth[k+1]-smooth[k-1],dy=smooth[k+w]-smooth[k-w]
   xx+=dx*dx;yy+=dy*dy;xy+=dx*dy
  }
  score[i]=xx+yy-Math.sqrt((xx-yy)**2+4*xy*xy)
 }
 const candidates:number[]=[]
 for(let y=12;y<h-12;y++)for(let x=12;x<w-12;x++){
  const i=y*w+x,s=score[i]
  if(isCorner(score,s,i,w))candidates.push(i)
 }
 candidates.sort((a,b)=>score[b]-score[a])
 return candidates
}
function isCorner(score:Float32Array,s:number,i:number,w:number){
 return s>1000&&s>score[i-1]&&s>=score[i+1]&&s>score[i-w]&&s>=score[i+w]
}
// Cache two rotated reference descriptors to recognise a tilted phone on return.
// All coordinates still refer to the original pin. Never update it from the live frame.
function rotated(angle:number){
 const c=Math.cos(angle),s=Math.sin(angle)
 return samples.map((_,i)=>i%2?Math.round(s*samples[i-1]+c*samples[i]):Math.round(c*samples[i]-s*samples[i+1]))
}
const angles=[rotated(.245),rotated(-.245)]
function variants(frame:Frame,ref:Feature[]){
 const {width:w,height:h}=frame
 const smooth=blur(frame.pixels,w,w*h)
 const indices=ref.filter(({x,y})=>x>=14&&y>=14&&x<w-14&&y<h-14).map(({x,y})=>x+y*w)
 return angles.map(pattern=>describe(indices,smooth,w,pattern))
}
function describe(candidates:number[],smooth:Uint8Array,w:number,pattern=samples){
 const used=new Uint8Array(smooth.length),out:Feature[]=[]
 for(const i of candidates){
  if(used[i])continue
  for(let k=i-6*w;k<=i+6*w;k+=w)used.fill(1,k-6,k+7)
  const bits=new Int32Array(5)
  for(let j=0;j<160;j++){
   const p=4*j
   if(smooth[i+pattern[p]+w*pattern[p+1]]>smooth[i+pattern[p+2]+w*pattern[p+3]])
    bits[j>>5]|=1<<(j&31)
  }
  out.push({x:i%w,y:Math.floor(i/w),bits})
  if(out.length===240)break
 }
 return out
}

function distance(a:Int32Array,b:Int32Array){
 let count=0
 for(let i=0;i<5;i++){
  let n=a[i]^b[i]
  n-=(n>>>1)&0x55555555
  n=(n&0x33333333)+((n>>>2)&0x33333333)
  count+=(((n+(n>>>4))&0x0f0f0f0f)*0x01010101)>>>24
 }
 return count
}
function unique(first:number,second:number){return first<=44&&first<second*.81}
// Both ends must prefer each other. Reject ambiguous repeating patterns.
function correspond(reference:Feature[],current:Feature[]){
 const pairs:{pair:Pair;i:number;j:number}[]=[]
 const best=new Uint16Array(current.length).fill(161),back=new Int32Array(current.length).fill(-1)
 for(let i=0;i<reference.length;i++){
  let first=161,second=161,index=-1
  const from=reference[i]
  for(let j=0;j<current.length;j++){
   const d=distance(from.bits,current[j].bits)
   if(d<best[j]){best[j]=d;back[j]=i}
   else if(d===best[j])back[j]=-1
   if(d<first){second=first;first=d;index=j}
   else if(d<second)second=d
  }
  if(unique(first,second))pairs.push({pair:{from,to:current[index],distance:first},i,j:index})
 }
 return pairs.filter(({i,j})=>back[j]===i).map(({pair})=>pair).sort((a,b)=>a.distance-b.distance)
}

function spread(points:Point[],w:number,h:number){
 if(points.length<8)return false
 let x=0,y=0,xx=0,xy=0,yy=0
 for(const p of points){
  const u=p.x/w,v=p.y/h
  x+=u;y+=v;xx+=u*u;xy+=u*v;yy+=v*v
 }
 const n=points.length
 xx=xx/n-(x/n)**2;xy=xy/n-x*y/(n*n);yy=yy/n-(y/n)**2
 return xx>.009&&yy>.009&&xx*yy-xy*xy>.00023
}
function project(m:Pose,p:Point){
 return {x:m.a*p.x-m.b*p.y+m.x,y:m.b*p.x+m.a*p.y+m.y}
}
function estimate(pairs:Pair[]):Pose{
 let u=0,v=0,x=0,y=0
 for(const {from,to} of pairs){u+=from.x;v+=from.y;x+=to.x;y+=to.y}
 const n=pairs.length
 u/=n;v/=n;x/=n;y/=n
 let a=0,b=0,s=0
 for(const {from,to} of pairs){
  const dx=from.x-u,dy=from.y-v
  s+=dx*dx+dy*dy
  a+=dx*(to.x-x)+dy*(to.y-y)
  b+=dx*(to.y-y)-dy*(to.x-x)
 }
 a/=s;b/=s
 return {a,b,x:x-a*u+b*v,y:y-b*u-a*v}
}
function plausible(m:Pose){
 const scale=Math.hypot(m.a,m.b)
 return scale>.77&&scale<1.3&&m.a>0&&Math.abs(m.b)<.36
}
function fits(m:Pose,{from,to}:Pair){
 const p=project(m,from)
 return (p.x-to.x)**2+(p.y-to.y)**2<12.25
}
// Bounded consensus over the strongest pairs, followed by least squares
// over all inliers. A single object or a line of tiles is insufficient.
function consensus(pairs:Pair[]){
 let support=0,pose:Pose|undefined
 const k=Math.min(26,pairs.length)
 for(let i=0;i<k;i++)for(let j=i+1;j<k;j++){
  const l=pairs[i],r=pairs[j]
  if(Math.hypot(l.from.x-r.from.x,l.from.y-r.from.y)<28)continue
  const candidate=estimate([l,r])
  if(!plausible(candidate))continue
  let count=0
  for(const p of pairs)if(fits(candidate,p))count++
  if(count>support){support=count;pose=candidate}
  if(count===pairs.length)return candidate
 }
 return support>=Math.max(8,pairs.length*.55)?pose:undefined
}
function register(pairs:Pair[],w:number,h:number){
 if(pairs.length<8)return
 const pose=consensus(pairs)
 if(!pose)return
 const fitted=estimate(pairs.filter(p=>fits(pose,p)))
 const good=pairs.filter(p=>fits(fitted,p))
 if(!spread(good.map(p=>p.from),w,h)||!spread(good.map(p=>p.to),w,h))return
 const result=estimate(good)
 if(plausible(result))return result
}
function difference(a:Pose,b:Pose,w:number,h:number){
 let d=0
 for(const x of [0,w])for(const y of [0,h]){
  const l=project(a,{x,y}),r=project(b,{x,y})
  d=Math.max(d,Math.hypot(l.x-r.x,l.y-r.y))
 }
 return d
}
export class ViewMatcher {
 private reference?:Feature[]
 private tilted:Feature[][]=[]
 private width=0
 private height=0
 private last?:Pose
 private visible=false
 sample(frame:Frame):ViewResult{
  const {width:w,height:h}=frame
  const features=extract(frame)
  if(!this.reference){
   // Check that this view can even match itself unambiguously.
   if(!register(correspond(features,features),w,h))return {kind:'weak'}
   this.tilted=variants(frame,features)
   this.reference=features;this.width=w;this.height=h
   this.visible=true;this.last=identity
   return {kind:'matched',pose:identity}
  }
  if(this.width!==w||this.height!==h)throw Error('View dimensions changed')
  let pose=register(correspond(this.reference,features),w,h)
  if(!pose)pose=this.tryTilt(features)
  return this.accept(pose)
 }
 private tryTilt(features:Feature[]){
  if(features.length<8)return
  for(const ref of this.tilted){
   const pose=register(correspond(ref,features),this.width,this.height)
   if(pose&&Math.abs(pose.b)>.08)return pose
  }
 }
 private accept(pose?:Pose):ViewResult{
  const delta=pose&&this.last?difference(this.last,pose,this.width,this.height):Infinity
  // Hide on the first miss. Require two consistent frames after a loss or jump.
  const accepted=!!pose&&delta<(this.visible?40:8)
  this.visible=accepted
  if(!accepted||!pose){this.last=pose;return {kind:'searching',candidate:!!pose}}
  if(delta>.65)this.last=pose
  return {kind:'matched',pose:this.last!}
 }
}
