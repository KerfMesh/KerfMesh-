import type {Unit} from './estimate'
import {validateHeader,type RateHeader} from './rate-header'
export type PriceRow={sku:string;unit:Unit;paise:number}
export type Sheet=RateHeader & {date:string;rows:PriceRow[]}
export function exportSheet(sheet:Sheet){
 validateHeader(sheet,sheet.date)
 const {source,supplier,adjusted,date,rows}=sheet
 return JSON.stringify({format:'KerfMesh rates',version:1,currency:'INR',source,supplier,adjusted,date,rows,...quoteOf(sheet)},null,2)
}
// A sheet is a complete price snapshot. Procurement and charges belong to the design.
export function readSheet(text:string,catalog:ReadonlyMap<string,Unit>):Sheet{
 if(text.length>64000)throw Error('Use a rate card smaller than 64 KB')
 const s=JSON.parse(text)
 if(s?.format!=='KerfMesh rates'||s.version!==1||s.currency!=='INR'||!Array.isArray(s.rows)||
  s.rows.length>catalog.size)throw Error('Expected a KerfMesh INR rate card v1')
 validateHeader(s,s.date)
 const remaining=new Map(catalog),rows:PriceRow[]=[]
 for(const row of s.rows){
  if(!row||!remaining.has(row.sku))throw Error('Unknown or duplicate material')
  const {sku,unit,paise}=row
  if(unit!==remaining.get(sku))throw Error('Wrong unit for '+sku)
  if(!Number.isSafeInteger(paise)||paise<0||paise>1e8)throw Error('Enter a price in whole paise for '+sku)
  rows.push({sku,unit,paise})
  remaining.delete(sku)
 }
 if(remaining.size)throw Error('Missing prices for '+[...remaining.keys()].join(', '))
 const {source,supplier,date,adjusted}=s
 return {source,supplier,date,adjusted,rows,...quoteOf(s)}
}

function quoteOf({quote}:RateHeader){
 if(!quote)return {}
 const {number,revision,until}=quote
 return {quote:{number,revision,until}}
}
