import test from 'node:test'
import assert from 'node:assert/strict'
import {compareScans,type CaptureTrial,type Reference} from '../src/sdk/scan-accuracy'
import {ScanReadiness} from '../src/sdk/scan-readiness'
import type {Survey} from '../src/sdk/survey'
import {referenceRoom,trialFromScan} from '../src/addins/interior/check-scan'
import {encodeScan} from '../src/addins/interior/scan-file'
import {sample} from '../src/addins/interior/design'
import {draft} from './fixtures/scan74'

const ref:Reference={width:5,depth:4,height:2.8,source:'Tape',uncertaintyMm:3}
const read=(at:number,width=5):CaptureTrial=>({reading:{width,depth:4,height:2.8,at,source:'Depth scan'},swap:false})
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7)
function point(frames:number,width=5,depth=4):Survey{
 return {frames,walls:4,floor:true,ceiling:true,room:{width,depth,height:2.8,objects:[]}}
}
test('only three successive stable samples can be reviewed',()=>{
 const gate=new ScanReadiness()
 assert.equal(gate.accept(point(12)).room,undefined)
 assert.equal(gate.accept(point(18,4.97)).room,undefined)
 assert.ok(gate.accept(point(24,5.05)).room)
 assert.equal(gate.accept(point(30,5.2)).room,undefined)
 assert.equal(gate.accept(point(36,5.2)).room,undefined)
 assert.ok(gate.accept(point(42,5.18)).room)
})
test('a slow drift cannot bypass the total spread check',()=>{
 const gate=new ScanReadiness()
 for(let i=0;i<10;i++)assert.equal(gate.accept(point(12+6*i,4+i*.05)).room,undefined)
})
test('missing, stale, repeated and paused surveys restart evidence collection',()=>{
 const gate=new ScanReadiness()
 for(const stop of [()=>gate.reset(),()=>gate.accept(point(18)),()=>gate.accept({...point(24),room:undefined})]){
  gate.reset();gate.accept(point(12));gate.accept(point(18));stop()
  assert.equal(gate.accept(point(30)).room,undefined)
  assert.equal(gate.accept(point(36)).room,undefined)
  assert.ok(gate.accept(point(42)).room)
 }
})
test('measured dimensions retain signed bias, repeatability, change and independent uncertainty',()=>{
 const rows=[read(30,5.02),read(10,4.98),read(20,5)]
 const summary=compareScans(ref,rows)
 const width=summary.axes[0]
 near(width.biasMm,0);near(width.sdMm!,20);near(width.changeMm!,40)
 near(width.maxAbsoluteMm,20);near(width.meanAbsoluteMm,40/3);near(width.maxPercent,.4)
 near(width.errors[0].signedMm,-20)
 assert.equal(summary.reference.uncertaintyMm,3)
 assert.equal(summary.samples[0].at,10);assert.equal(rows[0].reading.at,30)
})
test('only an explicit swap reverses the floor axes, no precision estimate from a single file',()=>{
 const a=read(4,4);a.reading.depth=5
 const before=compareScans(ref,[a])
 assert.equal(before.axes[0].maxAbsoluteMm,1000)
 const result=compareScans(ref,[{...a,swap:true}])
 assert.ok(result.axes.every(p=>p.sdMm===null&&p.changeMm===null&&p.maxAbsoluteMm===0))
 assert.equal(a.reading.width,4)
})
test('duplicate scans, different methods and malformed comparisons rejected',()=>{
 const a=read(99),b=read(101)
 b.reading.source='Tracked AR'
 for(const rows of [[],[a,a],[a,b],Array(13).fill(a),[read(-1)],[read(1,Infinity)],[read(1,0)]])
  assert.throws(()=>compareScans(ref,rows))
 for(const patch of [{source:'Design'},{width:null},{uncertaintyMm:-4},{uncertaintyMm:0}]){
  assert.throws(()=>compareScans({...ref,...patch} as Reference,[a]))
 }
})
test('project references must be independent tape or laser readings with matching geometry',()=>{
 const d=sample()
 assert.equal(referenceRoom(d),undefined)
 d.room.source='Laser'
 assert.equal(referenceRoom(d)?.uncertaintyMm,null)
 d.room.uncertainty=4
 assert.equal(referenceRoom(d)?.uncertaintyMm,4)
 d.room.shape='L-shaped'
 assert.equal(referenceRoom(d),undefined)
 d.room=draft().room;d.room.source='Tape'
 assert.equal(referenceRoom(d),undefined)
})
test('comparison reports strip project, item, camera and file metadata',()=>{
 const d=sample(),layout=draft(),text=encodeScan(d,layout)
 const entry=trialFromScan(d,text)
 Object.assign(entry.reading,{name:'Private name',id:'privateId',frame:'privateFrame'})
 const report=JSON.stringify(compareScans({...ref,...{budget:100}},[entry]))
 assert.doesNotMatch(report,/private|budget|items|camera|prices|file|wallTone/i)
 const mixed=JSON.parse(text)
 mixed.room.observations.depth.source='Tracked AR'
 assert.throws(()=>trialFromScan(d,JSON.stringify(mixed)))
})
