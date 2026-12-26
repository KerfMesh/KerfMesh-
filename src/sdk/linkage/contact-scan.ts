import R from '@dimforge/rapier3d-compat'
import type {Pair} from './impact'
let ready:Promise<void>|undefined
/** Two convex hulls or a hull and a stationary ball. This module lives only
 * in the optional analysis worker. No physics world is stepped per frame. */
export async function contactScan({a,b}:Pair){
 await (ready??=R.init())
 const world=new R.World({x:0,y:0,z:0})
 try{
  const make=(track:Pair['b'])=>{
   const desc='poses' in track?R.ColliderDesc.convexHull(track.xyz):R.ColliderDesc.ball(track.radius).setTranslation(...track.center)
   if(!desc)throw Error('Contact requires a solid convex envelope.')
   const body=world.createCollider(desc)
   return (i:number)=>{
    if('poses' in track){
     const p=track.poses,k=7*i
     body.setRotation({x:p[k],y:p[k+1],z:p[k+2],w:p[k+3]})
     body.setTranslation({x:p[k+4],y:p[k+5],z:p[k+6]})
    }
    return body
   }
  }
  const left=make(a),right=make(b)
  const gap=new Float64Array(a.poses.length/7)
  for(let i=0;i<gap.length;i++){
   const contact=left(i).contactCollider(right(i),1e5)
   if(!contact||!Number.isFinite(contact.distance))throw Error('Could not measure convex clearance.')
   gap[i]=Math.abs(contact.distance)<1e-7?0:contact.distance
  }
  return gap
 }finally{world.free()}
}
