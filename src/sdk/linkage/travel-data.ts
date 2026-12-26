import type {Strokes} from './actuators'
export type Grid={pitch?:Float32Array;steps:number;count:number;values:Float64Array;from:Strokes;to:Strokes}
export type Progress={u:number;velocity:number;acceleration:number}
export function intermediate(a:Strokes,b:Strokes,u:number):Strokes{
 const at=(i:number)=>a[i]*(1-u)+b[i]*u
 return [at(0),at(1),at(2)]
}
export function coefficients(grid:Grid,q:number,u:number,row:number){
 const {steps,count,values}=grid
 const angle=((q/(2*Math.PI))%1+1)%1*count
 const j=Math.floor(angle)%count,v=angle-Math.floor(angle)
 const i=Math.floor(u*steps),t=u*steps-i
 const a=(i*count+j)*32+row*8,b=(i*count+(j+1)%count)*32+row*8
 const stride=i===steps?0:count*32
 return (k:number)=>{
  const x=values[a+k]*(1-v)+values[b+k]*v
  return x+(values[a+stride+k]*(1-v)+values[b+stride+k]*v-x)*t
 }
}
export function balance(grid:Grid,p:Progress,q:number,w:number,gravity:readonly number[],row:number){
 const k=coefficients(grid,q,p.u,row)
 const g=gravity[0]*k(5)+gravity[1]*k(6)+gravity[2]*k(7)
 const bias=k(1)*p.acceleration+k(2)*w*w+2*k(3)*w*p.velocity+k(4)*p.velocity**2
 return {mass:k(0),g,bias}
}
