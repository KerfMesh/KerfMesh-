import {rotateXZ} from '../../sdk/space'
import type {fits,make,Design,Item,Kind} from './design'
import {register} from './agent-tools'
import type {Field} from '../../sdk/studio'

// Recipes have relative centres in metres. Test each rigid configuration as a
// group against the current room, door opening, recess and all existing objects.
function layout(name:string,make:typeof import('./design').make){
 if(name==='Lounge')return [make('Sofa',-1.2,0),Object.assign(make('Table',0,0),{rotation:90}),
  Object.assign(make('Chair',1,-.42),{rotation:90}),Object.assign(make('Chair',1,.42),{rotation:90})]
 const count=Number(name.split(' ')[1]),perSide=count/2
 const desk=Object.assign(make('Table',0,0),{width:Math.max(1.2,perSide*.64),depth:.85,height:.75})
 const parts:Item[]=[desk]
 for(let i=0;i<perSide;i++)for(const side of [-1,1]){
  const x=(i-(perSide-1)/2)*.64
  parts.push(Object.assign(make('Chair',x,side*.8),{rotation:side>0?180:0}))
 }
 return parts
}
function arrange(d:Design,name:string,build:typeof make,clear:typeof fits){
 const group=layout(name,build)
 if(group.length+d.parts.length>32)throw Error('Room limit is 32 objects.')
 const {width,depth}=d.room
 const order=[0,-1,1,-2,2,-3,3,-4,4,-5,5]
 for(const i of order)for(const j of order)for(const angle of [0,90,180,270]){
  const test={...d,parts:d.parts.slice()}
  for(const item of group){
   const delta=rotateXZ(item.x,item.z,angle*Math.PI/180)
   const next={...item,x:+(width*(.5+i/12)+delta.x).toFixed(5),z:+(depth*(.5+j/12)+delta.z).toFixed(5),
    rotation:(item.rotation+angle)%360}
   if(!clear(test,next))break
   test.parts.push(next)
  }
  if(test.parts.length===d.parts.length+group.length){d.parts=test.parts;return}
 }
 throw Error('No clear position found for '+name+'. Make more space or use fewer chairs.')
}
const single=['Chair','Table','Bench','Sofa','Cabinet','Planter'] satisfies Kind[]
const options=['None',...single,'Dining 2','Dining 4','Dining 6','Dining 8','Lounge']
const fields:Field[]=Array.from({length:12},(_,i)=>({id:'@place'+(i+1),target:'room',label:'Add item '+(i+1),type:'choice',
 path:['Interior','Room','Furniture placement'],unit:'',choices:options,trackable:false}))
register(fields,(d,name,build,clear)=>{
 if(!options.includes(name)||name==='None')throw Error('Choose an item from the list.')
 const kind=single.find(k=>k===name)
 if(!kind)return arrange(d,name,build,clear)
 const p=build(kind,0,0),w=d.room.width-p.width,z=d.room.depth-p.depth
 for(const row of [4,2,6,1,7,0,8,3,5])for(const col of [4,2,6,1,7,0,8,3,5]){
  p.x=p.width/2+w*col/8
  p.z=p.depth/2+z*row/8
  if(clear(d,p)){d.parts.push(p);return}
 }
 throw Error('No clear position for '+kind+'. Try manual placement.')
})
