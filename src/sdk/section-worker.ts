import { sectionCap } from './section-cap'

self.onmessage = ({data}:MessageEvent<{positions:Float32Array;axis:number;offset:number;limit:number}>)=>{
  const result = sectionCap(data.positions,data.axis,data.offset,data.limit)
  self.postMessage(result,{transfer:[result.positions.buffer]})
}
