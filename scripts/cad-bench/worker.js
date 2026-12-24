import {importers} from '../../src/sdk/importers'
self.onmessage=async({data:{file,copies,limit}})=>{
 try{
  const parts=await importers.glb(file,'machined.glb',1,[])
  const bytes=parts.reduce((n,p)=>n+p.positions.byteLength,0)
  if(bytes*copies>limit){postMessage({rejected:true,bytes});return}
  const positions=[]
  for(let i=0;i<copies;i++){
   for(const p of parts){
    const xyz=p.positions.slice()
    for(let j=0;j<xyz.length;j+=3){
     xyz[j]+=.14*(i%4)
     xyz[j+1]+=.12*Math.floor(i/4)
    }
    positions.push(xyz)
   }
  }
  postMessage({positions,bytes},positions.map(p=>p.buffer))
 }catch(e){postMessage({error:e.message})}
}
