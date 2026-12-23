import { featureEdges } from './feature-edges'

self.onmessage = ({data}:MessageEvent<{positions:Float32Array;silhouettes:boolean}>)=>{
  const adjacent = data.silhouettes ? new Int16Array(data.positions.length) : undefined
  const flags = featureEdges(data.positions,adjacent)
  self.postMessage({flags,adjacent},{transfer:adjacent ? [flags.buffer,adjacent.buffer] : [flags.buffer]})
}
