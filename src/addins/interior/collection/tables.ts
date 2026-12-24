import {sides} from './model'
import {bays,type Family,type Kit} from './family'

const bases:Family['styles']=[['post legs',0],['sled base',3],['drum pedestal',7],['twin piers',5],['trestle base',4]]
function base({panel,legs}:Kit,k:number,y:number,round=false){
 const a=round?.297:.394
 if(k<2){
  legs(y,'Walnut',a,a,.086)
  if(k===1)for(const s of sides)panel(s*a,0,0,.087,.055,2*a+.09)
 }
 if(k===2){
  panel(0,0,0,.58,.07,.58,'Walnut','tube')
  panel(0,.07,0,.35,y-.07,.35,'Walnut','tube')
 }
 if(k===3)for(const s of sides)panel(.253*s,0,0,.08,y,.68)
 if(k===4){
  for(const s of sides){
   panel(.29*s,0,0,.1,.08,.705)
   panel(.29*s,.08,0,.081,y-.08,.16)
   panel(.29*s,y-.08,0,.1,.08,.69)
  }
  panel(0,.23,0,.68,.08,.084)
 }
}
const stools:Family={
 category:'Dining',tags:'seat counter bar stool breakfast kitchen',styles:bases,
 variants:[['Round counter stool',420,420,665,6,'Oak'],['Square bar stool',410,410,750,6,'Sage'],
  ['Padded island stool',475,435,680,9,'Walnut'],['Low back stool',450,495,970,11,'Oak']],
 build(m,v,k){
  const {panel,cushion,part}=m
  const y=[.89,.9,.77,.665][v]
  base(m,k,y,v===0)
  panel(0,y,0,1,v<2?1-y:.085,1,undefined,v===0?'tube':'box')
  if(v===2)cushion(0,.855,0,.98,.145,.99,'Leather')
  if(v===3){
   for(const s of sides)panel(s*.38,.75,-.43,.078,.25,.08)
   panel(0,.865,-.43,.91,.135,.094)
  }
  if(k<2)part(0,.27,v===0?.297:.394,v===0?.62:.84,.037,.057,'Brass')
 }
}
const dining:Family={
 category:'Dining',tags:'dining dinner kitchen breakfast table',styles:bases,
 variants:[['Farmhouse table',1960,955,760,46,'Oak'],['Round bistro table',1000,1000,745,25,'Walnut'],
  ['Oval dining table',1800,1050,755,35,'Stone'],['Apron dining table',1580,900,760,39,'Sage']],
 build(m,v,k){
  base(m,k,.93,v===1||v===2)
  const {panel}=m
  if(v===0)bays(6,1,(z,d)=>panel(0,.93,z,1,.07,d-.005))
  if(v===1||v===2)panel(0,.93,0,1,.07,1,undefined,'tube')
  if(v===2)panel(0,.89,0,.93,.04,.93,'Walnut','tube')
  if(v===3){
   panel(0,.93,0,1,.07,1)
   for(const s of sides){
    panel(0,.79,s*.4,.854,.14,.032)
    panel(s*.414,.79,0,.026,.14,.8)
   }
  }
 }
}
const coffee:Family={
 category:'Living room',tags:'centre coffee table low sofa table',styles:bases,
 variants:[['Tray coffee table',1110,615,430,19,'Oak'],['Round coffee table',865,865,390,18,'Stone'],
  ['Tiered coffee table',1200,680,450,24,'Walnut'],['Drawer coffee table',1060,590,420,27,'Sage']],
 build(m,v,k){
  const {panel,front}=m,y=[.8,.88,.9,.84][v]
  base(m,k,v===3?.54:y,v===1)
  panel(0,y,0,1,v===0?.095:1-y,1,undefined,v===1?'tube':'box')
  if(v===0)for(const s of sides){
   panel(0,.895,.475*s,1,.105,.05)
   panel(.485*s,.895,0,.03,.105,.9)
  }
  if(v===2)panel(0,.26,0,.91,.068,.9)
  if(v===3){
   panel(0,.54,0,.945,.3,.886)
   for(const s of sides)front(.233*s,.55,.46,.285,true)
  }
 }
}
const desks:Family={
 category:'Office',tags:'study table writing desk computer work from home',
 variants:[['Writing desk with hutch',1480,720,1340,42,'Oak'],['Monitor riser desk',1440,680,920,34,'Walnut'],
  ['Study desk',1260,610,750,25,'Sage'],['Partition desk',1600,760,1150,40,'Oak']],
 styles:[['open legs',0],['left drawers',13],['right drawers',13],['twin pedestals',22],['bookshelf end',9]],
 build({panel,legs,front},v,k){
  const y=[.56,.817,1,.65][v]
  legs(y-.046,'Walnut',.442,.411,.046)
  panel(0,y-.046,0,1,.046,1)
  deskTop({panel},v,y)
  for(const s of sides){
   if(k===3||k===(s===-1?1:2)){
    panel(s*.328,.05,0,.217,y-.1,.895)
    for(let i=0;i<3;i++)front(s*.328,.05+(y-.1)*i/3,.222,(y-.1)/3,true)
   }
  }
  if(k===4){
   panel(.22,0,0,.03,y-.046,.94)
   for(const f of [.05,.34,.63])panel(.329,f*y,0,.22,.035,.91)
  }
 }
}
const consoles:Family={
 category:'Entryway',tags:'hallway entry foyer console sofa table',
 variants:[['Fluted console',1310,390,820,28,'Walnut'],['Console with gallery rail',1100,360,880,21,'Oak'],
  ['Drawer console',1440,400,805,37,'Sage'],['Stone console',1200,410,855,41,'Stone']],
 styles:bases,
 build(m,v,k){
  const {panel,front}=m,y=v===1?.85:.925
  base(m,k,v===2?.676:y)
  panel(0,y,0,1,v===1?.075:1-y,1)
  if(v===0)bays(13,.68,x=>panel(x,.34,-.392,.026,y-.34,.09))
  if(v===1){
   for(const s of sides)panel(s*.48,.925,0,.034,.075,1)
   panel(0,.925,-.46,.94,.075,.08)
  }
  if(v===2){
   panel(0,.676,0,.96,.249,.91)
   bays(3,.94,(x,w)=>front(x,.685,w,.23,true))
  }
  if(v===3)panel(0,.865,0,.93,.06,.9,'Walnut')
 }
}
export const tables=[stools,dining,coffee,desks,consoles]

function deskTop({panel}:Pick<Kit,'panel'>,v:number,y:number){
 if(v===0){
  for(const s of sides)panel(.47*s,y,-.3,.03,.44,.4)
  panel(0,.96,-.3,.94,.04,.4)
  panel(0,.755,-.3,.94,.028,.4)
  panel(.149,.783,-.3,.02,.177,.39)
 }
 if(v===1){
  for(const s of sides)panel(.245*s,y,-.235,.026,.153,.38)
  panel(0,.97,-.235,.65,.03,.404)
 }
 if(v===3)panel(0,y,-.47,1,1-y,.06,'Sage')
}
