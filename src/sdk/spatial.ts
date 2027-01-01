import {rasterize} from './software'
import {PerspectiveCamera,ShapeUtils,Vector2,Vector3} from 'three'
import type {XYZ} from './contracts'
import {projection,type LayerFactory} from './tracking'

export type Vec=XYZ
export function add(a:Vec,b:Vec,s=1):Vec{return [a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]]}
export function dot(a:Vec,b:Vec){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
export function unit(a:Vec):Vec{
 const s=Math.hypot(...a)
 if(!Number.isFinite(s)||s<1e-9)throw Error('Check the surface direction.')
 return [a[0]/s,a[1]/s,a[2]/s]
}
export function cross(a:Vec,b:Vec):Vec{
 return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
}
// Independent triangles. Positions in metres, unit normals and a tint for the preview.
export class Skin {
 private data:number[]=[]
 triangle(a:Vec,b:Vec,c:Vec,tone=1,normals?:Vec[]){
  const n=normals??[unit(cross(add(b,a,-1),add(c,a,-1)))]
  this.data.push(...a,...n[0],tone,...b,...(n[1]??n[0]),tone,...c,...(n[2]??n[0]),tone)
 }
 quad(a:Vec,b:Vec,c:Vec,d:Vec,tone=1){
  this.triangle(a,b,c,tone);this.triangle(a,c,d,tone)
 }
 horizontal(border:Vec[],hole:Vec[],tone=1){
  const project=([x,,z]:Vec)=>new Vector2(x,z)
  const vertices=[...border,...hole]
  for(const [i,j,k] of ShapeUtils.triangulateShape(border.map(project),hole.length?[hole.map(project)]:[])){
   const a=vertices[i],b=vertices[j],c=vertices[k]
   if(cross(add(b,a,-1),add(c,a,-1))[1]<0)this.triangle(c,b,a,tone)
   else this.triangle(a,b,c,tone)
  }
 }
 finish(){return new Float32Array(this.data)}
}
const vertex=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float tone;
uniform mat4 view;
uniform mat4 projection;
out vec3 N;
out vec3 P;
out float tint;
void main(){
 vec4 pos=view*vec4(position,1.);
 N=mat3(view)*normal; P=pos.xyz; tint=tone;
 gl_Position=projection*pos;
}`
const fragment=`#version 300 es
precision highp float;
in vec3 N;
in vec3 P;
in float tint;
out vec4 color;
void main(){
 vec3 n=normalize(N),v=normalize(-P);
 if(!gl_FrontFacing)n=-n;
 vec3 r=reflect(-v,n);
 float sky=smoothstep(-.35,.35,r.y);
 float gloss=pow(max(0.,dot(n,normalize(vec3(-.44,.72,.55)+v))),24.);
 float strip=exp(-100.*pow(abs(r.y-.48),2.))+.6*exp(-180.*pow(abs(r.y+.42),2.));
 float edge=pow(1.-clamp(dot(n,v),0.,1.),3.);
 float light=.43+.23*sky+.14*max(0.,n.y)+.18*strip+.32*gloss+.12*edge;
 vec3 base=tint<0.?vec3(.2,.93,.82):vec3(.89,.96,1.)*tint;
 color=vec4(base*light*(gl_FrontFacing?1.:.70),1.);
}`
function shader(gl:WebGL2RenderingContext,type:number,source:string){
 const s=gl.createShader(type)
 if(!s)throw Error('Shader unavailable')
 gl.shaderSource(s,source);gl.compileShader(s)
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){
  const message=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(message??'Shader error')
 }
 return s
}
function program(gl:WebGL2RenderingContext){
 const p=gl.createProgram()
 if(!p)throw Error('WebGL2 unavailable')
 try{
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
   const s=shader(gl,kind,source);gl.attachShader(p,s);gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('Shader link failed')
  return p
 }catch(e){gl.deleteProgram(p);throw e}
}
export function surfaceRenderer(gl:WebGL2RenderingContext){
 const p=program(gl),buffer=gl.createBuffer()
 if(!buffer){gl.deleteProgram(p);throw Error('Unable to allocate mesh buffer')}
 const view=gl.getUniformLocation(p,'view'),projection=gl.getUniformLocation(p,'projection')
 gl.enable(gl.DEPTH_TEST);gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 for(const [i,size,offset] of [[0,3,0],[1,3,12],[2,1,24]]){
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,offset)
 }
 let current:Float32Array|undefined
 return {
  draw(data:Float32Array,v:Float32List,proj:Float32List){
   if(!data.length)return
   if(data!==current){gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);current=data}
   gl.uniformMatrix4fv(view,false,v);gl.uniformMatrix4fv(projection,false,proj)
   gl.drawArrays(gl.TRIANGLES,0,data.length/7)
  },
  dispose(){current=undefined;gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.deleteBuffer(buffer);gl.useProgram(null);gl.deleteProgram(p)}
 }
}
export function trackedSurface(read:()=>Float32Array):LayerFactory{
 return gl=>{
  const renderer=surfaceRenderer(gl)
  return {dispose:renderer.dispose,render(layer,views){
   const data=read()
   for(const view of views){
    const port=layer.getViewport(view)
    if(!port)continue
    gl.viewport(port.x,port.y,port.width,port.height)
    renderer.draw(data,view.transform.inverse.matrix,view.projectionMatrix)
   }
  }}
 }
}
// Reuse the Viewer depth buffer on browsers without WebGL. This is a manual preview only.
function software(canvas:HTMLCanvasElement){
 const ctx=canvas.getContext('2d')
 if(!ctx)throw Error('Canvas unavailable')
 const a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3()
 const light=new Vector3(-.44,.72,.55).normalize()
 let pixels:ImageData|undefined,depth=new Float32Array()
 function draw(data:Float32Array,camera:PerspectiveCamera){
  const {width,height}=canvas
  if(!pixels||pixels.width!==width||pixels.height!==height){
   pixels=ctx!.createImageData(width,height)
   depth=new Float32Array(width*height)
  }else pixels.data.fill(0)
  depth.fill(Infinity)
  const image=pixels
  function point(p:Vector3,i:number){
   p.fromArray(data,i).project(camera)
   p.set((p.x+1)*width/2,(1-p.y)*height/2,p.z)
  }
  for(let i=0;i<data.length;i+=21){
   point(a,i);point(b,i+7);point(c,i+14)
   const back=(b.x-a.x)*(c.y-a.y)>(b.y-a.y)*(c.x-a.x)
   n.fromArray(data,i+3).transformDirection(camera.matrixWorldInverse)
   if(back)n.negate()
   const tint=data[i+6]
   const shade=(122+68*Math.max(0,light.dot(n))+48*Math.pow(Math.max(0,n.z),12)+22*n.y)*Math.abs(tint)*(back?.70:1)
   if(tint<0)rasterize(image,depth,a,b,c,.2*shade,0,0,0,.93*shade,.82*shade)
   else rasterize(image,depth,a,b,c,.89*shade,0,0,0,.96*shade,shade)
  }
  ctx!.putImageData(image,0,0)
 }
 return {draw,dispose(){pixels=undefined;depth=new Float32Array()}}
}
export function orbit(canvas:HTMLCanvasElement){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true})
 const renderer=gl?surfaceRenderer(gl):undefined,camera=new PerspectiveCamera()
 const fallback=gl?undefined:software(canvas)
 return {dispose:()=>{renderer?.dispose();fallback?.dispose()},
  project:(point:Vec)=>projection(camera.matrixWorldInverse.elements,camera.projectionMatrix.elements)(point),
  render(mesh:Float32Array,target:Vec,radius:number,yaw:number,pitch:number,zoom:number,panX=0,panY=0){
   const width=canvas.clientWidth,height=canvas.clientHeight
   if(!width||!height)return
   const scale=Math.min(2,window.devicePixelRatio||1,Math.sqrt(1500000/(width*height)))
   // Pointer motion can redraw many times at the same size. Avoid resetting
   // the drawing buffer (and reallocating GPU attachments) on every event.
   const w=Math.round(width*scale),h=Math.round(height*scale)
   if(canvas.width!==w)canvas.width=w
   if(canvas.height!==h)canvas.height=h
   if(gl){gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)}
   camera.fov=39;camera.aspect=width/height;camera.near=.001*radius;camera.far=100*radius
   // Keep the eye fixed while zooming so the pinch anchor does not drift in perspective.
   camera.zoom=zoom
   camera.setViewOffset(width,height,-panX*width,-panY*height,width,height)
   const dist=radius*3.45/Math.min(1,camera.aspect)
   camera.position.set(target[0]+dist*Math.sin(yaw)*Math.cos(pitch),target[1]+dist*Math.sin(pitch),target[2]+dist*Math.cos(yaw)*Math.cos(pitch))
   camera.lookAt(...target);camera.updateMatrixWorld();camera.updateProjectionMatrix()
   fallback?.draw(mesh,camera)
   renderer?.draw(mesh,camera.matrixWorldInverse.elements,camera.projectionMatrix.elements)
  }}
}
