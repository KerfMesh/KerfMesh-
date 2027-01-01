import assert from 'node:assert/strict'
import test from 'node:test'
import {saveStudy} from '../src/sdk/studies'
import {spec} from '../src/addins/duct/model'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {drawing,place} from '../src/addins/duct/site-plan'
import {analyzeAir} from '../src/addins/duct/air-network'
import {balanceAir} from '../src/addins/duct/air-balance'
import {velocitySections} from '../src/addins/duct/air-velocity'
import {balanceCSV,beforeBalance} from '../src/addins/duct/balance-review'
import {screenFans,blowerCSV} from '../src/addins/duct/fan-review'
import {quote} from '../src/addins/duct/quote'

const demo=()=>launchDuct('?site=balance')
test('roof example redistributes the same total and resolves each section without editing the job',()=>{
 const d=demo(),copy=structuredClone(d),site=drawing(d),a=analyzeAir(site)
 const b=balanceAir(site,a),open=beforeBalance(site,b)!
 assert.equal(site.fan?.cut.surface,'Roof')
 assert.equal(a.totalFlow,1500)
 assert.ok(Math.abs(open.analysis.totalFlow-a.totalFlow)<1e-9)
 assert.ok(open.analysis.paths.every(p=>Math.abs(p.totalPa-open.analysis.paths[0].totalPa)<1e-8))
 const rows=velocitySections(open.site,open.analysis)
 assert.equal(rows.find(r=>r.id==='B2')!.flow.toFixed(2),'264.52')
 assert.equal(rows.find(r=>r.label==='S1 after B1')!.flow.toFixed(2),'1008.73')
 assert.equal(velocitySections(site,a).find(r=>r.id==='B2')!.flow,350)
 assert.equal(b.dutyPa?.toFixed(2),'139.10')
 assert.deepEqual(d,copy)
 const csv=balanceCSV(site,a,b)
 assert.match(csv,/"B2",264.518724,350,139.09661,0,0,139.09661,"Yes"/)
 assert.doesNotMatch(csv,/INR|price|margin|₹/i)
})

test('selecting a matched fan reuses private supplier prices and the saved model on a mixed route',()=>{
 const d=demo()
 Object.assign(d.values,{teeRate:200,wyeRate:300,reducerRate:500,fan10High:8787.25,standRate:300,outdoorRate:55})
 const s=drawing(d),r=screenFans(s,analyzeAir(s))
 assert.equal(r.suggested?.name,'STXD 10 · 1600 rpm')
 assert.equal(r.suggested?.operating?.flow.toFixed(2),'1604.16')
 assert.equal(r.suggested?.operating?.shaftW.toFixed(2),'164.05')
 Object.assign(d.values,place(d,{fanChoice:r.suggested!.name}))
 const restored=launchDuct('?site=air',saveStudy(spec,d)),site=drawing(restored)
 assert.deepEqual(restored,d)
 assert.equal(site.total,s.total!+8787.25)
 assert.ok(quote(site.v,site).customer!.items.some(i=>i.name===r.suggested!.name))
 const csv=blowerCSV(site,analyzeAir(site))
 assert.match(csv,/"STXD 10 · 1600 rpm","match","Yes","Yes",1500,139.09661/)
 assert.doesNotMatch(csv,/8787|price|INR|₹/i)
 // Changing the connection must invalidate the previous intersection.
 d.values.blower='Off'
 const room=drawing(d),next=screenFans(room,analyzeAir(room))
 assert.equal(next.pa?.toFixed(2),'98.37')
 assert.equal(next.suggested?.operating?.flow.toFixed(2),'1738.30')
 assert.equal(room.order,undefined)
 assert.match(blowerCSV(room,analyzeAir(room)),/Connection excluded/)
})

test('incomplete pressure withholds both exports while complete but excessive duty returns no match',()=>{
 const d=demo()
 d.values.teeK=-1
 const s=drawing(d),a=analyzeAir(s),b=balanceAir(s,a)
 assert.ok(velocitySections(s,a).length)
 assert.equal(beforeBalance(s,b),undefined)
 assert.match(screenFans(s,a).issue!,/T junction/)
 assert.throws(()=>balanceCSV(s,a,b),/Complete/)
 assert.throws(()=>blowerCSV(s,a),/Complete/)
 Object.assign(d.values,{teeK:.6,additionalPa:800})
 const high=drawing(d),result=screenFans(high,analyzeAir(high))
 assert.equal(result.suggested,undefined)
 assert.equal(result.rows.length,3)
 assert.ok(result.rows.every(r=>r.status==='outside'))
})
