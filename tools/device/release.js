// Keep only numeric readings. GC and GPU process memory are outside this test.
async function exercise(load,signal,sample,i){
 const assembly=await load()
 try{
  signal.throwIfAborted()
  assembly.frame(i)
  return sample()
 }finally{assembly.close()}
}
export async function releaseCheck(signal,load,sample,settle,progress){
 const cycles=[]
 for(let i=0;i<=10;i++){
  signal.throwIfAborted()
  progress(i)
  const before=sample()
  const during=await exercise(load,signal,sample,i)
  await settle(signal)
  signal.throwIfAborted()
  cycles.push({before,during,after:sample()})
 }
 const warmup=cycles.shift()
 const gpuKeys=['geometries','textures']
 const tracked=gpuKeys.every(key=>cycles.every(c=>Number.isFinite(c.after[key])&&Number.isFinite(c.before[key])))
 const retained=tracked?cycles.filter(c=>gpuKeys.some(key=>c.after[key]>c.before[key])).length:null
 const start=warmup.after.jsHeap,end=cycles.at(-1).after.jsHeap
 const deltaBytes=Number.isFinite(start)&&Number.isFinite(end)?end-start:null
 return {warmup,cycles,retained,deltaBytes}
}
export function describeRelease({cycles,retained,deltaBytes}){
 const gpu=retained===null?'GPU counters unavailable.':retained?
  'GPU resource counts rose after '+retained+' of '+cycles.length+' releases.':'GPU resource counts returned to baseline.'
 const heap=deltaBytes===null?'JS heap unavailable.':'Sampled JS heap change '+(deltaBytes/1048576).toFixed(2)+' MiB.'
 return cycles.length+' assembly releases after warm-up. '+gpu+' '+heap+' Browser garbage collection affects readings.'
}
