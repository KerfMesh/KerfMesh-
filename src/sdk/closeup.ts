import { DirectionalLight, MeshStandardMaterial, PCFSoftShadowMap, WebGLRenderer, type Scene, type Vector3 } from 'three'
import type { XYZ, Surface } from './contracts'
import type { Mesh } from './mesh-stage'

/** Screen-space approximation for orthographic CPU playback. Opposing depth taps
 * cancel a planar slope. Ignore silhouettes and gaps large compared with the tap
 * distance so that a floating shaft cannot cast an outline on the background. */
function cavity(z:number,a:number,b:number,range:number) {
  const d=(2*z-a-b)*range
  if (d<=.12 || d>=1) return 0
  return Math.min(1,(d-.12)*6,(1-d)*2)
}
function darken(data:Uint8ClampedArray,index:number,factor:number) {
  const k=index*4
  data[k]*=factor
  data[k+1]*=factor
  data[k+2]*=factor
}
export function contactShade(image:ImageData,depth:Float32Array,pixelsPerDepth:number) {
  const {data,width:w,height:h}=image
  const step=Math.min(6,Math.max(2,Math.round(Math.min(w,h)/130)))
  const v=w*step, side=step
  const stride=w*h>300000?2:1
  const range=pixelsPerDepth/(10*step),threshold=2/pixelsPerDepth
  for(let y=side;y<h-side;y+=stride){
    for(let i=y*w+side;i<(y+1)*w-side;i+=stride){
      const z=depth[i]
      if(z===Infinity) continue
      const left=depth[i-step],right=depth[i+step],up=depth[i-v],down=depth[i+v]
      const shade=cavity(z,left,right,range)+cavity(z,up,down,range)
        +cavity(z,depth[i-v-step],depth[i+v+step],range)+cavity(z,depth[i-v+step],depth[i+v-step],range)
      if(!shade) continue
      const factor=1-.086*shade
      darken(data,i,factor)
      if(stride===2) darkenNeighbours(image,depth,i,z,threshold,factor)
    }
  }
}

function darkenNeighbours(image:ImageData,depth:Float32Array,i:number,z:number,threshold:number,factor:number) {
  const {width,data}=image
  if(Math.abs(depth[i+1]-z)<threshold) darken(data,i+1,factor)
  if(Math.abs(depth[i+width]-z)<threshold) darken(data,i+width,factor)
  if(Math.abs(depth[i+width+1]-z)<threshold) darken(data,i+width+1,factor)
}

// Work on the viewport materials only. Preserve paint, textile maps, original
// part appearance, imported UVs and the inspector's display settings.
function polish(mesh:Mesh) {
  const m=mesh.material
  if(!(m instanceof MeshStandardMaterial)) return
  const src:Surface|undefined=mesh.userData.appearance?.surface
  if(!m.userData.surface || !src || src.metallic<.1 || src.map) return
  m.metalness=Math.min(.92,src.metallic*2.2)
  m.roughness=Math.max(.21,src.roughness*.56)
  m.envMapIntensity=1.72
  m.userData.reflectPanels=true
  // The CPU rasterizer uses a separate, approximate specular lobe.
  m.userData.surface={...src,metallic:m.metalness,roughness:Math.max(.38,m.roughness)}
}

// Software reflection of two long, narrow studio panels. Evaluate once per
// triangle in eye space, feeding the same highlight lobe as other surfaces.
export function panelHighlight(m:Mesh['material'],n:Vector3,half:Vector3) {
  const primary=Math.max(0,n.dot(half))
  if(!m.userData.reflectPanels) return primary
  const reflection=2*n.z*(n.x-.13*n.y)
  const key=reflection+.42, rim=reflection-.88
  return Math.max(primary,1-1.75*key*key,.985-rim*rim)
}

/** A dedicated clip viewport can opt into a soft directional shadow over a
 * fixed working volume in metres. It follows animated geometry, not the camera.
 * Release the temporary lighting before replacing the viewport's meshes. */
export function closeup(renderer:unknown,scene:Scene,key:DirectionalLight,meshes:Mesh[],center:XYZ,radius:number) {
  if(center.length!==3 || !center.every(Number.isFinite) || !Number.isFinite(radius) || radius<=0) throw Error('Invalid lighting volume')
  const sync=()=>meshes.forEach(polish)
  sync()
  if(!(renderer instanceof WebGLRenderer)) return {sync,contact:contactShade,dispose(){}}
  const light=new DirectionalLight(0xfff3e5,3)
  light.target.position.fromArray(center)
  light.position.set(-.58,1,.36).setLength(2*radius).add(light.target.position)
  const {shadow}=light
  const cam=shadow.camera
  cam.left=cam.bottom=-radius
  cam.top=cam.right=radius
  cam.near=.9*radius
  cam.far=3.1*radius
  cam.updateProjectionMatrix()
  shadow.mapSize.set(512,512)
  shadow.bias=-.00024
  shadow.normalBias=.0018*radius
  shadow.intensity=.84
  light.castShadow=true
  key.visible=false
  const original=renderer.shadowMap.type
  renderer.shadowMap.type=PCFSoftShadowMap
  renderer.shadowMap.enabled=true
  scene.add(light,light.target)
  for(const mesh of meshes) mesh.castShadow=mesh.receiveShadow=true
  return {sync,contact:undefined,dispose(){
    renderer.shadowMap.enabled=false
    renderer.shadowMap.type=original
    key.visible=true
    scene.remove(light,light.target)
    light.dispose()
  }}
}
