import {readSheet,exportSheet} from '../../sdk/rate-sheet'
import {rates,unit,quote,change,validate,type SKU,type Design} from './design'
const catalog=new Map(Object.keys(rates).map(sku=>[sku,unit(sku)]))
export function rateFile(d:Design){
 return exportSheet({...d.pricing,date:d.date,rows:[...catalog].map(([sku,unit])=>({
  sku,unit,paise:Math.round(d.prices[sku as SKU]*100)
 }))})
}
export function compareRates(d:Design,text:string){
 const {rows,date,...pricing}=readSheet(text,catalog)
 const old=d.pricing.quote,nextQuote=pricing.quote
 if(sameDocument(d.pricing,pricing)&&old&&nextQuote){
  if(nextQuote.revision<old.revision)throw Error('This supplier quotation is older than the current revision.')
  const same=rows.every(row=>Math.round(d.prices[row.sku as SKU]*100)===row.paise)
  if(nextQuote.revision===old.revision&&!d.pricing.adjusted&&(!same||date!==d.date||old.until!==nextQuote.until))
   throw Error('Conflicting prices or dates under the same quotation revision.')
 }
 const edits=Object.fromEntries(rows.map(r=>['prices.'+r.sku,r.paise/100]))
 const next=structuredClone(d)
 change(next,edits)
 Object.assign(next,{date,pricing})
 validate(next)
 const changed=rows.map(r=>({...r,before:Math.round(d.prices[r.sku as SKU]*100)})).filter(r=>r.before!==r.paise)
 return {date,pricing,edits,changed,total:quote(next).total}
}
export type Review=ReturnType<typeof compareRates>

export function shortlist(d:Design,cards:string[]){
 if(!cards.length||cards.length>5)throw Error('Select one to five rate cards.')
 const base=quote(d).total
 return cards.map(text=>{
  const row=compareRates(d,text)
  return {...row,difference:base===null||row.total===null?null:row.total-base}
 }).sort((a,b)=>(a.total??Infinity)-(b.total??Infinity))
}

function sameDocument(a:Design['pricing'],b:Design['pricing']){
 return a.supplier===b.supplier&&a.quote?.number===b.quote?.number
}
