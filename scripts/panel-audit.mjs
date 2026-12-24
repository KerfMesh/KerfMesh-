import {verifyStock} from '../tests/fixtures/stock-check.ts'
import {planPanels} from '../src/sdk/panel-planner.ts'
import {setImmediate} from 'node:timers/promises'
const count=Number(process.argv[2]??500)
if(!Number.isSafeInteger(count)||count<1||count>50000)throw Error('Expected 1–50000 cases.')
let seed=12345
const sample=n=>Math.floor(((seed=seed*16807%2147483647)/2147483647)*n)
let panels=0,passes=0,saved=0,improved=0,complete=0
const timings=[]
for(let i=0;i<count;i++){
 const w=500+sample(3501),h=500+sample(2001)
 const stock={widthMm:w,heightMm:h,kerfMm:[0,1.5,2,3,3.2,4.5,6][sample(7)]}
 const size=n=>1+sample((n-1)*10)/10
 const list=Array.from({length:1+sample(64)},(_,j)=>({id:'piece '+j,widthMm:size(w),heightMm:size(h)}))
 if(i%10===0)list[0].widthMm=w+h
 const start=performance.now()
 const result=planPanels(list,stock,i%2===0)
 timings.push(performance.now()-start)
 try{verifyStock(result,list)}catch(e){console.error('Case',i,stock,list);throw e}
 panels+=list.length;passes+=result.operations.length
 if(!result.oversize.length){
  complete++
  saved+=result.baselineSheets-result.sheets
  if(result.sheets<result.baselineSheets)improved++
 }
 if((i+1)%1000===0)console.log(JSON.stringify({checked:i+1,panels,passes,complete,improved,saved}))
 if(i%20===0)await setImmediate()
}
timings.sort((a,b)=>a-b)
console.log(JSON.stringify({count,panels,passes,complete,improved,saved,medianMs:timings[Math.floor(count*.5)],p95Ms:timings[Math.floor(count*.95)]}))
