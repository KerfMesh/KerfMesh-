import type {Product} from './collection/catalog'

// Only the bundled module can supply models. Project data never supplies a URL
// or executable recipe. The original starter tray works without this download.
let loaded:typeof import('./collection/catalog')|undefined
export async function collection(){
 loaded??=await import('./collection/catalog')
 return loaded.definitions
}
export function product(id:string){return loaded?.products.get(id as Product)}
