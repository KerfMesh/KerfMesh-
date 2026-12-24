import type {Reference,CaptureTrial} from '../../sdk/scan-accuracy'
import type {Design} from './design'
import {readScan} from './scan-file'

const axes=['width','depth','height'] as const
export function referenceRoom(d:Design):Reference|undefined{
 const {source,width,depth,height,observations,shape,uncertainty}=d.room
 if(source!=='Tape'&&source!=='Laser')return
 if(shape!=='Rectangle'||axes.some(k=>observations?.[k]))return
 return {source,width,depth,height,uncertaintyMm:uncertainty||null}
}
export function trialFromScan(d:Design,text:string):CaptureTrial{
 const {room:r}=readScan(d,text)
 const records=axes.map(k=>r.observations![k])
 const {source}=records[0]
 if(source!=='Tracked AR'&&source!=='Depth scan')throw Error('Unsupported scan type.')
 if(records.some(o=>o.source!==source))throw Error('Mixed dimension sources.')
 const {width,depth,height}=r
 return {reading:{source,at:Math.max(...records.map(o=>o.at)),width,depth,height},swap:false}
}
