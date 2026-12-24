import {nestPanels,type Panel} from '../../sdk/panels'
import type {Design} from './design'
export function cabinetCuts(d:Design,lockGrain=false){
 const panels:Panel[]=[]
 const mm=(n:number)=>Math.round(n*1e6)/1e3
 d.parts.forEach((item,index)=>{
  if(item.existing||item.kind!=='Cabinet')return
  const {width:w,height:h,depth:b}=item,wall=h-.12,drawer=w*.53
  function add(name:string,width:number,height:number,count=1){
   for(let i=1;i<=count;i++)panels.push({id:'C'+(index+1)+' '+name+' '+i,widthMm:mm(width),heightMm:mm(height)})
  }
  add('deck',w,b,2);add('upright',b,wall-.036,3);add('face allowance',w,wall,2)
  add('shelf',w-.054,b);add('drawer base',drawer,b-.06)
  add('drawer rail',drawer,.12,2);add('drawer side',b-.06,.12,2)
 })
 return nestPanels(panels,{widthMm:2440,heightMm:1220,kerfMm:3},lockGrain)
}
