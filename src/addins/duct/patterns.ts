import {sheetSVG,sheetDXF,type DrawingSheet} from '../../sdk/drawing-output'
import {canopy,type Cutout} from './hood'
import {transition} from './transition'
import type {V} from './model'

type XY=[number,number]
function loop(s:DrawingSheet,layer:string,points:XY[]){
 points.forEach((a,i)=>s.lines.push([layer,...a,...points[(i+1)%points.length]]))
}
function outline(s:DrawingSheet,h:Cutout,x:number,y:number){
 const l=x+h.x,t=y+h.y
 if(h.type==='Round')s.circles!.push(['CUT',l+h.w/2,t+h.d/2,h.w/2])
 else loop(s,'CUT',[[l,t],[l+h.w,t],[l+h.w,t+h.d],[l,t+h.d]])
}
const mm=(n:number)=>+n.toFixed(2)
export function patternSheet(v:V):DrawingSheet{
 if(!['Hood sheets','Transition'].includes(v.task))throw Error('Select a sheet assembly.')
 const r=v.task==='Transition'?transition(v):canopy(v)
 const extents=r.panels.map(p=>{
  const left=Math.min(0,p.left)
  return {left,width:Math.max(p.base,p.left+p.top)-left}
 })
 const span=Math.max(...extents.map(e=>e.width)),font=Math.max(2.5,span/75)
 const width=span+font*6
 const s:DrawingSheet={width,font,lines:[],labels:[],circles:[]}
 const title='KerfMesh   /   '+v.task+'   /   '+v.hoodGauge+' mm   /   '+mm(r.net)+' m² net'
 s.labels.push([3*font,2*font,title],[3*font,4*font,'Outside faces in mm. Nominal only. No seam, bend or tab allowances.'])
 let y=8*font
 for(const [i,p] of r.panels.entries()){
  const x=(width-extents[i].width)/2-extents[i].left
  s.labels.push([3*font,y,(i+1)+'   '+p.name+'   /   Base '+mm(p.base)+'   /   Top '+mm(p.top)+'   /   Height '+mm(p.height)],
   [3*font,y+1.6*font,'Edges '+mm(p.edgeA)+' / '+mm(p.edgeB)+'   /   Insets '+mm(p.left)+' / '+mm(p.right)])
  y+=3*font
  loop(s,'PROFILE',[[x,y+p.height],[x+p.left,y],[x+p.left+p.top,y],[x+p.base,y+p.height]])
  if(p.name==='Top'&&'cut' in r&&r.cut)outline(s,r.cut,x,y)
  y+=p.height+4*font
 }
 s.height=y
 return s
}
export function patternFile(v:V,ext:'svg'|'dxf'){
 const s=patternSheet(v)
 return ext==='svg'?sheetSVG(s):sheetDXF(s)
}
