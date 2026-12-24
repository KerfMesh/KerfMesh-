import type {Binding} from './studio'
import type {ApplicationMode} from '../platform'
export type Definition={id:string;version:string;name:string;category:string;description:string;mode:ApplicationMode;tags:string[];symbol:string;supplier?:string;materials?:string[];license?:string}
export interface Provider {
  id:string
  items:readonly Definition[]
  /** Optional zero-based pages of at most 256 definitions, four pages per refresh. */
  discoverPage?(page:number,signal:AbortSignal):Promise<{items:readonly Definition[];more:boolean}>
  discover?(signal:AbortSignal):Promise<readonly Definition[]>
  preview(item:Definition):void
  resolve?(id:string,signal:AbortSignal):Promise<Definition|undefined>
  transfer?():Promise<{backup():string;review(text:string):{count:number;updates?:string[];apply():void}}>
  configure?(item:Definition):Promise<Binding>
  remove?(item:Definition):void
  thumbnail?(item:Definition):string|undefined
  drag?(item:Definition,phase:'move'|'drop'|'cancel',clientX:number,clientY:number):void
  cancel():void
}


export function matches(i:Definition,provider:string,terms:string[]){
 if(!terms.length)return true
 const text=[i.name,i.id,i.version,provider,i.supplier??'',i.category,...i.tags,...(i.materials??[])].join(' ').toLowerCase()
 return terms.every(term=>text.includes(term))
}
