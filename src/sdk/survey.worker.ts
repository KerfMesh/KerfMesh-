import {DepthMap} from './survey'
const map=new DepthMap()
self.onmessage=({data}:{data:Float32Array})=>{
 map.add(data)
 self.postMessage(map.frames%6===0?map.report():null)
}
