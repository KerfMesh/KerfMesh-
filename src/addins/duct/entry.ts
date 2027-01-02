import {mount,unmount} from 'svelte'
import type {Studio} from '../../sdk/studio'
import {startDuctWorkspace} from './feature-start'
import {ProjectError,type LocalProject} from '../../sdk/addin-project'
import Workspace from './Duct.svelte'

export function activate(target:HTMLElement,studio:Studio,text?:string){
 const offline=text===undefined&&new URLSearchParams(location.search).get('offline')==='1'
 const local=offline?location.hash.slice(1):''
 if(local){
  try{
   const job=JSON.parse(localStorage.getItem('km-duct-job:'+local)??'null')
   if(job?.local!==local||typeof job.data.file!=='string')throw Error()
   text=job.data.file
  }catch{
   target.textContent='Device copy unavailable. Open Duct Planner online to retrieve a synced job.'
   return ()=>{target.textContent=''}
  }
 }
 const instance=mount(Workspace,{target,props:{studio,local,offerGuide:text===undefined,...startDuctWorkspace(location.search,text,location.hash)}})
 return ()=>unmount(instance)
}
export function openProject(target:HTMLElement,studio:Studio,project:LocalProject){
 try{return activate(target,studio,project.text)}
 catch{throw new ProjectError('Check the project dimensions and file version. Your existing workspace is unchanged.')}
}
