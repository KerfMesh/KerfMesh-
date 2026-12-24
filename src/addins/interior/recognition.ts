import {items,make,type Item,type Kind} from './design'
import {collection} from './stock'

// Compare both footprint axes to built-in nominal sizes. Keep at most one
// orientation per product. A close size is never a positive identification.
function score(part:Item,kind:Kind,turn:boolean){
 const nominal=make(kind,0,0,'candidate')
 const width=turn?part.depth:part.width,depth=turn?part.width:part.depth
 const errors=[width-nominal.width,depth-nominal.depth,part.height-nominal.height]
 const relative=errors.map((delta,i)=>Math.abs(delta)/[nominal.width,nominal.depth,nominal.height][i])
 const max=Math.max(...errors.map(Math.abs))
 if(max>.1200001||Math.max(...relative)>.160001)return
 return {kind,turn,maxMm:Math.round(1000*max),score:Math.hypot(...relative)}
}
export async function suggest(part:Item){
 const choices=[...items,...await collection()]
 return choices.flatMap(({id})=>{
  if(id===part.kind)return []
  const a=score(part,id as Kind,false),b=score(part,id as Kind,true)
  const pick=a&&(!b||a.score<=b.score)?a:b
  return pick?[pick]:[]
 }).sort((a,b)=>a.score-b.score||a.kind.localeCompare(b.kind)).slice(0,3)
}
