import {nestPanels,type Panel} from './panels'
export type SheetStock={widthMm:number;heightMm:number;kerfMm:number}
type Rect={x:number;y:number;w:number;h:number;sheet:number}
type Operation={part:string;sheet:number;parent:Rect;axis:'X'|'Y';atMm:number;lengthMm:number;lossMm:number}
type Candidate={index:number;w:number;h:number;turned:boolean;score:number}
type Placed=Panel&{x:number;y:number;sheet:number;turned:boolean}
type Plan={cuts:Placed[];operations:Operation[];remnants:Rect[];sheets:number;kerfMm2:number;largestMm2:number}
const area=(r:Rect)=>r.w*r.h
// Ignore floating point dust below a nanometre at the largest supported size.
const epsilon=1e-9
const sorts={
 area:(p:Panel)=>p.widthMm*p.heightMm,
 longest:(p:Panel)=>Math.max(p.widthMm,p.heightMm),
 width:(p:Panel)=>p.widthMm,
 height:(p:Panel)=>p.heightMm,
 perimeter:(p:Panel)=>p.widthMm+p.heightMm
}
type Layout={order:keyof typeof sorts;fit:'first'|'short side'|'best area';first:'X'|'Y'}
function score(r:Rect,w:number,h:number,fit:Layout['fit']){
 if(fit==='first')return 0
 const dx=r.w-w,dy=r.h-h
 if(fit==='short side')return Math.min(dx,dy)+Math.max(dx,dy)*1e-6
 return area(r)-w*h+Math.min(dx,dy)*1e-7
}
function orientation(item:Panel,turned:boolean){
 return turned?[item.heightMm,item.widthMm]:[item.widthMm,item.heightMm]
}
function choose(pool:Rect[],item:Panel,locked:boolean,fit:Layout['fit']){
 let best:Candidate|undefined
 for(const [index,r] of pool.entries()){
  for(const turned of locked?[false]:[false,true]){
   const [w,h]=orientation(item,turned)
   if(w>r.w+epsilon||h>r.h+epsilon)continue
   const cost=score(r,w,h,fit)
   if(!best||cost<best.score)best={index,w,h,turned,score:cost}
   if(fit==='first')return best
  }
 }
 return best
}
// Each split spans its entire parent, leaving a rectangular remainder. The
// blade path is represented by the near edge of kerf, never a tool centre.
function split(plan:Plan,part:string,r:Rect,axis:'X'|'Y',length:number,k:number){
 const x=axis==='X',span=x?r.w:r.h
 if(Math.abs(length-span)<=epsilon)return r
 const slack=span-length,lossMm=slack<=k+epsilon?slack:k
 const atMm=(x?r.x:r.y)+length,lengthMm=x?r.h:r.w
 plan.operations.push({part,sheet:r.sheet,parent:r,axis,atMm,lengthMm,lossMm})
 plan.kerfMm2+=lengthMm*lossMm
 const size=span-length-lossMm
 if(size>0)plan.remnants.push(x?{...r,x:atMm+lossMm,w:size}:{...r,y:atMm+lossMm,h:size})
 return x?{...r,w:length}:{...r,h:length}
}
function place(plan:Plan,piece:Panel,option:Candidate,first:Layout['first'],k:number){
 const {index,turned,w,h}=option,[r]=plan.remnants.splice(index,1)
 const count=plan.remnants.length
 if(first==='X')split(plan,piece.id,split(plan,piece.id,r,'X',w,k),'Y',h,k)
 else split(plan,piece.id,split(plan,piece.id,r,'Y',h,k),'X',w,k)
 // Match the original layout's remainder order for area / first / Y.
 if(first==='Y'&&plan.remnants.length===count+2){
  const pool=plan.remnants,previous=pool[count]
  pool[count]=pool[count+1];pool[count+1]=previous
 }
 plan.cuts.push({id:piece.id,x:r.x,y:r.y,sheet:r.sheet,widthMm:w,heightMm:h,turned})
}
function run(parts:Panel[],stock:SheetStock,locked:boolean,layout:Layout){
 const plan:Plan={cuts:[],operations:[],remnants:[],sheets:0,kerfMm2:0,largestMm2:0}
 const weight=sorts[layout.order]
 for(const p of [...parts].sort((a,b)=>weight(b)-weight(a))){
  let option=choose(plan.remnants,p,locked,layout.fit)
  if(!option){
   const sheet={sheet:++plan.sheets,x:0,y:0,w:stock.widthMm,h:stock.heightMm}
   plan.remnants.push(sheet)
   option=choose([sheet],p,locked,layout.fit)!
   option.index=plan.remnants.length-1
  }
  place(plan,p,option,layout.first,stock.kerfMm)
  plan.remnants.sort((a,b)=>a.sheet-b.sheet)
 }
 plan.remnants.sort((a,b)=>area(b)-area(a))
 plan.largestMm2=plan.remnants[0]?area(plan.remnants[0]):0
 return {...plan,layout}
}
function improved(a:Plan,b:Plan){
 if(a.sheets!==b.sheets)return a.sheets<b.sheets
 if(a.operations.length!==b.operations.length)return a.operations.length<b.operations.length
 if(a.largestMm2!==b.largestMm2)return a.largestMm2>b.largestMm2
 return a.kerfMm2<b.kerfMm2
}
/** Deterministic bounded search. The baseline is included. No claim of global optimality. */
export function planPanels(parts:Panel[],stock:SheetStock,locked=false){
 if(parts.length>64||parts.some(p=>typeof p.id!=='string'||!p.id.trim()))throw Error('Use at most 64 named panels.')
 const baseline=nestPanels(parts,stock,locked)
 const excluded=new Set(baseline.oversize.map(p=>p.id))
 const valid=parts.filter(p=>!excluded.has(p.id))
 const {best,trials}=search(valid,stock,locked)
 if(!best||best.sheets>baseline.sheets)throw Error('Layout verification failed.')
 const stockArea=best.sheets*stock.widthMm*stock.heightMm
 const wasteMm2=stockArea-baseline.areaMm2
 const remnantMm2=best.remnants.reduce((n,r)=>n+area(r),0)
 if(Math.abs(remnantMm2+best.kerfMm2-wasteMm2)>Math.max(.001,stockArea*1e-10))throw Error('Unbalanced stock areas.')
 return {...baseline,...best,trials,wasteMm2,remnantMm2,baselineSheets:baseline.sheets,
  areaLowerBound:Math.ceil(baseline.areaMm2/(stock.widthMm*stock.heightMm)-1e-10),
  utilization:stockArea?baseline.areaMm2/stockArea:0,locked}
}
export type CutPlan=ReturnType<typeof planPanels>

function search(valid:Panel[],stock:SheetStock,locked:boolean){
 let best:ReturnType<typeof run>|undefined,trials=0
 for(const order of Object.keys(sorts) as Layout['order'][])
  for(const fit of ['first','short side','best area'] as const)
   for(const first of ['Y','X'] as const){
    const result=run(valid,stock,locked,{order,fit,first})
    trials++
    if(!best||improved(result,best))best=result
   }
 return {best,trials}
}
