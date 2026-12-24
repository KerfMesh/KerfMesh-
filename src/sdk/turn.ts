import {profileAdapter,sketchPath,type Profile} from './profile'
/** Full turn about the second local axis. Always a sampled mesh, no exact solid claims. */
function validateTurn(profile:Profile,steps:number){
 profileAdapter.validate(profile)
 if(!profile.closed||!Number.isInteger(steps)||steps<8||steps>256)throw Error('Close the profile and use 8–256 steps.')
 const {points,edges}=sketchPath(profile)
 if(points.length*steps>65536||points.some(p=>p.x<0))throw Error('Reduce mesh size and keep the profile right of the axis.')
 const onAxis=points.map((p,i)=>p.x===0?i:-1).filter(i=>i>=0)
 if(onAxis.length&&!(onAxis.length===2&&[1,points.length-1].includes(onAxis[1]-onAxis[0])))
  throw Error('The profile may touch the axis along one straight edge only.')
 return {points,edges}
}
export function revolution(profile:Profile,steps=64){
 const {points,edges}=validateTurn(profile,steps)
 const faces=new Map<string,number[]>()
 function vertex(i:number,k:number){
  const {x,y}=points[i],angle=2*Math.PI*(k%steps)/steps
  const a=x*Math.cos(angle),b=x*Math.sin(angle)
  return profile.plane==='XY'?[a,y,b]:profile.plane==='YZ'?[b,a,y]:[y,b,a]
 }
 for(let i=0;i<points.length;i++){
  const j=(i+1)%points.length,key='turn-'+edges[i],data=faces.get(key)??[]
  for(let k=0;k<steps;k++){
   const a=vertex(i,k),b=vertex(j,k),c=vertex(j,k+1),d=vertex(i,k+1)
   if(points[j].x>0)data.push(...a,...b,...c)
   if(points[i].x>0)data.push(...a,...c,...d)
  }
  if(data.length)faces.set(key,data)
 }
 return {id:JSON.stringify([profile.id,'revolved']),faces,positions:new Float32Array([...faces.values()].flat())}
}
