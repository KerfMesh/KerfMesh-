import { featureEdges } from './feature-edges'

self.onmessage = ({data}:MessageEvent<Float32Array>)=>{
  const edges = featureEdges(data)
  self.postMessage(edges,{transfer:[edges.buffer]})
}
