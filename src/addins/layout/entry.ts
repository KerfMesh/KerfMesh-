import {mount,unmount} from 'svelte'
import {ProjectError,type LocalProject} from '../../sdk/addin-project'
import type {Studio} from '../../sdk/studio'
import {sheetAdapter,type Sheet} from '../../sdk/sheet'
import Layout from './Layout.svelte'
export function activate(target:HTMLElement,studio:Studio,initial?:Sheet){
 const app=mount(Layout,{target,props:{studio,initial}})
 return ()=>unmount(app)
}
export function openProject(target:HTMLElement,studio:Studio,file:LocalProject){
 let sheet:Sheet
 try{
  const d=JSON.parse(file.text)
  sheet=d.sheet
  sheetAdapter.validate(sheet)
  if(sheet.width!==6||sheet.height!==4||sheet.radius!==0||sheet.holes.length||
     sheet.items.some(i=>!['bolt','datum','door'].includes(i.definition.id)||i.definition.version!=='1.0.0'||
       i.provider!=='example.'+i.definition.id||i.size<.005||i.size>1.2||i.angle%90!==0)||
     d.id!==sheet.id||d.application!=='kerfmesh.layout'||d.version!==1)throw Error()
 }catch{throw new ProjectError('Invalid layout. Your current workspace is unchanged.')}
 return activate(target,studio,sheet)
}
