import test from 'node:test'
import assert from 'node:assert/strict'
import { BRepSession, type BRepModel, type TessellatedPart, type AnalyticSurface } from '../src/sdk/kernel'
import { cadFeatureReading, cadPairReading } from '../src/sdk/cad-reading'
import { reviewCad } from '../src/sdk/cad-repair'
import { revisionCSV } from '../src/sdk/dimension-revision'
import { saveFeature, saveDimension, dimensionStatus, packDimensions, openDimensions, inspectDimensions } from '../src/sdk/annotations'
import { packProject, unpackProject, type ProjectState } from '../src/lib/project'

const signal=new AbortController().signal
const text={title:'Gap',note:'Measure after assembly',nominalMM:25,toleranceMM:.1}
const blob=(data:unknown)=>new Blob([JSON.stringify(data)])
function part(id:string,group:string,x:number,swap=false):TessellatedPart {
  const side=[x+1,0,0,x,1,0,x-1,0,1],end=[x+1,0,0,x,1,0,x-1,0,0]
  return {id:'step/'+id,name:'Pin',groups:[{name:group,id:'step/'+id+'/g'}],lift:0,shade:0,
    faceIds:swap?['end-new','side-new']:['side','end'],triangleFaces:new Uint32Array([0,1]),
    positions:new Float32Array(swap?[...end,...side]:[...side,...end])}
}
const cylinder=(x:number,r:number):AnalyticSurface=>({kind:'cylinder',direction:[0,0,1],radiusM:r,originM:[x,0,0]})
async function fixture(revised=false) {
  const left=part(revised?'11':'1','Left',0,revised)
  const right=part(revised?'12':'2','Right',revised?8:5,revised)
  const parts=revised?[right,left]:[left,right]
  const radius=revised?.007:.005,mm=revised?30:25
  const adapter:BRepModel={parts,shapeRevision:1,dispose(){},
    async properties(id,face){
      assert.equal(id,left.id)
      assert.equal(face,revised?'side-new':'side')
      return {solid:null,surfaceAreaM2:.001,faceAreaM2:revised?.0004:.0002,surface:cylinder(0,radius)}
    },
    async minimum(a,b){
      assert.equal(a.partId,left.id)
      assert.equal(b.partId,right.id)
      assert.equal(a.faceId,revised?'side-new':'side')
      assert.equal(b.faceId,a.faceId)
      return {status:'ok',metres:mm/1000,toleranceMetres:1e-9,witnesses:[[0,0,0],[mm/1000,0,0]],
        surfaces:[cylinder(0,radius),{kind:'cylinder',originM:[5,0,0],radiusM:radius,direction:revised?[0,1,0]:[0,0,1]}]}
    }}
  const model=new BRepSession({name:'verified',formats:['step'],async open(){return adapter}})
  const load=()=>model.open('step',new ArrayBuffer(1))
  await load()
  return {model,adapter,parts,left,right,load}
}
async function capture() {
  const {model,parts,left,right}=await fixture()
  const a=model.face(left.id,0)!,b=model.face(right.id,0)!
  const pair=await cadPairReading(model,a,b,signal)
  const single=await cadFeatureReading(model,a,[1,0,0],signal)
  const rows=[
    {...saveDimension(parts,pair,text),shown:false},
    saveDimension(parts,pair,{title:'Axis angle',note:'',nominalDeg:0,toleranceDeg:1},false,'angle'),
    saveFeature(parts,single,'area',{title:'Area',note:'',nominalMM2:200,toleranceMM2:5}),
    saveFeature(parts,single,'radius',text),saveFeature(parts,single,'diameter',text)]
  const data=await packDimensions(parts,rows,signal)
  return {data,parts,rows}
}

test('v6 retains names and bounds, never session handles or face numbers, and rejects invalid references',async()=>{
  const {data,parts,rows}=await capture()
  assert.equal(data.version,6)
  assert.doesNotMatch(JSON.stringify(data),/faceId|shapeRevision|generation/)
  assert.deepEqual(await openDimensions(parts,blob(data),signal),rows)
  await assert.rejects(openDimensions(parts,blob({...data,version:5}),signal),/reference/)
  await assert.rejects(openDimensions(parts,blob({...data,version:7}),signal),/KerfMesh/)
  for (const patch of [{bounds:[0,0,0,1001,1000,1000]},{faces:0},{path:[]},{support:'cone'}]) {
    const changed=structuredClone(data)
    Object.assign(changed.dimensions[0].cad![0],patch)
    await assert.rejects(openDimensions(parts,blob(changed),signal),/CAD reference/)
  }
})

test('renumbered occurrences and reordered faces yield five unchecked native proposals with fresh values',async()=>{
  const {data}=await capture()
  const {parts,model}=await fixture(true)
  const input=await inspectDimensions(parts,blob(data),signal)
  assert.equal(input.changed,true)
  const before=structuredClone(input.rows)
  const review=await reviewCad(model,input.rows.map(before=>({before})),signal)
  assert.deepEqual(input.rows,before)
  assert.ok(review.every(r=>!r.manual && r.after?.cad),JSON.stringify(review.map(r=>r.reason)))
  const [gap,angle,area,radius,diameter]=review.map(r=>r.after!)
  assert.equal(gap.distanceMM,30)
  assert.equal(gap.shown,false)
  assert.equal(gap.note,text.note)
  assert.equal(dimensionStatus(gap),'Outside limit')
  assert.deepEqual(gap.witnesses.map(w=>w.part),['step/11','step/12'])
  assert.equal(angle.angleDegrees,90)
  assert.equal(area.areaMM2,400)
  assert.equal(dimensionStatus(area),'Outside limit')
  assert.equal(radius.distanceMM,7)
  assert.equal(diameter.distanceMM,14)
  assert.equal(radius.provenance.toleranceMetres,null)
  const file=await packDimensions(parts,[gap,angle,area,radius,diameter],signal)
  assert.deepEqual(await openDimensions(parts,blob(file),signal),[gap,angle,area,radius,diameter])
})

test('duplicate paths, coincident bounds and incompatible supports never authorize guessed matches',async()=>{
  const {rows}=await capture()
  const {model,left,right,load,adapter}=await fixture(true)
  const run=async()=> (await reviewCad(model,[{before:rows[2]}],signal))[0]
  right.groups=left.groups
  await load()
  assert.match((await run()).reason!,/Ambiguous assembly/)
  right.groups=[{id:'right',name:'Right'}]
  const backup=left.positions
  left.positions=new Float32Array([...backup.slice(9),...backup.slice(9)])
  const duplicate={...left}
  const other=new BRepSession({name:'verified',formats:['step'],async open(){return {...adapter,parts:[duplicate,right]}}})
  await other.open('step',new ArrayBuffer(1))
  assert.match((await reviewCad(other,[{before:rows[2]}],signal))[0].reason!,/Ambiguous face/)
  left.positions=backup
  adapter.properties=async()=>({solid:null,surfaceAreaM2:1,faceAreaM2:.1,surface:null})
  assert.match((await run()).reason!,/surface type/)
  const controller=new AbortController()
  controller.abort()
  await assert.rejects(reviewCad(model,[{before:rows[2]}],controller.signal),{name:'AbortError'})
})

test('revision CSV includes selected and unresolved rows, numeric differences, units and escaped notes',async()=>{
  const {rows}=await capture()
  const {model}=await fixture(true)
  const review=await reviewCad(model,rows.map(before=>({before})),signal)
  review.push({before:{...rows[0],note:'=danger,"text"'},reason:'No match'})
  const csv=revisionCSV(review,[0])
  assert.match(csv,/25,30,5,25,0.1/)
  assert.match(csv,/"Selected","Proposed"/)
  assert.match(csv,/"Unchecked","Proposed"/)
  assert.match(csv,/"deg",0,90,90/)
  assert.match(csv,/"mm²",200,400,200/)
  assert.match(csv,/"Unavailable","Unresolved"/)
  assert.match(csv,/"No match","'=danger,""text"""/)
})

test('annotated project v4 carries links and visibility, rejects bad packets and changed geometry',async()=>{
  const {data,rows,parts}=await capture()
  const state:ProjectState={sourceName:'pins.step',scale:1,occurrenceIds:parts.map(p=>p.id),
    hidden:[parts[0].id],assignments:[],gravityMps2:[0,0,-9.8],annotations:data}
  const bytes=Uint8Array.of(1,2,3)
  const file=await packProject(state,bytes).arrayBuffer()
  assert.match(new TextDecoder().decode(file),/"version":4/)
  const unpacked=unpackProject(file)
  assert.deepEqual(unpacked.state.hidden,state.hidden)
  const embedded=blob(unpacked.state.annotations)
  assert.deepEqual(await openDimensions(parts,embedded,signal),rows)
  await assert.rejects(openDimensions((await fixture(true)).parts,embedded,signal),/Geometry changed/)
  assert.throws(()=>packProject({...state,annotations:{...data,dimensions:[]}},bytes),/project dimensions/)
  const old=unpackProject(await packProject({...state,annotations:undefined},bytes).arrayBuffer())
  assert.equal(old.state.annotations,undefined)
})

test('v7 resolves a rotated and translated occurrence, but rejects a changed native cutout',async()=>{
  const base=await fixture()
  const axes:[[number,number,number],[number,number,number],[number,number,number]]=[[1,0,0],[0,1,0],[0,0,1]]
  function placed(p:TessellatedPart,rotate:boolean,cut=false):TessellatedPart {
    const positions=p.positions.map((v,i)=>i%3===0?v+12:i%3===1?-p.positions[i+1]+4:p.positions[i-1]+2)
    return {...p,positions:rotate?positions:p.positions,
      placement:rotate?{axes:[[1,0,0],[0,0,1],[0,-1,0]],originM:[12,4,2]}:{axes,originM:[0,0,0]},
      boundaries:[cut?[1,4]:[4],[1]]}
  }
  const model=async(rotate:boolean,cut=false)=>{
    const session=new BRepSession({name:'verified',formats:['step'],async open(){
      return {...base.adapter,parts:base.parts.map(p=>placed(p,rotate,cut))}
    }})
    await session.open('step',new ArrayBuffer(1))
    return session
  }
  const source=await model(false)
  const r=await cadPairReading(source,source.face(base.left.id,0)!,source.face(base.right.id,0)!,signal)
  const before=saveDimension(source.parts,r,text)
  const packet=await packDimensions(source.parts,[before],signal)
  assert.equal(packet.version,7)
  assert.deepEqual(await openDimensions(source.parts,blob(packet),signal),[before])
  await assert.rejects(openDimensions(source.parts,blob({...packet,version:6}),signal),/local reference/)
  const [ok]=await reviewCad(await model(true),[{before}],signal)
  assert.equal(ok.after?.distanceMM,25,ok.reason)
  const [bad]=await reviewCad(await model(true,true),[{before}],signal)
  assert.equal(bad.after,undefined)
  assert.match(bad.reason!,/boundary changed/)
  packet.dimensions[0].cad![0].loops=[-1]
  await assert.rejects(openDimensions(source.parts,blob(packet),signal),/CAD reference/)
})
