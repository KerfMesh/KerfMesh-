import type {XYZ} from './contracts'
import {orthogonalRoute,type Obstruction} from './routing'
export type Passage={width:number;depth:number;height:number;from:XYZ;to:XYZ;radiusM:number;halfHeightM?:number;gapM:number;obstacles:Obstruction[]}
type Point=[number,number]
function corners(path:Point[]){
 const out:Point[]=[]
 for(const p of path){
  const last=out.at(-1),prior=out.at(-2)
  if(last&&last[0]===p[0]&&last[1]===p[1])continue
  if(last&&prior){
   const axis=prior[0]===last[0]?1:0
   if(last[1-axis]===p[1-axis]){
    if((p[axis]-last[axis])*(last[axis]-prior[axis])<0)return
    out.pop()
   }
  }
  out.push(p)
 }
 return out
}
function paths([x,,z]:XYZ,[u,,v]:XYZ,axes:[Set<number>,Set<number>]){
 const options:Point[][]=[[[x,z],[u,z],[u,v]],[[x,z],[x,v],[u,v]]]
 for(const k of axes[0])options.push([[x,z],[k,z],[k,v],[u,v]])
 for(const k of axes[1])options.push([[x,z],[x,k],[u,k],[u,v]])
 return options
}
function verticalPad(s:Passage){
 const h=s.halfHeightM??s.radiusM
 if(!Number.isFinite(h)||h<=0)throw Error('Invalid vertical clearance envelope.')
 return h+s.gapM
}
function verify(s:Passage){
 const {from,to,obstacles,width,depth,height,radiusM,gapM}=s,p=radiusM+gapM
 if(![width,depth,height].every(n=>Number.isFinite(n)&&n>0&&n<=1000)||obstacles.length>48||
   from[1]!==to[1])throw Error('A bounded horizontal run is required.')
 orthogonalRoute(from,to,obstacles,radiusM,gapM)
 const pads=[p,verticalPad(s),p]
 if([from,to].some(q=>q.some((v,i)=>v<pads[i]||v>[width,height,depth][i]-pads[i])))throw Error('Allow space for the duct and clearance at both ends.')
}
function lanes(s:Passage){
 const {radiusM,gapM,width,depth,from,obstacles}=s
 const pad=radiusM+gapM,vertical=verticalPad(s)
 const axes:[Set<number>,Set<number>]=[new Set(),new Set()]
 for(const o of obstacles){
  if(from[1]<o.min[1]-vertical||from[1]>o.max[1]+vertical)continue
  for(const [i,limit] of [[0,width],[2,depth]]){
   for(const value of [o.min[i]-pad-.001,o.max[i]+pad+.001])
    if(value>=pad&&value<=limit-pad)axes[i/2].add(value)
  }
 }
 return axes
}
function evaluate(s:Passage,path:Point[]){
 const points=path.map(([x,z]):XYZ=>[x,s.from[1],z])
 const ids=new Set<string>(),pad=s.radiusM+s.gapM,pads=[pad,verticalPad(s),pad]
 let lengthM=0
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i]
  for(const o of s.obstacles){
   if(a.every((n,j)=>Math.max(n,b[j])>=o.min[j]-pads[j]&&Math.min(n,b[j])<=o.max[j]+pads[j]))ids.add(o.id)
  }
  lengthM+=Math.hypot(b[0]-a[0],b[2]-a[2])
 }
 return {lengthM,points,bends:points.length-2,blockers:[...ids],resolved:!ids.size}
}
/** Direct and one-lane detours. Conservative square bends, same elevation. */
export function planPassage(s:Passage){
 verify(s)
 const options=paths(s.from,s.to,lanes(s)).map(corners).filter((p):p is Point[]=>!!p)
 const results=options.map(p=>evaluate(s,p))
 return results.sort((a,b)=>a.blockers.length-b.blockers.length||a.lengthM-b.lengthM||a.bends-b.bends)[0]
}
