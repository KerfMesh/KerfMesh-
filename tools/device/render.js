import {AmbientLight,BufferAttribute,DirectionalLight,OrthographicCamera,Scene,WebGLRenderer,Vector2,Raycaster} from 'three'
import {softwareRenderer} from '../../src/sdk/software'
import {stage,release,stageInSteps} from '../../src/sdk/mesh-stage'
import {featureEdges} from '../../src/sdk/feature-edges'
import {lineStyle} from '../../src/sdk/display-mode'
import {HiddenLines} from '../../src/sdk/hidden-lines'
import {pickable} from '../../src/sdk/surface'
import {difference} from './metrics'

export function renderer(canvas){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,preserveDrawingBuffer:true})
 const gpu=gl?new WebGLRenderer({canvas,context:gl,alpha:true}):null
 const target=gpu??softwareRenderer(canvas)
 if(gpu)gpu.setClearColor(0x000000,0)
 target.setSize(480,360,false)
 function pixels(){
  if(!gl)return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
  const bytes=new Uint8Array(canvas.width*canvas.height*4)
  gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
  if(gl.getError()!==gl.NO_ERROR||gl.isContextLost())throw Error('WebGL readback unavailable')
  return bytes
 }
 const counter=()=>gpu?{calls:gpu.info.render.calls,triangles:gpu.info.render.triangles}:null
 return {gpu,target,pixels,canvas,counter,backend:gpu?'WebGL 2':'Canvas 2D',close(){target.dispose();gpu?.forceContextLoss()}}
}

export async function drawAssembly(r,parts,signal){
 const {next,materials,batches}=await stageInSteps(parts,!!r.gpu,signal,()=>{})
 const scene=new Scene(),camera=new OrthographicCamera(-.8,.8,.6,-.6,.01,20)
 const light=new DirectionalLight(0xffffff,2)
 light.position.set(1,2,5)
 scene.add(...next,new AmbientLight(0xffffff,1.3),light)
 batches?.attach(scene)
 function frame(i){
  camera.position.set(.6*Math.sin(i*.08),.4*Math.sin(i*.11),2)
  camera.lookAt(0,0,0)
  r.target.render(scene,camera)
 }
 return {frame,compare(){
  if(!batches)return null
  const batch=r.counter(),first=r.pixels()
  batches.sync(false,'')
  frame(0)
  const individual=r.counter(),second=r.pixels()
  batches.sync(true,'')
  return {batch,individual,pixels:difference(first,second)}
 },close(){
  batches?.dispose();next.forEach(release);materials.dispose();scene.clear()
  r.gpu?.renderLists.dispose()
 }}
}

// Compare ray visibility with the actual front pixel of two separated planes.
// The right half of the upper layer is visible and the left half is cut away.
export function layered(r){
 const tex={wrapS:33071,wrapT:33071,image:{width:2,height:1,data:new Uint8Array([255,255,255,0,255,255,255,255])}}
 const surface={alphaMode:'MASK',alpha:1,metallic:0,roughness:1,cutoff:.5}
 const plane=(id,z,shade)=>({id,name:id,shade,lift:0,positions:new Float32Array([
  -1,-1,z,1,-1,z,1,1,z,-1,-1,z,1,1,z,-1,1,z])})
 const front={...plane('red',.1,0xff0000),appearance:{surface,color:0xff0000,map:tex},
  uv:new Float32Array([0,0,1,0,1,1,0,0,1,1,0,1])}
 const {next,materials}=stage([plane('blue',0,0x0000ff),front],!!r.gpu)
 try{
  const scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.01,4)
  camera.position.z=2
  scene.add(...next,new AmbientLight(0xffffff,3))
  r.target.render(scene,camera)
  const image=r.pixels(),{width,height}=r.canvas
  return [.25,.45,.49,.51,.55,.75].map(u=>{
   const x=Math.floor(u*width),y=Math.floor(height/2),ray=new Raycaster()
   ray.setFromCamera(new Vector2(2*(x+.5)/width-1,2*(y+.5)/height-1),camera)
   const pick=ray.intersectObjects(next).find(hit=>hit.object.name==='blue'||pickable(surface,tex,hit.uv))
   const offset=4*(y*width+x)
   const pixel=image[offset]>image[offset+2]?'red':image[offset]<image[offset+2]?'blue':'unknown'
   return {x,ray:pick?.object.name,pixel,agree:pixel===pick?.object.name}
  })
 }finally{next.forEach(release);materials.dispose()}
}

export function hidden(r,part){
 const scene=new Scene(),camera=new OrthographicCamera(-.024,.024,.0185,-.0185,.001,3)
 const {next,materials}=stage([part],!!r.gpu)
 const mesh=next[0],g=mesh.geometry,lines=new HiddenLines()
 try{
  scene.add(mesh)
  const centre=g.boundingBox.getCenter(camera.position.clone())
  camera.position.copy(centre);camera.position.z+=1;camera.lookAt(centre)
  const adj=new Int16Array(part.positions.length)
  g.setAttribute('kmEdge',new BufferAttribute(featureEdges(part.positions,adj),1))
  g.setAttribute('kmAdjacent',new BufferAttribute(adj,3,true))
  const rows=[]
  for(const scale of [1,2,3]){
   r.target.setSize(320*scale,240*scale,false)
   lineStyle(mesh.material,'hlr',false,false,scale)
   if(r.gpu)lines.render(r.gpu,scene,camera,next,undefined,false)
   else r.target.render(scene,camera)
   const bytes=r.pixels(),{width,height}=r.canvas
   let ink=0,coverage=0
   for(let i=0;i<bytes.length;i+=4)if(bytes[i+3]){
    coverage++
    if(bytes[i]<150)ink++
   }
   const at=x=>{
    const i=4*(Math.floor(height/2)*width+Math.floor(x*width))
    return Array.from(bytes.slice(i,i+4))
   }
   rows.push({width,height,scale,ink,coverage,bore:at(.5),ring:at(.78)})
  }
  return rows
 }finally{
  lines.dispose();next.forEach(release);materials.dispose()
  r.target.setSize(480,360,false)
 }
}
