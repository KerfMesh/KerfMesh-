// Run with node --import tsx scripts/duct-audit.mjs [case count].
// Read the written DXF group pairs independently and check areas against the display mesh and estimate.
import assert from 'node:assert/strict'
import {setImmediate} from 'node:timers/promises'
import {spec} from '../src/addins/duct/model.ts'
import {job} from '../src/addins/duct/job.ts'
import {patternFile} from '../src/addins/duct/patterns.ts'
import {scene} from '../src/addins/duct/solid.ts'
import {openStudy,saveStudy} from '../src/sdk/studies.ts'

const count=Number(process.argv[2]??1000)
assert.ok(Number.isSafeInteger(count)&&count>0&&count<=50000)
let seed=75319,peakDXF=0,peakMesh=0,faces=0,round=0
function sample(min,max){
 seed=seed*16807%2147483647
 return min+Math.floor((max-min+1)*seed/2147483647)
}
function input(i){
 const v={...spec.defaults,task:i%2?'Hood sheets':'Transition',
  hoodLength:sample(300,12000),hoodRise:sample(50,3000),hoodDepth:sample(200,5000),
  hoodStyle:['Wall','Island','Box'][i%3],hoodSizing:i%7?'Custom':'Automatic',
  holeMode:['Automatic','None','Rectangle','Round'][Math.floor(i/2)%4],
  inWidth:sample(10,6000),inDepth:sample(10,6000),outWidth:sample(10,6000),outDepth:sample(10,6000),
  axial:sample(10,10000),offsetX:sample(-6000,6000),offsetZ:sample(-6000,6000),
  lockX:['Centre','Free','Right','Left'][Math.floor(i/2)%4],lockZ:['Back','Free','Centre','Front'][Math.floor(i/8)%4],
  hoodWaste:sample(0,10000)/100,hoodRate:sample(100,3000),hoodBasis:i%5?'Per m²':'Per kg',
  hoodGauge:sample(3,50)/10,hoodDensity:sample(2650,8800),
  addHood:i%2?'Yes':'No',addReducer:i%2?'No':'Yes',selection:'Pipe + sheet',
  pipeMetres:sample(100,10000)/1000,sheetMetres:sample(100,10000)/1000,
  pipeTake:sample(0,80),sheetTake:sample(0,80),seam:sample(0,100),ductWidth:sample(80,1600),
  rateBasis:'Per m²',waste:sample(0,450)/10}
 v.hoodTop=sample(50,v.hoodLength);v.hoodTopDepth=sample(50,v.hoodDepth)
 v.holeDia=sample(10,Math.min(99,v.hoodTop-1,v.hoodTopDepth-1))
 v.holeWidth=sample(10,Math.min(99,v.hoodTop-1));v.holeDepth=sample(10,Math.min(99,v.hoodTopDepth-1))
 return v
}
function areaDXF(text){
 const lines=text.split('\r\n')
 const totals={PROFILE:0,CUT:0}
 let row={},items=0
 function read(){
  if(row[0]==='LINE'){
   const x=+row[10],y=+row[20],u=+row[11],v=+row[21]
   totals[row[8]]+=(x*v-u*y)/2
   if(row[8]==='PROFILE')items++
  }
  if(row[0]==='CIRCLE')totals.CUT+=Math.PI*Number(row[40])**2
 }
 for(let i=0;i<lines.length-1;i+=2){
  if(lines[i]==='0'){read();row={}}
  row[lines[i]]=lines[i+1]
 }
 return {items,area:(Math.abs(totals.PROFILE)-Math.abs(totals.CUT))/1e6}
}
function areaMesh(data){
 let sum=0
 for(let i=0;i<data.length;i+=21){
  const x=data[i+7]-data[i],y=data[i+8]-data[i+1],z=data[i+9]-data[i+2]
  const u=data[i+14]-data[i],v=data[i+15]-data[i+1],w=data[i+16]-data[i+2]
  sum+=Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)/2
 }
 return sum
}
const start=performance.now()
for(let i=0;i<count;i++){
 try{
  const v=input(i)
  const d=openStudy(spec,saveStudy(spec,{id:'audit-'+i,values:v}))
  const r=spec.calculate(d).details
  const {items,area}=areaDXF(patternFile(v,'dxf'))
  assert.equal(items,r.panels.length*4)
  faces+=r.panels.length
  const dx=Math.abs(area-r.net)
  const circle=r.cut?.type==='Round'
  if(circle)round++
  const displayError=circle?(r.cut.w/2000)**2*(Math.PI-32*Math.sin(Math.PI/32)):0
  const dm=Math.abs(areaMesh(scene(d).data)-displayError-r.net)
  assert.ok(dx<.000001&&dm<.0001,'area delta '+dx+' / '+dm)
  peakDXF=Math.max(dx,peakDXF);peakMesh=Math.max(dm,peakMesh)
  const quote=job(v)
  // Use integer millimetres / mm² and tenths of a percent, independently of SDK billing.
  const stock=q=>Math.ceil(q*(1000+Math.round(v.waste*10))/1000)
  const pipe=stock((Math.round(v.pipeMetres*1000)-v.pipeTake)*1000)
  const sheet=stock((Math.round(v.sheetMetres*1000)-v.sheetTake)*(4*v.ductWidth+v.seam))
  assert.equal(quote.rows[0].bill,pipe/1e6)
  assert.equal(quote.rows[1].bill,sheet/1e6)
  const expected=r.total+Math.round(pipe*v.pipeRate/10000)+Math.round(sheet*v.areaRate/10000)+v.adapterPrice*100
  assert.equal(quote.total,expected)
  assert.equal(r.panels.reduce((s,p)=>s+p.paise,0),r.total)
 }catch(e){console.error('Failed case',i,'seed',seed);throw e}
 if(i%100===0)await setImmediate()
}
console.log(JSON.stringify({count,faces,round,peakDXF,peakMesh,seconds:(performance.now()-start)/1000}))
