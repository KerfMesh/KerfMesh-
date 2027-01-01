import test from 'node:test'
import assert from 'node:assert/strict'
import {openStudy,saveStudy} from '../src/sdk/studies'
import {quoteDefaults,networkDefaults,airDefaults,shopDefaults,spec} from '../src/addins/duct/model'
import {drawing,place,siteReport} from '../src/addins/duct/site-plan'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {atPressure,ratings,selectionDefaults} from '../src/addins/duct/selection'
import {roomMark,roomFromCeiling,type Hit} from '../src/sdk/tracking'

const example=()=>launchDuct('?site=blower')
test('Independent outdoor spans, per-model quotations and paise survive a v12 round trip',()=>{
 const d=example(),s=drawing(d)
 assert.equal(s.order?.count,5)
 assert.equal(s.order?.missing.length,3)
 assert.equal(s.order?.suggested?.name,ratings[0].name)
 const rates={fanChoice:ratings[0].name,fan10Low:8900,outdoorRate:125.50,standRate:1500}
 Object.assign(d.values,place(d,rates))
 const priced=drawing(d)
 assert.equal(priced.order!.missing.length,0)
 assert.equal(priced.order!.extra,11027.50)
 assert.equal(priced.total!,Number((s.total!+11027.5).toFixed(2)))
 assert.deepEqual(siteReport(d).rows.find(r=>r[0]==='Outdoor supports')?.slice(10,13),[5,125.5,627.5])
 assert.deepEqual(openStudy(spec,saveStudy(spec,d)),d)
 Object.assign(d.values,{fanChoice:ratings[1].name,outdoorSpacing:1})
 assert.equal(drawing(d).order!.count,6)
 assert.deepEqual(drawing(d).order!.missing,[ratings[1].name])
 d.values.blower='Off'
 assert.equal(drawing(d).order,undefined)
 const stripped=structuredClone(d)
 Object.assign(stripped.values,selectionDefaults)
 assert.equal(drawing(d).total,drawing(stripped).total)
})
test('Pressure comparison rounds up, flags poor or unknown duty and never extrapolates',()=>{
 const table=ratings[0].cfm
 assert.equal(atPressure(table,.01),table[1]*1.69901079552)
 assert.equal(atPressure(table,100),undefined)
 const d=example()
 Object.assign(d.values,{fanChoice:ratings[0].name,additionalPa:20})
 assert.equal(drawing(d).order!.meets,false)
 d.values.additionalPa=300
 assert.equal(drawing(d).order!.suggested,undefined)
 assert.equal(drawing(d).order!.meets,undefined)
 Object.assign(d.values,{fanChoice:'Supplier curve',fanPa:100,free:1500})
 assert.equal(drawing(d).order!.meets,false)
 Object.assign(d.values,{fanPa:1500,supplierPrice:5600})
 assert.equal(drawing(d).order!.meets,true)
 assert.equal(drawing(d).order!.extra,5600)
})
test('v7 retains the rooftop assembly and starts without price assumptions',()=>{
 const d=example(),old=JSON.parse(saveStudy(spec,d))
 old.version=7
 for(const key in {...quoteDefaults,...networkDefaults,...airDefaults,...shopDefaults})delete old.values[key]
 for(const key in selectionDefaults)delete old.values[key]
 assert.deepEqual(openStudy(spec,JSON.stringify(old)),d)
 delete old.values.roofLevel
 assert.throws(()=>openStudy(spec,JSON.stringify(old)))
})
const ceiling=(x:number,z:number):Hit=>({point:[x,2,z],up:1,normal:[0,-1,0]})
const floor:Hit={point:[.8,-1,2],up:1}
test('A rotated ceiling fixes plan position and the floor contributes only height',()=>{
 const marks=roomMark(roomMark(roomMark([],ceiling(2,1)),ceiling(2,7)),ceiling(-2,1))
 const room=roomFromCeiling(roomMark(marks,floor))
 assert.deepEqual(room.size,{width:6,depth:4,height:3})
 assert.deepEqual(room.anchors,[[2,-1,1],[2,-1,7],[-2,-1,1]])
 assert.equal(room.approximate,false)
 assert.deepEqual(roomFromCeiling(roomMark(marks,{point:[0,-1,4],up:1})),room)
 assert.throws(()=>roomMark(marks,ceiling(0,0),true))
 assert.throws(()=>roomFromCeiling(marks))
})
test('Forced nearby corners project to the front edge but reject invalid or reversed poses',()=>{
 const marks=roomMark(roomMark([],ceiling(0,0)),ceiling(6,0))
 const wall:Hit={point:[.45,1.9,4],up:0}
 assert.throws(()=>roomMark(marks,wall))
 assert.throws(()=>roomMark(marks,ceiling(.45,4)))
 const next=roomMark(marks,wall,true)
 assert.deepEqual(next[2].point,[0,2,4])
 assert.equal(roomFromCeiling(roomMark(next,floor)).approximate,true)
 assert.throws(()=>roomMark(marks,ceiling(0,-4),true))
 assert.throws(()=>roomMark(marks,ceiling(NaN,4),true))
 assert.throws(()=>roomMark(marks,floor,true))
 assert.throws(()=>roomMark(next,{point:[0,1,0],up:1}))
})
