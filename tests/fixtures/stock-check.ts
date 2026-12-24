import assert from 'node:assert/strict'
import type {CutPlan} from '../../src/sdk/panel-planner'
import type {Panel} from '../../src/sdk/panels'
type Region=[number,number,number,number,number]
const equal=(a:number,b:number)=>Math.abs(a-b)<1e-7
function pop(free:Region[],r:Region){
 const i=free.findIndex(q=>q.every((n,j)=>equal(n,r[j])))
 assert.ok(i>=0,'Missing blank '+r)
 free.splice(i,1)
}
// Independent replay uses endpoint intervals, not the planner's split routine.
export function verifyStock(result:CutPlan,parts:Panel[]){
 const {stock,cuts,operations,sheets,oversize,remnants,locked}=result
 const {widthMm:w,heightMm:h,kerfMm:k}=stock
 const free:Region[]=Array.from({length:sheets},(_,i)=>[i+1,0,0,w,h])
 let loss=0
 for(const op of operations){
  const {sheet,axis,atMm:t,parent:p}=op
  assert.equal(sheet,p.sheet)
  const endX=p.x+p.w,endY=p.y+p.h
  pop(free,[sheet,p.x,p.y,endX,endY])
  const vertical=axis==='X',end=vertical?endX:endY
  assert.ok(t>(vertical?p.x:p.y)&&t<=end+1e-7)
  assert.ok(equal(op.lengthMm,vertical?p.h:p.w))
  assert.ok(equal(op.lossMm,Math.min(k,end-t)))
  loss+=op.lossMm*op.lengthMm
  free.push([sheet,p.x,p.y,vertical?t:endX,vertical?endY:t])
  if(t+k<end-1e-7)free.push([sheet,vertical?t+k:p.x,vertical?p.y:t+k,endX,endY])
 }
 const pieces=new Map(parts.map(p=>[p.id,p]))
 for(const p of cuts){
  const source=pieces.get(p.id)!
  assert.ok(source&&(!locked||!p.turned))
  assert.deepEqual([source.widthMm,source.heightMm],p.turned?[p.heightMm,p.widthMm]:[p.widthMm,p.heightMm])
  pop(free,[p.sheet,p.x,p.y,p.x+p.widthMm,p.y+p.heightMm])
  pieces.delete(p.id)
 }
 for(const p of oversize){
  assert.ok(pieces.delete(p.id))
  assert.ok(p.widthMm>w||p.heightMm>h)
  assert.ok(locked||p.heightMm>w||p.widthMm>h)
 }
 for(const r of remnants){
  assert.ok(r.w>0&&r.h>0)
  pop(free,[r.sheet,r.x,r.y,r.x+r.w,r.y+r.h])
 }
 assert.equal(pieces.size,0)
 assert.equal(free.length,0)
 assert.ok(Math.abs(result.kerfMm2-loss)<1e-4)
 assert.ok(result.sheets<=result.baselineSheets)
 assert.ok(result.areaLowerBound<=result.sheets)
}
