import type {straight} from './run-base'
import type {Canopy} from './hood'
import {dimension,group,illustration,ink,inside,label,metal,path,steel,teal} from './quick-drawing'

type Run=ReturnType<typeof straight>
const ellipse=(x:number,r:number,fill:string)=>
 `<ellipse cx="${x}" rx="${r*.43}" ry="${r}" stroke="${ink}" stroke-width="1.5" fill="${fill}"/>`
function tube(l:number,h:number){
 const r=h/2
 const arc=(x:number)=>`${x} ${-r}a${r*.43} ${r} 0 0 0 0 ${h}`
 return path(arc(0)+'h'+l+'v-'+h+'Z',steel)+[6,l*.48,l*.48+5,l-7].map(x=>
  path(arc(x),'none','#56797b',2)+path(arc(x+2),'none','#f8ffff')).join('')+
  ellipse(l,r,'#b5d3d3')+ellipse(l,r-5,inside)
}
function folded(l:number,w:number,h:number){
 const a=w/2,b=w*.295,c=h/2
 const face=`l${w} ${-2*b}v${h}l${-w} ${2*b}Z`
 const band=(x:number)=>`${x+a} ${-b-c}l${-w} ${2*b}v${h}`
 return path(`${-a} ${b-c}l${w} ${-2*b}h${l}l${-w} ${2*b}Z`,'#d0e8e8')+
  path(`${-a} ${b-c}v${h}h${l}v${-h}Z`,steel)+
  path(`${-a} ${b-c}l${l} ${h}m${-l} 0l${l} ${-h}`,'none','#678b904f')+
  [5,l*.5,l-6].map(x=>path(band(x),'none','#729396',5)+path(band(x+1),'none','#fff')).join('')+
  path(`${l-a} ${b-c}`+face,inside)+
  path(`${l-a+3} ${b-c+2}l${w-6} ${6-2*b}v${h-7}l${6-w} ${2*b-6}Z`,'none','#a5d8d0',3)
}
// Widths are proportional to the developed faces. A seam is added only once.
function strip(p:Run['profile'],width:number,h:number){
 const base=width*p.perimeterMm/p.blankMm
 const folds=p.round?'':[p.width,p.width+p.height,2*p.width+p.height].map(n=>
  path(`${width*n/p.blankMm} 0v${h}`,'none','#365f62')).join('')
 const seam=base<width?path(`${base} 0H${width}v${h}H${base}Z`,teal,teal):''
 return path(`0 0h${width}v${h}h${-width}Z`,steel)+seam+'<g stroke-dasharray="5 5">'+folds+'</g>'
}
export function duct(r:Run){
 const p=r.profile,len=r.route.lengthM
 // Length and section have independent display scales to keep short and long runs legible.
 const l=144+155*len/(len+3),size=Math.max(p.width,p.height),scale=(75+98*size/(size+375))/size
 const w=Math.max(18,p.width*scale*.82),h=Math.max(18,p.height*scale*.84)
 const body=p.round?tube(l,h):folded(l,w,h)
 const zoom=Math.min(1,152/(h+(p.round?0:w*.59)+l*.19))
 const section=group(240,91,`<g transform="scale(${zoom})">${group(-l/2,0,body)}</g>`,10)
 const art=metal(section+group(50,187,strip(p,380,30)))+
  label(240,251,len+' m × '+ +p.blankMm.toFixed(1)+' mm blank')
 return illustration('Duct and flat blank',art,p.label+' · '+r.v.gauge+' mm sheet · '+r.v.seam+' mm seam')
}
export function blank(r:Run){
 const {profile:p,v}=r
 const width=380/(1+v.waste/100),extra=380-width
 const allowance=path(`${width} 0h${extra}v120h${-extra}Z`,'#f3c596','#b36a30')
 const body=group(50,76,metal(strip(p,width,120)+(extra?allowance:'')))+
  group(50+width/2,56,dimension(width,+p.blankMm.toFixed(1)+' mm'))+
  label(240,237,r.route.lengthM+' m run  ·  '+v.waste+'% extra')
 return illustration('Sheet allowance',body,p.label+' · '+r.sheetM2.toFixed(3)+' m² before extra stock')
}
function canopyBody(r:Canopy){
 const s=Math.min(350/(r.l+.45*r.d),148/(r.h+.31*r.d))
 const w=r.l*s,d=r.d*s,y=r.h*s,f=r.front*s,a=r.side*s
 const side=(x:number,z:number,h=0)=>[x+.45*z,-h-.31*z].join(' ')
 const A=side(a,f,y),B=side(w-a,f,y),C=side(w-a,f+r.depth*s,y)
 const D=side(a,f+r.depth*s,y),E=side(w,d)
 const cut=r.cut!,u=a+cut.x*s,v=f+cut.y*s
 const hole=path(`${side(u,v,y)}h${cut.w*s}l${.45*cut.d*s} ${-.31*cut.d*s}h${-cut.w*s}Z`,inside)
 const x=240-(w+.45*d)/2,base=121+(y+.31*d)/2
 const cx=x+u+cut.w*s/2+.45*(v+cut.d*s/2),cy=base-y-.31*(v+cut.d*s/2)
 const outlet=path(`${cx} ${cy}V35h45`,'none',teal,2)+label(240,24,cut.w+' × '+cut.d+' mm outlet')
 return group(x,base,metal(
  path(`0 0H${w}L${B} ${A}Z`,steel)+path(`${w} 0L${E} ${C} ${B}Z`,'#659093')+
  path(`${A}L${B} ${C} ${D}Z`,'#d6ebea')+hole+
  path(`0 0H${w}L${E}v9l${-.45*d} ${.31*d}H0Z`,ink)))+outlet+group(x+w/2,244,dimension(w,r.l+' mm rim'))
}
export function hood(r:Canopy,style:string){
 return illustration(style+' canopy',canopyBody(r),r.d+' mm deep · '+r.h+' mm rise · '+r.top+' mm top')
}
