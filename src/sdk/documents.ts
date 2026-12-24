import {Journal} from './space'

export interface DocumentAdapter<T,C> {
 format:string
 version:number
 validate(document:T):void
 apply(document:T,command:C):void
 migrate?(value:unknown,from:number):T
}
export type DocumentView<T,C>={
 readonly id:string
 snapshot():{value:T;revision:number}
 subscribe(listener:(revision:number)=>void):()=>void
 commit(expected:number,commands:readonly C[]):void
 step(expected:number,direction:1|-1):void
 release():void
}
/** Explicit ownership. Passing a view grants no lookup by document name. */
export class DocumentService {
 private formats=new Set<string>()
 register<T,C>(adapter:DocumentAdapter<T,C>){
  const {format,version}=adapter
  if(!format||this.formats.has(format)||!Number.isSafeInteger(version)||version<1)throw Error('Invalid adapter')
  this.formats.add(format)
  let count=0,registered=true
  function create(value:T){
   if(!registered)throw Error('Adapter removed')
   const history=new Journal({content:structuredClone(value)},d=>adapter.validate(d.content))
   count++
   const views=new Set<string>()
   const listeners=new Set<(r:number)=>void>()
   let closed=false,updating=false
   const check=()=>{if(closed)throw Error('Document closed')}
   function attach(writable=false):DocumentView<T,C>{
    check()
    const id=String(crypto.randomUUID()),disposers=new Set<()=>void>()
    views.add(id)
    const access=()=>{check();if(!views.has(id))throw Error('View released')}
    function write(revision:number,update:()=>void){
     access()
     if(!writable||updating||revision!==history.revision)throw Error('Read-only, busy or stale view')
     updating=true
     try{
      update()
      if(history.revision!==revision)for(const fn of [...listeners]){
       try{fn(history.revision)}catch(e){console.error('View update failed',e)}
      }
     }finally{updating=false}
    }
    return {
     id,snapshot(){access();return {revision:history.revision,value:structuredClone(history.value.content)}},
     subscribe(fn){
      access()
      const relay=(v:number)=>{if(views.has(id))fn(v)}
      listeners.add(relay)
      const off=()=>{listeners.delete(relay);disposers.delete(off)}
      disposers.add(off);return off
     },
     commit(rev,commands){
      if(!Array.isArray(commands)||!commands.length||commands.length>256)throw Error('Invalid transaction')
      write(rev,()=>history.change(d=>{for(const c of structuredClone(commands))adapter.apply(d.content,c)}))
     },
     step(rev,direction){
      if(direction!==1&&direction!==-1)throw Error('Invalid direction')
      write(rev,()=>history.move(direction))
     },
     release(){views.delete(id);for(const off of disposers)off()}
    }
   }
   return {
    attach,get views(){return views.size},
    serialize(){check();return JSON.stringify({format,version,value:history.value.content})},
    close(){
     if(closed)return
     if(updating)throw Error('Busy document')
     views.clear();listeners.clear();closed=true;count--
    }
   }
  }
  return {create,
   open(text:string){
    if(text.length>2000000)throw Error('Document too large')
    const d=JSON.parse(text)
    if(d?.format!==format||!Number.isSafeInteger(d.version)||d.version<1||d.version>version)throw Error('Unsupported document')
    if(d.version===version)return create(d.value)
    if(!adapter.migrate)throw Error('Migration required')
    return create(adapter.migrate(d.value,d.version))
   },
   unregister:()=>{
    if(count)throw Error('Documents still open')
    if(registered)this.formats.delete(format)
    registered=false
   }}
 }
}
