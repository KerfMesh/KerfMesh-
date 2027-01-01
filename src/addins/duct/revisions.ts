import type {quote,CustomerQuote} from './quote'
type Result=ReturnType<typeof quote>
export type Revision={number:number;issued:number;customer:CustomerQuote;items:Result['items'];cost:number;margin:number}
export function issue(history:Revision[],q:Result,margin:number){
 if(!q.customer||q.missing.length)throw Error('Complete pricing before issuing.')
 if(history.length>=20)throw Error('This job has 20 revisions. Start a new job.')
 const revision:Revision={number:history.length+1,issued:Date.now(),customer:q.customer,items:q.items,cost:q.cost,margin}
 return [...history,structuredClone(revision)]
}
function lines(rows:Result['items']){
 const map=new Map<string,Result['items'][number]>()
 for(const item of rows){
  const key=JSON.stringify([item.name,item.unit])
  const old=map.get(key)
  map.set(key,{...item,quantity:item.quantity+(old?.quantity??0),cost:item.cost+(old?.cost??0)})
 }
 return map
}
function rate(item?:Result["items"][number]){return item?.quantity?Math.round(item.cost/item.quantity):0}
export function compare(previous:Revision,current:Pick<Revision,'customer'|'items'|'cost'|'margin'>){
 const a=lines(previous.items),b=lines(current.items)
 const changes=[]
 for(const key of new Set([...a.keys(),...b.keys()])){
  const left=a.get(key),right=b.get(key),row=(left??right)!
  const from=left?.quantity??0,to=right?.quantity??0
  const before=rate(left),after=rate(right)
  const delta=(right?.cost??0)-(left?.cost??0)
  if(delta||from!==to)changes.push({name:row.name,unit:row.unit,from,to,before,after,delta})
 }
 const old=previous.customer,next=current.customer
 return {changes,cost:current.cost-previous.cost,beforeTax:next.beforeTax-old.beforeTax,tax:next.tax-old.tax,total:next.total-old.total}
}
