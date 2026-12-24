import {sides} from './model'
import {bays,type Family,type Kit} from './family'

function bedBase({panel,front,legs}:Kit,v:number){
 if(v===1){
  panel(0,0,0,.95,.24,.95)
  for(const s of sides)front(s*.237,.03,.47,.2,true)
 }else legs(.24,'Walnut',.41,.423,.09)
 panel(0,.24,0,1,.07,1)
 if(v===2){
  for(const s of sides){
   for(const t of sides)panel(.474*s,0,.48*t,.045,1,.04)
   panel(.474*s,.968,0,.045,.032,.96)
   panel(0,.968,.48*s,.91,.032,.04)
  }
 }
 if(v===3){
  panel(0,.25,.47,.99,.34,.06)
  for(const s of sides)panel(.46*s,0,.465,.075,.64,.07)
 }
}
const beds:Family={
 category:'Bedroom',tags:'cot bedroom double mattress king queen bed',
 variants:[['Raised bed',1560,2100,1060,66,'Oak'],['Foot drawer bed',1820,2160,1100,96,'Walnut'],
  ['Canopy bed',1850,2200,2160,92,'Oak'],['Panel footboard bed',1660,2150,1180,76,'Sage']],
 styles:[['padded headboard',5],['spindle headboard',2],['twin headrest',4],['ladder headboard',3],['fluted headboard',7]],
 build(m,v,k){
  bedBase(m,v)
  const {panel,cushion,part}=m
  const top=v===2?.59:1
  panel(0,.29,-.478,.96,.05,.04)
  for(const s of sides)panel(.43*s,.3,-.465,.04,top-.3,.05)
  panel(0,top-.045,-.456,.91,.045,.055)
  if(k===3)for(let i=0;i<4;i++)panel(0,.34+i*(top-.39)/4,-.456,.86,(top-.39)/8,.04)
  else bays([1,10,2,0,16][k],.84,(x,w)=>{
   if(k===0||k===2)cushion(x,.34,-.434,w-.014,top-.38,.07,'Linen')
   else panel(x,.34,-.457,w*(k===1?.42:.86),top-.38,.05)
  })
  const thickness=v===2?.106:.2
  cushion(0,.31,0,.89,thickness,.89,'Linen')
  const y=.31+thickness
  for(const s of sides)cushion(.22*s,y,-.285,.38,thickness*.48,.18,'Linen')
  part(0,y,.165,.905,thickness*.26,.565,'Sand','soft')
  part(0,y+thickness*.26,.3,.91,thickness*.135,.185,'Rust','soft')
 }
}
const sofas:Family={
 category:'Living room',tags:'sofa seating couch settee loveseat',fabric:true,depth:(d,k)=>k>=3?Math.round(d/.64):d,
 variants:[['Track arm sofa',2090,910,880,62,'Linen'],['Open frame sofa',1880,850,840,44,'Sage'],
  ['Armless sofa',1750,920,820,40,'Leather'],['Bolster sofa',2240,965,860,66,'Linen']],
 styles:[['bench seat',0],['two cushions',2],['three cushions',4],['left chaise',19],['right chaise',19]],
 build({legs,panel,part,cushion},v,k){
  const reach=k>=3?.64:1,cz=(reach-1)/2
  const arm=v===2?0:.106
  const n=k>=3?3:k+1
  if(k<3)legs(.19,'Walnut',.409,.38,.068)
  else for(const s of sides)for(const z of [-.42,.07])panel(s*.42,0,z,.065,.19,.065,'Walnut')
  panel(0,.16,cz,.98,.14,reach*.97,'Walnut')
  bays(n,1-2*arm,(x,w,i)=>{
   const extended=k===3&&i===0||k===4&&i===2
   const d=extended?1:reach
   if(extended){
    panel(x,.16,.288,w-.01,.14,.41,'Walnut')
    for(const s of sides)panel(x+s*w*.37,0,.42,.047,.16,.058,'Walnut')
   }
   cushion(x,.3,(d-1)/2+reach*.09,w-.008,.22,d-reach*.2)
   cushion(x,.3,-.5+reach*.09,w-.007,.7,reach*.18)
   if(n===1)part(x,.55,-.5+reach*.2,w*.86,.025,reach*.04,'Sand','soft')
  })
  sofaArms({panel,cushion},v,cz,reach)
 }
}
function back({panel,cushion}:Kit,k:number,bottom:number,soft:boolean){
 const rail=soft?'Walnut':undefined
 for(const s of sides)panel(s*.406,bottom,-.408,.074,1-bottom,.078,rail)
 panel(0,.95,-.405,.87,.05,.1,rail)
 const h=.95-bottom
 if(k===0)cushion(0,bottom,-.389,.78,h,.155,soft?undefined:'Linen')
  backSlats({panel},k,bottom,h,soft)
}
const backs:Family['styles']=[['padded back',2],['spindle back',0],['ladder back',1],['splat back',1],['twin slats',0]]
const lounge:Family={
 category:'Living room',tags:'armchair lounge reading easy chair seating',fabric:true,styles:backs,
 variants:[['Wing chair',860,860,1100,24,'Sage'],['Slipper chair',680,760,845,15,'Linen'],
  ['Club chair',900,935,910,27,'Leather'],['Reading chair',755,810,930,18,'Linen']],
 build(m,v,k){
  const {panel,legs,cushion}=m
  legs(.24,'Walnut',.395,.388,.09)
  panel(0,.23,0,.95,.08,.95,'Walnut')
  cushion(0,.31,.08,v===1?1:.71,.205,.838)
  back(m,k,.31,true)
  for(const s of sides){
   if(v===0)cushion(s*.43,.31,-.26,.14,.67,.37)
   if(v===0||v===2)cushion(s*.429,.29,.048,.142,.41,.9)
   if(v===3){
    panel(s*.433,.27,.334,.059,.384,.07,'Oak')
    panel(s*.433,.65,0,.109,.052,.91,'Oak')
   }
  }
 }
}
const dining:Family={
 category:'Dining',tags:'dining chair seat kitchen side chair',styles:backs,
 variants:[['Dining side chair',465,525,915,6,'Oak'],['Carver chair',565,560,970,9,'Walnut'],
  ['Dining sled chair',490,540,895,8,'Sage'],['Upholstered dining chair',525,560,920,9,'Walnut']],
 build(m,v,k){
  const {panel,legs,cushion}=m
  legs(.45)
  panel(0,.45,0,1,.052,1)
  back(m,k,.502,false)
  if(v===3)cushion(0,.502,.062,.96,.073,.849,'Linen')
  for(const s of sides){
   if(v===2)panel(.42*s,0,0,.075,.036,.86)
   if(v===1){
    panel(s*.406,.5,.29,.057,.2,.065)
    panel(s*.406,.7,-.032,.102,.044,.8)
   }
  }
 }
}
const benches:Family={
 category:'Entryway',tags:'bench foyer seat hallway mudroom',
 variants:[['Open bench',1240,420,455,15,'Oak'],['Padded bench',1440,475,485,21,'Walnut'],
  ['Tray end bench',1630,430,480,25,'Sage'],['Slatted bench',1360,455,455,18,'Oak']],
 styles:[['twin panels',3],['shoe shelf',6],['three cubbies',10],['two drawers',14],['rail frame',0]],
 build({legs,panel,front,cushion},v,k){
  const y=v===1||v===2?.76:.89
  benchBase({panel,legs,front},k,y)
  if(v===3)bays(6,1,(z,d)=>panel(0,y,z,1,1-y,d-.02))
  else panel(0,y,0,1,.11,1)
  if(v===1)cushion(0,.87,0,.97,.13,.98,'Linen')
  if(v===2){
   cushion(-.096,.87,0,.77,.13,.96,'Linen')
   for(const s of sides)panel(.395,.87,s*.45,.2,.13,.036)
  }
 }
}
const ottomans:Family={
 category:'Living room',tags:'pouf ottoman footrest stool',fabric:true,
 variants:[['Square pouf',520,520,430,7,'Sage'],['Round ottoman',620,620,415,10,'Leather'],
  ['Twin ottoman',970,510,435,16,'Linen'],['Tufted footstool',805,625,450,12,'Leather']],
 styles:[['turned feet',0],['recessed plinth',3],['sled feet',2],['pedestal foot',1],['brass trim base',4]],
 build({part,panel,cushion,legs},v,k){
  const form=v===1?'tube':'soft'
  ottomanBase({legs,panel,part},k,v)
  cushion(0,.235,0,.97,.465,.97,undefined,form)
  bays(v===2?2:1,1,(x,w)=>cushion(x,.7,0,w-.008,v===3?.28:.3,1,undefined,form))
  if(v===3)for(const x of [-.28,0,.28])for(const s of sides)part(x,.98,.22*s,.047,.02,.05,'Brass','tube')
 }
}
export const seating=[beds,sofas,lounge,dining,benches,ottomans]

function ottomanBase({legs,panel,part}:Pick<Kit,'legs'|'panel'|'part'>,k:number,v:number){
 const form=v===1?'tube':'soft'
 if(k===0)legs(.235,'Walnut',.284,.284,.12)
 if(k===1)panel(0,0,0,.76,.235,.76,'Oak',form)
 if(k===2)for(const s of sides)panel(.265*s,0,0,.095,.235,.66,'Walnut')
 if(k===3){
  panel(0,0,0,.76,.07,.76,'Oak','tube')
  panel(0,.07,0,.44,.165,.44,'Oak','tube')
 }
 if(k===4){
  panel(0,0,0,.9,.19,.9,'Walnut',form)
  part(0,.19,0,.93,.045,.93,'Brass',form)
 }
}

function benchBase({panel,legs,front}:Pick<Kit,'panel'|'legs'|'front'>,k:number,y:number){
 if(k===0)for(const s of sides)panel(.397*s,0,0,.04,y,.91)
 else{
  legs(y,'Walnut',.445,.4,.065)
  if(k!==4)panel(0,.14,0,.95,.06,.94)
  if(k===2||k===3)bays(k===2?3:2,.83,(x,w,i)=>{
   if(i)panel(x-w/2,.2,0,.024,y-.2,.9)
   if(k===3)front(x,.2,w,y-.2,true)
  })
  if(k===4)for(const s of sides)panel(0,.59,s*.4,.89,.15,.074)
 }
}

function backSlats({panel}:Pick<Kit,'panel'>,k:number,bottom:number,h:number,soft:boolean){
 const rail=soft?'Walnut':undefined
 if(k===1||k===4)bays(k===1?5:2,.76,(x,w)=>panel(x,bottom,-.41,w*.63,h,.066,rail))
 if(k===2)for(let i=0;i<3;i++)panel(0,bottom+h*(.09+i*.33),-.41,.8,h*.165,.07,rail)
 if(k===3){
  panel(0,bottom,-.41,.78,h*.1,.08,rail)
  panel(0,bottom+h*.1,-.41,.36,h*.9,.088,rail)
 }
}

function sofaArms({panel,cushion}:Pick<Kit,'panel'|'cushion'>,v:number,cz:number,reach:number){
 for(const s of sides){
  if(v===0)cushion(.447*s,.29,cz,.106,.425,reach)
  if(v===1){
   for(const z of [-.4,.36])panel(.46*s,.3,cz+reach*z,.04,.36,.072*reach,'Walnut')
   panel(.46*s,.66,cz,.07,.045,.94*reach,'Walnut')
  }
  if(v===3){
   panel(.447*s,.3,cz,.105,.22,reach,'Walnut')
   cushion(.447*s,.52,cz,.105,.23,reach*.91)
  }
 }
}
