import {sides} from './model'
import {bays,type Family,type Kit} from './family'

const carts:Family={
 category:'Utility',tags:'utility cart trolley rolling kitchen tea bar serving',
 variants:[['Tea trolley',760,480,860,15,'Oak'],['Bar trolley',870,520,955,19,'Walnut'],
  ['Laundry cart',710,455,895,16,'Sage'],['Kitchen cart',940,555,905,27,'Oak']],
 styles:[['two trays',0],['three trays',4],['drawer top',5],['bottle rails',2],['split lower tray',3]],
 build({panel,part,front},v,k){
  const top=v===3?.94:.81
  for(const s of sides)for(const r of sides){
   part(s*.419,0,r*.39,.086,.105,.125,'Dark','ball')
   panel(s*.419,.09,r*.39,.05,top-.09,.07)
  }
  for(const y of [.143,top])panel(0,y,0,1,.06,1)
  if(k===1)panel(0,.47,0,1,.047,.976)
  if(k===2){
   panel(0,top-.164,0,.811,.164,.879)
   front(0,top-.16,.823,.16,true)
  }
  if(k===3)for(const s of sides)part(0,.405,.39*s,.847,.036,.042,'Brass')
  if(k===4)panel(0,.2,0,.04,top-.2,.943)
  cartHandles({panel,part},v)
 }
}
function pot({panel,part,add}:Kit,x:number,y:number,w:number,h:number){
 panel(x,y,0,w,.57*h,.87,undefined,'tube')
 part(x,y+.57*h,0,w*.92,.018*h,.798,'Espresso','tube')
 part(x,y+.58*h,0,w*.076,.326*h,.08,'Olive','tube')
 part(x,y+.69*h,0,w*.708,.31*h,.6,'Leaf','ball')
 for(const s of sides)part(x+s*.241*w,y+.614*h,.069,w*.368,.211*h,.46,'Olive','ball')
 add('Plant',1)
}
const planters:Family={
 category:'Garden',tags:'indoor garden pots planter stand greenery balcony shelf',
 variants:[['Single planter stand',465,430,970,9,'Oak'],['Twin planter stand',815,435,990,16,'Walnut'],
  ['Triple planter stand',1110,385,890,20,'Sage'],['Four pot stand',1520,420,1140,27,'Stone']],
 styles:[['open frame',0],['lower shelf',3],['panel base',5],['plinth base',6],['cubby base',7]],
 build(m,v,k){
  const {panel,legs}=m
  panel(0,.464,0,1,.036,1)
  if(k<2)legs(.464)
  if(k===1)panel(0,.159,0,.914,.036,.953)
  if(k===3)panel(0,0,0,.758,.464,.805)
  if(k===2||k===4)for(const s of sides)panel(s*.45,0,0,.053,.464,.945)
  if(k===4){
   panel(0,.03,0,.904,.033,.925)
   panel(0,.063,0,.046,.401,.92)
  }
  bays(v+1,.975,(x,w)=>pot(m,x,.5,w*.9,.5))
 }
}
const lamps:Family={
 category:'Lighting',tags:'lighting floor lamp reading light shade standing lamp',
 variants:[['Drum floor lamp',435,435,1610,8,'Oak'],['Square floor lamp',395,395,1470,7,'Walnut'],
  ['Twin shade lamp',680,395,1660,10,'Sage'],['Globe floor lamp',435,435,1570,9,'Stone']],
 styles:[['disc base',0],['stacked base',2],['open frame',3],['shelf stand',4],['column base',1]],
 build({panel,part},v,k){
  lampBase({panel},k)
  if(k!==2&&k!==3)panel(0,.041,0,.082,.671,.094,undefined,'tube')
  if(v===2)part(0,.711,0,.56,.027,.084,'Brass')
  bays(v===2?2:1,1,(x,w)=>{
   part(x,.711,0,w*.1,.083,.095,'Brass','tube')
   const form=v===1?'box':v===3?'ball':'tube'
   part(x,.768,0,w*.94,.232,.94,'Ivory',form)
   if(v!==3)part(x,.77,0,w*.948,.014,.956,'Brass',form)
  })
 }
}
export const accents=[carts,planters,lamps]

function lampBase({panel}:Pick<Kit,'panel'>,k:number){
 const base=k<2?'tube':'box'
 panel(0,0,0,.72,.041,.82,undefined,base)
 if(k===1)for(let i=0;i<3;i++)panel(0,.041+i*.046,0,.62-i*.123,.046,.69-i*.123,undefined,'tube')
 if(k===2||k===3){
  for(const s of sides)panel(s*.24,.041,0,.063,.644,.09)
  panel(0,.685,0,.562,.026,.12)
 }
 if(k===3)for(const y of [.213,.442])panel(0,y,0,.694,.026,.708)
 if(k===4)panel(0,.041,0,.364,.537,.42)
}

function cartHandles({panel,part}:Pick<Kit,'panel'|'part'>,v:number){
 if(v!==3)for(const s of sides){
  for(const r of sides)panel(.422*s,.87,.392*r,.043,.13,.053)
  part(.422*s,.963,0,.047,.037,.837,'Brass')
 }
 if(v===1)for(const r of sides)panel(0,.87,r*.462,.96,.083,.058)
 if(v===2)for(const s of sides)for(const y of [.246,.334,.422,.51])panel(s*.417,y,0,.033,.056,.795)
}
