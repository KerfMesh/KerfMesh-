import {sketchPath} from '../../sdk/profile'
import {drawing,type Drawing} from './model'
type Point={x:number;y:number}
type Segment=[number,number,number,number]
type Scene={lines:[string,...Segment][];labels:[number,number,string][]}
const f=(n:number)=>Number(n.toFixed(5))
function clip([x,y,u,v]:Segment):Segment|undefined{
 const dx=u-x,dy=v-y
 let lo=0,hi=1
 for(const [p,q] of [[-dx,x-320],[dx,460-x],[-dy,y-48],[dy,188-y]]){
  if(p===0&&q<0)return
  if(p<0)lo=Math.max(lo,q/p)
  if(p>0)hi=Math.min(hi,q/p)
 }
 if(hi>lo)return [x+dx*lo,y+dy*lo,x+dx*hi,y+dy*hi]
}
function intervals(path:Point[],cut:number){
 const hits:number[]=[]
 path.forEach((p,i)=>{
  const q=path[(i+1)%path.length]
  if((p.y>cut)!==(q.y>cut))hits.push(p.x+(q.x-p.x)*(cut-p.y)/(q.y-p.y))
 })
 hits.sort((a,b)=>a-b)
 if(hits.length%2)throw Error('Unresolved section.')
 const spans:[number,number][]=[]
 for(let i=0;i<hits.length;i+=2)if(hits[i+1]>hits[i])spans.push([hits[i],hits[i+1]])
 return spans
}
function rectangle(s:Scene,layer:string,x:number,y:number,w:number,h:number){
 s.lines.push([layer,x,y,x+w,y],[layer,x+w,y,x+w,y+h],[layer,x+w,y+h,x,y+h],[layer,x,y+h,x,y])
}
function sections(s:Scene,d:Drawing,spans:[number,number][]){
 const turn=d.mode==='Revolve',feature=d.profile.features[0]
 const boxes=spans.flatMap(([a,b])=>turn?[[-b,-b,b*2,b*2,b,a]]:
  Array.from({length:feature.count},(_,i)=>[a+i*feature.pitchM*1000,0,b-a,feature.depthM*1000,0,0]))
 if(!boxes.length)return
 const l=Math.min(...boxes.map(b=>b[0])),r=Math.max(...boxes.map(b=>b[0]+b[2])),h=Math.max(...boxes.map(b=>b[3]))
 const scale=Math.min(420/(r-l),96/h),x=(a:number)=>250+(a-(l+r)/2)*scale
 for(const [left,,width,height,outer,inner] of boxes){
  if(turn){
   for(const rad of [outer,inner])if(rad)ring(s,x(0),298,rad*scale)
   for(let u=-outer*scale+2;u<outer*scale;u+=4){
    const a=Math.sqrt((outer*scale)**2-u*u),b=Math.sqrt(Math.max(0,(inner*scale)**2-u*u))
    for(const sign of [-1,1])s.lines.push(['HATCH',x(0)+u,298+sign*b,x(0)+u,298+sign*a])
   }
  }else{
   const w=width*scale,t=height*scale,y=298-t/2
   rectangle(s,'SECTION',x(left),y,w,t)
   for(let i=2;i<w+t;i+=5)s.lines.push(['HATCH',x(left)+Math.max(0,i-t),y+Math.min(t,i),x(left)+Math.min(w,i),y+Math.max(0,i-w)])
  }
 }
 s.labels.push([24,359,'Section scale '+f(scale)+' : 1   /   Overall '+f(r-l)+' × '+f(h)+' mm'])
}
function ring(s:Scene,x:number,y:number,r:number){
 const at=(i:number)=>[x+r*Math.cos(Math.PI*i/64),y+r*Math.sin(Math.PI*i/64)] as const
 for(let i=0;i<128;i++)s.lines.push(['SECTION',...at(i),...at(i+1)])
}
export function sheet(d:Drawing){
 drawing.validate(d)
 if(!d.profile.closed)throw Error('Close the profile first.')
 const path=sketchPath(d.profile).points.map(p=>({x:p.x*1000,y:p.y*1000}))
 const xs=path.map(p=>p.x),ys=path.map(p=>p.y),l=Math.min(...xs),b=Math.min(...ys)
 const w=Math.max(...xs)-l,h=Math.max(...ys)-b,k=Math.min(218/w,120/h)
 const cut=b+(d.cutPercent??50)*h/100,spans=intervals(path,cut)
 const X=(x:number)=>150+(x-l-w/2)*k,Y=(y:number)=>112-(y-b-h/2)*k
 const zoom=d.zoom??3,p=path[0],s:Scene={lines:[],labels:[]}
 const U=(x:number)=>390+(x-p.x)*zoom*k,V=(y:number)=>118-(y-p.y)*zoom*k
 rectangle(s,'FRAME',6,6,488,388);rectangle(s,'FRAME',320,48,140,140)
 s.labels.push([22,20,d.note],[22,34,d.profile.plane+' profile   /   '+f(k)+' : 1'],[320,34,'B   /   Vertex 1   /   '+zoom+'× profile'],
  [X(p.x)+3,Y(p.y)-3,'B'],[18,Y(cut),'A'],[271,Y(cut),'A'],[56,196,'Width '+f(w)+' ± '+d.toleranceMm+' mm'],
  [56,207,'Height '+f(h)+' ± '+d.toleranceMm+' mm'],[25,237,'A–A   /   '+d.mode+'   /   cut at '+f(cut)+' mm'],
  [24,374,d.annotation??''],[24,387,'Sampled geometry · Dimensions in mm · Verify before fabrication'])
 path.forEach((a,i)=>{
  const q=path[(i+1)%path.length]
  s.lines.push(['PROFILE',X(a.x),Y(a.y),X(q.x),Y(q.y)])
  const edge=clip([U(a.x),V(a.y),U(q.x),V(q.y)])
  if(edge)s.lines.push(['DETAIL',...edge])
 })
 s.lines.push(['CUT',26,Y(cut),268,Y(cut)],['DIM',X(l),182,X(l+w),182],['DIM',32,Y(b),32,Y(b+h)])
 for(const x of [X(l),X(l+w)])s.lines.push(['DIM',x,179,x,185])
 for(const y of [Y(b),Y(b+h)])s.lines.push(['DIM',29,y,35,y])
 if(d.formMm){
  rectangle(s,'FRAME',320,196,140,14)
  s.lines.push(['FRAME',414,196,414,210])
  s.labels.push([324,205,'Line profile · B'],[419,205,f(d.formMm)+' mm'])
 }
 if(spans.length)sections(s,d,spans)
 else s.labels.push([24,300,'No section material'])
 return {scene:s,cut,spans,width:w,height:h}
}
function xml(v:string){return v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}
export function drawingSVG(d:Drawing){
 const {scene:s}=sheet(d)
 return ['<svg xmlns="http://www.w3.org/2000/svg" width="500mm" height="400mm" viewBox="0 0 500 400" font-family="sans-serif" font-size="6">',
 '<rect width="500" height="400" fill="white"/>',
 ...s.lines.map(([layer,x,y,a,b])=>'<path stroke="'+(layer==='CUT'?'#0a7191':'#172329')+'" stroke-width="'+(layer==='HATCH'?'.22':'.48')+'" d="M'+f(x)+' '+f(y)+'L'+f(a)+' '+f(b)+'"/>'),
 ...s.labels.map(([x,y,t])=>'<text x="'+f(x)+'" y="'+f(y)+'">'+xml(t)+'</text>'),'</svg>'].join('')
}
export function drawingDXF(d:Drawing){
 const {scene:s}=sheet(d)
 const rows:(string|number)[]=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES']
 for(const [layer,x,y,u,v] of s.lines)rows.push(0,'LINE',8,layer,10,f(x),20,f(400-y),11,f(u),21,f(400-v))
 for(const [x,y,t] of s.labels)if(t)rows.push(0,'TEXT',8,'NOTES',10,f(x),20,f(400-y),40,5,1,
   t.replace(/[^\x20-\x7e]/g,c=>'\\U+'+c.charCodeAt(0).toString(16).padStart(4,'0')))
 return [...rows,0,'ENDSEC',0,'EOF',''].join('\r\n')
}
