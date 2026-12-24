import {mount,unmount} from 'svelte'
import type {Studio} from '../../sdk/studio'
import {openStudy} from '../../sdk/studies'
import {ProjectError,type LocalProject} from '../../sdk/addin-project'
import {spec} from './model'
import Workspace from './Workspace.svelte'

export function activate(target:HTMLElement,studio:Studio,text?:string){
 const data=openStudy(spec,text)
 const instance=mount(Workspace,{target,props:{studio,data}})
 return ()=>unmount(instance)
}
export function openProject(target:HTMLElement,studio:Studio,project:LocalProject){
 try{return activate(target,studio,project.text)}
 catch{throw new ProjectError('Check the project dimensions and file version. Your existing workspace is unchanged.')}
}
