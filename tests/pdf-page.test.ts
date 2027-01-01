import test from 'node:test'
import assert from 'node:assert/strict'
import {checkPDF,pageSize,pdfPage} from '../src/sdk/pdf-page'
import {samplePlan} from '../src/addins/duct/sample-plan'

test('page raster preserves orientation, limits long side and area, rejects oversize pages',()=>{
 for(const [w,h] of [[600,400],[400,600],[14400,14400],[14400,4500],[210,297]]){
  const {width,height}=pageSize(w,h)
  assert.ok(Math.max(width,height)<=2048&&width*height<=3000000)
  assert.ok(Math.abs(width/height-w/h)<.006)
 }
 for(const n of [0,1,NaN,Infinity,-10,14401])assert.throws(()=>pageSize(n,900))
})

test('PDF signature, size, page number, rotation and cancellation checked before the parser loads',async()=>{
 const ctl=new AbortController(),file=samplePlan()
 await checkPDF(file,ctl.signal)
 await assert.rejects(checkPDF(new Blob(['not pdf']),ctl.signal),/valid PDF/)
 await assert.rejects(checkPDF(new Blob([new Uint8Array(20971521)]),ctl.signal),/20 MiB/)
 for(const page of [0,1.5,101])await assert.rejects(pdfPage(file,page,0,ctl.signal),/page/)
 await assert.rejects(pdfPage(file,1,45,ctl.signal),/rotation/)
 const pending=pdfPage(file,1,0,ctl.signal)
 ctl.abort()
 await assert.rejects(pending,{name:'AbortError'})
 await assert.rejects(pdfPage(file,1,0,ctl.signal),{name:'AbortError'})
})
