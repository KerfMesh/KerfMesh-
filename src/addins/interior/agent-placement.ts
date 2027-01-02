import type {Changes} from '../../sdk/studio'
import {change,make,fits,type Design} from './design'
import {add,insertions} from './agent-tools'
export {insertions}
export function withPlacement(d:Design,values:Changes,observation?:Parameters<typeof change>[2]){
 const edits={...values}
 for(const {id} of insertions)delete edits[id]
 change(d,edits,observation)
 for(const {id} of insertions){
  const kind=values[id]
  if(kind!==undefined&&kind!=='None')add(d,String(kind),make,fits)
 }
}
