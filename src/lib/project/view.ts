type Vector=[number,number,number]
export interface ProjectView {
 camera:{eyeM:Vector;targetM:Vector;halfSpanM:number;zoom:number}
 cut:null|{axis:'x'|'y'|'z';fraction:number;flipped:boolean;fill:'open'|'solid'|'hatch'|'cross'}
 display:'shaded'|'edges'|'wireframe'|'hlr'|'hlv'
 unit:'mm'|'in';digits:number;grid:boolean;sourceColors:boolean;selected:string
}
const valid=(v:number,min:number,max:number)=>Number.isFinite(v)&&v>=min&&v<=max
const vector=(p:Vector)=>Array.isArray(p)&&p.length===3&&p.every(v=>valid(v,-1e12,1e12))
function checkedCamera(c:ProjectView['camera']){
 if(!c||!vector(c.eyeM)||!vector(c.targetM)||!valid(c.halfSpanM,1e-10,1e12)||
    !valid(c.zoom,1e-8,1e8)||Math.hypot(...c.eyeM.map((v,i)=>v-c.targetM[i]))<1e-9)
  throw Error('Invalid project camera.')
 const {eyeM,targetM,halfSpanM,zoom}=c
 return {eyeM,targetM,halfSpanM,zoom}
}
function section(c:ProjectView['cut']){
 if(c===null)return null
 if(!c||!['x','y','z'].includes(c.axis)||!valid(c.fraction,0,1)||typeof c.flipped!=='boolean'||
    !['open','solid','hatch','cross'].includes(c.fill))throw Error('Invalid project section.')
 const {axis,fraction,flipped,fill}=c
 return {axis,fraction,flipped,fill}
}
export function checkedView(view:ProjectView,ids:Set<string>,hidden:readonly string[]):ProjectView{
 checkSelection(view,ids,hidden)
 const {selected,unit,digits,display,grid,sourceColors}=view
 if(!['shaded','edges','wireframe','hlr','hlv'].includes(display)||!['mm','in'].includes(unit)||
    !Number.isInteger(digits)||!valid(digits,1,5)||typeof grid!=='boolean'||typeof sourceColors!=='boolean')
  throw Error('Invalid project view.')
 return {camera:checkedCamera(view.camera),cut:section(view.cut),selected,display,unit,digits,grid,sourceColors}
}
export function viewData(view:ProjectView|undefined,ids:Set<string>,hidden:readonly string[]){
 return view===undefined?{}:{view:checkedView(view,ids,hidden)}
}
function checkSelection(view:ProjectView,ids:Set<string>,hidden:readonly string[]){
 if(!view||typeof view.selected!=='string'||(view.selected!==''&&(!ids.has(view.selected)||hidden.includes(view.selected))))
  throw Error('Invalid project selection.')
}
