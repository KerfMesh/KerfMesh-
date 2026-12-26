import {IcosahedronGeometry,Box3,BufferAttribute,BufferGeometry,Color,DirectionalLight,HemisphereLight,Matrix4,Mesh,MeshPhongMaterial,OrthographicCamera,Scene,Vector3,WebGLRenderer} from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import type {TessellatedPart} from '../kernel'
import type {Sweep} from './sweep'
import {softwareRenderer} from '../software'
import {sampleTransforms} from './preview'
export function motionScene(canvas:HTMLCanvasElement,parts:readonly TessellatedPart[]){
 const context=canvas.getContext('webgl2',{antialias:true})
 const renderer=context?new WebGLRenderer({canvas,context}):softwareRenderer(canvas)
 if(renderer instanceof WebGLRenderer)renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 const camera=new OrthographicCamera(-1,1,1,-1,.00001,100)
 const control=new OrbitControls(camera,canvas)
 control.minZoom=.1;control.maxZoom=60
 const scene=new Scene()
 scene.background=new Color(0x101d2c)
 scene.add(new HemisphereLight(0xe6f5ff,0x8799b4,1.42))
 for(const [x,y,z,power] of [[-3,5,3,1.95],[4,3,-3,1.35],[-3,1,-4,.72]]){
  const light=new DirectionalLight(0xffffff,power)
  light.position.set(x,y,z);scene.add(light)
 }
 const meshes=parts.map(part=>{
  const geo=new BufferGeometry()
  geo.setAttribute('position',new BufferAttribute(part.positions,3))
  if(context)geo.computeVertexNormals()
  const mesh=new Mesh(geo,new MeshPhongMaterial({color:0x8ea2b9,specular:0x26354a,shininess:32}))
  scene.add(mesh)
  return mesh
 })
 const bounds=new Box3().setFromObject(scene),center=bounds.getCenter(new Vector3())
 const extent=bounds.getSize(new Vector3()),size=Math.max(extent.x,extent.y,extent.z)
 let follow=false
 const redraw=()=>renderer.render(scene,camera)
 function resize(){
  const {clientWidth:w,clientHeight:h}=canvas
  if(!w||!h)return
  const scale=.64*size/Math.min(w,h)
  Object.assign(camera,{left:-w*scale,right:w*scale,bottom:-h*scale,top:h*scale,near:size*.00001,far:size*12})
  camera.updateProjectionMatrix();renderer.setSize(w,h,false);redraw()
 }
 function home(){
  control.target.copy(center)
  const eye=extent.y<extent.z*.25?new Vector3(.45,3,1):new Vector3(.9,.65,3)
  camera.position.copy(center).addScaledVector(eye,size);camera.zoom=1
  control.update();resize()
 }
 function draw(s:Sweep,q:number){
  sampleTransforms(s,q,(id,r,p)=>{
   meshes[id].position.copy(p)
   meshes[id].quaternion.copy(r)
  })
  const drive=meshes[s.driver]
  drive.updateMatrix()
  scene.matrix.copy(follow?drive.matrix:new Matrix4()).invert()
  scene.matrixAutoUpdate=false;scene.matrixWorldNeedsUpdate=true
  redraw()
 }
 function style(s:Sweep,track:boolean,solo:boolean){
  follow=track
  meshes.forEach((m,i)=>{
   m.position.set(0,0,0);m.quaternion.identity()
   const color=s.members.includes(i)?0xd5e3f1:0x627b96
   const role=s.rods.includes(i)?0x67b8ff:s.followers.includes(i)?0xffb257:color
   m.material.color.setHex(i===s.driver?0x41e2bd:role)
   m.visible=!solo||s.members.includes(i)
  })
 }
 let marker:Mesh<IcosahedronGeometry,MeshPhongMaterial>|undefined
 function fixture(ball?:import('./impact').StopBall){
  if(!ball&&!marker?.visible)return
  if(!ball){if(marker)marker.visible=false}
  else{
   if(!marker){
    marker=new Mesh(new IcosahedronGeometry(1,2),new MeshPhongMaterial({color:0xf06261}))
    scene.add(marker)
   }
   marker.visible=true;marker.position.set(...ball.center);marker.scale.setScalar(ball.radius)
  }
  redraw()
 }
 function dispose(){
  marker?.geometry.dispose();marker?.material.dispose()
  observer.disconnect();control.dispose()
  for(const m of meshes){m.geometry.dispose();m.material.dispose()}
  renderer.dispose()
 }
 const observer=new ResizeObserver(resize);observer.observe(canvas)
 home();control.addEventListener('change',redraw)
 return {draw,style,home,fixture,dispose,software:!context}
}
