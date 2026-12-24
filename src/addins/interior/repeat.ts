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
