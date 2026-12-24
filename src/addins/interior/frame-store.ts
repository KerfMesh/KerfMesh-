import type {Render} from './view'
import type {Shape} from './scene'

// Messages on one Worker port are ordered. A camera-only update references
// the last full scene on that port, even if shading was interrupted.
export type Frame=Omit<Render,'shapes'>&{shapes?:Shape[]}
export function frameStore(){
 let current:Shape[]|undefined
 return (input:Frame):Render=>{
  if(input.shapes&&!input.thumbnail)current=input.shapes
  const shapes=input.shapes??current
  if(!shapes||input.thumbnail&&!input.shapes)throw Error('Missing frame geometry')
  return {...input,shapes}
 }
}
