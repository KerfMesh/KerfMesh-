import type {XYZ} from '../../sdk/contracts'
import type {AirCase,fanPoint} from '../../sdk/airflow'
type Reference={id:string;edition:string;scope:string;url:string;unit:'L/s'|'cfm';cases:[string,number,number?][]}
const references:Reference[]=[
 {id:'ENG-F1-2021-1.1',edition:'England · Approved Document F, volume 1, 2021 · Table 1.1',
  scope:'Dwellings with intermittent extraction. A kitchen hood must discharge outdoors and span the cooker. Sanitary accommodation has a separate purge alternative.',
  url:'https://assets.publishing.service.gov.uk/media/61deba42d3bf7f054fcc243d/ADF1.pdf#page=16',unit:'L/s',
  cases:[['Kitchen · outdoor hood',30],['Kitchen · no outdoor hood',60],['Utility',30],['Bathroom',15],['Sanitary accommodation',6]]},
 {id:'IRC-2021-M1505.4.4',edition:'US model code · 2021 IRC · Table M1505.4.4',
  scope:'One- and two-family dwellings. Check local adoption. Bath and toilet fans require listed performance at 0.25 in water gauge. A model curve cannot verify the listing.',
  url:'https://codes.iccsafe.org/content/IRC2021V3.0/chapter-15-exhaust-systems',unit:'cfm',
  cases:[['Kitchen · intermittent',100],['Kitchen · continuous',25],['Bath or toilet · intermittent',50,62.2],['Bath or toilet · continuous',20,62.2]]}
]
type Flow={demand:number;operating?:number;clear:boolean}
function compare(flow:Flow,required:number,listing?:number){
 if(!flow.clear)return 'Resolve route or supports'
 if(flow.operating===undefined)return 'Fan data missing'
 if(flow.operating<required-1e-10)return 'Fan estimate below reference'
 if(flow.demand<required-1e-10)return 'Demand below reference'
 if(flow.operating<flow.demand-1e-10)return 'Fan below design demand'
 if(listing)return 'Check listed fan at 62.2 Pa'
 return 'Model reaches flow reference'
}
export function checkRates(demand:number,fan:ReturnType<typeof fanPoint>,clear:boolean){
 const operating=fan?.flowM3s
 if(!Number.isFinite(demand)||demand<=0||typeof clear!=='boolean'||(fan!==undefined&&(!Number.isFinite(operating)||!(operating!>0))))
  throw Error('Invalid reference flow.')
 const flow={demand,operating,clear}
 return references.map(({cases,...ref})=>({
  ...ref,version:1,demandM3s:demand,operatingM3s:operating??null,clear,
  rows:cases.map(([use,value,listing])=>{
   const requiredM3s=value*(ref.unit==='cfm'?.3048**3/60:.001)
   return {use,value,requiredM3s,listingPa:listing??null,
    marginM3s:clear&&operating!==undefined?operating-requiredM3s:null,
    outcome:compare(flow,requiredM3s,listing)}
  }),limits:'Reference flow only. Verify applicability, measured flow, fan listing and local requirements separately.'
 }))
}
export function elbows(points:XYZ[],air:AirCase,dynamicPa:number){
 return points.slice(1,-1).map(([x,y,z],i)=>({
  id:'E'+(i+1),angle:90,inlet:'S'+(i+1),outlet:'S'+(i+2),x,y,z,diameterM:air.diameterM,
  coefficient:air.elbowK,lossPa:air.elbowK*dynamicPa
 }))
}
