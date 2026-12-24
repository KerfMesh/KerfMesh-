import {DepthMap,type Point} from '../../src/sdk/survey'
import {reconstruct} from '../../src/addins/interior/reconstruct'
import {sample} from '../../src/addins/interior/design'

export function roomCloud(mode:'clear'|'missing'|'solid'|'partial'='clear'){
 const cloud:Point[]=[]
 const p=(x:number,y:number,z:number)=>cloud.push([x/10-2.5,y/10-1.4,z/10-2])
 for(let i=.5;i<50;i++)for(let j=.5;j<40;j++){
  p(i,0,j);p(i,28,j)
 }
 for(let y=.5;y<28;y++){
  for(let i=.5;i<50;i++){
   p(i,y,40)
   if(i>=12&&i<21&&y<21){
    if(mode!=='missing')p(i,y,-5)
    if(mode==='solid')p(i,y,0)
   }else if(!(mode==='partial'&&i<12))p(i,y,0)
  }
  for(let j=.5;j<40;j++){
   p(50,y,j)
   if(j>=8&&j<24&&y>=8&&y<20){
    if(mode!=='missing')p(-5,y,j)
    if(mode==='solid')p(0,y,j)
   }else p(0,y,j)
  }
 }
 return cloud
}
export function simulated(angle=0,mode:Parameters<typeof roomCloud>[0]='clear',jitter=0){
 const c=Math.cos(angle),s=Math.sin(angle),m=new DepthMap()
 const points=roomCloud(mode).flatMap(([x,y,z],i)=>[
  x*c-z*s+jitter*Math.sin(i),y+jitter*Math.cos(i),x*s+z*c+jitter*Math.sin(i*2)])
 for(let k=0;k<2;k++)for(let i=0;i<points.length;i+=1800)m.add(Float32Array.from(points.slice(i,i+1800)))
 return m.report()
}
export function draft(){return reconstruct(sample(),simulated())}
