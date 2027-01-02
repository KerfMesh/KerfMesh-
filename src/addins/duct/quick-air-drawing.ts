import {airSpeed} from '../../sdk/airflow'
import type {FanComparison} from './fan-curves'
import {displayFlow} from './run-base'
import {copper,dimension,group,illustration,ink,inside,label,metal,path,steel,teal} from './quick-drawing'

function circle(x:number,y:number,r:number,fill:string,stroke=ink){
 return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`
}
export function sizing(diameter:number,suggested:number|undefined,speed:number,flow:number,target:number){
 const scale=66/Math.max(diameter,suggested??0)
 function section(x:number,size:number,title:string,velocity:number){
  const r=size*scale
  return label(x,25,title)+circle(x,109,r,steel)+circle(x,109,r*.9,inside)+
   label(x,206,'Ø'+size+' mm')+label(x,244,velocity.toFixed(2)+' m/s','middle',velocity>target?copper:teal,24)
 }
 const next=suggested?section(354,suggested,'Suggested',airSpeed(flow/3600,Math.PI*(suggested/2000)**2)):
  label(354,113,'No stock size')+label(354,145,'up to Ø800 mm')
 return illustration('Diameter comparison',metal(section(126,diameter,'Entered',speed)+next),
  'Speed target '+target+' m/s · '+(speed<=target?'Within target':'Above target'))
}
export function extraction(length:number,rate:number,q:number){
 const w=134+246*length/(length+1600),a=w/2
 const shell=metal(path('-39 0h78v41h-78Z',steel)+
  path(`-66 41h132L${a} 99H${-a}Z`,steel)+path(`${-a} 99h${w}v10h${-w}Z`,ink))
 const lines=Array.from({length:5},(_,i)=>{
  const x=(i-2)*a*.38,y=162+46*q/(q+1600)
  return path(`${x} ${y}Q${x} 155 ${x*.77} 122m-8 12l8 -12 8 12`,'none',teal,3)
 }).join('')
 return illustration('Exhaust airflow',group(240,10,shell+lines+group(0,238,dimension(w,length+' mm'))),
  `${+(length/1000).toFixed(5)} m × ${rate} L/s per m = ${+(q/3.6).toFixed(2)} L/s`)
}

export function curves(result:FanComparison,flow:number,pa:number,unit:string){
 const {rows,suggested}=result
 const points=rows.flatMap(r=>r.points)
 const maxQ=Math.max(flow,...points.map(p=>p.flow)),maxP=Math.max(pa,...points.map(p=>p.pa))
 const x=(q:number)=>78+352*q/maxQ,y=(p:number)=>206-168*p/maxP
 const grid=[0,.5,1].map(t=>path(`78 ${y(t*maxP)}H430M${x(t*maxQ)} 38V206`,'none','#a9c5bb')+
  label(66,y(t*maxP)+6,String(Math.round(t*maxP)),'end',ink,18)+
  label(x(t*maxQ),231,String(Math.round(displayFlow(t*maxQ,unit))),'middle',ink,18)).join('')
 const traces=rows.map(r=>path(r.points.map(p=>x(p.flow)+' '+y(p.pa)).join('L'),'none',
  r===suggested?teal:'#647d80',r===suggested?5:2)).reverse().join('')
 const duty=path(`78 ${y(pa)}H${x(flow)}V206`,'none',copper,2)
 const op=suggested?.operating
 const mark=op?circle(x(op.flow),y(op.pa),4,teal,'#fff'):''
 const body=grid+label(78,22,'Pa')+label(254,260,unit)+traces+'<g stroke-dasharray="5 6">'+duty+'</g>'+
  circle(x(flow),y(pa),6,'#fff',copper)+mark
 const legend=circle(151,15,6,'#fff',copper)+label(164,21,'Requested','start',ink,18)+
  (op?circle(303,15,5,teal,teal)+label(317,21,'Operating','start',ink,18):'')
 return illustration('S&P fan curves',body+legend,'Requested '+ +displayFlow(flow,unit).toFixed(1)+' '+unit+' at '+pa+' Pa')
}
