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
 const edits=Object.fromEntries(rows.map(r=>['prices.'+r.sku,r.paise/100]))
 const next=structuredClone(d)
 change(next,edits)
 Object.assign(next,{date,pricing})
 validate(next)
 const changed=rows.map(r=>({...r,before:Math.round(d.prices[r.sku as SKU]*100)})).filter(r=>r.before!==r.paise)
 return {date,pricing,edits,changed,total:quote(next).total}
}
export type Review=ReturnType<typeof compareRates>
