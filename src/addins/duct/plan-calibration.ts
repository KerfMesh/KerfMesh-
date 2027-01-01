// Page points are raster pixels, after the selected rotation. Site placement
// is in metres from the back-left room corner, positive right and forwards.
export type PlanPoint={x:number;y:number}
export type PlanPlacement=PlanPoint&{width:number;height:number}
type Size={width:number;height:number}
type Reading={problem:string;measured?:number;errorPct?:number;placement?:PlanPlacement}
const distance=(a:PlanPoint,b:PlanPoint)=>Math.hypot(a.x-b.x,a.y-b.y)
const validLength=(m:number)=>Number.isFinite(m)&&m>=.01&&m<=100
const positive=(n:number)=>Number.isFinite(n)&&n>0

export function onPage(p:PlanPoint,page:Size){
 return p.x>=0&&p.y>=0&&p.x<=page.width&&p.y<=page.height
}
function validate(page:Size,points:PlanPoint[],reference:number,verification:number){
 if(![page.width,page.height].every(positive))return 'Check the page dimensions.'
 if(points.length>5||points.some(p=>!onPage(p,page)))return 'Pick points inside the page.'
 if(![reference,verification].every(validLength))return 'Enter both lengths between 0.01 and 100 m.'
 if(points.length>=2&&distance(points[0],points[1])<1)return 'Pick two distinct points for the known length.'
 if(points.length>=4&&distance(points[2],points[3])<1)return 'Pick two distinct points for the check length.'
 return ''
}
function repeated([a,b,c,d]:PlanPoint[]){
 // Reversing the same dimension is not an independent scale check.
 const tolerance=distance(a,b)*.01
 return Math.min(Math.max(distance(a,c),distance(b,d)),Math.max(distance(a,d),distance(b,c)))<=tolerance
}

export function calibratePlan(page:Size,points:PlanPoint[],reference:number,verification:number):Reading{
 const problem=validate(page,points,reference,verification)
 if(problem||points.length<4)return {problem}
 if(repeated(points))return {problem:'Use a different dimension for the second check.'}
 const [a,b,c,d,origin]=points
 const scale=reference/distance(a,b)
 const measured=distance(c,d)*scale
 const errorPct=Math.abs(measured-verification)*100/verification
 const check={measured,errorPct}
 if(errorPct>2+1e-9)return {...check,problem:'Over 2% difference. Verify both lengths or pick the points again.'}
 if(!origin)return {...check,problem:''}
 if(origin.x===page.width||origin.y===page.height)return {...check,problem:'Pick a corner with room to the right and below.'}
 const placement={x:-origin.x*scale,y:-origin.y*scale,width:page.width*scale,height:page.height*scale}
 return {...check,problem:'',placement}
}

// Convert the responsive viewport into page coordinates. Keep short axes
// centred and stop a drag at the edge so a magnified plan cannot be lost.
function edge(centre:number,page:number,view:number){
 if(view>=page)return (page-view)/2
 return Math.min(page-view,Math.max(0,centre-view/2))
}
export function planView(page:Size,viewport:Size,zoom:number,centre:PlanPoint){
 const scale=Math.min(viewport.width/page.width,viewport.height/page.height)*zoom
 const width=viewport.width/scale,height=viewport.height/scale
 const x=edge(centre.x,page.width,width),y=edge(centre.y,page.height,height)
 return {x,y,width,height,scale}
}
export function pagePoint(view:PlanPlacement,box:{left:number;top:number;width:number;height:number},x:number,y:number){
 return {x:view.x+(x-box.left)/box.width*view.width,y:view.y+(y-box.top)/box.height*view.height}
}

export type PlanLayer=PlanPlacement&{url:string;page:number}
