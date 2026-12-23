import type { Part } from '../src/sdk/contracts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { principalInertia, assemblyMass, partsCSV, saveDimension, limitMargin, matchesDimension, revisionSummary,
  type MassStudy, type SavedDimension } from '../src/sdk/engineering'
import { validPlacement } from '../src/sdk/cad-reference'
import { dimensionBackup } from '../src/viewer/dimension-backup'
import { materials,saveMaterial } from '../src/viewer/material-library'

const signal=new AbortController().signal
const store=()=>{
  const map=new Map<string,string>()
  return {getItem:(key:string)=>map.get(key)??null,setItem:(key:string,v:string)=>{map.set(key,v)},
    removeItem:(key:string)=>{map.delete(key)},map}
}
const parts:Part[]=[{id:'1',name:'Pin',positions:new Float32Array(9),lift:0,shade:0}]
const gap=(mm:number)=>saveDimension(parts,{markers:[],mm,provenance:{source:'brep',accuracy:'kernel',kernel:'fixture',toleranceMetres:1e-6},
  witnesses:[{part:'1',pointM:[0,0,0]},{part:'1',pointM:[mm/1000,0,0]}]},
  {title:'Spacing',note:'Check assembly',nominalMM:10,toleranceMM:1})

test('placement accepts proper rotations but rejects reflection, scaling and shear',()=>{
  assert.equal(validPlacement({originM:[2,3,4],axes:[[0,1,0],[-1,0,0],[0,0,1]]}),true)
  assert.equal(validPlacement({originM:[0,0,0],axes:[[1,0,0],[0,1,0],[0,0,-1]]}),false)
  assert.equal(validPlacement({originM:[0,0,0],axes:[[2,0,0],[0,1,0],[0,0,1]]}),false)
  assert.equal(validPlacement({originM:[0,0,0],axes:[[1,0,0],[1,0,0],[0,0,1]]}),false)
})

test('principal moments reconstruct a rotated tensor and suppress nonunique axes',()=>{
  const t={xx:3,yy:3,zz:5,xy:1,xz:0,yz:0}
  const result=principalInertia(t)!
  assert.deepEqual(result.map(r=>Math.round(r.momentKgM2)),[2,4,5])
  for (const {momentKgM2:l,direction:d} of result) {
    const [x,y,z]=d!
    assert.ok(Math.hypot(3*x+y-l*x,x+3*y-l*y,5*z-l*z)<1e-10)
    assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-12)
  }
  assert.deepEqual(principalInertia({...t,xy:0})!.map(x=>!!x.direction),[false,false,true])
  assert.equal(principalInertia({...t,zz:99}),null)
  assert.equal(principalInertia(null),null)
})

test('non-diagonal inertia retains orthogonality and eigenvalue residual at several scales',()=>{
  for(const factor of [1e-20,1,1e22]) {
    const t={xx:3*factor,yy:4*factor,zz:5*factor,xy:.1*factor,xz:.3*factor,yz:-.15*factor}
    const result=principalInertia(t)!
    for(const [i,r] of result.entries()) {
      const [x,y,z]=r.direction!,l=r.momentKgM2/factor
      assert.ok(Math.hypot(3*x+.1*y+.3*z-l*x,.1*x+4*y-.15*z-l*y,.3*x-.15*y+5*z-l*z)<1e-10)
      for(const other of result.slice(0,i)) assert.ok(Math.abs(other.direction!.reduce((sum,n,k)=>sum+n*r.direction![k],0))<1e-12)
    }
  }
})

test('parts CSV keeps repeated occurrences separate, guards formulas and distinguishes missing values',()=>{
  const study:MassStudy={scope:'visible',omittedParts:1,occurrences:['A','B','C'].map(partId=>({
    partId,path:'=Pin',generation:1,shapeRevision:1,kernel:'fixture',source:'brep',surfaceAreaM2:1,
    solid:partId==='C'?null:{volumeM3:1,centerM:[0,0,0]}}))}
  const csv=partsCSV(assemblyMass(study,new Map([['A',{name:'Steel',densityKgM3:7800}]])))
  assert.match(csv,/"visible","A","'=Pin","Steel",7800,1,7800/)
  assert.match(csv,/Missing or invalid density/)
  assert.match(csv,/No verified solid/)
  assert.equal(csv.trim().split('\r\n').length,4)
})

test('material presets persist valid user inputs without silently overwriting a name',()=>{
  const local=store(),item={name:'Steel',densityKgM3:7800}
  saveMaterial(local,item)
  assert.deepEqual(materials(local),[item])
  assert.throws(()=>saveMaterial(local,{...item,name:' steel '}),/already/)
  assert.throws(()=>saveMaterial(local,{...item,densityKgM3:0}),/density/)
  assert.deepEqual(saveMaterial(local,item,true),[])
})

test('search combines occurrence, text and limit filters without changing the source',()=>{
  const names=new Map([['1','Guide pin']])
  const row=gap(11.5)
  assert.ok(matchesDimension(row,'guide PIN','Outside limit',names))
  assert.ok(matchesDimension(row,'assembly','',names))
  assert.ok(!matchesDimension(row,'spacing','Within limit',names))
  assert.ok(matchesDimension({...row,shown:false},'STEP','Hidden',names))
  assert.equal(row.shown,true)
})

test('signed margin separates solver proximity from limit status and uses the quantity unit',()=>{
  assert.deepEqual(limitMargin(gap(11.5)),{margin:-.5,deviation:1.5,unit:'mm',nearSolver:false})
  assert.equal(limitMargin(gap(9.0002))?.nearSolver,true)
  const area={feature:'area',areaMM2:15,nominalMM2:16,toleranceMM2:2} as SavedDimension
  assert.deepEqual(limitMargin(area),{margin:1,deviation:-1,unit:'mm²',nearSolver:false})
  assert.equal(limitMargin({angular:{},angleDegrees:10,nominalDeg:11,toleranceDeg:1} as SavedDimension)?.unit,'°')
})

test('revision summary counts unresolved, outside and changed without counting subthreshold rounding',()=>{
  const before=gap(10)
  const r=revisionSummary([{before,after:gap(10.0001)},{before,after:gap(8)},{before,reason:'Ambiguous'}])
  assert.deepEqual([r.changed,r.outside,r.unresolved,r.stats[1].delta],[1,1,1,-2])
})

test('recovery retains last nonempty list, rejects stale writes and checks geometry before restoring',async()=>{
  const local=store(),first=await dimensionBackup(local,parts,signal)
  assert.equal(first.exists(),false)
  const stale=await dimensionBackup(local,parts,signal)
  first.save([gap(11)])
  first.save([])
  assert.throws(()=>stale.save([gap(12)]),/changed/)
  const next=await dimensionBackup(local,parts,signal)
  assert.deepEqual(await next.read(),[gap(11)])
  const other=await dimensionBackup(local,[{...parts[0],name:'Other'}],signal)
  assert.equal(other.exists(),false)
  const [key,data]=[...local.map.entries()][0]
  local.setItem(key,JSON.stringify({...JSON.parse(data),geometry:'a'.repeat(64)}))
  const bad=await dimensionBackup(local,parts,signal)
  await assert.rejects(bad.read(),/Geometry changed/)
  bad.clear()
  assert.equal(local.map.size,0)
})
