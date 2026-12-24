import {items} from './starters'
import type {Product} from './collection/catalog'

// Only the bundled module can supply models. Project data never supplies a URL
// or executable recipe. The original starter tray works without this download.
let loaded:typeof import('./collection/catalog')|undefined
export async function collection(){
 loaded??=await import('./collection/catalog')
 return loaded.definitions
}
export function product(id:string){return loaded?.products.get(id as Product)}

export async function catalogPage(page:number,signal:AbortSignal){
 signal.throwIfAborted()
 const definitions=await collection()
 signal.throwIfAborted()
 const all=[...items,...definitions],start=page*192
 return {items:all.slice(start,start+192),more:start+192<all.length}
}
