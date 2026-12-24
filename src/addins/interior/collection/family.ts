import type {Render} from './model'
import type {Finish} from '../finish-colors'

export type Kit=Parameters<Render>[0]
type Variant=[name:string,w:number,d:number,h:number,kg:number,finish:Finish]
export type Style=[detail:string,extraKg:number]
export type Family={
 category:string;tags:string;fabric?:boolean;depth?:(d:number,style:number)=>number
 variants:[Variant,Variant,Variant,Variant]
 styles:[Style,Style,Style,Style,Style]
 build:(m:Kit,variant:number,style:number)=>void
}

// Equal bays centred on the local X axis, with a shared clear span.
export function bays(n:number,span:number,add:(x:number,width:number,i:number)=>void){
 const width=span/n
 for(let i=0;i<n;i++)add((i-(n-1)/2)*width,width,i)
}
