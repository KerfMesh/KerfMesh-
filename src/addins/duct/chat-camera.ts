import type {Vec} from '../../sdk/spatial'

// Centre on the actual duct, including rooftop equipment and supports.
export function focus(data:Float32Array){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
 for(let i=0;i<data.length;i+=7)for(let j=0;j<3;j++){
  min[j]=Math.min(min[j],data[i+j]);max[j]=Math.max(max[j],data[i+j])
 }
 const center=min.map((a,i)=>(a+max[i])/2) as Vec
 return {data,center,radius:Math.hypot(...max.map((a,i)=>a-center[i]))}
}

// Fit once on reset or resize. Keep the orbit distance and pinch anchor fixed.
export function fitZoom(model:ReturnType<typeof focus>,yaw:number,pitch:number,aspect:number){
 const {data,center,radius}=model
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch)
 const distance=3.45*radius/Math.min(1,aspect)
 let extent=0
 for(let i=0;i<data.length;i+=7){
  const x=data[i]-center[0],y=data[i+1]-center[1],z=data[i+2]-center[2]
  const forward=sy*x+cy*z,depth=distance-(sp*y+cp*forward)
  const u=Math.abs(cy*x-sy*z)/aspect,v=Math.abs(cp*y-sp*forward)
  extent=Math.max(extent,Math.max(u,v)/depth)
 }
 return Math.min(1.65,.84*Math.tan(39*Math.PI/360)/extent)
}
