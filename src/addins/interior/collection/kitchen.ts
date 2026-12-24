import {sides,type Render} from './model'

export const kitchen={
 'Kitchen island':({panel,front})=>{
  panel(0,0,.09,.84,.112,.621,'Walnut')
  panel(0,.112,.09,.902,.82,.688)
  for(const s of sides){
   front(.221*s,.116,.438,.804,false,-s*.183)
   panel(.443*s,.112,-.309,.02,.811,.128)
  }
  panel(0,.932,0,1,.068,1,'Stone','soft')
 },
 Pantry:({shell,front,panel,part})=>{
  shell(.047)
  panel(0,.65,0,.94,.024,.922)
  front(0,.078,.948,.575,false,.348)
  front(0,.679,.948,.295,false,.348)
  for(let i=-3;i<=3;i++)part(i*.077,.852,.491,.034,.058,.012,'Espresso')
 },
 'Sink unit':({shell,front,part,panel})=>{
  shell(.065,.724)
  for(const s of sides){
   front(s*.237,.101,.469,.586,false,-s*.164)
   panel(.386*s,.724,0,.228,.043,1,'Stone')
  }
  panel(0,.724,-.396,.544,.043,.208,'Stone')
  panel(0,.724,.406,.544,.043,.188,'Stone')
  part(0,.726,.01,.543,.009,.602,'Dark','soft')
  part(0,.735,.01,.475,.007,.518,'Sand','soft')
  part(0,.742,.01,.076,.003,.114,'Dark','tube')
  part(0,.767,-.39,.036,.233,.061,'Brass','tube')
  part(0,.968,-.214,.036,.032,.38,'Brass','soft')
  part(0,.91,-.053,.036,.078,.058,'Brass','tube')
 },
 'Drawer base':({shell,front,panel})=>{
  shell(.083,.955)
  for(let i=0;i<2;i++)front(0,.115+i*.312,.944,.312,true)
  front(0,.739,.944,.19,true)
  panel(0,.955,0,1,.045,1,'Stone')
 },
 'Hob unit':({shell,front,part,panel})=>{
  shell(.082,.922)
  front(0,.114,.942,.418,true)
  front(0,.534,.942,.352,true)
  panel(0,.922,0,1,.044,1,'Stone')
  part(0,.966,0,.883,.018,.819,'Dark','soft')
  for(const s of sides)for(const t of sides){
   const r=t===s?.296:.221
   part(s*.218,.984,t*.193,r,.011,r*1.17,'Sand','tube')
   part(s*.218,.995,t*.193,r*.876,.005,r*1.04,'Dark','tube')
  }
 },
 'Wine rack':({shell,panel})=>{
  shell(.065)
  for(let i=1;i<=4;i++)panel(0,.081+.18*i,0,.948,.023,.887)
  for(let i=-1;i<=1;i++)panel(.235*i,.09,0,.029,.884,.909)
 }
} satisfies Record<string,Render>
