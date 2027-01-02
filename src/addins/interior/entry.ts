import {collection} from './stock'
import { ProjectError,type LocalProject } from '../../sdk/addin-project'
import { decode,type Design } from './design'
import { mount,unmount } from 'svelte'
import type { Studio } from '../../sdk/studio'
import Interior from './Interior.svelte'
export async function openProject(target:HTMLElement,studio:Studio,project:LocalProject){
 let initial:Design
 await collection()
 studio.signal.throwIfAborted()
 try{initial=decode(project.text)}
 catch{throw new ProjectError('Invalid Interior design. Check dimensions, prices and clearances. Your current workspace is unchanged.')}
 return activate(target,studio,initial)
}
export async function activate(target:HTMLElement,studio:Studio,initial?:Design) {
 const params=new URLSearchParams(location.search)
 const fresh=!initial&&params.get('app')==='kerfmesh.interior'&&params.getAll('app').length===1
 const key=fresh&&params.getAll('feature').length===1&&params.get('feature')
 const hash=params.has('site')||params.has('offline')?'':location.hash
 const launch=key?await (await import('./feature-start')).interiorStart(key,hash):undefined
 studio.signal.throwIfAborted()
 const instance=mount(Interior,{target,props:{studio,initial,...launch}})
 return ()=>unmount(instance)
}
