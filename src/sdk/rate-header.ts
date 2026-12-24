export type RateHeader={source:string;supplier:string;adjusted:boolean;quote?:{number:string;revision:number;until:string}}
const label=(s:string)=>typeof s==='string'&&/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .,&()_+/-]{0,79}$/u.test(s)
export function validateHeader(h:RateHeader,date:string){
 if(!h||!label(h.supplier)||!label(h.source)||typeof h.adjusted!=='boolean')throw Error('Invalid supplier or source')
 if(h.quote!==undefined){
  checkQuote(h.quote,date)
 }
 if(!validDay(date))throw Error('Invalid effective date')
}
function checkQuote(q:RateHeader['quote'],date:string){
  if(!q||!label(q.number)||!Number.isSafeInteger(q.revision)||q.revision<1||!validDay(q.until)||q.until<date)
   throw Error('Invalid quotation reference, revision or expiry')
}
function validDay(date:string){
 return !(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||
  new Date(date).toISOString().slice(0,10)!==date)
}
