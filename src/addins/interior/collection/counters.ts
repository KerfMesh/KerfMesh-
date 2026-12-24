import {sides} from './model'
import {bays,type Family,type Kit} from './family'

const styles:Family['styles']=[['paired doors',0],['three drawers',6],['drawer over doors',4],['open shelf',-3],['four drawers',8]]
function doors({front}:Kit,x:number,w:number,y:number,h:number){
 for(const s of sides)front(x+s*w/4,y,w/2,h,false,-s*w*.15)
}
function storage(m:Kit,k:number,x:number,w:number,b:number,h:number){
 const {front,panel}=m
 if(k===0)doors(m,x,w,b,h)
 if(k===1||k===4){
  const n=k===1?3:4
  for(let i=0;i<n;i++)front(x,b+i*h/n,w,h/n,true)
 }
 if(k===2){
  doors(m,x,w,b,h*.715)
  front(x,b+h*.715,w,h*.285,true)
 }
 if(k===3){
  panel(x,b+h*.59,0,w,.03,.915)
  panel(x,b+h*.295,0,w,.03,.915)
 }
}
const base:Family={
 category:'Kitchen',tags:'base modular kitchen cabinet counter cooking unit',styles,
 variants:[['Prep counter',880,620,910,42,'Oak'],['Cooktop counter',960,640,940,58,'Sage'],
  ['Double base cabinet',1460,610,890,72,'Walnut'],['Butcher block counter',1150,655,925,56,'Oak']],
 build(m,v,k){
  const {shell,panel,part}=m,t=[.934,.892,.94,.867][v]
  shell(.103,t)
  panel(0,t,0,1,v===1?.063:1-t,1,v===3?'Walnut':'Stone')
  if(v===2)panel(0,.13,0,.016,.77,.9)
  bays(v===2?2:1,.943,(x,w)=>storage(m,k,x,w,.131,t-.16))
  if(v===1){
   part(0,.955,0,.852,.019,.83,'Dark')
   for(const s of sides)for(const r of sides){
    part(s*.21,.974,r*.196,.216,.018,.312,'Trim','tube')
    part(s*.21,.992,r*.196,.17,.008,.248,'Dark','tube')
   }
  }
 }
}
const pantry:Family={
 category:'Kitchen',tags:'tall pantry crockery larder kitchen storage cabinet',
 variants:[['Niche pantry',720,595,2180,65,'Oak'],['Appliance tower',690,615,2220,74,'Walnut'],
  ['Open spice pantry',920,500,2010,57,'Sage'],['Crockery hutch',1390,535,2090,89,'Oak']],
 styles,
 build(m,v,k){
  const {shell,panel,front,part}=m
  shell(.062,1)
  storage(m,k,0,.94,.09,.349)
  panel(0,.44,0,.954,.024,.944)
  if(v===0||v===1){
   panel(0,.692,0,.954,.023,.944)
   doors(m,0,.94,.718,.25)
  }
  if(v===1){
   part(0,.464,.312,.906,.221,.3,'Dark')
   part(0,.49,.465,.83,.15,.02,'Trim')
   part(0,.642,.484,.78,.016,.032,'Brass')
  }
  if(v===2)for(const y of [.57,.703,.837]){
   panel(0,y,0,.95,.02,.932)
   part(0,y+.035,.451,.95,.015,.021,'Brass')
  }
  if(v===3){
   for(const s of sides)front(.359*s,.468,.216,.5)
   for(const y of [.604,.788])panel(0,y,0,.934,.02,.91)
   for(const s of sides)panel(.244*s,.46,0,.016,.51,.91)
  }
 }
}
const island:Family={
 category:'Kitchen',tags:'kitchen island worktop breakfast bar counter',styles,
 variants:[['Breakfast island',1720,975,915,91,'Sage'],['Twin kitchen island',2040,900,930,128,'Oak'],
  ['Island with wine grid',1820,925,940,106,'Walnut'],['Waterfall island',1900,950,915,136,'Stone']],
 build(m,v,k){
  const {panel,shell}=m
  panel(0,.922,0,1,.078,1,'Stone')
  if(v===0){
   shell(.112,.922,-.156,.63)
   storage(m,k,-.156,.57,.14,.75)
   for(const s of sides)panel(.445,0,.397*s,.048,.922,.072)
  }else{
   shell(.113,.922,0,.925)
   if(v===1)bays(2,.862,(x,w)=>storage(m,k,x,w,.143,.742))
   if(v===3){
    storage(m,k,0,.862,.143,.742)
    for(const s of sides)panel(.481*s,0,0,.038,.922,1,'Stone')
   }
   if(v===2){
    storage(m,k,-.133,.599,.143,.742)
    for(const x of [.171,.303])panel(x,.14,0,.018,.75,.922)
    for(let i=1;i<4;i++)panel(.305,.14+.185*i,0,.24,.023,.913)
   }
  }
 }
}
const sinks:Family={
 category:'Bathroom',tags:'wash basin vanity sink bathroom tap washroom',
 variants:[['Vessel vanity',845,580,1120,47,'Oak'],['Twin basin vanity',1540,600,1150,82,'Walnut'],
  ['Vanity with mirror',940,565,1830,54,'Sage'],['Vanity with side shelves',1180,575,1105,67,'Oak']],
 styles,
 build(m,v,k){
  const {panel,shell,part}=m,t=v===2?.465:.753
  shell(.12,t-.045)
  const b=t-.074
  if(v===3){
   storage(m,k,-.115,.7,.148,b-.148)
   panel(.24,.144,0,.022,b-.144,.93)
   panel(.355,.33,0,.211,.024,.91)
  }else bays(v===1?2:1,.94,(x,w)=>storage(m,k,x,w,.148,b-.148))
  panel(0,t-.045,0,1,.045,1,'Stone')
  if(v===2){
   panel(0,t,-.464,.796,1-t,.07)
   part(0,t+.04,-.423,.712,.46,.015,'Sky')
  }
  bays(v===1?2:1,.894,(x,w)=>{
   const h=v===2?.158:1-t
   part(x,t,.071,w*.605,h*.57,.615,'Ivory','tube')
   part(x,t+.57*h,.071,w*.5,.005,.508,'Sand','tube')
   part(x,t,-.288,w*.049,h,.062,'Brass','tube')
   part(x,t+h*.915,-.185,w*.04,h*.085,.232,'Brass')
  })
 }
}
export const counters=[base,pantry,island,sinks]
