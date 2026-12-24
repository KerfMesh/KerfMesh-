import {mount,unmount} from 'svelte'
import type {Studio} from '../../sdk/studio'
import {ProjectError,type LocalProject} from '../../sdk/addin-project'
import {decode,type Drawing} from './model'
import Workshop from './Workshop.svelte'
export function activate(target:HTMLElement,studio:Studio,data?:Drawing){
 const app=mount(Workshop,{target,props:{studio,data}})
 return ()=>unmount(app)
}
export function openProject(target:HTMLElement,studio:Studio,file:LocalProject){
 let value:Drawing
 try{value=decode(file.text)}catch{throw new ProjectError('Cannot open this sketch. Check its version, geometry and size.')}
 return activate(target,studio,value)
}
