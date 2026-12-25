import test from 'node:test'
import assert from 'node:assert/strict'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {drawing,place} from '../src/addins/duct/site-plan'
import {editedSite,stageTurn,append,previewTurn} from '../src/addins/duct/elbow'
import {routes,planLayout,layout,hitGuide,type Layout} from '../src/addins/duct/guides'
import {orbit} from '../src/sdk/spatial'
import {siteMesh} from '../src/addins/duct/site-mesh'

function verifyTags(view:Layout){
 for(const {way,tag} of view.marks){
  assert.equal(hitGuide(view,tag.x,tag.y),way)
  assert.equal(hitGuide(view,tag.x+16,tag.y-10),way)
 }
 assert.equal(hitGuide(view,view.start.x,view.start.y),undefined)
}
test('three plan paths per heading follow pipe travel and can be tapped on dots or labels',()=>{
 for(const [heading,dx,dz] of [['Right',1,0],['Front',0,1],['Left',-1,0],['Back',0,-1]] as const){
  const doc=launchDuct('?site=join')
  Object.assign(doc.values,{way1:heading,nextWay:heading,startX:3-dx,wallGap:1875-dz*1000,span1:1})
  const copy=structuredClone(doc),s=drawing(doc),paths=routes(doc,s,false)!
  assert.deepEqual(paths.paths.map(p=>p.label),['Straight','Left','Right'])
  assert.deepEqual(paths.paths.map(p=>p.end),[[3+dx,2.725,2+dz],[3+dz,2.725,2-dx],[3-dz,2.725,2+dx]])
  assert.ok(paths.paths.every(p=>!p.blocked&&!p.selected))
  const view=planLayout(paths,95,570,380,320,230)!
  verifyTags(view)
  for(const {tip,way} of view.marks){
   assert.equal(hitGuide(view,(view.start.x+tip.x)/2,(view.start.y+tip.y)/2),way)
   const next=editedSite(doc,s,stageTurn(doc,s,way))
   assert.deepEqual(previewTurn(doc,next,true)!.site!.end,paths.paths.find(p=>p.way===way)!.end)
  }
  assert.deepEqual(doc,copy)
 }
})
test('blocked routes match placement checks and changed lengths refresh the options',()=>{
 const doc=launchDuct('?site=join')
 Object.assign(doc.values,{column:'On',columnX:2.85,columnZ:2})
 const s=drawing(doc),paths=routes(doc,s,false)!
 assert.deepEqual(paths.paths.filter(p=>p.blocked).map(p=>p.way),['Right'])
 assert.throws(()=>place(doc,append(s)),/Column/)
 const draft=stageTurn(doc,s,'Back')
 draft.changes.nextLength=.35
 const trial=editedSite(doc,s,draft)
 const straight=editedSite(doc,trial,stageTurn(doc,trial,'Right'))
 assert.equal(straight.v.nextLength,.35)
 const revised=routes(doc,straight,true)!
 assert.deepEqual(revised.paths.filter(p=>p.selected).map(p=>p.label),['Straight'])
 assert.ok(revised.paths.every(p=>!p.blocked))
 assert.equal(place(doc,append(straight)).span2,.35)
 assert.equal(s.v.nextLength,1)
})
test('hide routes before starting, after a hood, at capacity and when the endpoint leaves the view',()=>{
 const doc=launchDuct('?site=join'),s=drawing(doc)
 assert.equal(routes(doc,drawing(launchDuct('?site=start')),false),undefined)
 for(const v of [{station:'Hood'},{legCount:24}])assert.equal(routes(doc,{...s,v:{...s.v,...v}},false),undefined)
 assert.equal(layout(routes(doc,s,false),()=>[-.2,0],400,300),undefined)
 assert.equal(layout(routes(doc,s,false),()=>undefined,400,300),undefined)
})
test('3D paths project with the orbit camera through rotation, zoom, pan and resize',t=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'window')
 Object.defineProperty(globalThis,'window',{configurable:true,value:{devicePixelRatio:2}})
 t.after(()=>{if(original)Object.defineProperty(globalThis,'window',original);else Reflect.deleteProperty(globalThis,'window')})
 const ctx={createImageData:()=>({}),putImageData:()=>{}}
 const canvas={clientWidth:290,clientHeight:280,getContext:(k:string)=>k==='2d'?ctx:null}
 const painter=orbit(canvas as unknown as HTMLCanvasElement)
 const doc=launchDuct('?site=join'),s=drawing(doc),m=siteMesh(s),paths=routes(doc,s,false)!
 for(const [yaw,pitch,zoom,x,y,w] of [[.46,.47,1,0,0,290],[3.6,.47,1.2,.06,.1,320],[1.57,1.53,1.6,0,0,480],[0,.01,1,0,0,310]]){
  canvas.clientWidth=w
  painter.render(new Float32Array(),m.center,m.radius,yaw,pitch,zoom,x,y)
  const view=layout(paths,painter.project,w,canvas.clientHeight)!
  assert.equal(view.marks.length,3)
  verifyTags(view)
  for(const mark of view.marks){
   const point=painter.project(paths.paths.find(p=>p.way===mark.way)!.end)!
   assert.ok(Math.abs(mark.tip.x-point[0]*w)<1e-6)
   assert.ok(Math.abs(mark.tip.y-point[1]*canvas.clientHeight)<1e-6)
  }
 }
 painter.dispose()
})
test('a new elbow rotates the choices and marks the wall limit without removing the two side taps',()=>{
 const doc=launchDuct('?site=join'),s=drawing(doc)
 Object.assign(doc.values,place(doc,append(editedSite(doc,s,stageTurn(doc,s,'Back')))))
 const paths=routes(doc,drawing(doc),false)!
 assert.deepEqual(paths.paths.map(p=>[p.label,p.way,p.blocked]),[
  ['Straight','Back',true],['Left','Left',false],['Right','Right',false]
 ])
 for(const width of [260,320,390,768]){
  verifyTags(planLayout(paths,95,570,380,width,Math.min(270,width*456/646))!)
 }
})
test('a vertical end shows eligible walls and respects the rectangular section orientation',()=>{
 for(const profile of ['Rectangular sheet','Round pipe']){
  const doc=launchDuct('?site=join')
  Object.assign(doc.values,place(doc,{profile,legCount:2,way2:'Down',span2:.3,nextWay:'Down'}))
  const paths=routes(doc,drawing(doc),false)!
  assert.deepEqual(paths.paths.map(p=>p.way),profile==='Round pipe'?['Right','Front','Left','Back']:['Right','Left'])
  verifyTags(planLayout(paths,95,570,380,320,230)!)
 }
})
