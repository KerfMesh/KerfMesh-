import {frameStore} from './frame-store'
import { BoxGeometry,SphereGeometry,CylinderGeometry,type BufferGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { projection,type Render } from './view'
import type { Shape } from './scene'
import {finishes} from './finish-colors'

// Orthographic and perspective software rasterizer with depth-tested picking, sun visibility
// and screen-space ambient occlusion. Runs on devices without WebGL.
const cube=new BoxGeometry(),ball=new SphereGeometry(.5,20,14),leaf=new SphereGeometry(.5,7,5)
const tube=new CylinderGeometry(.5,.5,1,24)
const soft=new Map<string,BufferGeometry>()
const colors:Record<string,number>={
 Plaster:0xe7dfd0,Floor:0xb28b66,...finishes,
 Dark:0x312e2a,Trim:0xf7f4eb,Brass:0xbe9351,Rust:0xb56242,Espresso:0x432f23,Glow:0xffe2a4,
 Ivory:0xf5eee0,Art:0xe4d5bc,Art2:0xd2b699,Leaf:0x46582a,Olive:0x79834a,Soil:0x3a2c1c,
 Sand:0x8d765c,Rug:0xd3bda2,Curtain:0xe8e4d9,Cream:0xf4e7cc,Sky:0xf4faff
}
function geometry(o:Shape){
 if(o.form==='tube')return tube
 if(o.form==='ball'||o.form==='leaf')return o.form==='leaf'?leaf:ball
 if(o.form!=='soft')return cube
 const id=[o.w,o.h,o.d].join('/')
 if(soft.size>180)soft.clear()
 if(!soft.has(id))soft.set(id,new RoundedBoxGeometry(o.w,o.h,o.d,2,Math.min(.093,o.w*.32,o.h*.39,o.d*.32)))
 return soft.get(id)!
}
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const fract=(n:number)=>n-Math.floor(n)
function grain(x:number,y:number){
 let h=Math.imul(x|0,1597334677)^Math.imul(y|0,3812015801)
 h=Math.imul(h^(h>>>16),0x45d9f3b)
 return ((h^(h>>>16))&65535)/65535-.5
}
function noise(x:number,y:number){
 const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
 return (1-b)*(grain(i,j)*(1-a)+grain(i+1,j)*a)+b*(grain(i,j+1)*(1-a)+grain(i+1,j+1)*a)
}
function surface(o:Shape,x:number,y:number,z:number,nx:number,ny:number,nz:number){
 const m=o.mat
 let c=o.tint??colors[m],v=1
 const jitter=grain(1000*x+451*y,1000*z+291*y)
 if(m==='Floor'||m==='Walnut'||m==='Oak'){
   const floor=m==='Floor',top=Math.abs(ny)>.65
   const l=floor?Math.floor(z*5.6):0
   const u=floor?x:top?x+y:y
   const t=floor?z:top?z+y:Math.abs(nx)>.64?z:x
   const a=t+.014*noise(u*2.1,t*5)+.004*Math.sin(u*5+t*14)
   v=1+noise(a*260,u*4)*.21+noise(a*57,u*2)*.18+noise(a*21,u)*.15+jitter*.08
   if(floor){
     const ix=x/1.63+l*.354
     v+=grain(l,Math.floor(ix))*.14
     if(fract(z*5.6)<.027||fract(ix)<.003)v*=.69
   }
 }else if(['Sage','Rug','Linen','Curtain','Cream','Leather'].includes(m)){
   v=1+jitter*(m==='Rug'?.20:.105)+.04*Math.cos((x+z+y)*1003)+noise(14*x+12*y,z*22)*.04
 }else if(m==='Stone'){
   const t=noise(4*x+1.4*y,3*z+y)+.34*noise(12*x,14*z+10*y)
   v=1-.21*Math.exp(-Math.abs(t)*39)+.13*t+jitter*.04
 }else if(m==='Art'||m==='Art2'){
   const u=(x-o.x)/o.w+.5,b=(y-o.y)/o.h+.5
   if(m==='Art'){
    if((u-.5)**2+((b-.61)*1.4)**2<.145)c=0xbb6038
    if(b<.33-.25*u+.03*Math.sin(u*8))c=0x31372d
   }else{
    if(u<.69&&(b<.49||((u-.29)**2+((b-.49)*1.4)**2)<.16))c=0x4d5849
    if(b<.24+.07*Math.cos(6*u))c=0xe9deca
    if(Math.abs(Math.hypot(u-.77,(b-.53)*1.4)-.38)<.009)c=0xfbf2c9
   }
   v+=jitter*.14
 }else if(m==='Plaster')v+=jitter*.04+noise(x*9+z*7,y*8)*.038
 else if(m==='Brass')v=.85+.85*Math.pow(Math.abs(nz),10)+.25*Math.sin(10*nx)
 return [c,v]
}
// Sun visibility is independent of the camera. Keep just the last shadow map.
let sunCache:{key:string;map:Float32Array}|undefined
function* render(input:Render){
 const {room,camera,width:w,height:h,shapes,fast,night}=input
 const P=projection(room,camera,w,h)
 const size=w*h,depth=new Float32Array(size).fill(-100),object=new Int16Array(size).fill(-1)
 const normal=new Float32Array(size*3),ids=new Int16Array(size)
 const sw=input.thumbnail?192:1280,key=JSON.stringify([sw,room,shapes.filter(o=>o.owner!==-1)])
 const cached=sunCache?.key===key?sunCache.map:undefined
 const shadow=cached??new Float32Array(sw*sw).fill(-100)
 const S=projection(room,{angle:-1.22,pitch:.71,panX:0,panY:0,zoom:.91},sw,sw)
 // Projection bounds must include both signs of the light azimuth.
 S.scale=sw/(Math.hypot(room.width,room.depth,room.height)*1.05)
 for(let pass=cached?1:0;pass<2;pass++){
  const light=pass===0,{a,b,s,t,scale,cx,cy,X,Y,Z,inv}=light?S:P
  const W=light?sw:w,H=light?sw:h,buffer=light?shadow:depth
  for(let id=0;id<shapes.length;id++){
   const o=shapes[id]
   if(light&&(o.mat==='Sky'||o.owner===-1))continue
   const g=geometry(o),pos=g.attributes.position,nor=g.attributes.normal
   const C=Math.cos(o.ry),A=Math.sin(o.ry),B=Math.cos(o.rz),D=Math.sin(o.rz)
   const vertices=new Float32Array(pos.count*6)
   for(let i=0,k=0;i<pos.count;i++,k+=6){
    const soft=o.form==='soft'
    const px=pos.getX(i)*(soft?1:o.w),py=pos.getY(i)*(soft?1:o.h),pz=pos.getZ(i)*(soft?1:o.d)
    const u=B*px-D*py
    const x=o.x-X+C*u+A*pz,y=o.y-Y+D*px+B*py,z=o.z-Z-A*u+C*pz
    const d=t*(a*x+b*z)+s*y,factor=scale/(1-inv*d)
    vertices[k]=cx+(b*x-a*z)*factor;vertices[k+1]=cy+(s*(a*x+b*z)-t*y)*factor
    vertices[k+2]=d
    const l=nor.getX(i),m=nor.getY(i),n=nor.getZ(i)
    vertices[k+3]=C*(B*l-D*m)+A*n;vertices[k+4]=D*l+B*m;vertices[k+5]=-A*(B*l-D*m)+C*n
   }
   const indices=g.index?.array
   for(let j=0;j<(indices?.length??pos.count);j+=3){
    const i0=(indices?indices[j]:j)*6,i1=(indices?indices[j+1]:j+1)*6,i2=(indices?indices[j+2]:j+2)*6
    const v=vertices,x0=v[i0],x1=v[i1],x2=v[i2],y0=v[i0+1],y1=v[i1+1],y2=v[i2+1]
    const xa=x1-x0,xb=x2-x0,ya=y1-y0,yb=y2-y0,det=xa*yb-xb*ya
    if(det>=-1e-7)continue
    // Homogeneous weights correct both depth and interpolated normals.
    const w0=1/(1-inv*v[i0+2]),w1=1/(1-inv*v[i1+2]),w2=1/(1-inv*v[i2+2])
    if(inv&&Math.min(w0,w1,w2)<=0)continue
    const l=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),r=Math.min(W-1,Math.max(x0,x1,x2))
    const bottom=Math.min(H-1,Math.max(y0,y1,y2))
    for(let y=Math.max(0,Math.ceil(Math.min(y0,y1,y2)));y<=bottom;y++){
     for(let x=l;x<=r;x++){
      let u=((x-x0)*yb-(y-y0)*xb)/det,q=((y-y0)*xa-(x-x0)*ya)/det,f=1-u-q
      if(Math.min(u,q,f)<-1e-5)continue
      if(inv){
       const k=1/(f*w0+u*w1+q*w2)
       f*=w0*k;u*=w1*k;q*=w2*k
      }
      const z=f*v[i0+2]+u*v[i1+2]+q*v[i2+2],idx=y*W+x
      if(z<=buffer[idx])continue
      buffer[idx]=z
      if(light)continue
      object[idx]=id;ids[idx]=o.owner
      for(let k=0;k<3;k++)normal[idx*3+k]=f*v[i0+3+k]+u*v[i1+3+k]+q*v[i2+3+k]
     }
    }
   }
  }
 }
 if(!cached&&sw===1280)sunCache={key,map:shadow}
 const pixels=new Uint8ClampedArray(size*4)
 const {a,b,s,t,scale,cx,cy,X,Y,Z,inv}=P
 const frames=shapes.map(o=>({c:Math.cos(o.ry),s:Math.sin(o.ry),b:Math.cos(o.rz),a:Math.sin(o.rz)}))
 const offsets:Array<[number,number]>=[]
 const samples=fast?7:30
 for(let i=0;i<samples;i++){
  const r=1.4+scale*.35*((i+1)/samples)**1.8
  offsets.push([Math.round(Math.cos(i*2.4)*r),Math.round(Math.sin(i*2.4)*r)])
 }
 // Yield between bands of the high-quality pass so a new gesture can interrupt it.
 for(let row=0;row<h;row++){
  if(!fast&&!input.thumbnail&&row>0&&row%48===0)yield
  for(let k=row*w,end=k+w;k<end;k++){
  const id=object[k]
  if(id<0)continue
  const o=shapes[id],i=k%w,j=k/w|0,d=depth[k],kz=1-inv*d,u=(i-cx)*kz/scale,v=(j-cy)*kz/scale
  const x=X+b*u+a*(s*v+t*d),y=Y-t*v+s*d,z=Z-a*u+b*(s*v+t*d)
  const nx=normal[k*3],ny=normal[k*3+1],nz=normal[k*3+2]
  const L=S.a*(x-X)+S.b*(z-Z)
  const ix=Math.round(S.cx+S.scale*(S.b*(x-X)-S.a*(z-Z))),iy=Math.round(S.cy+S.scale*(S.s*L-S.t*(y-Y)))
  const light=L*S.t+(y-Y)*S.s+.013
  let sun=0
  for(let r=-1;r<=1;r++)for(let c=-1;c<=1;c++)if(shadow[(iy+r)*sw+ix+c]<=light)sun+=1/9
  const cosine=Math.max(0,nx*S.a*S.t+ny*S.s+nz*S.b*S.t)
  let ao=0
  const nu=nx*b-nz*a,nv=(nx*a+nz*b)*s-ny*t,nd=(nx*a+nz*b)*t+ny*s
  for(let index=0;index<offsets.length;index++){
    const du=offsets[index][0],dv=offsets[index][1]
    if(i+du<0||i+du>=w)continue
    const diff=depth[k+dv*w+du]-d,delta=diff*scale
    if(!(Math.abs(delta)<scale*.6))continue
    const dx=inv?du*kz-(i+du-cx)*inv*diff:du,dy=inv?dv*kz-(j+dv-cy)*inv*diff:dv
    const len=Math.sqrt(dx*dx+dy*dy+delta*delta)
    if(len>0)ao+=Math.max(0,(dx*nu+dy*nv+nd*delta-.17)/len)*(1-clamp(len/(scale*.58)))
  }
  const ambient=Math.exp(-2.8*ao/offsets.length)
  const side=1-clamp(x/room.width)
  const lamp=1/(1+((x-.52)**2+(y-1.76)**2+(z-.16)**2)*3)
  const base=night?.39+.2*side+.95*lamp:.69+.21*side+.16*ny+.06*nz+.14*lamp
  const ray=sun*cosine*(night?.12:.74)
  // Keep furniture finishes fixed to the mesh during placement and orbit.
  const F=frames[id],lx=F.c*(x-o.x)-F.s*(z-o.z),ln=F.c*nx-F.s*nz
  const [color,grain]=o.owner===0?surface(o,x,y,z,nx,ny,nz):
   surface(o,F.b*lx+F.a*(y-o.y),-F.a*lx+F.b*(y-o.y),F.s*(x-o.x)+F.c*(z-o.z),
    F.b*ln+F.a*ny,-F.a*ln+F.b*ny,F.s*nx+F.c*nz)
  let intensity=grain*(base*ambient+ray*(ambient*.8+.2))
  if(o.mat==='Sky')intensity=night?.26:1.1
  if(o.mat==='Glow')intensity=1.3
  const facing=inv?(nd*scale*kz-inv*((i-cx)*nu+(j-cy)*nv))/
   Math.hypot(scale*kz,inv*(i-cx),inv*(j-cy)):nd
  const rim=(o.mat==='Brass'?44:o.mat==='Stone'||o.mat==='Floor'?22:8)*(1-clamp(facing))**3
  const at=k*4
  pixels[at]=(color>>16)*intensity*(1+lamp*.19)+rim
  pixels[at+1]=((color>>8)&255)*intensity*(night?.91:1)+rim
  pixels[at+2]=(color&255)*intensity*(night?.78:1-ray*.16-lamp*.14)+rim
  pixels[at+3]=o.owner===-1?150:255
  }
 }
 return {pixels,ids,w,h,revision:input.revision}
}
export function raster(input:Render){
 const task=render(input)
 let step=task.next()
 while(!step.done)step=task.next()
 return step.value
}
const restoreFrame=frameStore()
let interrupt=false
if(typeof self!=='undefined')self.onmessage=({data})=>{
 if(data.cancel){interrupt=true;return}
 interrupt=false
 const task=render(restoreFrame(data))
 function resume(){
  if(interrupt){self.postMessage({cancelled:true});return}
  const step=task.next()
  if(!step.done){setTimeout(resume,0);return}
  const result=step.value
  self.postMessage({...result,kind:data.kind,fast:data.fast},{transfer:[result.pixels.buffer,result.ids.buffer]})
 }
 resume()
}
