export class EntryUnavailable extends Error {}
type Loader<T>=()=>Promise<T>
function transport(error:unknown){
 return error instanceof TypeError&&/^(Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module)/i.test(error.message)
}
// Both callbacks come from the bundled catalog. Never import a URL from
// an exception, manifest or user input. Only retry the module request.
// Activation is intentionally outside the retry boundary.
export function entryLoader<T>(load:Loader<T>,alternate:Loader<T>,delayMs=650){
 let loaded:T|undefined
 return async(signal:AbortSignal)=>{
  signal.throwIfAborted()
  if(loaded)return loaded
  let entry:T
  try{entry=await load()}
  catch(error){
   if(!transport(error))throw error
   signal.throwIfAborted()
   await new Promise<void>((resolve,reject)=>{
    const stop=()=>{clearTimeout(timer);reject(signal.reason)}
    const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve()},delayMs)
    signal.addEventListener('abort',stop,{once:true})
   })
   signal.throwIfAborted()
   try{entry=await alternate()}
   catch(second){
    if(!transport(second))throw second
    throw new EntryUnavailable('Add-in download failed',{cause:second})
   }
  }
  signal.throwIfAborted()
  loaded=entry
  return entry
 }
}
