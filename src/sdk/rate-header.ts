export type RateHeader={source:string;supplier:string;adjusted:boolean}
export function validateHeader(h:RateHeader,date:string){
 const label=(s:string)=>typeof s==='string'&&/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .,&()_+/-]{0,79}$/u.test(s)
 if(!h||!label(h.supplier)||!label(h.source)||typeof h.adjusted!=='boolean')throw Error('Invalid supplier or source')
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||
  new Date(date).toISOString().slice(0,10)!==date)throw Error('Invalid effective date')
}
