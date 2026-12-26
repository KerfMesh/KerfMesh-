import type { BRepSession } from '../sdk'
import type { Binding,Field } from '../sdk/studio'
export const propertySources=new WeakMap<BRepSession,Binding>()
export function propertiesBinding(model:BRepSession,document:string,locate:()=>void):Binding{
  const physics=model.physics
  const snapshot=()=>physics.snapshot()
  let history=[snapshot()],cursor=0,known=history[0].revision
  function check(){
    if(known!==snapshot().revision){history=[snapshot()];cursor=0;known=history[0].revision}
  }
  function restore(step:number){
    check()
    const data=history[cursor+step]
    if(!data)return
    physics.apply(known,new Map(model.parts.map(p=>[p.id,data.assignments.get(p.id)??{name:''}])),data.gravityMps2)
    cursor+=step;known++
  }
  const binding:Binding={document,revision:()=>snapshot().revision,locate,
    fields:()=>[
      ...['X','Y','Z'].map((a,i):Field=>({id:'g'+i,target:'assembly',path:['Viewer','Assembly mass','Gravity'],type:'number',label:'Gravity '+a,group:{kind:'vector',id:'gravity',component:a},unit:'m/s²'})),
      ...model.parts.map((p):Field=>({id:'d'+p.id,target:p.id,path:['Viewer','Assembly mass',p.name],label:'Density',type:'number',unit:'kg/m³',min:0.0001}))
    ],
    read:id=>id[0]==='g'?snapshot().gravityMps2[+id[1]]:snapshot().assignments.get(id.slice(1))?.densityKgM3??'',
    commit:changes=>{
      check()
      const {assignments,gravityMps2}=snapshot()
      const g:[number,number,number]=[...gravityMps2]
      for(const [id,v] of Object.entries(changes)){
        if(id[0]==='g')g[+id[1]]=Number(v)
        else assignments.set(id.slice(1),{name:assignments.get(id.slice(1))?.name??'',densityKgM3:Number(v)})
      }
      physics.apply(known,assignments,g)
      history.splice(++cursor,history.length,snapshot());known++
      if(history.length>30){history.shift();cursor--}
    },undo:()=>restore(-1),redo:()=>restore(1)}
  propertySources.set(model,binding)
  return binding
}
