import {mount,unmount} from 'svelte'
import type {Studio} from '../../sdk/studio'
import Lab from './Lab.svelte'

export function activate(target:HTMLElement,studio:Studio){
 const instance=mount(Lab,{target,props:{studio}})
 // OrbitControls removes root listeners via canvas.getRootNode(). Disconnect
 // before Svelte detaches the canvas, while the root is still the document.
 return ()=>{
  instance.releaseScene()
  return unmount(instance)
 }
}
