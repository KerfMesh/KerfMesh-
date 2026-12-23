import test from 'node:test'
import assert from 'node:assert/strict'
import type { Reading } from '../src/sdk/contracts'
import { meshProvenance, saveDimension, dimensionStatus, dimensionsCSV, packDimensions, openDimensions } from '../src/sdk/engineering'
import { savedBadges } from '../src/viewer/dimensions'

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
  await assert.rejects(openDimensions(parts,blob({...data,version:2}),signal),/KerfMesh/)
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
