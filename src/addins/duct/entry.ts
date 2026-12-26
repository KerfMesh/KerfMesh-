import {mount,unmount} from 'svelte'
import type {Studio} from '../../sdk/studio'
import {startDuctWorkspace} from './feature-start'
import {ProjectError,type LocalProject} from '../../sdk/addin-project'
import Workspace from './Duct.svelte'

export function activate(target:HTMLElement,studio:Studio,text?:string){
 const instance=mount(Workspace,{target,props:{studio,offerGuide:text===undefined,...startDuctWorkspace(location.search,text)}})
 return ()=>unmount(instance)
}
export function openProject(target:HTMLElement,studio:Studio,project:LocalProject){
 try{return activate(target,studio,project.text)}
 catch{throw new ProjectError('Check the project dimensions and file version. Your existing workspace is unchanged.')}
}
