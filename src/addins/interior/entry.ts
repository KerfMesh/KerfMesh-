import { mount,unmount } from 'svelte'
import type { Studio } from '../../sdk/studio'
import Interior from './Interior.svelte'
export function activate(target:HTMLElement,studio:Studio) {
 const instance=mount(Interior,{target,props:{studio}})
 return ()=>{void unmount(instance)}
}
