import {BufferGeometry,BufferAttribute,Mesh,MeshBasicMaterial,OrthographicCamera,Scene} from 'three'
import {softwareRenderer} from '../../src/sdk/software'
const next=()=>new Promise(ok=>requestAnimationFrame(ok))
const log=msg=>document.querySelector('pre').textContent+=msg+'\n'
const canvas=document.querySelector('canvas')
function transfer(file,copies,limit){
 return new Promise((resolve,reject)=>{
  const w=new Worker('cad-worker.js')
  const timer=setTimeout(()=>done({error:'Timeout'}),15000)
  function done(data){
   clearTimeout(timer)
   w.terminate()
   if(data.error)reject(Error(data.error))
   else resolve(data)
  }
  w.onmessage=e=>done(e.data)
  w.onerror=e=>done({error:e.message})
  w.postMessage({file,copies,limit},[file])
 })
}
async function measure(width,height,file,copies,limit){
 const start=performance.now()
 const {positions,bytes,rejected}=await transfer(file.slice(0),copies,limit)
 if(rejected)throw Error('Unexpected refusal')
 const load=performance.now()-start
 const render=softwareRenderer(canvas)
 render.setSize(width,height)
 const scene=new Scene()
 const material=new MeshBasicMaterial({color:0x61999a})
 for(const p of positions){
  const geom=new BufferGeometry()
  geom.setAttribute('position',new BufferAttribute(p,3))
  geom.computeBoundingBox()
  scene.add(new Mesh(geom,material))
 }
 const half=Math.max(.32,.07*Math.ceil(copies/4)*width/height)
 const v=half*height/width
 const camera=new OrthographicCamera(-half,half,v,-v,.01,5)
 camera.position.set(copies===1?.045:.25,.06*Math.ceil(copies/4)-.025,1)
 render.render(scene,camera)
 const first=performance.now()-start
 const pixels=canvas.width*canvas.height
 const image=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height)
 if(!image.data.some((x,i)=>i%4===3&&x))throw Error('Blank frame')
 const samples=[]
 for(let i=0;i<36;i++){
  await next()
  camera.rotation.z=i*.004
  const t=performance.now()
  render.render(scene,camera)
  samples.push(performance.now()-t)
 }
 samples.sort((a,b)=>a-b)
 const results={width,height,copies,triangles:bytes*copies/36,pixels,positions:bytes*copies,depthAndColor:pixels*8,
  loadMs:load.toFixed(1),firstMs:first.toFixed(1),p50:samples[17].toFixed(1),p95:samples[34].toFixed(1)}
 log(JSON.stringify(results))
 for(const m of scene.children)m.geometry.dispose()
 material.dispose()
 return bytes
}
async function run(){
 const file=await (await fetch('machined.glb')).arrayBuffer()
 const budget=1024*1024
 const bytes=await measure(390,844,file,1,budget)
 const n=Math.floor(budget/bytes)
 await measure(390,844,file,n,budget)
 if(!(await transfer(file.slice(0),n+1,budget)).rejected)throw Error('Budget bypass')
 log('Small profile rejects '+(n+1)+' copies over 1 MiB of positions')
 await measure(1440,1060,file,n,budget*4)
 log('Complete')
}
run().catch(e=>log('Failed '+e.message))
