import {Skin,type Vec} from '../../sdk/spatial'
import {Inputs,type Changes} from '../../sdk/studio'
import {fields,change,read,type Design,type Item} from './design'
import {compose} from './scene'
import {withPiece} from './layout'

// The regular camera uses the same furniture recipes, with simplified surfaces.
function block(mesh:Skin,center:Vec,size:Vec,ry=0,rz=0,tone=1){
 if(size.some(v=>v<.0001))return
 const c=Math.cos(ry),s=Math.sin(ry),a=Math.cos(rz),b=Math.sin(rz)
 function corner(i:number):Vec{
  const x=size[0]*((i&1)-.5),y=size[1]*(((i>>1)&1)-.5),z=size[2]*((i>>2)-.5)
  const u=x*a-y*b
  return [center[0]+u*c+z*s,center[1]+x*b+y*a,center[2]-u*s+z*c]
 }
 const p=Array.from({length:8},(_,i)=>corner(i))
 for(const [i,j,k,l] of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]])
  mesh.quad(p[i],p[j],p[k],p[l],tone)
}
export function cameraModel(doc:Design,item?:Item){
 const mesh=new Skin(),{width:w,depth:d,height:h}=item??doc.room
 if(item){
  for(const o of compose({...doc,parts:[item]})){
   if(o.owner===1)block(mesh,[o.x-item.x,o.y,o.z-item.z],[o.w,o.h,o.d],o.ry,o.rz,
    ['Dark','Walnut','Leather'].includes(o.mat)?.62:1)
  }
 }else{
  const t=.009*Math.min(w,h,d)
  for(const i of [-1,1])for(const j of [-1,1]){
   block(mesh,[0,(1+i)*h/2,j*d/2],[w,t,t])
   block(mesh,[i*w/2,h/2,j*d/2],[t,h,t])
   block(mesh,[i*w/2,(1+j)*h/2,0],[t,t,d])
  }
 }
 return {data:mesh.finish(),center:[0,h/2,0] as Vec,radius:Math.hypot(w,h,d)/2,label:item?.kind??'Room bounds'}
}

// Stage changes in a private, untracked registry until review and confirmation.
export function cameraDraft(doc:Design,item?:Item){
 let model=item?withPiece(doc,item):doc,revision=0
 const target=item?.id??'room'
 const keys=item?['rotation','x','z']:[]
 if(!item?.link)keys.push('width','depth','height')
 const sizes=fields(model).filter(f=>keys.some(k=>f.id===target+'.'+k))
 const changes:Changes={}
 const inputs=new Inputs('interior.camera',{
  document:doc.id,revision:()=>revision,fields:()=>sizes,read:id=>read(model,id),
  commit:values=>{
   const next=structuredClone(model)
   change(next,values)
   model=next;revision++;Object.assign(changes,values)
  },locate(){},undo(){},redo(){}
 },()=>true)
 inputs.history(false)
 return {sizes,changes,edit:(id:string,n:number)=>inputs.apply(inputs.propose({[id]:n})),
  get model(){return model},get item(){return model.parts.find(p=>p.id===target)}}
}
