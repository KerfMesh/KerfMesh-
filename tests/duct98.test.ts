import test from 'node:test'
import assert from 'node:assert/strict'
import {estimate} from '../src/sdk/estimate'
import {spec,type V} from '../src/addins/duct/model'
import {job} from '../src/addins/duct/job'
function purchase(quantity:number,paise:number,pack?:number){
 return estimate([{part:'D',sku:'metal',unit:'m²',quantity}],
  {version:1,source:'test',date:'2026-12-25',currency:'INR',rates:{metal:{unit:'m²',waste:0,paise,pack}}},
  {labor:0,delivery:0,target:0,tax:0}).rows[0]
}
test('an exact square-millimetre boundary does not add a phantom purchase increment',()=>{
 const v={...spec.defaults,selection:'Pipe + sheet',sheetMetres:5.613,sheetTake:63,ductWidth:1462,
  mixShape:'Square sheet',seam:72,waste:22.8,rateBasis:'Per m²',areaRate:800} as V
 const sheet=job(v).rows[1]
 // 5550 mm x (4 x 1462 + 72) mm x 1.228 = 40,347,168 mm².
 assert.equal(sheet.bill,40.347168)
 assert.equal(sheet.cost,3227773)
 assert.equal(purchase(40.3471681,80000).bill,40.347169)
})
test('whole packs still round up, fractional prices round once and overflow is rejected',()=>{
 assert.equal(purchase(.1+.2,100,.1).bill,.3)
 assert.equal(purchase(.300001,100,.1).bill,.4)
 assert.equal(purchase(.000001,500000).cost,1)
 assert.equal(purchase(.000001,499999).cost,0)
 assert.equal(purchase(1.005,100).cost,101)
 assert.equal(purchase(.0000001,100).bill,.000001)
 assert.equal(purchase(1e5,1e10,99999.9).cost,1999998000000000)
 assert.throws(()=>purchase(1,1e10+1),/Invalid/)
 assert.throws(()=>estimate(Array.from({length:10},()=>({part:'D',sku:'metal',unit:'m²',quantity:100000})),
  {version:1,source:'test',date:'2026-12-25',currency:'INR',rates:{metal:{unit:'m²',waste:0,paise:1e10}}},
  {labor:0,delivery:0,target:0,tax:0}),/Amount out of range/)
})
