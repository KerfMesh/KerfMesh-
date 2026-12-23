import { solve } from './solve'
self.onmessage=async({data})=>{
  try{self.postMessage(await solve(data))}catch{self.postMessage({error:'Joint study failed. Check the body and limits.'})}
}
