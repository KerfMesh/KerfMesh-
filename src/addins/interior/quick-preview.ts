import {quantities,quote,type Design,type Item} from './design'
import {money} from './format'
import type {Plan} from './quick-plan'

const m=(n:number)=>+n.toFixed(4)+' m'
const area=(n:number)=>+n.toFixed(2)+' m²'
const gap=(n:number)=>+((n*100).toFixed(2))+' cm'
const ink='#183d38',wood='#c88951'
const rect=(x:number,y:number,w:number,h:number,fill:string,r=0)=>
 `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" rx="${r}"/>`
function detail(kind:string){
 if(kind==='Sofa')return rect(0,0,100,100,'#31756c',9)+
  [7,36,65].map(y=>rect(22,y,76,28,'#92c5b2',6)+rect(5,y,18,28,'#6ba898',5)).join('')
 if(kind==='Planter')return [0,60,120].map(a=>`<ellipse transform="rotate(${a} 50 50)" cx="50" cy="50" rx="22" ry="57" fill="#47856b"/>`).join('')
 if(kind==='Hob unit')return rect(10,8,80,84,ink,4)+[32,68].map(x=>[28,72].map(y=>
  `<circle cx="${x}" cy="${y}" r="14" fill="none" stroke="#bdc7b8"/>`).join('')).join('')
 if(kind==='Sink unit')return rect(14,20,72,68,'#acbfb4',8)+rect(48,5,5,34,ink)
 if(kind==='Wardrobe')return rect(49,0,2,100,'#95623d')+rect(44,41,2,16,ink)+rect(54,41,2,16,ink)
 if(kind==='Kitchen island'||kind==='Table')return rect(68,28,18,45,wood,8)+rect(14,18,24,24,'#477d65',12)
 return rect(8,78,84,5,'#845536')
}
type Piece=Pick<Item,'x'|'z'|'kind'|'width'|'depth'|'height'>
function piece(p:Piece,s:number,front:boolean,h:number){
 const w=p.width*s,b=(front?p.height:p.depth)*s,x=p.x*s-w/2,y=front?h-b:p.z*s-b/2
 const fill=['Kitchen island','Table','Sink unit'].includes(p.kind)?'#fffdf0':wood
 return rect(x+1.5,y+2,w,b,'#392d222b',2)+
  `<g transform="translate(${x} ${y}) scale(${w/100} ${b/100})" stroke="#674128" stroke-width=".9">
   ${rect(0,0,100,100,fill,2)}${detail(p.kind)}</g>`
}
function openings(r:Design['room'],s:number,w:number){
 if(!r.openings)return ''
 const size=r.doorWidth*s,x=w-r.doorRight*s-size,z=r.windowBack*s
 return rect(-6,z,7,r.windowWidth*s,'#f1ffff')+rect(-3,z,2,r.windowWidth*s,'#65b7b5')+
  rect(x,-6,size,7,'#f5eade')+rect(x,0,2,size,ink)+
  `<path d="M${x} ${size} a${size} ${size} 0 0 0 ${size} -${size}" fill="none" stroke="#5b6e63" stroke-dasharray="3 2"/>`
}
function dimension(n:number,pixels:number){
 return `<g stroke="#65948b" stroke-width="1.2"><path d="M0 -9v-13 M0 -15H${pixels}m0 -7v13"/></g>
  <text x="${pixels/2}" y="-23" fill="${ink}" text-anchor="middle" font-size="17" font-weight="650">${m(n)}</text>`
}
// All coordinates and labels are derived from validated numbers and local presets.
function drawing({d,blocks}:Plan,front:boolean){
 const r=d.room,y=front?r.height:r.depth,s=Math.min(360/r.width,213/y),w=r.width*s,h=y*s
 return `<svg aria-hidden="true" viewBox="0 0 460 284">
  <defs><pattern id="oak" width="80" height="24" patternUnits="userSpaceOnUse">
  <path d="M0 0h80M0 12h80M24 0v12m40 0v12" fill="none" stroke="#cca071" opacity=".4"/></pattern></defs>
  <g transform="translate(${249-w/2} ${160-h/2})">
  ${dimension(r.width,w)}<g transform="translate(0 ${h})rotate(-90)">${dimension(y,h)}</g>
  ${rect(-5,-5,w+10,h+10,ink,2)}${rect(0,0,w,h,'#f6ead7')}${front?'':rect(0,0,w,h,'url(#oak)')}
  ${openings(r,s,w)}${[...d.parts,...blocks].map(p=>piece(p,s,front,h)).join('')}
  </g></svg>`
}
function budget(d:Design){
 const q=quote(d),total=q.total!,left=q.variance!
 const bar=(v:number,color:string)=>`<i style="width:${v*100/total}%;background:${color}"></i>`
 const row=(name:string,value:number)=>`<div>${name}<b>${money(value)}</b></div>`
 const chart=`<div class="breakdown"><span>${bar(q.subtotal,ink)}${bar(q.gross-q.subtotal,wood)}${bar(q.tax,'#70b7aa')}</span>
 ${row('Materials',q.subtotal)}${row('Labour & delivery',q.gross-q.subtotal)}${row('Tax',q.tax)}</div>`
 return {chart,title:'Cost breakdown',value:money(total),label:'Room estimate',detail:money(Math.abs(left))+(left>=0?' left':' over budget'),
  note:d.parts.length?'Illustrative rates include sample furniture, finishes, door and window.':'Sample furniture does not fit. Estimate covers finishes, door, window and charges.'}
}
function metrics(key:string,{d,blocks}:Plan){
 const r=d.room,p=blocks[0]??d.parts[0]
 const sides=p?gap((r.width-p.width)/2):''
 const note='Centred on a blank wall. Check door swing and trim.'
 if(key==='wardrobe')return {label:'Each side',value:sides,detail:area(p.width*p.depth)+' footprint',note}
 if(key==='place')return {label:'Each end',value:gap((r.depth-p.depth)/2),detail:sides+' each side',
  note:'Centred sofa in a room without openings. Tap Place in the app to confirm.'}
 if(key==='kitchen')return {label:'Narrowest aisle',value:gap(Math.min((r.width-p.width)/2,r.depth-p.z-p.depth/2)),detail:sides+' each side',
  note:'Wall units and island only. Allow space for doors and appliances.'}
 const a=quantities(d)
 const layout=d.parts.length?'Furnished':key==='plan-2d'?'Empty plan':'Opens unfurnished to fit'
 return {label:'Floor area',value:area(a.floor),detail:area(a.wall)+' net walls',note:layout+' · Wall area excludes the fitted sample door and window.'}
}
declare const __ROOM_GUIDE__:string
export function preview(request:string,p:Plan){
 const key=typeof __ROOM_GUIDE__==='undefined'?request:__ROOM_GUIDE__
 if(key==='budget')return budget(p.d)
 const front=key==='wardrobe'
 return {...metrics(key,p),title:front?'Front elevation':'Floor plan',chart:drawing(p,front)}
}
