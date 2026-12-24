import {sides} from './model'
import {bays,type Family,type Kit} from './family'

const levels:Family['styles']=[['two tiers',0],['three tiers',2],['four tiers',4],['five tiers',6],['six tiers',8]]
const media:Family={
 category:'Living room',tags:'media TV unit television console entertainment cabinet',
 variants:[['Low TV console',1840,440,485,33,'Walnut'],['Raised TV stand',1660,405,565,27,'Oak'],
  ['Media wall with shelf',2100,480,1860,68,'Sage'],['Speaker console',1950,490,690,46,'Oak']],
 styles:[['open bays',0],['four end drawers',12],['twin cupboards',6],['single end drawers',7],['central drawers',8]],
 build({legs,panel,shell,front},v,k){
  const y=v===1?.285:.07,t=v===2?.31:1
  if(v===1)legs(y)
  shell(y,t,0,1,v!==1)
  const b=y+.028,h=t-.028-b
  mediaBays({panel,front},v,k,b,h)
  if(k===4)for(const f of [0,.5])front(0,b+h*f,.459,h/2,true)
  else panel(0,b+h*.46,0,.454,.032,.92)
  if(v===2){
   panel(0,t,-.42,.94,1-t,.06)
   panel(0,.91,-.23,.875,.026,.43)
   for(const s of sides)panel(.39*s,.79,-.255,.027,.12,.39)
  }
 }
}
const shelves:Family={
 category:'Office',tags:'bookshelf shelving rack bookcase open storage',
 variants:[['Library bookcase',1020,350,1840,32,'Walnut'],['Twin bay bookcase',1420,380,1940,46,'Oak'],
  ['Ladder shelf',820,450,1680,22,'Sage'],['Gallery shelving',1340,395,1560,34,'Oak']],
 styles:levels,
 build({panel,legs,books},v,k){
  const n=k+2
  shelfSupports({panel,legs},v)
  for(let i=0;i<=n;i++){
   const y=.047+.916*i/n,d=v===2?1-.52*i/n:1
   panel(0,y,(d-1)/2,1,.037,d)
   if(i===0||i===1)books(i?-.37:.079,y+.037,-.03,6,.75)
  }
 }
}
const dividers:Family={
 category:'Storage',tags:'shelf partition open cube storage room divider playroom',
 variants:[['Two bay divider',840,385,1410,21,'Oak'],['Three bay divider',1210,380,1430,30,'Sage'],
  ['Four bay divider',1660,410,1610,42,'Walnut'],['Five bay divider',1990,400,1710,51,'Oak']],
 styles:[['open grid',0],['basket row',4],['staggered doors',10],['lower drawers',15],['display band',2]],
 build({panel,front,part},v,k){
  for(const y of [0,.239,.479,.719,.97])panel(0,y,0,1,.03,1)
  for(const s of sides)panel(.488*s,.03,0,.024,.94,.96)
  bays(v+2,.952,(x,w,i)=>{
   if(i)panel(x-w/2,.03,0,.019,.94,.947)
   if(k===1){
    part(x,.03,.019,w-.04,.166,.842,'Sand','soft')
    part(x,.13,.446,.073,.021,.024,'Dark')
   }
   if(k===2)front(x,.273+(i%2)*.24,w-.01,.196)
   if(k===3)front(x,.033,w-.01,.201,true)
   if(k===4)panel(x,.51,-.459,w-.02,.21,.047,'Walnut')
  })
 }
}
const closets:Family={
 category:'Bedroom',tags:'almirah cupboard closet wardrobe doors storage',
 variants:[['Two door wardrobe',1060,580,2100,82,'Oak'],['Three door wardrobe',1590,600,2230,110,'Walnut'],
  ['Four door wardrobe',2040,620,2250,142,'Sage'],['Five door wardrobe',2400,615,2320,171,'Oak']],
 styles:[['full height',0],['top cupboards',9],['drawer row',15],['mirror insert',8],['double hanging',11]],
 build({shell,part,front,panel},v,k){
  shell(.043)
  const b=k===2?.267:.074,t=k===1?.775:.972
  bays(v+2,.944,(x,w,i)=>{
   if(i)panel(x-w/2,.07,0,.01,.9,.9)
   const pull=w*(i%2?-.31:.31)
   if(k===4){
    front(x,b,w,.444,false,pull)
    front(x,b+.45,w,.444,false,pull)
   }else front(x,b,w,t-b,false,pull)
   if(k===1)front(x,t,w,.193)
   if(k===2)for(const y of [.074,.172])front(x,y,w,.096,true)
   if(k===3&&i===1)part(x+w*.093,.132,.488,w*.62,.771,.01,'Sky')
  })
 }
}
const chests:Family={
 category:'Bedroom',tags:'drawer dresser bureau clothes bedroom chest storage',
 variants:[['Tallboy chest',740,480,1280,39,'Oak'],['Double dresser',1520,490,845,53,'Walnut'],
  ['Triple dresser',1780,510,890,71,'Sage'],['Raised chest',910,480,1050,38,'Oak']],
 styles:[['two rows',4],['three rows',8],['four rows',12],['five rows',16],['six rows',20]],
 build({shell,legs,front,panel},v,k){
  const b=v===3?.185:.05,n=k+2
  if(v===3)legs(b)
  shell(b,.963,0,1,v!==3)
  panel(0,.963,0,1,.037,1)
  const h=(.907-b)/n
  bays(v===3?1:v+1,.94,(x,w)=>{
   for(let i=0;i<n;i++)front(x,b+.028+i*h,w,h,true)
  })
 }
}
const shoes:Family={
 category:'Entryway',tags:'shoe rack cabinet footwear hall mudroom',
 variants:[['Shoe tower',720,345,1440,24,'Oak'],['Twin shoe cabinet',1130,385,1200,39,'Sage'],
  ['Shoe rack with tray',920,410,1250,34,'Walnut'],['Shoe and umbrella unit',1320,405,1290,42,'Oak']],
 styles:[['open shelves',0],['slatted fronts',7],['tilt doors',8],['lower drawers',10],['middle cubbies',4]],
 build({shell,panel,front,part},v,k){
  const t=v===2?.92:1,x=v===3?-.11:0,w=v===3?.78:1
  shell(.04,t,x,w)
  if(v===1)panel(0,.07,0,.02,.9,.91)
  if(v===2)for(const s of sides)panel(.481*s,t,0,.038,.08,.96)
  umbrellaStand({panel},v)
  const h=(t-.1)/5
  for(let i=0;i<5;i++){
   const y=.07+i*h
   if(i)panel(x,y,0,w-.052,.021,.895)
   shoeFront({panel,part,front},x,y,w,h,i,k)
  }
 }
}
export const storage=[media,shelves,dividers,closets,chests,shoes]

function shoeFront({panel,part,front}:Pick<Kit,'panel'|'part'|'front'>,x:number,y:number,w:number,h:number,i:number,k:number){
  if(k===1)for(const f of [.08,.38,.68])panel(x,y+f*h,.466,w-.06,h*.22,.037)
  if(k===2){
   panel(x,y,.464,w-.057,h-.009,.032)
   part(x,y+h*.68,.49,w*.33,.016,.019,'Brass')
  }
  if(k===3&&i<2)front(x,y,w-.057,h,true)
  if(k===4&&[1,2,3].includes(i))for(const s of sides)panel(x+w*.167*s,y,0,.014,h,.916)
}

function umbrellaStand({panel}:Pick<Kit,'panel'>,v:number){
 if(v===3){
  panel(.39,0,0,.22,.066,.94)
  for(const s of sides)panel(.479,.063,.394*s,.034,.626,.064)
  for(const s of sides)panel(.39,.62,s*.398,.22,.062,.066)
  panel(.479,.62,0,.034,.062,.814)
 }
}

function shelfSupports({panel,legs}:Pick<Kit,'panel'|'legs'>,v:number){
 if(v===3)legs(.966,'Walnut',.457,.405,.044)
 else for(const s of sides)panel(s*.484,0,v===2?-.315:0,.032,1,v===2?.31:.995)
 if(v===1)panel(0,.03,0,.024,.97,.95)
 if(v<2)panel(0,.04,-.483,.94,.94,.03)
 if(v===2)for(const s of sides)panel(s*.484,0,.32,.032,.32,.1)
}

function mediaBays({panel,front}:Pick<Kit,'panel'|'front'>,v:number,k:number,b:number,h:number){
 for(const s of sides){
  panel(.235*s,b,0,.018,h,.9)
  if(k===2)front(.352*s,b,.228,h,false,-s*.07)
  if(k===3||k===1)for(const f of (k===3?[0]:[0,.5]))front(.352*s,b+h*f,.23,h/2,true)
  if(v===3)for(const f of [.25,.75])panel(.35*s,b+f*h,0,.205,.024,.875)
 }
}
