import {beamReport,type BeamJob} from './beam-report'
self.onmessage=({data}:MessageEvent<BeamJob>)=>{
 try{self.postMessage({result:beamReport(data)})}
 catch{self.postMessage({error:'Invalid study inputs.'})}
}
