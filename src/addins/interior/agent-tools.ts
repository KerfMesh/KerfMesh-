import type {Field} from '../../sdk/studio'
import type {Design,make,fits} from './design'

// Install the optional vocabulary with the assistant. Stays empty on first
// paint, so the regular room editor never downloads placement search code.
type Add=(d:Design,kind:string,makeItem:typeof make,canPlace:typeof fits)=>void
export const insertions:Field[]=[]
export let add:Add
export function register(fields:Field[],handler:Add){
 insertions.splice(0,insertions.length,...fields)
 add=handler
}
