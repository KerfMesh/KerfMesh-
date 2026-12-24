type Capacity={quota?:number;usage?:number}
export function capacity({usage,quota}:Capacity){
 const known=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0
 if(!known(usage)||!known(quota)||!quota)return
 return {quota,usage,available:Math.max(quota-usage,0)}
}
export async function storageRoom(api:StorageManager){
 const [space,retained]=await Promise.allSettled([api.estimate?.(),api.persisted?.()])
 const value=space.status==='fulfilled'&&space.value?capacity(space.value):undefined
 const status=retained.status==='fulfilled'?retained.value:undefined
 const size=(n:number)=>(n/1048576).toFixed(1)+' MiB'
 const budget=value?size(value.available)+' of '+size(value.quota)+' available for this site.':'Site quota unknown.'
 const mode=status===undefined?'Retention unknown.':status?'Persistent storage granted.':'The browser can evict these files.'
 return budget+' '+mode+' Local storage may have a smaller limit. Keep a download.'
}
