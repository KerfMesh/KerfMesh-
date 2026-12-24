import {sides,type Render} from './model'

export const dining={
 'Dining table':({legs,panel})=>{
  legs(.937,undefined,.414,.385,.062)
  for(const s of sides){
   panel(0,.804,.384*s,.824,.132,.039)
   panel(.412*s,.804,0,.038,.132,.764)
  }
  panel(0,.936,0,1,.064,1,undefined,'soft')
 },
 'Pedestal table':({part,panel})=>{
  panel(0,0,0,.563,.076,.563,'Walnut','tube')
  part(0,.076,0,.358,.04,.358,'Brass','tube')
  panel(0,.116,0,.303,.812,.303,'Walnut','tube')
  panel(0,.928,0,1,.072,1,undefined,'tube')
 },
 'Dining chair':({panel,cushion})=>{
  for(const s of sides){
   panel(s*.4,0,-.426,.082,.975,.082)
   panel(s*.4,0,.4,.082,.454,.082)
  }
  panel(0,.45,0,1,.063,.932,undefined,'soft')
  cushion(0,.513,.036,.913,.055,.838,'Linen')
  for(let i=-2;i<=2;i++)panel(i*.124,.505,-.427,.043,.431,.045)
  panel(0,.912,-.424,1,.088,.115,undefined,'soft')
 },
 'Bar stool':({legs,panel,cushion,part})=>{
  legs(.875,undefined,.285,.285,.097)
  for(const s of sides){
   part(0,.28,s*.286,.578,.031,.045,'Brass')
   part(s*.286,.28,0,.046,.031,.578,'Brass')
  }
  panel(0,.875,0,1,.06,1,undefined,'tube')
  cushion(0,.935,0,.953,.065,.953,'Linen','tube')
 },
 Sideboard:({shell,front,panel})=>{
  shell(.101)
  for(const s of sides){
   panel(.16*s,.129,0,.015,.84,.912)
   front(s*.321,.134,.303,.83,false,-s*.117)
  }
  for(let i=0;i<3;i++)front(0,.134+.277*i,.31,.277,true)
 },
 'Serving cart':({panel,part})=>{
  for(const s of sides)for(const t of sides){
   part(s*.435,0,t*.396,.102,.096,.152,'Dark','ball')
   panel(s*.435,.077,t*.396,.047,.923,.064,undefined,'tube')
  }
  for(const y of [.115,.48,.851]){
   panel(0,y,0,1,.037,1)
   for(const s of sides)part(0,y+.037,.471*s,.976,.041,.025,'Brass')
  }
  for(const s of sides)part(.435*s,.96,0,.051,.04,.856,'Brass','soft')
 }
} satisfies Record<string,Render>
