import {Vector3} from 'three'
import {meshClearance,placedTriangles,type SurfaceQuery} from './clearance'
import type {Primitive} from './closest'

// Require a single connected, consistently oriented shell. Never infer a
// volume from an open surface, disjoint shells, or unmatched edge seams.
function shell(tris:Primitive[]){
 const neighbors=tris.map(()=>new Set<number>())
 const edges=new Map<string,{from:string;index:number;paired:boolean}>()
 for(const [index,tri] of tris.entries()){
  const keys=tri.map(p=>p.toArray().join(','))
  for(let i=0;i<3;i++){
   const from=keys[i],to=keys[(i+1)%3],key=from<to?from+'|'+to:to+'|'+from
   const edge=edges.get(key)
   if(!edge)edges.set(key,{from,index,paired:false})
   else{
    if(edge.paired||edge.from===from)return false
    edge.paired=true
    neighbors[index].add(edge.index);neighbors[edge.index].add(index)
   }
  }
 }
 if([...edges.values()].some(e=>!e.paired))return false
 const visited=new Set([0])
 for(const i of visited)for(const n of neighbors[i])visited.add(n)
 return visited.size===tris.length
}
function winding(tris:Primitive[],at:Vector3){
 let sum=0
 for(const tri of tris){
  const [a,b,c]=tri.map(v=>v.clone().sub(at).normalize())
  sum+=2*Math.atan2(a.dot(new Vector3().crossVectors(b,c)),1+a.dot(b)+a.dot(c)+b.dot(c))
 }
 return Math.abs(sum/(4*Math.PI))
}
/** Surface distance and volume relationship are distinct. Assumes non-self-intersecting shells. */
export function solidClearance(query:SurfaceQuery){
 const triangles=placedTriangles(query)
 const valid=new Map([...triangles].map(([id,t])=>[id,shell(t)]))
 return meshClearance(query).map(row=>{
  const [a,b]=row.pair
  let relation='unknown'
  if(row.status!=='gap')relation=row.status
  else if(valid.get(a)&&valid.get(b)){
   const A=triangles.get(a)!,B=triangles.get(b)!
   const left=winding(B,A[0][0]),right=winding(A,B[0][0])
   if(left<1e-6&&right<1e-6)relation='separate'
   else if(Math.abs(left-1)<1e-6&&right<1e-6)relation='first-inside-second'
   else if(Math.abs(right-1)<1e-6&&left<1e-6)relation='second-inside-first'
  }
  return {...row,relation}
 })
}
