import type {Point} from './survey'

// DepthMap admits |x|, |z| < 12 m. Rotation keeps either axis below
// 12√2 m, hence 68 quarter-metre cells on either side of zero and
// at most 170 decimetres plus the adjacent vote. Use a bit per occupied
// cell, independent of observation count. No point coordinates persist here.
const span=137,words=5,planes=172
export class PlaneVotes{
 private occupied=new Uint32Array(planes*span*words)
 private counts=new Uint16Array(planes)
 private primary=new Uint16Array(planes)
 private order=new Uint8Array(planes)
 private used=0
 private vote(k:number,row:number,word:number,bit:number){
  const index=(k*span+row)*words+word
  if(this.occupied[index]&bit)return
  this.occupied[index]|=bit
  if(this.counts[k]===0)this.order[this.used++]=k
  this.counts[k]++
 }
 // A ring of wall returns can span both axes with no horizontal surface.
 // Require a contiguous 3 × 3 patch of quarter-metre cells in a horizontal bin.
 private surface(k:number){
  const start=k*span*words
  for(let row=0;row<span-2;row++){
   let previous=0
   for(let w=0;w<words;w++){
    const i=start+row*words+w
    const bits=this.occupied[i]&this.occupied[i+words]&this.occupied[i+2*words]
    if(bits&(bits>>>1)&(bits>>>2))return true
    // Retain two columns across each 32-bit boundary.
    const seam=(previous>>>30)|((bits&3)<<2)
    if(seam&(seam>>>1)&(seam>>>2))return true
    previous=bits
   }
  }
  return false
 }
 private peak(){
  let best=0
  for(let j=0;j<this.used;j++){
   const k=this.order[j]
   if(this.counts[k]>this.counts[best]||
     (this.counts[k]===this.counts[best]&&this.primary[k]>this.primary[best]))best=k
  }
  return this.counts[best]>=28?best:undefined
 }
 find(points:Point[],axis:0|1|2,sign:1|-1,scratch=new Float64Array(points.length)){
  this.occupied.fill(0);this.counts.fill(0);this.primary.fill(0);this.used=0
  const u=(axis+1)%3,v=(axis+2)%3,minimum=axis===1?.35:.45
  for(const p of points){
   if(p[axis]*sign<minimum)continue
   const coord=p[axis]*10,k=Math.round(coord)
   const a=68+Math.floor(p[u]*4),b=68+Math.floor(p[v]*4)
   this.primary[k*sign]++
   this.vote(k*sign,a,b>>>5,1<<(b&31))
   this.vote((k+(coord>k?1:-1))*sign,a,b>>>5,1<<(b&31))
  }
  const peak=this.peak()
  if(peak===undefined)return
  if(axis===1&&!this.surface(peak))return
  return median(points,axis,u,v,peak*sign/10,scratch)
 }
}
// Check spread on both other axes to reject poles and furniture edges.
function median(points:Point[],axis:number,u:number,v:number,centre:number,values:Float64Array){
 let n=0,minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity
 for(const p of points){
  if(Math.abs(p[axis]-centre)>.100001)continue
  minU=Math.min(minU,p[u]);maxU=Math.max(maxU,p[u])
  minV=Math.min(minV,p[v]);maxV=Math.max(maxV,p[v])
  values[n++]=p[axis]
 }
 if(!n||maxU-minU<1.1||maxV-minV<1.1)return
 return values.subarray(0,n).sort()[n>>>1]
}
