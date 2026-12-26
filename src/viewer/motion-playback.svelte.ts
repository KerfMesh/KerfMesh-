import type {RotaryDrive,Sweep} from '../sdk/assembly-motion'

export function motionPlayback(set:(amount:number)=>void) {
  let playing=$state(false),fault=$state('')
  let motor:RotaryDrive|undefined
  let info=$state.raw<ReturnType<RotaryDrive['report']>>()
  let handle=0
  function pause(){
    cancelAnimationFrame(handle)
    playing=false
    info=motor?.report(true)
  }
  function reset(){
    pause()
    motor=undefined
    info=undefined
    fault=''
  }
  function drive(direction:1|0|-1){
    motor?.drive(direction)
    info=motor?.report(!playing)
  }
  function toggle(value:number,limit:number,interval:number,initial?:RotaryDrive){
    if(playing)return pause()
    motor??=initial
    playing=true
    const from=value===limit?0:value
    const begin=performance.now()
    let last=begin
    function step(){
      // Read after the previous software draw. The rAF timestamp can predate
      // that draw and lead to a skipped update on every other CPU frame.
      const now=performance.now()
      if(!playing)return
      if(now-last>=interval){
        if(motor){
          try{
            const {degrees,stopped}=motor.tick((now-last)/1000)
            info=motor.report()
            set(+degrees.toFixed(4))
            if(stopped){fault='End of solved travel.';return pause()}
          }catch(e){fault=e instanceof Error?e.message:'Check the drive.';return pause()}
        }else{
          const amount=Math.min(limit,Math.round((from+(now-begin)*limit/4000)*10)/10)
          set(amount)
          if(amount>=limit)return pause()
        }
        last=now
      }
      handle=requestAnimationFrame(step)
    }
    handle=requestAnimationFrame(step)
  }
  function retune(s:Sweep){motor?.retune(s);info=motor?.report(!playing)}
  return {reset,pause,toggle,drive,retune,context:(fallback:RotaryDrive)=>(motor??fallback).context(!playing),get playing(){return playing},get info(){return info},get fault(){return fault}}
}
