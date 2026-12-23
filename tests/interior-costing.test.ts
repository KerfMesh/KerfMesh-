import test from 'node:test'
import assert from 'node:assert/strict'
import {estimate} from '../src/sdk/estimate'
import {Journal} from '../src/sdk/space'
import {sample,quote,validate,change,decode,takeoff} from '../src/addins/interior/design'
import {csv} from '../src/addins/interior/quote'
import {compareRates,rateFile} from '../src/addins/interior/pricing'

test('installation, discount, reserve, tax in that order with half-up rounding on each line',()=>{
 const prices={version:1 as const,currency:'INR' as const,date:'2026-12-23',source:'Fixture',rates:{}}
 const charges={installation:105,labor:200,delivery:100,discount:10,contingency:5,tax:12.5,target:500}
 const q=estimate([],prices,charges)
 assert.deepEqual([q.gross,q.reduction,q.reserve,q.base,q.tax,q.total,q.variance],[405,41,18,382,48,430,70])
 for(const key of ['discount','contingency','tax'])for(const invalid of [-1,101,.001,NaN]){
  assert.throws(()=>estimate([],prices,{...charges,[key]:invalid}))
 }
 assert.throws(()=>estimate([],prices,{...charges,installation:.5}))
 assert.equal(estimate([],prices,{...charges,discount:100}).total,0)
})
test('rate card comparison is read-only, provenance and totals survive undo and offline reopening',()=>{
 const original=sample(),j=new Journal(original,validate)
 const price=quote(original).total!
 const sheet=JSON.parse(rateFile(original))
 Object.assign(sheet,{source:'Fixture 42',supplier:'Local, Pune',date:'2026-11-02'})
 sheet.rows.find((r:{sku:string})=>r.sku==='Hinge').paise=8333
 const before=structuredClone(original)
 const review=compareRates(original,JSON.stringify(sheet))
 assert.deepEqual(original,before)
 assert.equal(review.changed.length,1)
 assert.equal(review.changed[0].before,10000)
 assert.ok(review.total!<price)
 j.change(d=>{change(d,review.edits);Object.assign(d,{date:review.date,pricing:review.pricing})})
 assert.equal(quote(j.value).total,review.total)
 assert.equal(j.value.pricing.adjusted,false)
 const saved=decode(JSON.stringify(j.value))
 assert.equal(rateFile(saved),rateFile(j.value))
 assert.match(csv(saved),/Supplier,"Local, Pune",As supplied/)
 assert.ok(csv(saved).includes('Total,'+review.total!/100))
 j.change(d=>change(d,{'prices.Hinge':120,installation:510,discount:10.25,contingency:5}))
 assert.equal(j.value.pricing.adjusted,true)
 assert.match(csv(j.value),/Locally edited/)
 j.move(-1);assert.equal(j.value.pricing.adjusted,false)
 j.move(-1);assert.equal(quote(j.value).total,price)
 j.move(1);assert.equal(quote(j.value).total,review.total)
})
test('invalid cards and missing prices report a problem without changing the design',()=>{
 const d=sample(),file=rateFile(d),card=JSON.parse(file),first=card.rows[0]
 const reject=(overrides:object)=>assert.throws(()=>compareRates(d,JSON.stringify({...card,...overrides})))
 for(const invalid of [{currency:'USD'},{supplier:'=1+2'},{date:'2026-02-29'},{source:''},{version:9},{rows:[first,first]}])reject(invalid)
 for(const invalid of [{paise:-5},{paise:.7},{paise:null},{unit:'each'},{sku:'__proto__'}]){
  reject({rows:[{...first,...invalid},...card.rows.slice(1)]})
 }
 assert.throws(()=>compareRates(d,JSON.stringify({...card,rows:card.rows.slice(1)})),/Missing prices for Ply/)
 assert.throws(()=>compareRates(d,' '.repeat(64001)))
 assert.equal(rateFile(d),file)
})
test('older rooms keep totals and per-component quantities roll up without existing purchases',()=>{
 const d=sample(),old=JSON.parse(JSON.stringify(d))
 for(const k of ['pricing','installation','discount','contingency'])delete old[k]
 assert.equal(quote(decode(JSON.stringify(old))).total,quote(d).total)
 d.parts[0].existing=true
 const lines=takeoff(d)
 assert.ok(lines.every(l=>l.part!==d.parts[0].id))
 for(const row of quote(d).rows){
  assert.equal(lines.filter(l=>l.sku===row.sku).reduce((n,l)=>n+l.quantity,0),row.net)
 }
 assert.throws(()=>decode(JSON.stringify({...d,pricing:{...d.pricing,supplier:'=cmd'}})))
})
