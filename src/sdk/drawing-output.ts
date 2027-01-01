function xml(v:string){return v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}
export type DrawingSheet={
 lines:[string,number,number,number,number][]
 labels:[number,number,string][]
 circles?:[string,number,number,number][]
 width?:number;height?:number;font?:number
}
const f=(n:number)=>{
 if(!Number.isFinite(n))throw Error('Invalid drawing coordinate.')
 return Number(n.toFixed(5))
}
function clean(v:string){
 if(/[\x00-\x1f\x7f]/.test(v))throw Error('Invalid drawing text.')
 return v
}
function marking(layer:string,font:number){
 if(layer==='SEAM')return ' stroke-dasharray="'+f(font*.1)+' '+f(font*.14)+'"'
 if(layer==='BEND_UP'||layer==='BEND_DOWN')return ' stroke-dasharray="'+f(font*.35)+' '+f(font*.2)+'"'
 return ''
}
export function sheetSVG(s:DrawingSheet){
 const {width:w=500,height:h=400,font=6}=s
 return ['<svg xmlns="http://www.w3.org/2000/svg" width="'+f(w)+'mm" height="'+f(h)+'mm" viewBox="0 0 '+f(w)+' '+f(h)+'" font-family="sans-serif" font-size="'+f(font)+'">',
 '<rect width="100%" height="100%" fill="white"/>',
 ...(s.circles??[]).map(([,x,y,r])=>'<circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+f(r)+'" fill="none" stroke="#0a7191" stroke-width="'+f(font*.08)+'"/>'),
 ...s.lines.map(([layer,x,y,a,b])=>'<path'+marking(layer,font)+' stroke="'+(layer==='CUT'?'#0a7191':'#172329')+'" stroke-width="'+(layer==='HATCH'?'.22':f(font*.08))+'" d="M'+f(x)+' '+f(y)+'L'+f(a)+' '+f(b)+'"/>'),
 ...s.labels.map(([x,y,t])=>'<text x="'+f(x)+'" y="'+f(y)+'">'+xml(clean(t))+'</text>'),'</svg>'].join('')
}
export function sheetDXF(s:DrawingSheet){
 const {height:h=400,font=5}=s
 const rows:(string|number)[]=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES']
 for(const [layer,x,y,u,v] of s.lines)rows.push(0,'LINE',8,clean(layer),10,f(x),20,f(h-y),11,f(u),21,f(h-v))
 for(const [layer,x,y,r] of s.circles??[])rows.push(0,'CIRCLE',8,clean(layer),10,f(x),20,f(h-y),40,f(r))
 for(const [x,y,t] of s.labels)if(t)rows.push(0,'TEXT',8,'NOTES',10,f(x),20,f(h-y),40,f(font),1,
   clean(t).replace(/[^\x20-\x7e]/g,c=>'\\U+'+c.charCodeAt(0).toString(16).padStart(4,'0')))
 return [...rows,0,'ENDSEC',0,'EOF',''].join('\r\n')
}
