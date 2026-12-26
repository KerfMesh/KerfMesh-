import {trackPlacement} from '../../src/sdk/drag'
import {storageRoom} from '../../src/sdk/storage-room'
import {run} from './run'
import {describeRelease} from './release'

const get=id=>document.getElementById(id)
const report={format:'km.device-checks',version:1,browser:navigator.userAgent,cores:navigator.hardwareConcurrency,
 deviceMemoryGiB:navigator.deviceMemory??null,pixelRatio:devicePixelRatio,events:[],runs:[]}
const status=message=>get('status').textContent=message
const available=()=>get('save').disabled=false
storageRoom(navigator.storage).catch(()=>'Site storage unavailable.').then(info=>get('capacity').textContent=report.storage=info)
get('probe').onclick=async()=>{
 try{
  report.ar=navigator.xr?await navigator.xr.isSessionSupported('immersive-ar')?'AR session advertised. Hit testing still needs a live trial.':'No immersive AR session advertised.':'WebXR unavailable.'
 }catch{report.ar='The browser could not check session support.'}
 get('ar').textContent=report.ar
 available()
}
let task
get('cancel').onclick=()=>task?.abort()
document.addEventListener('visibilitychange',()=>{if(document.hidden)task?.abort()})
function row(data){
 report.runs.unshift(data)
 report.runs.length=Math.min(report.runs.length,6)
 const article=document.createElement('article'),heading=document.createElement('h3')
 heading.textContent=(data.release?'Memory check · ':'')+data.triangles.toLocaleString()+' triangles · '+(data.backend??(data.error?'Incomplete':'Limit check'))
 article.append(heading)
 const note=document.createElement('p')
 if(data.release)note.textContent=describeRelease(data.release)
 else if(data.passes){
  const [a,b]=data.passes
  note.textContent='First draw '+a.firstMs.toFixed(1)+' ms · repeat '+b.firstMs.toFixed(1)+' ms · repeat render p95 '+b.render.p95Ms.toFixed(1)+' ms. '+
   (data.submissionOnly?'CPU submission times exclude GPU execution.':'Software rendering times. ')+
   ' Masked picks agree at '+a.picks.filter(x=>x.agree).length+' of '+a.picks.length+' points.'
  note.textContent+=b.interval?' Repeat frame interval median '+b.interval.medianMs.toFixed(1)+' ms · p95 '+b.interval.p95Ms.toFixed(1)+' ms.':' Browser frame intervals unavailable.'
  if(a.compare)note.textContent+=' '+a.compare.batch.calls+' batched vs '+a.compare.individual.calls+' individual calls. '+a.compare.pixels.percent.toFixed(3)+'% changed pixels.'
 }else note.textContent=data.error??data.rejection
 const details=document.createElement('details'),summary=document.createElement('summary'),pre=document.createElement('pre')
 summary.textContent='Measurements and diagnostics'
 pre.textContent=JSON.stringify(data,null,2)
 details.append(summary,pre);article.append(note,details)
 get('history').prepend(article)
 if(get('history').children.length>6)get('history').lastElementChild.remove()
 available()
}
const buttons=[...document.querySelectorAll('[data-run]')]
const projectsButton=get('projects'),stopProjects=get('stop-projects')
// A distribution without the two optional add-ins retains the other device tests.
const [room]=Object.values(import.meta.glob('../../src/addins/interior/design.ts'))
const [manifest]=Object.values(import.meta.glob('../../src/addins/interior/manifest.ts'))
const [duct]=Object.values(import.meta.glob('../../src/addins/duct/model.ts'))
if(!room||!manifest||!duct)projectsButton.closest('section').remove()
function lock(busy){
 for(const item of [...buttons,projectsButton])item.disabled=busy
}
stopProjects.onclick=()=>task?.abort()
projectsButton.onclick=async()=>{
 if(task)return
 task=new AbortController()
 lock(true)
 stopProjects.disabled=false
 const state=get('project-state'),results=get('project-results')
 results.replaceChildren()
 state.textContent='Loading sample projects…'
 delete report.projects
 try{
  const [{projects},design,{default:meta},{spec}]=await Promise.all([import('./projects'),room(),manifest(),duct()])
  const data=await projects(localStorage,task.signal,(app,n)=>state.textContent=app+' · '+n+' of 10',{design,meta,spec})
  report.projects=data
  for(const row of data.rows){
   const p=document.createElement('p'),label=document.createElement('strong')
   label.textContent=row.app+' · '+row.open.count+' passed'
   p.append(label,document.createElement('br'),'95th percentile · Save and edit '+row.write.p95Ms.toFixed(1)+' ms · Reopen '+row.open.p95Ms.toFixed(1)+' ms')
   results.append(p)
  }
  state.textContent='20 of 20 projects matched'
 }catch{
  const cancelled=task.signal.aborted
  report.projects={passed:false,cancelled}
  state.textContent=cancelled?'Check cancelled':'Recovery check incomplete'
  results.textContent=cancelled?'Keep this tab visible and try again.':'Check your connection and browser storage. Keep separate project downloads.'
 }finally{
  available()
  lock(false)
  stopProjects.disabled=true
  task=undefined
 }
}
for(const button of buttons)button.onclick=async()=>{
 if(task)return
 task=new AbortController()
 const count=Number(button.dataset.run),canvas=document.createElement('canvas')
 canvas.setAttribute('aria-label','Generated spacer assembly')
 lock(true)
 get('cancel').disabled=false
 if(count<10000000)get('preview').replaceChildren(canvas)
 status('Starting local import…')
 try{
  const data=await run(canvas,count,task.signal,status,button.hasAttribute('data-release'))
  row(data)
  status(data.rejection?'Oversized import refused.':'Run complete. Review the measurements below.')
  if(data.backend)get('mode').textContent=data.backend+' · hardware acceleration unverified'
 }catch(e){
  const error=task.signal.aborted?'Cancelled. Run again to check recovery.':e.message
  status(error);row({triangles:count,error})
 }finally{
  task=undefined
  get('cancel').disabled=true
  lock(false)
 }
}
get('save').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}))
 a.download='KerfMesh-device.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
const block=get('block'),pad=get('pad')
let point=[.5,.5]
function place(x,y,commit){
 const px=Math.min(.9,Math.max(.1,x)),py=Math.min(.8,Math.max(.2,y))
 if(commit)point=[px,py]
 block.style.left=px*100+'%';block.style.top=py*100+'%'
 get('position').textContent='Left '+Math.round(px*100)+'% · top '+Math.round(py*100)+'%'
}
function event(kind){
 report.events=[...report.events.slice(-39),kind];available()
}
block.onpointerdown=e=>{
 const item={id:'block'},provider={drag(_,phase,x,y){
  const box=pad.getBoundingClientRect()
  if(phase==='cancel')place(...point,false)
  else place((x-box.left)/box.width,(y-box.top)/box.height,phase==='drop')
  if(phase!=='move')event(e.pointerType+' '+phase)
 }}
 trackPlacement(e,{has:(p,i)=>p===provider&&i===item},provider,item)
}
block.onkeydown=e=>{
 const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
 if(!delta)return
 e.preventDefault()
 place(point[0]+.05*delta[0],point[1]+.05*delta[1],true)
 event('keyboard move')
}
