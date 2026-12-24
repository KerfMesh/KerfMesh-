import {assemblyFixture} from '../../src/sdk/assembly-fixture'
import {gltf} from '../../src/sdk/gltf'
self.onmessage=async({data:triangles})=>{
 try{
  const {file,files}=assemblyFixture(triangles)
  const bytes=await file.arrayBuffer(),bin=await files[0].arrayBuffer()
  const parts=await gltf(bytes,file.name,1,[{name:files[0].name,bytes:bin}])
  const buffers=parts.map(p=>p.positions.buffer)
  self.postMessage({parts,workerJsHeap:performance.memory?.usedJSHeapSize??null,bytes:file.size+files[0].size},[...new Set(buffers)])
 }catch(e){self.postMessage({error:e.message})}
}
