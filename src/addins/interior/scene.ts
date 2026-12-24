import {product} from './stock'
import {floorPlan} from '../../sdk/floor'
import type { Design,Item } from './design'
import {rotateXZ} from '../../sdk/space'
import { door,cabinetPanel,windowOpening,recess,hasDoor,hasWindow } from './design'
export type Pose={id:string;kind:'hinge'|'slide'|'entry';value:number}
export type Shape={x:number;y:number;z:number;w:number;h:number;d:number;tint?:number;mat:string;form:string;ry:number;rz:number;owner:number}
export function compose(design:Design,pose?:Pose,plan=false,ghost?:Item){
 const shapes:Shape[]=[]
 let owner=0
 const put=(x:number,y:number,z:number,w:number,h:number,d:number,mat:string,form='box',ry=0,rz=0)=>{
  const tone=!design.room.useColours?'':mat==='Floor'?design.room.floorTone:mat==='Plaster'?design.room.wallTone:''
  shapes.push({x,y,z,w,h,d,mat,form,ry,rz,owner,...(tone?{tint:parseInt(tone.slice(1),16)}:{})})
 }
 let seed=71
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const {width:W,depth:D,height:H}=design.room
 const gate=door(design)
 const win=windowOpening(design),windowZ=win.z,lo=windowZ-win.width/2,hi=windowZ+win.width/2
 const top=win.sill+win.height,mid=win.sill+win.height/2
 const cut=recess(design)
 function makeFloor(){
 if(cut){
  const {slabs,walls}=floorPlan(design.room)
  for(const [x,z,w,d] of slabs)put(x+w/2,-.062,z+d/2,w,.124,d,'Floor')
  if(design.room.shape==='Central column'||design.room.shape==='Offset column'){
   const h=plan?.16:H
   put(cut.center[0],h/2,cut.center[2],cut.size[0],h,cut.size[2],'Plaster')
  }else for(const [x,z,u,v] of walls)put((x+u)/2,.05,(z+v)/2,u-x||.06,.1,v-z||.06,'Plaster')
 }else put(W/2,-.062,D/2,W+.02,.124,D,'Floor')
 }
 makeFloor()
 if(design.room.decor&&!cut){
  put(W*.46,.009,D*.59,3.3,.018,2.5,'Rug','soft')
  for(const side of [-1,1])for(let i=0;i<3;i++)put(W*.46+side*(1.51+i*.018),.019,D*.59,.008,.002,2.42,'Sand')
 }
 const height=plan?.1:H,left=gate.x-gate.width/2,right=gate.x+gate.width/2
 if(!hasDoor(design))put(W/2,height/2,-.065,W,height,.13,'Plaster')
 else{
 put(left/2,height/2,-.065,left,height,.13,'Plaster')
 put((W+right)/2,height/2,-.065,W-right,height,.13,'Plaster')
 for(const s of [-1,1])put(gate.x+s*(gate.width/2+.026),Math.min(height,gate.height+.04)/2,.01,.06,Math.min(height,gate.height+.04),.08,'Trim')
 if(!plan){
  put(gate.x,(H+gate.height)/2,-.065,gate.width,H-gate.height,.13,'Plaster')
  put(gate.x,gate.height+.02,.01,gate.width+.11,.07,.08,'Trim')
  put(left/2,.048,.015,left,.096,.03,'Trim')
 }
 }
 if(!hasWindow(design))put(-.065,height/2,D/2,.13,height,D,'Plaster')
 else{
 put(-.065,height/2,lo/2,.13,height,lo,'Plaster')
 put(-.065,height/2,(D+hi)/2,.13,height,D-hi,'Plaster')
 if(plan)put(-.065,.01,windowZ,.065,.02,win.width,'Sky')
 else{
  put(-.065,win.sill/2,windowZ,.13,win.sill,win.width,'Plaster')
  put(-.065,(H+top)/2,windowZ,.13,H-top,win.width,'Plaster')
  put(-.135,mid,windowZ,.01,win.height,win.width,'Sky')
  for(let i=0;i<=4;i++)put(.005,mid,lo+win.width*i/4,.08,win.height+.06,.033,'Dark')
  for(const y of [win.sill,win.sill+win.height*.78,top])put(.005,y,windowZ,.08,.04,win.width+.04,'Dark')
  put(0,win.sill-.02,windowZ,.23,.054,win.width+.17,'Trim')
  if(design.room.decor){
   for(const side of [-1,1])for(let i=0;i<10;i++){
    put(.074+Math.cos(i*2.1)*.026,H*.48,windowZ+side*(win.width/2+.16-i*.044),.11,H*.95,.069,'Curtain','tube')
   }
   if(hasDoor(design)&&left>1.04){
    put(.48,H/2,.018,.96,H,.036,'Espresso')
    for(let i=0;i<22;i++)put(i*.044+.015,H/2,.042,.029,H,.038,'Walnut')
    put(.52,1.76,.1,.055,1.24,.075,'Brass')
    put(.52,1.76,.145,.027,1.18,.03,'Glow')
   }
   if(hasDoor(design)&&left>2.85)for(let i=0;i<2;i++){
    const x=Math.min(W*.463,left-.91)+(i-.5)*.87
    put(x,1.84,.049,.804,1.065,.054,'Dark')
    put(x,1.84,.079,.77,1.031,.01,'Ivory')
    put(x,1.84,.086,.665,.925,.01,i?'Art2':'Art')
   }
  }
 }
 }
 const swing=(x:number,y:number,z:number,w:number,h:number,d:number,a:number,mat:string)=>{
   const xx=(t:number,b:number)=>x+Math.cos(a)*t-Math.sin(a)*b
   const zz=(t:number,b:number)=>z+Math.sin(a)*t+Math.cos(a)*b
   put(xx(w/2,0),y,zz(w/2,0),w,h,d,mat,'box',-a)
   put(xx(w-.071,.04),y+.02,zz(w-.071,.04),.024,.22,.034,'Brass','tube',-a)
 }
 if(hasDoor(design)){
  const mirror=design.room.hinge==='Right',first=shapes.length
  swing(left,gate.height/2,.026,gate.width,gate.height,.046,pose?.kind==='entry'?pose.value:0,'Walnut')
  if(mirror)for(const o of shapes.slice(first)){o.x=2*gate.x-o.x;o.ry=-o.ry}
 }
 function vase(x:number,y:number,z:number,r:number,mat:string){
  put(x,y+r,z,r*1.5,r*2,r*1.5,mat,'ball')
  put(x,y+r*1.88,z,r*.63,r*.72,r*.63,mat,'tube')
  put(x,y+r*2.25,z,r*.48,.008,r*.48,'Espresso','tube')
 }
 function books(x:number,y:number,z:number){
  for(let i=0;i<3;i++){
    put(x,y+.018+i*.04,z,.32,.034,.223,['Ivory','Rust','Dark'][i],'box',.18*i)
    put(x,y+.018+i*.04,z+.005,.31,.024,.222,'Ivory','box',.18*i)
  }
 }
 function build(p:Item){
  const first=shapes.length
  const extra=product(p.kind)
  if(extra)extra.build(p,put)
  else buildLocal(p)
  const yaw=p.rotation*Math.PI/180
  if(!yaw)return
  for(let i=first;i<shapes.length;i++){
   const o=shapes[i],q=rotateXZ(o.x-p.x,o.z-p.z,yaw)
   o.x=p.x+q.x;o.z=p.z+q.z;o.ry-=yaw
  }
 }
 function buildLocal(p:Item){
  const {x,z,width:w,height:h,depth:d,finish:f}=p
  if(p.kind==='Cabinet'){
   const front=z+d/2
   for(const u of [-1,1])for(const v of [-1,1])put(x+u*(w/2-.076),.067,z+v*(d/2-.064),.035,.134,.035,'Brass','tube')
   put(x,h-.017,z,w,.034,d,f)
   put(x,.134,z,w,.028,d,f)
   for(const u of [-.5,-.04,.5])put(x+u*(w-.025),h/2+.055,z,.025,h-.16,d-.022,f)
   put(x,h/2+.05,z-d/2+.012,w-.025,h-.16,.021,'Espresso')
   put(x,h*.51,z,w*.46,.022,d-.05,f)
   const panel=cabinetPanel(p)
   const a=pose?.id===p.id&&pose.kind==='hinge'?pose.value:0
   swing(panel.center[0]-panel.size[0]/2,panel.center[1],front,panel.size[0],panel.size[1],.02,a,f)
   const slide=pose?.id===p.id&&pose.kind==='slide'?pose.value:0
   const cx=x+.23*w,dw=w*.53-.008
   put(cx,h-.135,front+slide,dw,.19,.02,f)
   put(cx,h-.135,front+slide+.034,.21,.018,.032,'Brass')
   put(cx,h-.215,z+slide,dw-.03,.015,d-.055,'Oak')
   for(const k of [-1,1])put(cx+k*(dw/2-.023),h-.16,z+slide,.018,.13,d-.05,'Oak')
   put(cx,h-.16,z+slide-d/2+.03,dw-.03,.13,.018,'Oak')
   put(cx,h-.249,z,dw,.023,d-.016,f)
   put(cx,(h-.105)/2,front-.009,dw,h-.407,.02,f)
   const count=Math.floor(dw/.028)
   for(let i=0;i<count;i++)put(cx-dw/2+.014+i*dw/count,(h-.105)/2,front+.01,.017,h-.41,.019,f,'tube')
   books(x+w*.23,h,z)
   vase(x-w*.29,h,z,.155,'Cream')
   vase(x-w*.135,h,z+.035,.104,'Rust')
  }else if(p.kind==='Sofa'){
   put(x,.123,z,w*.92,.17,d*.95,'Espresso','soft')
   put(x,.235,z,w,.21,d,f,'soft')
   put(x-w*.39,h*.57,z,.22*w,h*.85,d,f,'soft')
   for(const s of [-1,1]){
    put(x+.06*w,.38,z+s*(d-.32)/4,w*.84,.21,(d-.335)/2,f,'soft')
    put(x-w*.24,h*.72,z+s*(d-.32)/4,w*.2,h*.62,(d-.33)/2,f,'soft',0,.16)
    put(x+.03*w,h*.49,z+s*(d/2-.092),w*.94,h*.55,.185,f,'soft')
    put(x-.04*w,h*.78,z+s*(d/2-.425),.193,h*.5,.44,s===1?'Rust':'Cream','soft',s*.44,.37)
   }
  }else if(p.kind==='Object'){
   put(x,h/2,z,w,h,d,f,'soft')
  }else if(p.kind==='Chair'){
   const seat=h*.51
   for(const a of [-1,1])for(const b of [-1,1]){
    const post=b<0?h:seat
    put(x+a*w*.405,post/2,z+b*d*.4,.04,post,.04,f,'soft')
   }
   put(x,seat-.035,z,w,.07,d,f,'soft')
   put(x,seat+.012,z+.015,w*.93,.045,d*.86,'Linen','soft')
   put(x,h*.85,z-d*.41,w,h*.3,.055,f,'soft')
  }else if(p.kind==='Planter'){
   put(x,h*.135,z,w,h*.27,d,f,'tube')
   put(x,h*.272,z,w*.92,.01,d*.92,'Soil','tube')
   for(let k=0;k<5;k++){
    const tilt=(rand()-.5)*.51,azimuth=k*1.7
    const tall=h*(.47+rand()*.24)
    put(x-Math.sin(tilt)*Math.cos(azimuth)*tall/2,h*.255+tall/2,z+Math.sin(tilt)*Math.sin(azimuth)*tall/2,.021,tall,.021,'Walnut','tube',azimuth,tilt)
    for(let i=0;i<19;i++){
      const t=.44+rand()*.55
      put(x-Math.sin(tilt)*Math.cos(azimuth)*tall*t+(rand()-.5)*.32,h*.255+tall*t,z+Math.sin(tilt)*Math.sin(azimuth)*tall*t+(rand()-.5)*.32,
       .06,.22,.034,i%2?'Leaf':'Olive','leaf',rand()*6,(rand()-.5)*2.95)
    }
   }
  }else{
   put(x,h-.04,z,w,.08,d,f,'soft')
   for(const side of [-1,1])put(x+side*w*.34,(h-.075)/2,z,.098,h-.075,d*.87,f,'soft')
   if(p.kind==='Table'&&!p.existing){books(x+w*.2,h,z);vase(x-w*.19,h,z,.085,'Espresso')}
  }
 }
 design.parts.forEach((p,i)=>{owner=i+1;if(ghost?.id!==p.id)build(p)})
 if(ghost){owner=-1;build(ghost)}
 return shapes
}
