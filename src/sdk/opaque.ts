import {BufferAttribute,Vector3,type Matrix4,type InterleavedBufferAttribute} from 'three'
import type {BaseMap} from './texture'
import {pixel} from './surface'

// Ordinary STEP facets have no texture, material maps, alpha or section plane.
// Keep other attributes and projective transforms on the general renderer.
function packed(attr:BufferAttribute|InterleavedBufferAttribute,m:Matrix4){
 const e=m.elements
 return attr instanceof BufferAttribute && !attr.normalized && attr.itemSize===3 &&
  attr.array instanceof Float32Array && attr.array.length%9===0 &&
  e[3]===0 && e[7]===0 && e[11]===0 && e[15]!==0
}
// The opaque loop also accepts plain RGB multiplied by a tiled base map.
// Keep clamped edges, packed material maps and opacity on the general path.
function tiled(map:unknown,uv:Float32Array|undefined,count:number) {
 const m=map as BaseMap
 return m.wrapS===10497 && m.wrapT===10497 && uv?.length===count*2
}
export function plain(attr:BufferAttribute|InterleavedBufferAttribute,m:Matrix4,
 line:unknown,cap:unknown,cut:unknown,side:number,map:unknown,surface:unknown,uv?:Float32Array){
 return !line&&!cap&&!cut&&!side&&!surface&&packed(attr,m)&&(!map||tiled(map,uv,attr.count))
}

function tilePixel(map:BaseMap,uv:Float32Array,offset:number,u:number,v:number){
 return pixel(map,(1-u-v)*uv[offset]+u*uv[offset+2]+v*uv[offset+4],
  (1-u-v)*uv[offset+1]+u*uv[offset+3]+v*uv[offset+5])
}
function outside(u:number,v:number){
 return u< -1e-8||v< -1e-8||u+v>1.00000001
}
function empty(top:number,bottom:number,area:number){
 return top>bottom||Math.abs(area)<1e-9
}
function visible(z:number,nearest:number){
 return z>=-1&&z<=1&&z<nearest
}
function lighting(light:Vector3,normal:Vector3){
 return .42+.68*Math.max(0,normal.z<0?-light.dot(normal):light.dot(normal))
}
// Screen positions and barycentric increments use the same order and precision
// as rasterize(). Delay normal, lighting and specular until a pixel wins depth.
export function opaquePass(light:Vector3){
 const normal=new Vector3(),edge=new Vector3()
 return (image:ImageData,depth:Float32Array,p:Float32Array,view:Matrix4,screen:Matrix4,rgb:number,
  map?:BaseMap,uv?:Float32Array)=>{
  const m=view.elements,s=screen.elements,w=1/m[15]
  const {width,height,data}=image
  for(let i=0,offset=0;i<p.length;i+=9,offset+=6){
   const x0=(m[0]*p[i]+m[4]*p[i+1]+m[8]*p[i+2]+m[12])*w
   const x1=(m[0]*p[i+3]+m[4]*p[i+4]+m[8]*p[i+5]+m[12])*w
   const x2=(m[0]*p[i+6]+m[4]*p[i+7]+m[8]*p[i+8]+m[12])*w
   const ax=x0*s[0]+s[12],xB=x1*s[0]+s[12],xC=x2*s[0]+s[12]
   const left=Math.max(0,Math.ceil(Math.min(ax,xB,xC))),right=Math.min(width-1,Math.floor(Math.max(ax,xB,xC)))
   if(left>right)continue
   const y0=(m[1]*p[i]+m[5]*p[i+1]+m[9]*p[i+2]+m[13])*w
   const y1=(m[1]*p[i+3]+m[5]*p[i+4]+m[9]*p[i+5]+m[13])*w
   const y2=(m[1]*p[i+6]+m[5]*p[i+7]+m[9]*p[i+8]+m[13])*w
   const ay=y0*s[5]+s[13],yB=y1*s[5]+s[13],yC=y2*s[5]+s[13]
   const top=Math.max(0,Math.ceil(Math.min(ay,yB,yC))),bottom=Math.min(height-1,Math.floor(Math.max(ay,yB,yC)))
   const bx=xB-ax,by=yB-ay,cx=xC-ax,cy=yC-ay
   const area=bx*cy-by*cx
   if(empty(top,bottom,area))continue
   const z0=(m[2]*p[i]+m[6]*p[i+1]+m[10]*p[i+2]+m[14])*w
   const z1=(m[2]*p[i+3]+m[6]*p[i+4]+m[10]*p[i+5]+m[14])*w
   const z2=(m[2]*p[i+6]+m[6]*p[i+7]+m[10]*p[i+8]+m[14])*w
   const du=cy/area,dv=-by/area
   const az=z0*s[10]+s[14],dz1=z1*s[10]+s[14]-az,dz2=z2*s[10]+s[14]-az
   let red=0,green=0,blue=0,shine=0,lit=false
   for(let y=top;y<=bottom;y++){
    let u=((left-ax)*cy-(y-ay)*cx)/area
    let v=((y-ay)*bx-(left-ax)*by)/area
    for(let x=left;x<=right;x++,u+=du,v+=dv){
     if(outside(u,v))continue
     const z=az+u*dz1+v*dz2,i=y*width+x
     if(!visible(z,depth[i]))continue
     if(!lit){
      normal.set(x1-x0,y1-y0,z1-z0).cross(edge.set(x2-x0,y2-y0,z2-z0)).normalize()
      const diffuse=lighting(light,normal)
      shine=18*normal.z**12
      red=(rgb>>16)*diffuse
      green=((rgb>>8)&255)*diffuse
      blue=(rgb&255)*diffuse
      lit=true
     }
     depth[i]=z
     const k=i*4
     if(map){
      const rgba=map.image.data,t=tilePixel(map,uv!,offset,u,v)
      data[k]=red*(rgba[t]/255)+shine
      data[k+1]=green*(rgba[t+1]/255)+shine
      data[k+2]=blue*(rgba[t+2]/255)+shine
     }else{
      data[k]=red+shine;data[k+1]=green+shine;data[k+2]=blue+shine
     }
     data[k+3]=255
    }
   }
  }
 }
}
