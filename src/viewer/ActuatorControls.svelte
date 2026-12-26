<script lang="ts">
 import {onMount,untrack} from 'svelte'
 import type {Changes,Studio} from '../sdk/studio'
 import type {Sweep} from '../sdk/assembly-motion'
 import Strokes from '../sdk/ui/Strokes.svelte'
 import type {AssemblyPreview} from './assembly-preview.svelte'
 import {propertySources} from './registered'
 let {studio,linked,update}:{studio?:Studio;linked:AssemblyPreview;update:(next:Sweep)=>void}=$props()
 const api=untrack(()=>linked.api)
 const prefix=untrack(()=>studio?.instance??'viewer')
 let config=$state.raw<Changes>(untrack(()=>api.strokeValues(linked.controls!.strokes)))
 let inputs:Studio['inputs']
 function set(c:Changes){
  linked.problem=''
  try{
   if(inputs)inputs.apply(inputs.propose(c))
   else if(Object.values(c).every(x=>Number.isFinite(x)&&Math.abs(+x)<=5))config={...config,...c}
   else throw Error('Use ±5 mm or less.')
  }catch(e){linked.problem=e instanceof Error?e.message:'Invalid stroke.'}
 }
 onMount(()=>{
  if(!studio)return
  const previous=propertySources.get(linked.session!)
  const history=[config]
  let index=0,revision=0
  function select(i:number){
   if(!history[i])return
   config=history[index=i];revision++;studio?.changed()
  }
  const fields=api.strokeFields(linked.controls!.rods)
  inputs=studio.bind({
   document:crypto.randomUUID(),revision:()=>revision,
   fields:()=>fields.map(f=>({...f,path:['Viewer','Joint motion',...f.path]})),
   read:id=>config[id],locate:id=>document.getElementById(prefix+'-'+id)?.focus(),
   commit(c){
    history.splice(index+1,history.length,{...config,...c})
    if(history.length>60){history.shift();index--}
    select(index+1)
   },
   undo:()=>select(index-1),redo:()=>select(index+1)
  })
  return ()=>{if(previous&&studio?.inputs===inputs)studio.bind(previous)}
 })
</script>
<Strokes controls={linked.controls!} {config} {prefix} {set} busy={linked.adjusting} problem={linked.problem}
 solve={values=>linked.adjust(values,update)}/>
