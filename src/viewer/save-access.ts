// Scope pending save prompts to the viewer panel that requested them.
import {onDestroy} from 'svelte'
import {offerAccount,hosted,session} from '../workspace/access'
export function saveAccess(onSignOut?:()=>void){
 const life=new AbortController()
 const stop=hosted&&onSignOut?session.subscribe(state=>{if(!state?.provider)onSignOut()}):undefined
 onDestroy(()=>{life.abort();stop?.()})
 return (save:()=>void)=>offerAccount(save,life.signal)
}
