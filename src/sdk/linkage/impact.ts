import {Vector3,Quaternion} from 'three'
import type {Sweep} from './sweep'
import type {TessellatedPart} from '../kernel'

export type StopBall={center:[number,number,number];radius:number}
export type ContactMap={source:Sweep;gap:Float64Array;restitution:number;ball?:StopBall}
type Track={xyz:Float32Array;poses:Float32Array}
export type Pair={a:Track;b:Track|StopBall}
function track(s:Sweep,p:TessellatedPart,id:number):Track{
 if(!p?.positions.length||p.positions.length>2_000_000)throw Error('Select a smaller, solid part for contact.')
 const count=s.transforms.length/s.stride,j=s.members.indexOf(id)
 const fixed=s.fixed?.find(x=>x.id===id)
 const rest=fixed?[...fixed.rotation,...fixed.position]:[0,0,0,1,0,0,0]
 const poses=new Float32Array(count*7)
 for(let i=0;i<count;i++){
  const k=i*s.stride+j*7
  poses.set(j<0?rest:s.transforms.subarray(k,k+7),7*i)
 }
 return {xyz:p.positions,poses}
}
export function contactPair(s:Sweep,parts:readonly TessellatedPart[],a:number,b:number|StopBall):Pair{
 if(!s.members.includes(a)||a===b||s.progress)throw Error('Choose a moving part and a separate stop at fixed stroke.')
 if(typeof b!=='number'&&(!(b.radius>0)||![...b.center,b.radius].every(Number.isFinite)))throw Error('Invalid stop.')
 return {a:track(s,parts[a],a),b:typeof b==='number'?track(s,parts[b],b):b}
}
export function buildContact(s:Sweep,parts:readonly TessellatedPart[],a:number,b:number|StopBall,restitution:number,signal:AbortSignal){
 signal.throwIfAborted()
 const pair=contactPair(s,parts,a,b)
 if(!(restitution>=0&&restitution<=1))throw Error('Restitution must be between 0 and 1.')
 const worker=new Worker(new URL('./impact.worker.ts',import.meta.url),{type:'module'})
 let cleanup=()=>{}
 return new Promise<ContactMap>((resolve,reject)=>{
  const abort=()=>reject(signal.reason)
  signal.addEventListener('abort',abort,{once:true})
  const fail=()=>reject(Error('Contact analysis failed. Try a smaller pair.'))
  const timer=setTimeout(fail,30000)
  cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate()}
  worker.onmessage=({data})=>{
   if(data.error)return reject(Error(data.error))
   const gap=data.gap as Float64Array
   if(s.cycle)gap[gap.length-1]=gap[0]
   resolve({source:s,gap,restitution,ball:typeof b==='number'?undefined:b})
  }
  worker.onerror=worker.onmessageerror=fail
  worker.postMessage(pair)
 }).finally(()=>cleanup())
}
export function clearance(c:ContactMap,q:number){
 const {source:s,gap}=c
 const x=Math.max(0,Math.min(gap.length-1,(q-s.low)/s.dq)),i=Math.min(gap.length-2,Math.floor(x))
 const value=gap[i]+(x-i)*(gap[i+1]-gap[i])
 return Math.abs(value)<1e-12?0:value
}
function index(j:number,n:number,cycle:boolean){
 if(cycle)return ((j%n)+n)%n
 return j<0||j>n?-1:j
}
// Scan all crossed intervals, including a cyclic seam. This catches a whole
// blocked interval skipped between two positive-clearance integration endpoints.
export function crossing(c:ContactMap,q:number,next:number){
 const {source:s,gap}=c,n=gap.length-1,h=s.dq,dir=Math.sign(next-q)
 let start=clearance(c,q),at=q
 if(start<-1e-8)throw Error('Contact pair overlaps here. Reset or move to a clear position.')
 if(!dir)return
 start=Math.max(start,0)
 let j=(dir>0?Math.floor((q-s.low)/h):Math.ceil((q-s.low)/h))+dir
 for(let step=0;step<=n;step++,j+=dir){
  const k=index(j,n,s.cycle)
  if(k<0)return
  const right=s.low+j*h,end=gap[k]
  if(end<0){
   const hit=at+(right-at)*start/(start-end)
   if(dir*(next-hit)>=-1e-13)return {hit,slope:(end-start)/(right-at)}
   return
  }
  if(dir*(right-next)>=0)return
  at=right;start=end
 }
}

// Place a visible, stationary test stop on the selected centre-of-mass path.
export function testStop(s:Sweep,parts:readonly TessellatedPart[],id:number,fraction:number,radius:number):StopBall{
 const j=s.members.indexOf(id),center=parts[id]?.massShape?.centerM
 if(j<0||!center||!(fraction>=0&&fraction<=1&&radius>0))throw Error('Invalid test stop.')
 const row=Math.round(fraction*(s.transforms.length/s.stride-1)),k=row*s.stride+j*7
 const p=new Vector3(...center).applyQuaternion(new Quaternion().fromArray(s.transforms,k)).add(new Vector3().fromArray(s.transforms,k+4))
 return {center:p.toArray(),radius}
}
export function outerBody(s:Sweep,parts:readonly TessellatedPart[]){
 const o=new Vector3(...s.origin),axis=new Vector3(...s.axis)
 let radius=-1,id=s.driver
 for(const i of s.members){
  const c=parts[i]?.massShape?.centerM
  if(!c)continue
  const r=new Vector3(...c).sub(o).cross(axis).lengthSq()
  if(r>radius){radius=r;id=i}
 }
 return id
}
