import test from 'node:test'
import assert from 'node:assert/strict'
import {advance,increments,units} from '../src/sdk/ui/quantity-math'
import {displayFlow,toMetric} from '../src/addins/duct/run-base'

test('length conversion applies an actual value, never a label swap',()=>{
 const lengths=units('mm')
 assert.equal(lengths.read(1,'m'),1000)
 assert.equal(lengths.read(10,'cm'),100)
 assert.equal(lengths.read(12,'in'),304.8)
 assert.equal(lengths.read(1,'ft'),304.8)
 assert.equal(units('m').display(.3048,'ft'),1)
 assert.deepEqual(units('₹/m²').choices,['₹/m²'])
 assert.deepEqual(units('').choices,[''])
})

test('alternate air units agree with the planner and preserve the source scale',()=>{
 const flow=units('m³/h')
 assert.equal(flow.read(500,'L/s'),1800)
 assert.ok(Math.abs(flow.read(500,'CFM')-toMetric(500,'CFM'))<1e-9)
 assert.ok(Math.abs(units('CFM').read(1800,'m³/h')-displayFlow(1800,'CFM'))<1e-9)
 assert.equal(units('Pa').read(.12,'kPa'),120)
 assert.equal(units('m/s').read(60,'ft/min'),.3048)
})

test('whole and fine steps carry across zero, clamp to bounds and avoid floating drift',()=>{
 assert.deepEqual(increments(0),[1,10,100,1000])
 assert.deepEqual(increments(2).slice(-2),[.1,.01])
 assert.equal(increments(3).at(-1),.001)
 assert.equal(advance(25.075,-10,0,100),15.075)
 assert.equal(advance(.9,.1,0,100),1)
 assert.equal(advance(0,-.01,-1,1),-.01)
 assert.equal(advance(99,10,0,100),100)
 assert.equal(advance(.31,-.1,.3,3),.3)
 assert.equal(advance(NaN,1,80,800),80)
 let value=.7
 for(let i=0;i<100;i++)value=advance(value,.001,0,2)
 assert.equal(value,.8)
})
