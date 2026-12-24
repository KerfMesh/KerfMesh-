import {compareStock,type Request} from './compare'
self.onmessage=({data}:MessageEvent<Request>)=>{
 try{self.postMessage({result:compareStock(data)})}
 catch{self.postMessage({error:'Check stock and panel dimensions.'})}
}
