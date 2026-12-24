import {change,validate,quote,type Design} from './design'
import {money} from './format'
import type {Proposal} from '../../sdk/studio'

export function stage(doc:Design,draft?:Proposal){
 if(!draft)return
 try{
  const copy=structuredClone(doc)
  change(copy,draft.changes)
  validate(copy)
  const finishes=Object.keys(draft.changes).some(id=>id.endsWith('.finish'))
  return {label:money(quote(copy).total),view:finishes?copy:undefined}
 }catch(e){return {label:(e as Error).message,view:undefined}}
}
