export type Panel={id:string;widthMm:number;heightMm:number}
type Stock={widthMm:number;heightMm:number;kerfMm:number}
type Free={x:number;y:number;w:number;h:number}
type Cut=Panel&{x:number;y:number;turned:boolean;sheet:number}
const positive=(n:number)=>Number.isFinite(n)&&n>0&&n<=100000
function validate(parts:Panel[],{widthMm:w,heightMm:h,kerfMm:k}:Stock){
 if(!positive(w)||!positive(h)||!Number.isFinite(k)||k<0||k>=Math.min(w,h))throw Error('Invalid stock')
 if(parts.length>512||new Set(parts.map(p=>p.id)).size!==parts.length)throw Error('Invalid panel list')
 parts.forEach(checkPanel)
}
function checkPanel(p:Panel){
  if(!p.id||!positive(p.widthMm)||!positive(p.heightMm))throw Error('Invalid panel')
}
function split(free:Free[],r:Free,a:{x:number;y:number},k:number){
 if(r.w>a.x+k)free.push({x:r.x+a.x+k,y:r.y,w:r.w-a.x-k,h:a.y})
 if(r.h>a.y+k)free.push({x:r.x,y:r.y+a.y+k,w:r.w,h:r.h-a.y-k})
}
/** Largest first, guillotine splits. Free rotation unless grain is locked. */
export function nestPanels(parts:Panel[],stock:Stock,lockGrain=false){
 const {widthMm:w,heightMm:h,kerfMm:k}=stock
 validate(parts,stock)
 const sheets:Free[][]=[],cuts:Cut[]=[],oversize:Panel[]=[]
 let area=0
 for(const p of [...parts].sort((a,b)=>b.widthMm*b.heightMm-a.widthMm*a.heightMm)){
  const options=[{x:p.widthMm,y:p.heightMm,turned:false}]
  if(!lockGrain)options.push({x:p.heightMm,y:p.widthMm,turned:true})
  const fit=(r:Free)=>options.find(a=>a.x<=r.w&&a.y<=r.h)
  if(!fit({x:0,y:0,w,h})){oversize.push(p);continue}
  let si=sheets.findIndex(s=>s.some(fit))
  if(si<0)si=sheets.push([{x:0,y:0,w,h}])-1
  const free=sheets[si],i=free.findIndex(fit),[r]=free.splice(i,1),a=fit(r)!
  cuts.push({id:p.id,widthMm:a.x,heightMm:a.y,x:r.x,y:r.y,turned:a.turned,sheet:si+1})
  area+=a.x*a.y
  split(free,r,a,k)
 }
 return {cuts,sheets:sheets.length,oversize,areaMm2:area,wasteMm2:sheets.length*w*h-area,stock:{...stock}}
}
