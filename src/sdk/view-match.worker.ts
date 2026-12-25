import {ViewMatcher,type Frame} from './view-match'
const matcher=new ViewMatcher()
self.onmessage=({data}:{data:Frame})=>self.postMessage(matcher.sample(data))
