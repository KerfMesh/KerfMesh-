import { solve } from './solve'
self.onmessage=async({data})=>{
  try{self.postMessage(await solve(data))}catch{self.postMessage({error:'Simulation failed. Check the body and limits.'})}
}
