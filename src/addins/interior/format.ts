export const money=(n:number|null)=>n===null?'Incomplete':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n/100)
export const precision=(v:number)=>+v.toFixed(4)
export function download(name:string,data:string){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([data],{type:name.endsWith('.svg')?'image/svg+xml':name.endsWith('.csv')?'text/csv':'application/json'}))
 link.download=name;link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
