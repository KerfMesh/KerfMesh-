import test from 'node:test'
import assert from 'node:assert/strict'
import { preview, type Pick } from '../src/sdk/geometry/features'
import { sample } from '../src/sdk/sample'
import { saveFeature, dimensionsCSV, dimensionStatus, packDimensions, openDimensions } from '../src/sdk/engineering'
import { formatArea } from '../src/viewer/dimensions'
import { annotationLayout, projectionPlan } from '../src/viewer/annotation-layout'
import type { Reading } from '../src/sdk/contracts'

const positions=new Float32Array([0,0,0, .125,0,0, .125,.125,0, 0,0,0, .125,.125,0, 0,.125,0])
const parts=[{id:'a',name:'Plate',positions,lift:0,shade:0}]
const text={title:'Plate check',note:''}
const signal=new AbortController().signal
function read(kind:Pick['kind'],cut=false):Reading {
  const {choices}=preview({kind,index:0,point:[.08,.001,0],positions},cut?{normal:[1,0,0],constant:-.0625}:undefined)
  return {markers:[],single:{part:'a',choices}}
}
const area=saveFeature(parts,read('face'),'area',{...text,nominalMM2:15625,toleranceMM2:1})
const edge=saveFeature(parts,read('edge'),'length',{...text,nominalMM:125,toleranceMM:.1})

test('a connected face excludes the internal seam, a section retains only the clipped area and edge',()=>{
  assert.equal(area.areaMM2,15625)
  assert.equal(formatArea(645.16,'in',3),'1.000 in²')
  assert.equal(edge.distanceMM,125)
  assert.equal(saveFeature(parts,read('midpoint'),'length',text).distanceMM,125)
  assert.equal(saveFeature(parts,read('edge',true),'length',text,true).distanceMM,62.5)
  assert.equal(saveFeature(parts,read('face',true),'area',text,true).areaMM2,7812.5)
  assert.equal(read('part').single!.choices.length,0)
  assert.equal(dimensionStatus(area),'Within limit')
  assert.equal(dimensionStatus({...area,nominalMM2:15624}),'At limit')
  assert.equal(dimensionStatus({...area,nominalMM2:15623}),'Outside limit')
  assert.throws(()=>saveFeature(parts,read('edge'),'area',text))
  assert.throws(()=>saveFeature(parts,read('face'),'area',{...text,nominalMM:2,toleranceMM:1}))
})

test('sample gear saves a fitted radius and diameter anchored on opposite sides of the center',async()=>{
  const gears=sample()
  const {choices,info}=preview({kind:'circle',point:[.082,-.011,0],index:0,positions:gears[0].positions})
  const reading={markers:[],single:{part:gears[0].id,choices}}
  const r=saveFeature(gears,reading,'radius',text)
  const d=saveFeature(gears,reading,'diameter',text)
  assert.ok(Math.abs(r.distanceMM-16)<.001)
  assert.equal(d.distanceMM,r.distanceMM*2)
  assert.deepEqual(r.witnesses[0].pointM,info.anchor)
  assert.deepEqual(d.witnesses[1],r.witnesses[1])
  assert.notDeepEqual(d.witnesses[0],r.witnesses[0])
  const pack=await packDimensions(gears,[r,d],signal)
  assert.deepEqual(await openDimensions(gears,new Blob([JSON.stringify(pack)]),signal),[r,d])
})

test('v3 validates single-part witnesses, measurement kinds and unit-specific fields before returning any rows',async()=>{
  const data=await packDimensions(parts,[edge,area],signal)
  assert.equal(data.version,3)
  const open=(value:unknown)=>openDimensions(parts,new Blob([JSON.stringify(value)]),signal)
  assert.deepEqual(await open(data),[edge,area])
  await assert.rejects(open({...data,version:2}))
  for (const patch of [{feature:'part'},{areaMM2:0},{areaMM2:-1},{areaMM2:undefined},{nominalDeg:1,toleranceDeg:1},
    {toleranceMM2:undefined},{witnesses:edge.witnesses,distanceMM:125},{angleDegrees:90}])
    await assert.rejects(open({...data,dimensions:[edge,{...area,...patch}]}))
})

test('area has one projected anchor and separate CSV columns without a zero length or second part',()=>{
  const plan=projectionPlan([area,edge])
  const labels=annotationLayout({width:650,height:600,tray:30},plan.points.map(([x,y])=>({x:x*3+.2,y:y+.4})),plan,String,['area','edge'])
  assert.equal(labels.length,2)
  assert.deepEqual(labels[0].a,labels[0].b)
  assert.notDeepEqual(labels[1].a,labels[1].b)
  const [header,first,last]=dimensionsCSV(parts,[area,edge]).trimEnd().split('\r\n').map(r=>r.split(','))
  assert.equal(first.length,header.length)
  assert.equal(first[header.indexOf('Distance mm')],'')
  assert.equal(first[header.indexOf('Part B ID')],'')
  assert.equal(first[header.indexOf('Area mm²')],'15625')
  assert.equal(first[header.indexOf('Deviation mm²')],'0')
  assert.equal(last[header.indexOf('Distance mm')],'125')
})
