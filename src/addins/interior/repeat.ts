import type {Observation} from '../../sdk/capture'
import type {segment} from '../../sdk/tracking'

export type Mark={target:string;reading:Observation;detail?:ReturnType<typeof segment>}
function tracked(m:Mark){
 const n=m.detail?.length
 if(n===undefined||!Number.isFinite(n)||n<.05||n>15||Math.round(n*100)/100!==m.reading.metres)
  throw Error('Invalid tracked distance.')
 return n
}
function check(m:Mark){
 const {metres,source,at}=m.reading
 if(!m.target||!Number.isSafeInteger(at)||at<=0||!Number.isFinite(metres)||metres<=0)
  throw Error('Invalid reading.')
 if(source==='Tracked AR')return tracked(m)
 if(source!=='Camera'||m.detail)throw Error('Unsupported ruler reading.')
 return metres
}
// Camera lengths are already rounded to centimetres. AR deltas use the
// original endpoints. Never infer calibrated uncertainty from repeated marks.
export function repeat(a:Mark,b:Mark){
 const first=check(a),second=check(b)
 if(a.target!==b.target)throw Error('Repeat the same dimension.')
 if(b.reading.at<=a.reading.at)throw Error('Choose a new frame or mark the distance again.')
 const deltaMm=Math.round((second-first)*1000)
 const mixed=a.reading.source!==b.reading.source
 return {deltaMm,mixed,firstMm:Math.round(first*1000),secondMm:Math.round(second*1000)}
}

/** Only a separately declared manual dimension can be the reference.
 * Never export endpoint coordinates, target IDs, timestamps or actual lengths. */
function sourceDimension(doc:import('./design').Design,mark:Mark){
 const [id,key,extra]=mark.target.split('.')
 if(extra!==undefined||!(key==='width'||key==='height'||key==='depth'))return
 const obj=id==='room'?doc.room:doc.parts.find(p=>p.id===id)
 if(!obj||obj.observations?.[key]||!['Laser','Tape'].includes(obj.source))return
 return {obj,key} as const
}
export function referenceCheck(doc:import('./design').Design,mark:Mark){
 const source=sourceDimension(doc,mark)
 if(!source)return
 const {obj,key}=source
 const delta=(check(mark)-obj[key])*1000
 const margin=obj.uncertainty>0?obj.uncertainty:null
 return {format:'km.ruler-check',version:1,method:mark.reading.source,axis:key,reference:obj.source,
  signedErrorMm:Math.round(delta*100)/100,referenceMarginMm:margin,
  errorPlusMarginMm:margin===null?null:Math.ceil((Math.abs(delta)+margin)*100-1e-7)/100,
  startSpreadMm:mark.detail?.startMm??null,endSpreadMm:mark.detail?.endMm??null,
  basis:'One user-declared reference. Sample spread does not establish calibration. Verify before manufacture.'}
}
