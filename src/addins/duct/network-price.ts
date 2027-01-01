import type {V} from './model'
import {crossSection,pricing} from './section'

type Section=ReturnType<typeof crossSection>
type Span={p:Section;lengthM:number}
type Main=Span&{taperM:number}
type Branch=Span&{kind:'T'|'Y'}

export function stock(p:Section,lengthM:number){
 return p.pipe?lengthM:p.blankMm/1000*lengthM
}

// One material and one rate basis per drawing. Aggregate before applying
// waste and rounding. The junction rate is an add-on to centreline stock.
// A transition includes its own material and replaces that length of stock.
export function networkPrice(v:V,parts:Main[],branches:Branch[],extraLength:number,bends:number,count:number,drop:number,branchHoods:{p:Section;drop:number}[]=[]){
 const root=crossSection(v),tip=parts.at(-1)?.p??root
 let length=extraLength+drop,net=stock(root,extraLength)+stock(tip,drop)
 let transitions=0,tees=0
 for(const part of parts){
  if(part.taperM<0||part.taperM>part.lengthM)throw Error('Check the transition length.')
  if(part.taperM)transitions++
  length+=part.lengthM
  net+=stock(part.p,part.lengthM-part.taperM)
 }
 for(const branch of branches){
  if(branch.kind==='T')tees++
  length+=branch.lengthM
  net+=stock(branch.p,branch.lengthM)
 }
 for(const hood of branchHoods){
  length+=hood.drop
  net+=stock(hood.p,hood.drop)
 }
 const {rows}=pricing(v,root,Math.round(length*1e6)/1e6,bends,count,net)
 const items=rows.map(r=>({name:r.sku,quantity:r.net,unit:r.unit,cost:r.cost??0}))
 function fitting(name:string,quantity:number,rate:number){
  if(quantity)items.push({name,quantity,unit:'each',cost:quantity*Math.round(rate*100)})
 }
 fitting('T junction',tees,v.teeRate)
 fitting('Y junction',branches.length-tees,v.wyeRate)
 fitting('Transition',transitions,v.reducerRate)
 const missing=items.filter(i=>i.cost<=0||!Number.isSafeInteger(i.cost)).map(i=>'Price required · '+i.name)
 const total=items.reduce((sum,i)=>sum+i.cost,0)
 return {items,total,missing}
}
