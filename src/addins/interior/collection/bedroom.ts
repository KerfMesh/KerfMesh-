import {sides,type Render} from './model'

export const bedroom={
 'Platform bed':({panel,cushion,legs,part})=>{
  legs(.12)
  panel(0,.12,0,1,.17,1)
  panel(0,.26,-.473,1,.74,.054)
  for(const s of sides){
   cushion(s*.238,.38,-.433,.467,.56,.038,'Linen')
   cushion(s*.23,.51,-.273,.382,.116,.185,'Linen')
  }
  cushion(0,.29,.03,.96,.23,.926,'Linen')
  part(0,.51,.169,.973,.056,.65,'Cream','soft')
  part(0,.565,.33,.98,.033,.194,'Rust','soft')
 },
 'Storage bed':({panel,cushion,part,add})=>{
  panel(0,0,0,.94,.07,.92)
  panel(0,.07,0,.934,.295,1)
  panel(0,.365,0,1,.05,1)
  panel(0,.415,-.468,1,.585,.064)
  for(let i=0;i<9;i++)panel((i-4)*.107,.47,-.424,.092,.49,.024)
  for(const s of sides){
   cushion(s*.22,.63,-.285,.39,.108,.19,'Linen')
   for(const z of [-.23,.23]){
    panel(s*.48,.077,z,.026,.272,.445)
    part(s*.496,.275,z,.008,.022,.11,'Brass')
    add('Slides',1);add('Pull',1)
   }
  }
  cushion(0,.415,.032,.962,.215,.913,'Linen')
  part(0,.63,.185,.966,.05,.608,'Sage','soft')
 },
 'Bunk bed':({panel,cushion})=>{
  for(const s of sides){
   for(const t of sides)panel(.46*s,0,.476*t,.08,1,.048)
   for(const y of [.25,.36,.83,.94])panel(0,y,.478*s,.88,.045,.04)
   for(const y of [.83,.94])panel(.459*s,y,s<0?0:-.125,.05,.045,s<0?.92:.65)
  }
  for(const y of [.1,.67]){
   panel(0,y,0,.98,.058,.936)
   cushion(0,y+.058,0,.92,.091,.897,'Linen')
   cushion(0,y+.149,-.33,.615,.052,.162,'Sage')
  }
  for(const z of [.188,.423])panel(.47,0,z,.06,.99,.023)
  for(let i=1;i<=6;i++)panel(.47,.12*i,.305,.044,.023,.218)
 },
 Nightstand:({shell,front,panel,legs})=>{
  legs(.18)
  shell(.18,.76,0,1,false)
  panel(0,.76,0,1,.05,1)
  front(0,.212,.945,.25,true)
  front(0,.474,.945,.25,true)
  for(const s of sides)panel(.473*s,.81,-.04,.045,.19,.9)
  panel(0,.81,-.47,.92,.19,.05)
 },
 Wardrobe:({shell,front,panel})=>{
  shell()
  for(const s of sides)front(s*.236,.09,.47,.88,false,-s*.194)
  for(let i=0;i<8;i++)panel(-.422+i*.031,.112,.491,.014,.836,.016)
 },
 'Dressing table':({legs,panel,front,part})=>{
  legs(.364)
  panel(0,.364,0,.964,.118,.895)
  panel(0,.482,0,1,.027,1)
  for(const s of sides)front(.24*s,.366,.48,.114,true)
  panel(0,.509,-.425,.675,.491,.068)
  part(0,.535,-.386,.614,.441,.012,'Sky')
  for(const s of sides)for(let i=0;i<5;i++)part(s*.312,.555+.092*i,-.36,.035,.026,.06,'Cream','ball')
 }
} satisfies Record<string,Render>
