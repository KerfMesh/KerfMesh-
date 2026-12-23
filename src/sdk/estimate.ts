export type Unit='m²'|'m'|'each'
export type Rate={unit:Unit;paise:number;waste:number;pack?:number}
export type Card={version:1;currency:'INR';source:string;date:string;rates:Record<string,Rate>}
export type Usage={part:string;sku:string;unit:Unit;quantity:number}
export function estimate(usage:Usage[],card:Card,charges:{labor:number;delivery:number;tax:number;target:number}){
  const money=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=1e10
  if(card.version!==1||card.currency!=='INR'||!card.source||!card.date||!money(charges.labor)||!money(charges.delivery)||
      !money(charges.target)||!Number.isFinite(charges.tax)||charges.tax<0||charges.tax>100)throw Error('Invalid rate card')
  const groups=new Map<string,Usage[]>()
  for(const u of usage){
    if(!u.part||!u.sku||!Number.isFinite(u.quantity)||u.quantity<=0||u.quantity>1e5)throw Error('Invalid quantity')
    const list=groups.get(u.sku)??[]
    if(list.length&&list[0].unit!==u.unit)throw Error('Mixed units')
    list.push(u);groups.set(u.sku,list)
  }
  const missing:string[]=[]
  let subtotal=0
  const allocation=new Map<string,number>()
  const rows=Array.from(groups,([sku,list])=>{
    const unit=list[0].unit,net=list.reduce((n,i)=>n+i.quantity,0)
    const rate=Object.hasOwn(card.rates,sku)?card.rates[sku]:undefined
    if(!rate){missing.push(sku);return {sku,unit,net,bill:null,cost:null,price:null}}
    if(rate.unit!==unit||!money(rate.paise)||!Number.isFinite(rate.waste)||rate.waste<0||rate.waste>100||
      (rate.pack!==undefined&&(!Number.isFinite(rate.pack)||rate.pack<.000001||rate.pack>1e5)))throw Error('Invalid rate or unit')
    const pack=rate.pack??(unit==='each'?1:.000001)
    const bill=Math.round(Math.ceil(net*(1+rate.waste/100)/pack-1e-8)*pack*1e6)/1e6
    const cost=Math.round(bill*rate.paise)
    if(!Number.isSafeInteger(cost))throw Error('Amount out of range')
    let sum=0,previous=0
    for(const line of list){
      sum+=line.quantity
      const share=Math.round(cost*(sum/net))
      allocation.set(line.part,(allocation.get(line.part)??0)+share-previous);previous=share
    }
    subtotal+=cost
    return {sku,unit,net,bill,cost,price:rate.paise}
  })
  const base=subtotal+charges.labor+charges.delivery,tax=Math.round(base*charges.tax/100)
  if(!Number.isSafeInteger(base+tax))throw Error('Amount out of range')
  const total=missing.length?null:base+tax
  return {rows,subtotal,tax,total,missing,allocation,variance:total===null?null:charges.target-total}
}
