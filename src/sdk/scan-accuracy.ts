export type Dimensions={width:number;depth:number;height:number}
export type Reference=Dimensions&{source:'Tape'|'Laser';uncertaintyMm:number|null}
export type Measurement=Dimensions&{source:'Depth scan'|'Tracked AR';at:number}
export type CaptureTrial={reading:Measurement;swap:boolean}
const axes=['width','depth','height'] as const
function dimensions(s:Dimensions){
 const {width,depth,height}=s
 if(![width,depth,height].every(n=>Number.isFinite(n)&&n>0&&n<=50))throw Error('Invalid dimensions.')
 return {width,depth,height}
}
function checkReference(r:Reference){
 if(!['Tape','Laser'].includes(r.source))throw Error('Select an independent reference.')
 const u=r.uncertaintyMm
 if(u!==null&&(!Number.isFinite(u)||u<=0||u>500))throw Error('Invalid reference uncertainty.')
 return {...dimensions(r),source:r.source,uncertaintyMm:u}
}
function trial(row:CaptureTrial){
 const {reading,swap}=row
 const {source,at}=reading
 if(!['Depth scan','Tracked AR'].includes(source)||typeof swap!=='boolean'||!Number.isSafeInteger(at)||at<=0||at>8640000000000000)
  throw Error('Invalid scan identity.')
 const {width,depth,height}=dimensions(reading)
 return {source,at,swap,height,width:swap?depth:width,depth:swap?width:depth}
}
const mean=(a:number[])=>a.reduce((s,v)=>s+v,0)/a.length
function compare(samples:ReturnType<typeof trial>[],key:keyof Dimensions,r:Reference){
 const referenceMm=r[key]*1000
 const errors=samples.map(row=>{
  const measuredMm=row[key]*1000
  const signedMm=measuredMm-referenceMm
  return {measuredMm,signedMm,absoluteMm:Math.abs(signedMm),absolutePercent:100*Math.abs(signedMm)/referenceMm}
 })
 const offsets=errors.map(e=>e.signedMm),biasMm=mean(offsets)
 const sdMm=errors.length>1?Math.sqrt(offsets.reduce((s,v)=>s+(v-biasMm)**2,0)/(offsets.length-1)):null
 return {key,referenceMm,errors,biasMm,sdMm,meanAbsoluteMm:mean(errors.map(e=>e.absoluteMm)),
  maxAbsoluteMm:Math.max(...errors.map(e=>e.absoluteMm)),maxPercent:Math.max(...errors.map(e=>e.absolutePercent)),
  changeMm:errors.length>1?offsets.at(-1)!-offsets[0]:null}
}
/** One physical room and one capture method. The caller confirms identity and orientation.
 * Report only values needed for the comparison. No photos, pose history, IDs or price data. */
export function compareScans(reference:Reference,entries:CaptureTrial[]){
 const r=checkReference(reference)
 if(!Array.isArray(entries)||!entries.length||entries.length>12)throw Error('Compare 1–12 room scans.')
 const samples=entries.map(trial).sort((a,b)=>a.at-b.at)
 if(new Set(samples.map(s=>s.at)).size!==samples.length)throw Error('Duplicate scan time. Use independent readings.')
 if(new Set(samples.map(s=>s.source)).size!==1)throw Error('Compare one capture method at a time.')
 return {format:'km.scan-comparison',version:1,reference:r,samples,axes:axes.map(key=>compare(samples,key,r)),
  limitations:'User-declared reference, no device verification. Change is last minus first. Repeatability is sample standard deviation. No manufacturing approval.'}
}

// Share error magnitudes without exporting room dimensions, per-reading
// percentages, timestamps, photos, object identities or reference metadata.
export function errorSummary(reference:Reference,entries:CaptureTrial[]){
 const report=compareScans(reference,entries)
 const mm=(value:number|null)=>value===null?null:Math.round(value*10)/10
 return {format:'km.scan-errors',version:1,method:report.samples[0].source,count:report.samples.length,
  reference:report.reference.source,referenceUncertaintyMm:report.reference.uncertaintyMm,
  axes:report.axes.map(a=>({axis:a.key,maximumMm:mm(a.maxAbsoluteMm),biasMm:mm(a.biasMm),
   meanAbsoluteMm:mm(a.meanAbsoluteMm),deviationMm:mm(a.sdMm),changeMm:mm(a.changeMm)})),
  limitations:'Same-room checks only. Reference and capture method are user supplied. Verify dimensions manually.'}
}

// Local screening only. The reference allowance is a declared margin,
// not a probability distribution or an instrument calibration.
export function screenScans(reference:Reference,entries:CaptureTrial[],limitMm:number){
 if(!Number.isSafeInteger(limitMm)||limitMm<1||limitMm>500)throw Error('Enter a whole limit from 1 to 500 mm.')
 const {axes,reference:r,samples}=compareScans(reference,entries)
 const rows=axes.map(({key,maxAbsoluteMm})=>{
  const margin=r.uncertaintyMm
  const upper=margin===null?null:maxAbsoluteMm+margin
  const state=upper===null?'Unknown margin':upper>limitMm+1e-8?'Check again':
   samples.length<3?'More scans needed':'Within limit'
  return {axis:key,state,upperMm:upper===null?null:Math.ceil(upper*100-1e-7)/100}
 })
 return {format:'km.scan-screen',version:1,count:samples.length,method:samples[0].source,limitMm,rows,
  within:rows.every(row=>row.state==='Within limit'),
  limitations:'Worst observed error plus declared reference margin. Verify on site. No calibration or manufacturing approval.'}
}
