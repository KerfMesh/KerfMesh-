import {sketchPath} from '../../sdk/profile'
import {drawing,mesh,type Drawing} from './model'
export function plan(d:Drawing){
 drawing.validate(d)
 const p=d.profile
 if(!p.closed)throw Error('Close the outline before exporting.')
 const path=sketchPath(p).points.map(q=>({x:q.x*1000,y:300-q.y*1000}))
 const x=path.map(q=>q.x),y=path.map(q=>q.y)
 const l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),b=Math.max(...y)
 const text=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const label=(n:number)=>n.toFixed(2)+' ± '+d.toleranceMm+' mm'
 const body=p.features[0]
 return [
  '<svg xmlns="http://www.w3.org/2000/svg" width="500mm" height="400mm" viewBox="-50 -40 500 400" font-family="sans-serif" font-size="8">',
  '<rect x="-50" y="-40" width="500" height="400" fill="white"/>',
  '<text x="-35" y="-20">'+text(d.note)+'</text>',
  '<polygon stroke="black" stroke-width=".45" fill="#eee" points="'+path.map(q=>q.x+','+q.y).join(' ')+'"/>',
  '<path fill="none" stroke="#333" stroke-width=".35" d="M'+l+' '+b+'V320M'+r+' '+b+'V320M'+l+' 315H'+r+
   'M'+r+' '+t+'H420M'+r+' '+b+'H420M415 '+t+'V'+b+'"/>',
  '<text text-anchor="middle" x="'+(l+r)/2+'" y="327">'+label(r-l)+'</text>',
  '<text text-anchor="middle" transform="translate(427 '+(b+t)/2+') rotate(-90)">'+label(b-t)+'</text>',
  '<text x="-35" y="348">'+p.plane+' profile · '+(d.mode==='Extrude'?body.depthM*1000+' mm deep × '+body.count:'Revolve 360°')+
    ' · sampled dimensions · verify before fabrication</text></svg>'
 ].join('')
}
export function stl(d:Drawing){
 drawing.validate(d)
 const bodies=mesh(d)
 if(!bodies.length)throw Error('Missing body')
 const count=bodies.reduce((n,b)=>n+b.positions.length/9,0)
 const buffer=new ArrayBuffer(84+count*50),view=new DataView(buffer)
 new Uint8Array(buffer).set(new TextEncoder().encode('KerfMesh sampled preview in mm'))
 view.setUint32(80,count,true)
 let offset=84
 for(const {positions:p} of bodies)for(let i=0;i<p.length;i+=9){
  const a=p[i+3]-p[i],b=p[i+4]-p[i+1],c=p[i+5]-p[i+2]
  const x=p[i+6]-p[i],y=p[i+7]-p[i+1],z=p[i+8]-p[i+2]
  const normal=[b*z-c*y,c*x-a*z,a*y-b*x],length=Math.hypot(...normal)
  if(!length)throw Error('Degenerate triangle. Increase feature size.')
  for(const n of normal){view.setFloat32(offset,n/length,true);offset+=4}
  for(let j=0;j<9;j++){view.setFloat32(offset,p[i+j]*1000,true);offset+=4}
  offset+=2
 }
 return buffer
}
export function paint(canvas:HTMLCanvasElement,d:Drawing,rotation:number){
 const ctx=canvas.getContext('2d')!
 ctx.clearRect(0,0,800,640)
 if(!d.profile.closed)return
 const cos=Math.cos(rotation),sin=Math.sin(rotation)
 let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
 const project=(x:number,y:number,z:number)=>{
  const u=x*cos-z*sin,v=(x*sin+z*cos)*.5-y*.8660254
  l=Math.min(l,u);r=Math.max(r,u);t=Math.min(t,v);b=Math.max(b,v)
  return {u,v,depth:(x*sin+z*cos)*.8660254+y*.5}
 }
 const faces=[]
 for(const {positions:p} of mesh(d)){
  const at=(i:number)=>project(p[i],p[i+1],p[i+2])
  for(let i=0;i<p.length;i+=9){
   const a=at(i),h=at(i+3),c=at(i+6)
   const nx=(h.v-a.v)*(c.depth-a.depth)-(h.depth-a.depth)*(c.v-a.v)
   const ny=(h.depth-a.depth)*(c.u-a.u)-(h.u-a.u)*(c.depth-a.depth)
   const nz=(h.u-a.u)*(c.v-a.v)-(h.v-a.v)*(c.u-a.u)
   if(nz>=0)continue
   const light=(nx*.35+ny*.8-nz*.4)/Math.hypot(nx,ny,nz)
   faces.push({a,h,c,color:Math.round(143+light*95),depth:a.depth+h.depth+c.depth})
  }
 }
 const scale=Math.min(700/(r-l),540/(b-t))
 const X=(x:number)=>400+(x-(l+r)/2)*scale,Y=(y:number)=>320+(y-(t+b)/2)*scale
 for(const {a,h,c,color} of faces.sort((a,b)=>a.depth-b.depth)){
  ctx.fillStyle=ctx.strokeStyle='rgb('+color+','+(color+6)+','+(color+11)+')'
  ctx.beginPath();ctx.moveTo(X(a.u),Y(a.v));ctx.lineTo(X(h.u),Y(h.v));ctx.lineTo(X(c.u),Y(c.v))
  ctx.closePath();ctx.fill();ctx.stroke()
 }
}
