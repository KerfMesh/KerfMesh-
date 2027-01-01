import type {DrawingSheet} from '../../sdk/drawing-output'
import type {Blank} from './fabrication'
import {rect,type XY} from './fabrication-flat'

const mm=(n:number)=>+n.toFixed(3)
function loop(s:DrawingSheet,points:XY[],x:number,y:number){
 for(const [i,[u,v]] of points.entries()){
  const [a,b]=points[(i+1)%points.length]
  s.lines.push(['CUT',x+u,y+v,x+a,y+b])
 }
}
function draw(s:DrawingSheet,p:Blank,x:number,y:number){
 loop(s,p.outline,x,y)
 const h=p.hole
 if(h?.type==='Round')s.circles!.push(['CUT',x+h.x+h.w/2,y+h.y+h.d/2,h.w/2])
 else if(h)loop(s,rect(h.w,h.d),x+h.x,y+h.y)
 for(const {a,b,label} of p.folds){
  const layer=label.includes('Down')?'BEND_DOWN':'BEND_UP'
  s.lines.push([layer,x+a[0],y+a[1],x+b[0],y+b[1]])
 }
 if(p.seam){
  const at=x+p.widthMm-p.seam
  s.lines.push(['SEAM',at,y,at,y+p.heightMm])
 }
}
function dimensions(s:DrawingSheet,p:Blank,x:number,y:number){
 const f=s.font!,w=p.widthMm,h=p.heightMm,a=x-1.5*f,b=y-1.5*f
 s.lines.push(['DIM',x,b,x+w,b],['DIM',a,y,a,y+h])
 for(const i of [x,x+w])s.lines.push(['DIM',i,b-.45*f,i,b+.45*f])
 for(const j of [y,y+h])s.lines.push(['DIM',a-.45*f,j,a+.45*f,j])
 const across=String(mm(w)),along=String(mm(h))
 s.labels.push([x+w/2-across.length*f*.3,b-.85*f,across],[a-f*(along.length*.7+1),y+h/2,along])
}
function labels(p:Blank){
 const rows=[p.id+'   /   '+p.label+'   /   '+p.material+'   /   '+p.gauge+' mm',...(p.details??[])]
 for(const fold of p.folds)rows.push('Bend · '+fold.label)
 if(p.seam)rows.push('Flat closure stock '+p.seam+' · Seam line X '+mm(p.widthMm-p.seam))
 const h=p.hole
 if(h){
  const size=h.type==='Round'?'Ø'+mm(h.w)+' centre X '+mm(h.x+h.w/2)+' Y '+mm(h.y+h.d/2):
   mm(h.w)+' × '+mm(h.d)+' top left X '+mm(h.x)+' Y '+mm(h.y)
  rows.push('Opening · '+size)
 }
 return rows
}

// Label and dimension layers stay outside the blanks. Coordinates describe
// full scale flat stock and use the top left of each bounding box as datum.
export function shopDrawing(parts:Blank[]):DrawingSheet{
 if(!parts.length)throw Error('There are no sheet blanks for this selection.')
 const span=Math.max(180,...parts.map(p=>p.widthMm)),font=span/68,width=span+18*font
 const sheet:DrawingSheet={width,font,lines:[],labels:[],circles:[]}
 const header=['KerfMesh   /   Shop review   /   '+parts.length+' blanks   /   millimetres',
  'Top-left datum for each blank. X right, Y down. CUT edges include openings.',
  'Flanges fold inward for Up and outward for Down. Check a test piece first.',
  'Check corner relief, closure, joint holes and fitting takeouts separately.']
 let y=2*font
 function write(text:string){
  for(const line of text.match(/.{1,76}/gu)??[]){
   sheet.labels.push([3*font,y,line])
   y+=font*1.6
  }
 }
 for(const row of header)write(row)
 for(const part of parts){
  y+=font*1.5
  for(const row of labels(part))write(row)
  y+=font*3.5
  const x=13*font+(span-part.widthMm)/2
  draw(sheet,part,x,y)
  dimensions(sheet,part,x,y)
  y+=part.heightMm+font*2
 }
 sheet.height=y
 return sheet
}
