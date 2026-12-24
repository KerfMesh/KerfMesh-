import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {initial,encode,decode,drawing,properties} from '../src/addins/sketch/model'
import {drawingSVG,drawingDXF,sheet} from '../src/addins/sketch/sheet'
import {fixture,providers,spec} from '../src/addins/assembly/model'
import {openStudy} from '../src/sdk/studies'
import {exchangeCheck,translationGate} from '../src/sdk/exchange-check'
import {Catalog} from '../src/sdk/studio'

test('sheet dimensions, local plane, detail, tolerance, annotation and neutral layers survive editing',()=>{
 const d=initial('plate')
 drawing.apply(d,{type:'edit',changes:{cutPercent:25,formMm:.05,zoom:4,annotation:'A < B & C',dim1:250}})
 const copy=decode(encode(d))
 assert.equal(properties(copy).values.annotation,'A < B & C')
 const q=sheet(copy)
 assert.equal(q.cut,75);assert.equal(q.width,250)
 assert.deepEqual(q.spans,[[40,290]])
 const svg=drawingSVG(copy)
 assert.match(svg,/A &lt; B &amp; C/);assert.match(svg,/Line profile/);assert.match(svg,/Vertex 1.*4×/)
 const dxf=drawingDXF(copy)
 for(const layer of ['PROFILE','DETAIL','DIM','HATCH','SECTION','NOTES'])assert.ok(dxf.includes('8\r\n'+layer+'\r\n'))
 assert.match(dxf,/\$INSUNITS\r\n70\r\n4/);assert.ok(dxf.endsWith('0\r\nEOF\r\n'))
 assert.throws(()=>sheet({...copy,zoom:NaN}));assert.throws(()=>drawingDXF({...copy,annotation:'\nENDSEC'}))
})
test('section cut crosses disjoint intervals and turned annulus, older files remain editable',()=>{
 const d=initial()
 delete d.zoom;delete d.cutPercent;delete d.formMm;delete d.annotation
 assert.equal(sheet(decode(encode(d))).cut,110)
 assert.match(drawingSVG({...d,mode:'Revolve'}),/Overall 560 × 560/)
 d.profile.rules=[]
 d.profile.points=[[0,0],[.3,0],[.3,.2],[.2,.2],[.2,.04],[.1,.04],[.1,.2],[0,.2]].map(([x,y])=>({x,y}))
 assert.deepEqual(sheet(d).spans,[[0,100],[200,300]])
 d.profile.features[0].count=2
 assert.match(drawingSVG(d),/Overall 650 × 40/)
})
const native=openStudy(spec,readFileSync('examples/assembly-v1/fixture.kmassembly','utf8'))
const observed=JSON.parse(readFileSync('examples/assembly-v1/step-observed.json','utf8'))
const paths={rail:'fixture/rail',left:'fixture/rail/left',right:'fixture/rail/right'}
const aliases=new Map([[paths.left,'fixture/4/left'],[paths.right,'fixture/4/right']])
test('linked parts, rotated slide, independent family, clearance and collision, BOM and service',()=>{
 const r=fixture(native)
 assert.equal(r.bom[1].quantity,2);assert.equal(r.clearance[0].status,'contact')
 assert.ok(Math.abs(r.clearance[2].gapM-.2)<1e-10);assert.equal(r.service.resolved,true)
 const clash=fixture({id:'clash',values:spec.presets['Clash example']})
 assert.equal(clash.clearance[2].status,'interference')
 assert.ok(Math.abs(clash.clearance[2].overlapM-.04)<1e-10)
 assert.deepEqual(clash.service.blockers,['left','right'])
 const free=fixture({id:'other',values:{...spec.presets['Independent jaw'],part:'compact@1',width:70}})
 assert.equal(free.bom.length,3)
 assert.deepEqual(free.occurrences[2].sizeM,[.08,.06,.06])
 assert.deepEqual(free.occurrences[1].sizeM,[.07,.05,.05])
 assert.throws(()=>fixture({id:'bad',values:{...native.values,leftX:40}}))
 assert.throws(()=>fixture({id:'bad',values:{...native.values,part:'standard@2'}}))
})
test('catalog registration and release, each supplier resolves its own family',()=>{
 const catalog=new Catalog('hybrid',()=>true)
 const hits:string[]=[]
 const remove=providers((id,w)=>hits.push(id+':'+w)).map(p=>catalog.register(p))
 for(const {provider,item} of catalog.search('jaw'))provider.preview(item)
 assert.deepEqual(hits,['standard@1:100','compact@1:70'])
 remove.forEach(f=>f());assert.equal(catalog.search('').length,0)
})
test('native assembly compared with actual XDE observations, aliases explicit and placement drift rejected',()=>{
 const r=fixture(native)
 assert.equal(exchangeCheck(r,paths,observed).missing.length,2)
 const report=exchangeCheck(r,paths,observed,aliases)
 assert.deepEqual(report.extra,[]);assert.equal(report.geometryMatches,true)
 assert.equal(report.rows.filter(x=>x.renamed).length,2)
 assert.equal(report.rows[1].stepDefinition,report.rows[2].stepDefinition)
 assert.deepEqual(observed.missingInPartialCopy,['standard@1'])
 for(const index of [0,3]){
  const edit=structuredClone(observed);edit.occurrences[2].matrix[0][index]+=.005
  assert.equal(exchangeCheck(r,paths,edit,aliases).geometryMatches,false)
 }
 assert.throws(()=>exchangeCheck(r,paths,{...observed,units:['metre']},aliases))
 const missing=exchangeCheck(r,paths,{...observed,occurrences:observed.occurrences.slice(0,1)},aliases)
 assert.equal(missing.missing.length,2);assert.equal(missing.geometryMatches,false)
})
test('translation requires licensed adapter, matching one-use grant, exact file and active caller',async()=>{
 const f=new File(['sample'],'part.sldasm'),other=new File(['sample'],'part.sldasm')
 let calls=0
 const adapter={id:'local-test',licensedFor:(ext:string)=>ext==='sldasm',async convert(){calls++;return new File(['fixture'],'assembly.step')}}
 const permit={file:f,adapter:adapter.id,permitted:true,purpose:'STEP'} as const
 const convert=translationGate(adapter),signal=new AbortController().signal
 await assert.rejects(translationGate()(f,permit,signal))
 await assert.rejects(translationGate({...adapter,licensedFor:()=>false})(f,permit,signal))
 await assert.rejects(convert(f,undefined,signal));await assert.rejects(convert(other,permit,signal))
 await assert.rejects(convert(f,permit,AbortSignal.abort()))
 assert.equal(calls,0)
 assert.equal((await convert(f,permit,signal)).name,'assembly.step')
 await assert.rejects(convert(f,permit,signal));assert.equal(calls,1)
})
