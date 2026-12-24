import type {Survey} from './survey'
import {FrameTimes} from './performance-window'

// One instance per live depth session. No raw geometry or absolute times.
export class DepthMonitor{
 private latency=new FrameTimes()
 private reports=0
 private misses=0
 private pauses=0
 private paused=false
 private firstReady:number|null=null
 pause(){
  if(!this.paused)this.pauses++
  this.paused=true
 }
 record(survey:Survey,roundTripMs:number){
  if(!Number.isFinite(roundTripMs)||roundTripMs<0)throw Error('Invalid worker time.')
  this.paused=false;this.reports++
  this.latency.record(roundTripMs)
  if(roundTripMs>125)this.misses++
  if(survey.room&&this.firstReady===null)this.firstReady=survey.frames
  const samples=survey.coverage??[]
  const coverage=samples.length===4?Math.min(...samples.map(s=>s.coverage)):NaN
  const minCoveragePercent=coverage>=0&&coverage<=1?Math.floor(coverage*100):null
  return {format:'km.depth-performance',version:1,frames:survey.frames,
   firstReadyFrame:this.firstReady,pauses:this.pauses,reports:this.reports,
   targetIntervalMs:125,reportsOverInterval:this.misses,workerMs:this.latency.summary(),minCoveragePercent}
 }
}
export type DepthReport=ReturnType<DepthMonitor['record']>
