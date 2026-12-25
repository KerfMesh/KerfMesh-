import test from 'node:test'
import assert from 'node:assert/strict'
import {launchDuct,turns,shapes} from '../src/addins/duct/pipe-edit'
import {aimWall,angle,append,destination,editedSite,jointAngle,oppositeTail,previewTurn,stageTurn} from '../src/addins/duct/elbow'
import {drawing,place} from '../src/addins/duct/site-plan'
import {siteMesh} from '../src/addins/duct/site-mesh'
import {spec} from '../src/addins/duct/model'
import {saveStudy,studyAdapter,type StudyDoc} from '../src/sdk/studies'
import {DocumentService} from '../src/sdk/documents'
import {orbit} from '../src/sdk/spatial'

function plan(d:StudyDoc,way:string){
 const s=drawing(d)
 return editedSite(d,s,stageTurn(d,s,way))
}
function add(d:StudyDoc,way:string){
 Object.assign(d.values,place(d,append(plan(d,way))))
}
test('four headings times two turns agree with room labels, tap quadrants, icons and saved XYZ',()=>{
 for(const [heading,dx,dz] of [['Right',1,0],['Front',0,1],['Left',-1,0],['Back',0,-1]] as const){
  const d=launchDuct('?site=join')
  Object.assign(d.values,{way1:heading,nextWay:heading,startX:3-dx,wallGap:1875-dz*1000,span1:1})
  const s=drawing(d)
  assert.deepEqual(s.end,[3,2.725,2])
  for(const turn of [-1,1]){
   const x=-turn*dz,z=turn*dx
   const way=aimWall(x,z),choice=turns(s).find(t=>t.way===way)!
   assert.equal(choice.name,turn<0?'Left 90°':'Right 90°')
   assert.equal(destination(way),way+' wall')
   assert.equal((jointAngle(heading,way)+(turn<0?180:0))%360,angle(way))
   const branch=structuredClone(d)
   const trial=previewTurn(branch,plan(branch,way))!
   assert.equal(trial.problem,'')
   assert.deepEqual(trial.site!.end,[3+x,2.725,2+z])
   add(branch,way)
   assert.deepEqual(drawing(launchDuct('',saveStudy(spec,branch))),trial.site)
  }
 }
})
test('preview never changes the drawing or quote and expires on a new document snapshot',()=>{
 const d=launchDuct('?site=join'),s=drawing(d),file=saveStudy(spec,d)
 const draft=stageTurn(d,s,'Back')
 const candidate=editedSite(d,s,draft)
 const next=previewTurn(d,candidate)!.site!
 assert.equal(s.total,1650)
 assert.equal(next.bends,1)
 assert.equal(saveStudy(spec,d),file)
 assert.equal(editedSite(structuredClone(d),s,draft),s)
 assert.equal(previewTurn(d,plan(d,'Right')),undefined)
 assert.throws(()=>plan(d,'Left'),/itself/)
})
test('flip changes only the free elbow side, preserving the length, earlier run and quote through undo',()=>{
 const d=launchDuct('?site=join')
 add(d,'Back')
 const s=drawing(d),view=new DocumentService().register(studyAdapter(spec)).create(d).attach(true)
 const flip=oppositeTail(d,s)!
 assert.equal(flip.way,'Front')
 view.commit(0,[{changes:place(d,flip.changes)}])
 const result=drawing(view.snapshot().value)
 assert.equal(result.total,s.total)
 assert.equal(result.length,s.length)
 assert.deepEqual(result.parts[0],s.parts[0])
 assert.deepEqual(result.end,[2,2.725,3])
 view.step(1,-1)
 assert.deepEqual(view.snapshot().value,d)
 Object.assign(d.values,{column:'On',columnX:2,columnZ:2.7})
 assert.throws(()=>place(d,flip.changes),/Column/)
})
test('invalid previews report collisions, flips exclude vertical and straight sections and equipment',()=>{
 const d=launchDuct('?site=join')
 assert.equal(oppositeTail(d,drawing(d)),undefined)
 d.values.nextLength=3
 assert.match(previewTurn(d,plan(d,'Front'))!.problem,/room/)
 d.values.nextLength=1
 for(const way of ['Down','Up','Right']){
  const branch=structuredClone(d)
  add(branch,way)
  assert.equal(oppositeTail(branch,drawing(branch)),undefined)
 }
 add(d,'Front')
 d.values.station='Hood'
 assert.equal(oppositeTail(d,drawing(d)),undefined)
})
test('teal preview follows the exact placed mesh for all four profiles in 3D and camera',()=>{
 for(const shape of shapes)for(const way of ['Back','Front','Up','Down']){
  const d=launchDuct('?site=join')
  d.values.profile=shape.id
  const s=drawing(d),trial=previewTurn(d,plan(d,way))!.site!
  add(d,way)
  for(const frame of [true,false]){
   const proposed=siteMesh(s,frame,trial),final=siteMesh(drawing(d),frame)
   assert.equal(proposed.data.length,final.data.length)
   assert.ok(proposed.data.some((n,i)=>i%7===6&&n<0))
   assert.ok(proposed.data.every((n,i)=>i%7===6||n===final.data[i]))
   assert.deepEqual(proposed.anchors,final.anchors)
  }
 }
})
test('software rendering keeps preview visible in opposite rotations',t=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'window')
 Object.defineProperty(globalThis,'window',{configurable:true,value:{devicePixelRatio:1}})
 t.after(()=>{if(original)Object.defineProperty(globalThis,'window',original);else Reflect.deleteProperty(globalThis,'window')})
 let pixels=new Uint8ClampedArray()
 const ctx={createImageData:(w:number,h:number)=>({width:w,height:h,data:new Uint8ClampedArray(4*w*h)}),
  putImageData:(img:ImageData)=>{pixels=new Uint8ClampedArray(img.data)}}
 const canvas={clientWidth:360,clientHeight:320,getContext:(kind:string)=>kind==='2d'?ctx:null} as unknown as HTMLCanvasElement
 const d=launchDuct('?site=join'),s=drawing(d),trial=previewTurn(d,plan(d,'Back'))!.site!
 const m=siteMesh(s,true,trial),painter=orbit(canvas)
 for(const yaw of [.75,Math.PI+.75]){
  painter.render(m.data,m.center,m.radius,yaw,.6,1.5)
  assert.ok(pixels.some((n,i)=>i%4===0&&pixels[i+1]>n*2&&pixels[i+1]>60))
 }
 painter.dispose()
})
