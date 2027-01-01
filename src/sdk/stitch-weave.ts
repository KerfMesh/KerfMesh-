import type { BaseMap } from './texture'

/** Original cotton twill in material space. The warp crosses three picks and
 * dives under the fourth. The reverse exposes the lighter weft. These are
 * illustrative fibre colours and pitches, independent of the contact law. */
export const tileMM=6.4
const size=256
const tau=Math.PI*2

function random(seed:number) {
  return ()=>{
    seed=Math.imul(seed,1664525)+1013904223|0
    return (seed>>>0)/4294967296-.5
  }
}

function texture(height:number):BaseMap {
  const data=new Uint8Array(size*height*4)
  return {image:{width:size,height,data},wrapS:10497,wrapT:10497}
}

function byte(value:number) {
  return Math.min(255,Math.max(0,Math.round(value)))
}

// Shaded round yarn sections with a brighter shoulder and a narrow contact
// shadow. The small deviations in centreline are periodic across tile edges.
function crown(axis:number) {
  const s=2*(axis-Math.floor(axis)) - 1
  return .52+.49*Math.sqrt(Math.max(0,1-s*s))-.09*s
}

function tint(data:Uint8Array,i:number,indigo:number,light:number,mottle:number) {
  data[i]=byte((108-50*indigo)*light+mottle)
  data[i+1]=byte((129-37*indigo)*light+mottle)
  data[i+2]=byte((142-18*indigo)*light+mottle)
  data[i+3]=255
}

export function weave() {
  const top=texture(size), back=texture(size), edge=texture(24)
  edge.wrapT=33071
  const noise=random(35)
  const warp=Float32Array.from({length:size},noise)
  const weft=Float32Array.from({length:size},noise)
  for(let j=0;j<size;j++) {
    const z=(j+.5)/size
    for(let i=0;i<size;i++) {
      const x=(i+.5)/size
      const u=32*x+.085*Math.sin(tau*(3*z+2*x))+.05*Math.sin(tau*(9*z-x))
      const v=24*z+.07*Math.cos(tau*(2*x-z))+.055*Math.sin(tau*(7*x+4*z))
      const highlight=13*noise()
      const a=crown(u)*(1+.23*warp[i]+.13*warp[Math.floor(u+32)%32])
      const b=crown(v)*(1+.24*weft[j]+.12*weft[Math.floor(v+24)%24])
      const raised=(Math.floor(u)-Math.floor(v))%4!==0
      const k=4*(j*size+i)
      const shade=(.88+.12*a)*(.88+.12*b)
      tint(top.image.data,k,raised ? 1 : .39,(raised?a:b)*shade,highlight)
      tint(back.image.data,k,raised ? .28 : .92,(raised?b:a)*shade,highlight)
    }
  }
  // Exposed fibres in a cropped section catch light at both edges.
  for(let j=0;j<edge.image.height;j++) {
    const y=(j+.5)/edge.image.height
    const rim=.75+.25*Math.cos(y*tau)
    for(let i=0;i<size;i++) {
      const u=(i+.5)/size*32+.12*Math.sin(y*tau+i*tau/32)
      const grain=.8+.24*crown(u)+.31*warp[i]
      tint(edge.image.data,4*(j*size+i),.74,grain*rim,21*noise())
    }
  }
  return {top,back,edge}
}
