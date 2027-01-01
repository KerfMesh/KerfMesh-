import type {V} from './model'
import type {panel} from './hood'
import type {crossSection} from './section'

export type XY=[number,number]
type Fold={a:XY;b:XY;label:string}
export type Stock={material:string;gauge:number;rate:number}
export type Blank=Stock&{
 id:string;label:string;widthMm:number;heightMm:number;areaMm2:number
 outline:XY[];folds:Fold[];hole?:{type:'Round'|'Rectangle';x:number;y:number;w:number;d:number}
 seam?:number;details?:string[]
}
type Face=ReturnType<typeof panel>
type Shape=Pick<Blank,'outline'|'folds'|'details'|'hole'|'seam'>
const mm=(n:number)=>+n.toFixed(3)
export function blank(stock:Stock,id:string,label:string,shape:Shape):Blank{
 const {outline,folds,hole}=shape
 const x=outline.map(p=>p[0]),y=outline.map(p=>p[1])
 const left=Math.min(...x),top=Math.min(...y)
 const widthMm=Math.max(...x)-left,heightMm=Math.max(...y)-top
 const local=([u,v]:XY):XY=>[u-left,v-top]
 let double=0
 for(const [i,[a,b]] of outline.entries()){
  const [c,d]=outline[(i+1)%outline.length]
  double+=a*d-b*c
 }
 const areaMm2=Math.abs(double)/2-(hole?openingArea(hole):0)
 if(!Number.isFinite(areaMm2)||areaMm2<=0)throw Error('Check blank dimensions for '+id+'.')
 return {...stock,id,label,...shape,widthMm,heightMm,areaMm2,outline:outline.map(local),
  folds:folds.map(f=>({...f,a:local(f.a),b:local(f.b)}))}
}
function openingArea(h:NonNullable<Blank['hole']>){
 return h.type==='Round'?Math.PI*h.w**2/4:h.w*h.d
}
export function rect(w:number,h:number):XY[]{return [[0,0],[w,0],[w,h],[0,h]]}

// Outside virtual sharp dimensions. The flat distance to the bend centre
// loses one outside setback and gains half of the neutral-axis arc length.
function bend(v:V,t:number,radians:number){
 const setback=(v.shopRadius+t)*Math.tan(radians/2)
 const allowance=radians*(v.shopRadius+v.shopK*t)
 return {setback,allowance,deduction:2*setback-allowance}
}
export function wrap(v:V,p:ReturnType<typeof crossSection>,lengthMm:number):Shape{
 const seam=v.seam
 if(p.round)return {outline:rect(p.blankMm,lengthMm),seam,folds:[],
  details:['Roll '+p.label+' nominal circumference. Check roll allowance.']}
 const {setback,allowance,deduction}=bend(v,v.gauge,Math.PI/2)
 if(Math.min(p.width,p.height)<=2*setback)throw Error('Bends overlap. Reduce the inside radius or increase the side.')
 // Three bends and a closing joint on the fourth corner. Leave the
 // combined seam stock at the right edge for the shop's closure process.
 const width=p.blankMm-3*deduction
 const folds=[p.width,p.width+p.height,2*p.width+p.height].map((distance,i):Fold=>{
  const x=distance-(i+.5)*deduction
  return {a:[x,0],b:[x,lengthMm],label:v.shopJoint+' 90° at X '+mm(x)}
 })
 return {outline:rect(width,lengthMm),folds,seam,details:[
  p.label+' outside · Inside R '+v.shopRadius+' · K '+v.shopK,
  'Per bend · Allowance '+mm(allowance)+' · Deduction '+mm(deduction)]}
}

type End={edge:XY[];setback:number;fold?:Fold}
function plain(p:Face,top:boolean):End{
 return {setback:0,edge:top?[[p.left,0],[p.left+p.top,0]]:[[0,p.height],[p.base,p.height]]}
}
// The flange ends in a plane parallel to the terminal. Up folds inward.
// A taper changes the turn at one end by the opposite amount at the other.
function flange(v:V,t:number,p:Face,angle:number,top:boolean):End{
 const {setback,deduction}=bend(v,t,angle)
 const tab=v.shopTab
 if(tab<=setback)throw Error(p.name+' flange is too short for the bend. Increase it, reduce the radius or set the flange to zero.')
 const end=top?0:p.height,sign=top?1:-1
 const tangent=end+sign*setback
 const center=end+sign*deduction/2,cut=end+sign*(deduction-tab)
 const a=p.left*(1-tangent/p.height),b=p.base-p.right*tangent/p.height
 // Relieve each tab to its bend tangent. Inward tabs also leave a full
 // flange width at both corners to clear the adjacent face's return.
 const relief=t+(v.shopJoint==='Up'?tab:0)
 const l=Math.max(a,top?p.left:0)+relief
 const r=Math.min(b,top?p.left+p.top:p.base)-relief
 if(r<=l)throw Error(p.name+' has no room for the flange. Reduce its width or set it to zero.')
 const label=(top?'Top':'Base')+' · '+v.shopJoint+' '+mm(angle*180/Math.PI)+'°'
 return {setback,edge:[[a,tangent],[l,tangent],[l,cut],[r,cut],[r,tangent],[b,tangent]],
  fold:{a:[l,center],b:[r,center],label}}
}
export function skin(v:V,t:number,p:Face,axial:number,inset:number,both:boolean):Shape{
 const angle=Math.atan2(axial,v.shopJoint==='Up'?inset:-inset)
 const top=v.shopTab?flange(v,t,p,angle,true):plain(p,true)
 const base=v.shopTab&&both?flange(v,t,p,Math.PI-angle,false):plain(p,false)
 if(top.setback+base.setback>=p.height)throw Error(p.name+' bend tangents overlap. Reduce the radius or set the flange to zero.')
 const outline=[...top.edge,...base.edge.reverse()]
 const folds:Fold[]=[]
 for(const {fold} of [top,base])if(fold){
  const y=fold.a[1]-top.edge[2][1],left=Math.min(...outline.map(p=>p[0]))
  fold.label+=' at Y '+mm(y)+' · X '+mm(fold.a[0]-left)+' to '+mm(fold.b[0]-left)
  folds.push(fold)
 }
 const details=['Base '+mm(p.base)+' · Top '+mm(p.top)+' · Face height '+mm(p.height),
  'Insets L '+mm(p.left)+' / R '+mm(p.right)+' · Edges '+mm(p.edgeA)+' / '+mm(p.edgeB)]
 if(folds.length)details.push('Outside flange '+v.shopTab+' · Inside R '+v.shopRadius+' · K '+v.shopK)
 return {outline,folds,details}
}
