/** Implicit Euler on a single translational degree of freedom, SI units.
 * A hard stop absorbs the outward velocity. No rebound energy is added. */
export function translator(massKg:number, stiffnessNm:number, dragNsM:number, minM:number, maxM:number) {
  if (![massKg,stiffnessNm,dragNsM,minM,maxM].every(Number.isFinite) ||
      massKg<=0 || stiffnessNm<0 || dragNsM<0 || minM>0 || maxM<0) throw Error('Invalid translational support')
  let x=0, v=0
  function step(forceN:number,dt:number) {
    if (!(dt>0) || !Number.isFinite(dt) || !Number.isFinite(forceN)) throw Error('Invalid force step')
    v=(massKg*v+dt*(forceN-stiffnessNm*x))/(massKg+dt*(dragNsM+dt*stiffnessNm))
    const next=x+dt*v
    x=Math.min(maxM,Math.max(minM,next))
    if(x!==next) v=0
    return x
  }
  return {step,get displacementM(){return x},get speedMps(){return v}}
}

/** Reduced sliding mode of a loop being drawn towards a guide. The two
 * legs can pull, never push. The stop represents a keeper or a seated loop. */
export function loopSlide(distanceM:number,resistanceN:number,dampingNsM:number) {
  if (!(distanceM>0) || !Number.isFinite(resistanceN) || resistanceN<0) throw Error('Invalid loop stop')
  const slide=translator(.00004,0,dampingNsM,0,distanceM)
  return (tensionN:number,dt:number)=>slide.step(Math.max(0,2*tensionN-resistanceN),dt)/distanceM
}
