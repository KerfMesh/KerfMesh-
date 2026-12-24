import assert from 'node:assert/strict'
import test from 'node:test'
import {analyzeMember,normalizeMaterial,type MemberInput} from '../src/sdk/member'
import {beamCase} from '../src/sdk/loads'
import {beamReport} from '../src/sdk/beam-report'
import {registry,openStudy,studyAdapter,saveStudy} from '../src/sdk/studies'
import {solve,spec} from '../src/addins/beam/model'
import {build,spec as cabinet} from '../src/addins/cabinet/model'

const input:MemberInput={id:'test',spanM:3,breadthM:.05,depthM:.1,uniformNpm:0,selfWeight:false,
 card:{name:'A',schema:1,revision:'2',source:'example',basis:'example',density:{value:800,unit:'kg/m³'},
  modulus:{value:12,unit:'GPa'}},points:[{atM:1.5,downN:200}],seatsM2:[.01,.005]}
const EI=12e9*.05*.1**3/12
const near=(a:number,b:number,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' vs '+b)
test('material conversion uses explicit units and snapshots original values',()=>{
 const card=structuredClone(input.card)
 card.modulus={value:1000000,unit:'psi'}
 card.density={value:40,unit:'lb/ft³'}
 const m=normalizeMaterial(card)
 near(m.modulusPa,6894757293.16836)
 near(m.densityKgM3,640.7385349584056)
 card.revision='3'
 assert.equal(m.card.revision,'2')
 assert.equal(m.verification,'Unverified')
 near(normalizeMaterial({...card,modulus:{value:12000,unit:'MPa'}}).modulusPa,12e9)
})
test('material cards reject absent or malformed properties and unknown units',()=>{
 for(const patch of [{schema:2},{name:'  '},{source:'\rA'},{basis:'verified'},{density:null},
  {revision:''},{modulus:{value:8,unit:'toString'}},{density:{value:'80',unit:'kg/m³'}},
  {modulus:{value:Infinity,unit:'GPa'}},{density:{value:-1,unit:'lb/ft³'}}])
  assert.throws(()=>normalizeMaterial({...input.card,...patch} as any))
})
test('centre point, reactions, mean pressures, peak stresses and location agree with hand values',()=>{
 const r=analyzeMember(input)
 near(r.bending.bendingNm,150);near(r.sag.downM,200*27/(48*EI))
 near(r.flexurePa,1800000);near(r.shearPa,30000);near(r.resultantM!,1.5)
 near(r.sag.xM,1.5);near(r.sag.slope,0)
 assert.deepEqual(r.bearingPa,[10000,20000]);near(r.massKg,12)
 assert.equal(r.selfNpm,0)
 assert.ok(r.diagnostics.gridErrorM<1e-6)
})
test('distributed load gives an interior maximum at vanishing shear',()=>{
 const r=analyzeMember({...input,points:[],uniformNpm:70})
 near(r.bending.bendingNm,70*9/8);near(r.bending.xM,1.5)
 near(r.bending.beforeN,0);near(r.sag.downM,5*70*81/(384*EI))
 near(r.sag.xM,1.5);near(r.rows[0].slope,70*27/(24*EI))
})
test('force jumps coincide and support loads bypass bending',()=>{
 const r=analyzeMember({...input,points:[{atM:0,downN:500},{atM:.7,downN:50},{atM:.7,downN:100},{atM:3,downN:40}]})
 near(r.bending.bendingNm,80.5);near(r.bending.xM,.7)
 near(r.bending.beforeN,115);near(r.bending.afterN,-35)
 near(r.shearN,115);near(r.reactionsN[0],615);near(r.reactionsN[1],75)
 assert.equal(r.rows.filter(p=>p.xM===.7).length,1)
})
test('zero loading has no resultant and no undefined diagram values',()=>{
 const r=analyzeMember({...input,points:[],seatsM2:undefined})
 assert.equal(r.resultantM,null);assert.equal(r.bearingPa,null)
 assert.ok(r.rows.every(p=>p.downM===0&&p.slope===0))
})
test('self-weight included exactly once and report retains provenance',()=>{
 const job={revision:32,member:{...input,selfWeight:true}}
 const r=beamReport(job)
 near(r.analysis!.forceN,200+12*9.80665)
 near(r.reactionsN[0],(200+12*9.80665)/2)
 assert.equal(r.analysis!.material.card.source,'example');assert.equal(r.revision,32)
})
test('off-grid sag extrema mirror with load and disagree with max moment location',()=>{
 const run=(x:number)=>analyzeMember({...input,uniformNpm:13,points:[{atM:x,downN:180}]})
 const a=run(.317),b=run(2.683)
 near(a.sag.xM+b.sag.xM,3);near(a.bending.xM,.317);near(b.bending.xM,2.683)
 near(a.sag.downM,b.sag.downM);near(a.sag.slope,0)
 near(a.reactionsN[0],b.reactionsN[1]);assert.ok(a.sag.xM>1)
 assert.ok(a.rows.every(p=>p.downM<=a.sag.downM+1e-12))
 near(a.resultantM!, (180*.317+13*3*1.5)/(180+39))
})
test('malformed geometry, loads, invalid supports and numeric overflow rejected',()=>{
 for(const bad of [{points:[{atM:3.01,downN:1}]},{depthM:0},{spanM:Infinity},{uniformNpm:-1},
  {points:Array(129).fill(input.points[0])},{points:[{atM:1,downN:-1}]},{selfWeight:'yes'},
  {seatsM2:[.05]},{seatsM2:[0,.1]},{seatsM2:[Number.MIN_VALUE,.01]},{depthM:1e200}])
  assert.throws(()=>analyzeMember({...input,...bad} as any))
})
test('published Itasca third-point example, exact geometry vs published rounded I',()=>{
 // Source and error criteria in src/addins/beam/SPEC.md.
 const r=solve({id:'reference',values:spec.presets['Third points']})
 near(r.bending.bendingNm,30000);near(r.sag.downM*1000,15.525)
 near(r.shearN,10000);near(r.reactionsN[0],10000);near(r.sag.xM,4.5)
 const rounded={...r.study,section:{...r.study.section,inertiaM4:8.33e-5}}
 const output=beamCase(rounded,1536)
 near(output.rows[1536].downM*1000,15.5312,.000005)
 near(output.rows[1024].bendingNm,30000)
 assert.ok(Math.abs(r.sag.downM*1000/15.5312-1)<.0005)
})
test('study fields, full preset reloading and validation',()=>{
 const d=openStudy(spec),adapter=studyAdapter(spec)
 const fields=registry(spec,d.id)
 assert.deepEqual(fields.map(f=>f.id).sort(),Object.keys(spec.defaults).sort())
 assert.ok(fields.every(f=>f.target===d.id))
 for(const changes of Object.values(spec.presets)){
  adapter.apply(d,{changes});adapter.validate(d)
  const copy=openStudy(spec,saveStudy(spec,d))
  assert.deepEqual(spec.calculate(copy),spec.calculate(d))
 }
 for(const changes of [{source:''},{issue:'x'.repeat(161)},{source:2},{name:'bad\nname'},{posA:2000,loadA:1}]){
  const doc=structuredClone(d);adapter.apply(doc,{changes} as any);assert.throws(()=>adapter.validate(doc))
 }
})
test('cabinet dimensions, shelf case and beam report agree',()=>{
 const d=openStudy(cabinet)
 const r=build(d),m=r.shelf!.analysis!
 near(m.input.spanM,(r.panels.bay-2)/1000)
 near(m.input.breadthM,(r.panels.insideD-10)/1000)
 near(m.forceN,(Number(d.values.load)+m.massKg)*9.80665)
 assert.equal(m.material.verification,'Unverified')
})
