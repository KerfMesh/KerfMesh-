import {packDimensions,writeProject,type Part,type ProjectState,type SavedDimension} from '../sdk'
export type Source={source:File;parts:readonly Part[];companions:readonly File[];state:ProjectState;rows:SavedDimension[]}
export type Copy={id:string;at:number;archive:Blob}
export async function archive(d:Source,signal:AbortSignal){
 const state=d.rows.length?{...d.state,annotations:await packDimensions(d.parts,d.rows,signal)}:d.state
 signal.throwIfAborted()
 return writeProject(d.source,state,signal,d.companions)
}
/** A new slot per opt-in. Refresh only that slot, never evict an existing project. */
export function storage(action:'list'|'remove'|'save',id='',archive?:Blob,signal?:AbortSignal):Promise<Copy[]>{
 return new Promise((resolve,reject)=>{
  signal?.throwIfAborted()
  const open=indexedDB.open('kerfmesh.viewer.recovery',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('copies',{keyPath:'id'})
  open.onerror=open.onblocked=()=>reject(Error('Device storage inaccessible.'))
  open.onsuccess=()=>{
   const db=open.result
   if(signal?.aborted){db.close();reject(signal.reason);return}
   const tx=db.transaction('copies',action==='list'?'readonly':'readwrite'),store=tx.objectStore('copies')
   const abort=()=>{try{tx.abort()}catch{/* already complete */}}
   signal?.addEventListener('abort',abort,{once:true})
   const done=()=>{db.close();signal?.removeEventListener('abort',abort)}
   let problem='Recovery unavailable. Check browser storage.',rows:Copy[]=[]
   tx.onabort=()=>{done();reject(Error(problem))}
   tx.oncomplete=()=>{done();resolve(rows)}
   if(action==='remove')store.delete(id)
   if(action==='save'){
    const keys=store.getAllKeys()
    keys.onsuccess=()=>{
     if(!id||!archive||archive.size>28*1024**2){abort();return}
     if(!keys.result.includes(id)&&keys.result.length>=3){problem='Three recovery slots in use. Remove an older copy first.';abort();return}
     store.put({id,archive,at:Date.now()})
    }
   }
   const req=store.getAll()
   req.onsuccess=()=>{rows=req.result.filter(row=>row.archive instanceof Blob&&Number.isFinite(row.at))}
  }
 })
}
