export type Unit='m²'|'m'|'each'
export type Rate={unit:Unit;paise:number;waste:number;pack?:number}
export type Card={version:1;currency:'INR';source:string;date:string;rates:Record<string,Rate>}
export type Usage={part:string;sku:string;unit:Unit;quantity:number}
export type Charges={labor:number;delivery:number;tax:number;target:number;installation?:number;discount?:number;contingency?:number}
// Quantities are billed in millionths of the stated unit. Ignore arithmetic noise
// at exact pack boundaries, then round the integer price product once to a paisa.
function purchase(net:number,rate:Rate,unit:Unit){
  const pack=rate.pack??(unit==='each'?1:.000001)
  const ratio=net*(1+rate.waste/100)/pack
  const epsilon=Math.max(1e-8,8*Number.EPSILON*ratio)
  const count=Math.max(1,Math.ceil(ratio-epsilon))
  const micros=Math.round(count*pack*1e6)
  if(!Number.isSafeInteger(micros))throw Error('Quantity out of range')
  const cost=Number((BigInt(micros)*BigInt(rate.paise)+500000n)/1000000n)
  if(!Number.isSafeInteger(cost))throw Error('Amount out of range')
  return {bill:micros/1e6,cost}
}
export function estimate(usage:Usage[],card:Card,charges:Charges){
  const {installation=0,discount=0,contingency=0}=charges
  const percentage=(value:number)=>Number.isFinite(value)&&value>=0&&value<=100
  if(!percentage(discount)||!percentage(contingency))throw Error('Invalid percentage')
  const money=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=1e10
  if(card.version!==1||card.currency!=='INR'||!card.source||!card.date||!money(charges.labor)||!money(charges.delivery)||
      !money(installation)||!money(charges.target)||!Number.isFinite(charges.tax)||charges.tax<0||charges.tax>100)throw Error('Invalid rate card')
  const groups=new Map<string,Usage[]>()
  for(const u of usage){
    if(!['each','m','m²'].includes(u.unit)||!u.part||!u.sku||!Number.isFinite(u.quantity)||u.quantity<=0||u.quantity>1e5)throw Error('Invalid quantity')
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
    const {bill,cost}=purchase(net,rate,unit)
    let sum=0,previous=0
    for(const line of list){
      sum+=line.quantity
      const share=Math.round(cost*(sum/net))
      allocation.set(line.part,(allocation.get(line.part)??0)+share-previous);previous=share
    }
    subtotal+=cost
    return {sku,unit,net,bill,cost,price:rate.paise}
  })
  // Monetary amounts use integer minor units. Round each adjustment once.
  const gross=subtotal+charges.labor+charges.delivery+installation
  const portion=(n:number,percent:number)=>{
    const basis=Math.round(percent*100)
    if(Math.abs(basis-percent*100)>1e-7)throw Error('Use at most two decimals for percentages')
    return Number((BigInt(n)*BigInt(basis)+5000n)/10000n)
  }
  if(!Number.isSafeInteger(gross))throw Error('Amount out of range')
  const reduction=portion(gross,discount)
  const reserve=portion(gross-reduction,contingency)
  const base=gross-reduction+reserve
  if(!Number.isSafeInteger(base))throw Error('Amount out of range')
  const tax=portion(base,charges.tax)
  if(!Number.isSafeInteger(base+tax))throw Error('Amount out of range')
  const total=missing.length?null:base+tax
  return {rows,subtotal,gross,reduction,reserve,base,tax,total,missing,allocation,variance:total===null?null:charges.target-total}
}
