import type {Definition} from '../../../sdk/studio'
import type {Finish} from '../finish-colors'
import type {Item} from '../design'
import {bedroom} from './bedroom'
import {living} from './living'
import {dining} from './dining'
import {kitchen} from './kitchen'
import {work} from './work'
import {model} from './model'

const forms={...bedroom,...living,...dining,...kitchen,...work}
export type Product=keyof typeof forms
type Dimensions=[number,number,number]
type Spec=[size:Dimensions,kg:number,material:Finish,keywords:string]
// Default envelope in millimetres, ordered width, depth, height.
const specs:Record<Product,Spec>={
 'Platform bed':[[1620,2130,1050],74,'Oak','double queen cot mattress bedroom'],
 'Storage bed':[[1910,2160,1120],115,'Walnut','king double cot drawer mattress'],
 'Bunk bed':[[1040,2100,1800],92,'Oak','kids children twin ladder cot'],
 Nightstand:[[480,430,560],14,'Walnut','bedside table end table drawer'],
 Wardrobe:[[1500,620,2180],118,'Walnut','closet cupboard almirah clothes'],
 'Dressing table':[[1120,480,1580],43,'Oak','vanity mirror dresser makeup'],
 Armchair:[[880,860,930],26,'Sage','lounge chair reading sofa single seater'],
 Ottoman:[[610,610,430],9,'Leather','pouf footrest stool'],
 'Chaise longue':[[840,1670,850],39,'Linen','lounger daybed sofa divan'],
 'TV unit':[[1860,430,530],41,'Oak','TV stand television console media cabinet'],
 Bookshelf:[[930,340,1910],45,'Walnut','bookcase open book rack study library'],
 'Nesting tables':[[930,520,550],17,'Oak','coffee side tables stack'],
 'Dining table':[[1800,940,760],46,'Walnut','six seater rectangular dinner'],
 'Pedestal table':[[1120,1120,750],38,'Stone','round dining table cafe breakfast'],
 'Dining chair':[[470,535,925],7,'Oak','seat spindle back'],
 'Bar stool':[[430,430,755],6,'Walnut','counter chair high seat kitchen'],
 Sideboard:[[1740,470,860],68,'Sage','buffet crockery cabinet storage'],
 'Serving cart':[[830,460,890],18,'Oak','kitchen trolley bar tea cart'],
 'Kitchen island':[[1720,940,910],109,'Oak','breakfast counter worktop'],
 Pantry:[[640,610,2130],76,'Walnut','tall cabinet larder cupboard'],
 'Sink unit':[[920,600,1190],52,'Sage','basin tap wash counter cabinet'],
 'Drawer base':[[800,600,900],48,'Oak','modular kitchen cabinet drawers'],
 'Hob unit':[[900,620,920],61,'Walnut','cooktop stove cooking range cabinet'],
 'Wine rack':[[620,370,880],21,'Oak','bottle storage cellar'],
 'Writing desk':[[1420,670,760],38,'Oak','study table computer workstation'],
 'Office chair':[[670,670,1060],15,'Leather','task chair desk swivel seat'],
 'Filing unit':[[510,580,1210],36,'Sage','file cabinet drawers storage'],
 'Cubby shelf':[[1120,390,1120],33,'Oak','cube storage divider bookcase kids'],
 'Shoe rack':[[1040,395,485],21,'Walnut','entryway shoe bench footwear'],
 'Hall tree':[[940,465,1980],42,'Oak','entryway coat rack hooks bench mudroom']
}
function category(key:Product){
 if(Object.hasOwn(bedroom,key))return 'Bedroom'
 if(Object.hasOwn(living,key))return 'Living room'
 if(Object.hasOwn(dining,key))return 'Dining'
 if(Object.hasOwn(kitchen,key))return 'Kitchen'
 return key==='Shoe rack'||key==='Hall tree'?'Entryway':'Office'
}
// Scale 70–145% of nominal, rounding inward to whole centimetres.
function range(mm:number){
 return [Math.max(.3,Math.ceil(mm*7/100)/100),Math.floor(mm*145/1000)/100]
}
function product(id:Product){
 const [[w,d,h],mass,finish,tags]=specs[id]
 const fabric=finish==='Leather'||finish==='Linen'||id==='Armchair'
 const definition:Definition={id,name:id,version:'1.0.0',mode:'3d',category:category(id),
  tags:[tags,'furniture'],materials:[finish],symbol:fabric?'◒':'▥',
  description:[w,d,h].join(' × ')+' mm · '+finish+' · ~'+mass+' kg'}
 return {definition,mass,width:w/1000,depth:d/1000,height:h/1000,finish,
  limits:{width:range(w),depth:range(d),height:[range(h)[0],Math.min(2.4,range(h)[1])]},
  finishes:fabric?['Linen','Sage','Leather']:['Walnut','Oak','Stone','Sage'],
  build(p:Item,draw?:Parameters<typeof model>[1]){
   const m=model(p,draw)
   forms[id](m)
   return m.totals
  }}
}
export const products=new Map((Object.keys(forms) as Product[]).map(id=>[id,product(id)]))
export const definitions=Array.from(products.values(),v=>v.definition)
