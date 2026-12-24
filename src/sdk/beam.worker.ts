import {beamReport,type BeamRequest} from './beam-report'
self.onmessage=({data}:MessageEvent<BeamRequest>)=>{
 try{self.postMessage({result:beamReport(data)})}
 catch{self.postMessage({error:'Invalid study inputs.'})}
}
