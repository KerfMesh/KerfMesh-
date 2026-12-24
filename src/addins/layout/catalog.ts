import type {Definition,Provider,Binding} from '../../sdk/studio'
import type {Placement} from '../../sdk/placement'

const examples:Definition[]=[
 {id:'bolt',version:'1.0.0',mode:'3d',name:'Hex fastener',category:'Mechanical',tags:['bolt'],materials:['Steel'],symbol:'⬡',description:'12 mm head · schematic'},
 {id:'door',version:'1.0.0',mode:'3d',name:'Door',category:'Architecture',tags:['opening'],materials:['Timber'],symbol:'◴',description:'900 mm leaf · schematic'},
 {id:'datum',version:'1.0.0',mode:'2d',name:'Datum symbol',category:'Drafting',tags:['reference'],symbol:'⊕',description:'120 mm symbol'}
]
type Locate=(x:number,y:number)=>{x:number;y:number}|undefined
export function providers(tool:Placement,refresh:()=>void,locate?:Locate):Provider[]{
 return examples.map((item,i)=>{
  const id='example.'+item.id,size=[.012,.9,.12][i]
  function begin(value:number){tool.begin(id,item,value);refresh()}
  function drag(_:Definition,phase:'move'|'drop'|'cancel',x:number,y:number){
   if(phase==='cancel'){tool.cancel();refresh();return}
   const point=locate?.(x,y)
   if(!point){tool.cancel();refresh();return}
   if(tool.preview?.provider!==id)begin(size)
   tool.move(point,.01,tool.preview?.angle)
   refresh()
  }
  return {id,items:[item],drag:locate?drag:undefined,discover:async signal=>{signal.throwIfAborted();return [item]},preview:()=>begin(size),cancel:()=>tool.cancel(),
   configure:async():Promise<Binding>=>{
    let revision=0
    return {document:crypto.randomUUID(),revision:()=>revision,
     fields:()=>[{id:'size',label:'Size',target:item.id,path:['Layout',item.category,item.name],scope:'tool',
      type:'number',unit:'mm',min:5,max:1200,step:1,trackable:false}],
     read:()=>size*1000,commit:v=>{begin(Number(v.size)/1000);revision++},undo(){},redo(){},locate(){}}
   }}
 })
}
