import {contactScan} from './contact-scan'
self.onmessage=async({data})=>{
 try{
  const gap=await contactScan(data)
  self.postMessage({gap},{transfer:[gap.buffer]})
 }catch(e){self.postMessage({error:e instanceof Error?e.message:'Contact analysis failed.'})}
}
