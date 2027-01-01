import type { SourceClip } from '../sdk'
import type { Binding } from '../sdk/studio'

/** User seeks are tool changes. Clock ticks and drag previews stay out of history. */
export function clipTime(clip: SourceClip, index:number, read:()=>number, seek:(t:number)=>void, locate:()=>void):Binding {
  let version=0, cursor=0
  const steps:number[]=[]
  function restore(next:number) {
    if (next<0 || next>=steps.length) return
    cursor=next
    seek(steps[cursor])
    version++
  }
  return {
    document:'viewer.animation',
    fields:()=>[{id:'playhead',label:'Animation time',type:'number',unit:'s',
      scope:'tool',trackable:false,min:0,max:clip.duration,path:['Viewer','Animation',clip.name],target:'clip-'+index}],
    read, locate, revision:()=>version,
    commit({playhead}) {
      if (typeof playhead!=='number' || !Number.isFinite(playhead) || playhead<0 || playhead>clip.duration)
        throw Error('Choose a time within this animation.')
      steps.splice(cursor,steps.length,read(),playhead)
      if (steps.length>31) steps.shift()
      restore(steps.length-1)
    },
    undo:()=>restore(cursor-1), redo:()=>restore(cursor+1),
  }
}
