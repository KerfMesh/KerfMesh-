import test from 'node:test'
import assert from 'node:assert/strict'
import type { Reading } from '../src/sdk/contracts'
import { meshProvenance, saveDimension, dimensionStatus, dimensionsCSV, packDimensions, openDimensions } from '../src/sdk/engineering'
import { savedBadges } from '../src/viewer/dimensions'
import { annotationLayout, projectionPlan } from "../src/viewer/annotation-layout"
import { evaluate } from "../src/sdk/geometry/features"

const parts=['a','b'].map((id,i)=>({id,name:i?'Roller, "B"':'=A1',positions:new Float32Array(9),lift:0,shade:0}))
const pair:Reading={markers:[],mm:4,method:'toA',extended:true,provenance:meshProvenance,
  witnesses:[{part:'a',pointM:[0,0,0]},{part:'b',pointM:[0,0,.004]}],
  triangle:{screen:{x:.5,y:.1},foot:0,base:[.003,0,0],offsetMM:3,diagonalMM:5,facet:true}}
const fields={title:'Height',note:'Check before assembly',nominalMM:4,toleranceMM:.01}
const row=saveDimension(parts,pair,fields)
const second=saveDimension(parts,{...pair,method:'minimum',triangle:undefined,extended:false,
  provenance:{source:'brep',accuracy:'kernel',kernel:'fixture',toleranceMetres:1e-10}},
  {title:'Width',note:''})
const signal=new AbortController().signal
const blob=(value:unknown)=>new Blob([JSON.stringify(value)])

test('save detaches world points and retains perpendicular, extension and triangle metadata',()=>{
  assert.notEqual(row.witnesses[0].pointM,pair.witnesses![0].pointM)
  assert.equal(row.method,'toA')
  assert.deepEqual([row.offsetMM,row.distanceMM,row.diagonalMM],[3,4,5])
  assert.ok(row.extended)
  assert.equal(row.provenance.toleranceMetres,null)
  assert.equal(JSON.stringify(row).includes('screen'),false)
  for (const patch of [{calculating:true},{mm:undefined},{error:'failure'},{unavailable:'no foot'},{witnesses:undefined}])
    assert.throws(()=>saveDimension(parts,{...pair,...patch},fields),/Finish/)
})

test('symmetric limits support both directions, zero and display boundary',()=>{
  assert.equal(dimensionStatus(row),'Within limit')
  assert.equal(dimensionStatus(second),'Unchecked')
  for (const n of [3,5]) assert.equal(dimensionStatus({...row,nominalMM:n}),'Outside limit')
  for (const n of [3.99,4.01]) assert.equal(dimensionStatus({...row,nominalMM:n}),'At limit')
  assert.equal(dimensionStatus({...row,toleranceMM:0}),'At limit')
  for (const patch of [{title:' '},{toleranceMM:-1},{nominalMM:Infinity},{toleranceMM:undefined}])
    assert.throws(()=>saveDimension(parts,pair,{...fields,...patch}))
})

test('local file preserves both sources, notes and visibility on matching geometry',async()=>{
  const items=[row,{...second,shown:false,note:'आकार'}]
  const file=blob(await packDimensions(parts,items,signal))
  assert.deepEqual(await openDimensions(structuredClone(parts),file,signal),items)
  const changed=structuredClone(parts)
  changed[1].positions[0]=.01
  await assert.rejects(openDimensions(changed,file,signal),/Geometry changed/)
  await assert.rejects(openDimensions(parts,file,AbortSignal.abort()),/aborted/)
})

test('rejects a bad second record, unknown IDs, changed numeric values and oversized input',async()=>{
  const data=await packDimensions(parts,[row,second],signal)
  for (const patch of [{distanceMM:3},{provenance:{}},{witnesses:[{part:'x',pointM:[0,0,0]},row.witnesses[1]]},
    {title:'x'.repeat(65)},{note:1},{method:'raw'},{nominalMM:null},{shown:0}])
    await assert.rejects(openDimensions(parts,blob({...data,dimensions:[row,{...second,...patch}]}),signal))
  await assert.rejects(openDimensions(parts,blob({...data,version:3}),signal),/KerfMesh/)
  await assert.rejects(openDimensions(parts,new Blob(['x'.repeat(1048577)]),signal),/1 MiB/)
  await assert.rejects(packDimensions(parts,Array(101).fill(row),signal),/100/)
})

test('combined CSV quotes notes, guards spreadsheet text and reports raw dimensions and kernel tolerance',()=>{
  const csv=dimensionsCSV(parts,[{...row,note:'  +2, "x"\nnext'},second])
  assert.ok(csv.includes('"\'=A1"'))
  assert.ok(csv.includes('"Roller, ""B"""'))
  assert.ok(csv.includes('"\'  +2, ""x""\nnext"'))
  assert.ok(csv.includes('4,4,0.01,0,"Within limit",3,5'))
  assert.ok(csv.includes('"brep","fixture",1e-10'))
  assert.ok(csv.includes('Distance mm'))
})

test('projected labels avoid each other and the measurement tray',()=>{
  const p={x:.5,y:.5},frame={width:600,height:600,tray:125}
  const labels=savedBadges(frame,[p,p,p,p],['1 · 4 mm','2 · 4 mm'])
  assert.equal(labels.length,2)
  assert.ok(Math.abs(labels[0].y-labels[1].y)>22)
  assert.deepEqual(savedBadges(frame,[p,p],[]),[])
  assert.deepEqual(savedBadges(frame,[{x:.5,y:.99},{x:.5,y:.99}],['x']),[])
})

const angleReading:Reading={...pair,angle:90,
  angleReference:{kind:'lines',directions:[[1,0,0],[0,1,0]]}}
const angular=saveDimension(parts,angleReading,{title:'Corner',note:'',nominalDeg:90,toleranceDeg:.2},false,'angle')

test('v2 retains world triangle and angles independently, v1 stays numeric',async()=>{
  const saved=await packDimensions(parts,[row,angular],signal)
  assert.equal(saved.version,2)
  assert.deepEqual(row.triangle,{base:[.003,0,0],foot:0,facet:true})
  assert.notEqual(row.triangle!.base,pair.triangle!.base)
  assert.equal(angular.triangle,undefined)
  assert.deepEqual(await openDimensions(parts,blob(saved),signal),[row,angular])
  const legacy={...saved,version:1,dimensions:[{...row,triangle:undefined}]}
  const [old]=await openDimensions(parts,blob(legacy),signal)
  assert.equal(old.triangle,undefined)
  assert.equal(old.diagonalMM,5)
  await assert.rejects(openDimensions(parts,blob({...saved,version:1}),signal),/legacy/)
})

test('invalid feet, inconsistent lengths, corrupted directions and mixed units reject the batch',async()=>{
  const data=await packDimensions(parts,[row,angular],signal)
  for (const bad of [
    {...row,triangle:{...row.triangle,foot:1}}, {...row,triangle:{...row.triangle,base:[1,2,3]}},
    {...row,offsetMM:7},{...row,nominalDeg:1,toleranceDeg:.1},
    {...angular,nominalMM:1,toleranceMM:0},{...angular,nominalDeg:91},
    {...angular,angular:{kind:'lines',directions:[[1,0,0],[0,2,0]]}},{...angular,angleDegrees:45},
  ]) await assert.rejects(openDimensions(parts,blob({...data,dimensions:[row,bad]}),signal))
  assert.throws(()=>saveDimension(parts,pair,fields,false,'angle'),/directional/)
})

test('directional mesh features retain normalized references, including reversed line-plane selections',()=>{
  const positions=new Float32Array([0,0,0,1,0,0,0,1,0])
  const face={kind:'face',index:0,point:[.2,.2,0],positions} as const
  const edge={kind:'edge' as const,index:0,point:[.5,0,0] as [number,number,number],
    positions:new Float32Array([0,0,0,1,0,1,0,1,0])}
  const result=evaluate({a:{...face,point:[.2,.2,0]},b:edge})
  assert.ok('angle' in result)
  assert.equal(result.angleReference?.kind,'line-plane')
  assert.ok(Math.abs(result.angle!-45)<1e-8)
  const saved=saveDimension(parts,{...pair,angle:result.angle,angleReference:result.angleReference},
    {title:'Slope',note:'',nominalDeg:46,toleranceDeg:.5},false,'angle')
  assert.equal(dimensionStatus(saved),'Outside limit')
  assert.equal(dimensionStatus({...saved,toleranceDeg:1}),'At limit')
  assert.equal(dimensionStatus(angular),'Within limit')
  const csv=dimensionsCSV(parts,[saved,angular])
  assert.ok(csv.includes('Nominal deg'))
  assert.ok(csv.includes('"Angle","lines",90,0.2,0'))
})

test('saved triangles reproject with two secondary values, hide edge-on squares and preserve foot B',()=>{
  const frame={width:800,height:800,tray:0}
  const plan=projectionPlan([row])
  assert.deepEqual(plan.points,[[0,0,0],[0,0,.004],[.003,0,0]])
  const project=(base:{x:number;y:number})=>annotationLayout(frame,[{x:.4,y:.6},{x:.4,y:.3},base],plan,String,['4'])[0].diagram!
  const t=project({x:.7,y:.6})
  assert.ok(t.square)
  assert.deepEqual(t.labels.map(b=>b.text),['3','5'])
  assert.equal(project({x:.4,y:.4}).square,'')
  const reverse=saveDimension(parts,{...pair,method:'toB',triangle:{...pair.triangle!,foot:1,base:[.003,0,.004]}},fields)
  assert.equal(reverse.triangle?.foot,1)
})

test('projected angle arc follows the camera and collapses safely when viewed edge on',()=>{
  const frame={width:600,height:600,tray:0}
  const plan=projectionPlan([angular])
  const arc=(edge:boolean)=>annotationLayout(frame,plan.points.map(([x,y])=>({x:.5+x,y:.5+(edge?0:y)})),plan,String,['90°'])[0].arc
  assert.match(arc(false),/^M/)
  assert.doesNotMatch(arc(false),/NaN|Infinity/)
  assert.equal(arc(true),'')
})
