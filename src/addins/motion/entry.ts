import {mount,unmount} from 'svelte'
import type {Studio} from '../../sdk/studio'
import Lab from './Lab.svelte'

export function activate(target:HTMLElement,studio:Studio){
 const instance=mount(Lab,{target,props:{studio}})
 return ()=>unmount(instance)
}
