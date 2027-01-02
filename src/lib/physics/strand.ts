/** One-mode elastic rod, SI units. Two symmetric legs of a fold, each pinned
 * at both ends. The transverse mode is w(s) = a sin(πs/L). A terminal half
 * turn of radius R shares its curvature with the legs via the end slopes.
 * Tension is uniform along this short span. This is a quasistatic reduction,
 * not a general string integrator or a self-contact solver. */
export interface FoldSpan {
  spanM:number
  radiusM:number
  rigidityNm2:number
  tensionN:number
  /** Minimum outward deflection of each leg at its midpoint. */
  guideM:number
}

// Differentiate the polygonal arc length of a sine mode. Using the actual
// segment lengths keeps each leg's lateral tensile reaction below 2 T.
const n=8
const slopes=Array.from({length:n},(_,i)=>
  (Math.sin(Math.PI*(i+1)/n)-Math.sin(Math.PI*i/n))**2)

function check({spanM:L,radiusM:R,rigidityNm2:B,tensionN:T,guideM}:FoldSpan) {
  if (![L,R,B,T,guideM].every(Number.isFinite) ||
      L<1e-8 || R<1e-8 || B<0 || T<0 || guideM<0) throw Error('Invalid fold parameters')
}

export function solveFold(fold:FoldSpan) {
  check(fold)
  const {spanM:L,radiusM:R,rigidityNm2:B,tensionN:T,guideM}=fold
  const q=Math.PI/L, legK=.5*B*q**4*L, hingeK=B/(.5*Math.PI*R)
  const h2=(L/n)**2
  function reaction(a:number) {
    let g=0
    for(const slope of slopes) g+=a*slope/Math.sqrt(h2+a*a*slope)
    return legK*a-hingeK*q*(Math.PI/2-q*a)+T*g
  }
  // Free equilibrium has zero reaction. The convex potential consists of
  // both legs' bend and tension energies plus the turn at the end fold.
  let lo=0,hi=B?L/2:0
  for(let i=0;i<24;i++) {
    const mid=(lo+hi)*.5
    if(reaction(mid)>0) hi=mid
    else lo=mid
  }
  const freeM=.5*(lo+hi),bendM=Math.max(guideM,freeM)
  const loadN=guideM>freeM?Math.max(0,2*reaction(guideM)):0
  const bendJ=legK*bendM**2+hingeK*(Math.PI/2-q*bendM)**2
  return {freeM,bendM,bendJ,loadN}
}

type Point=readonly [number,number,number]
/** Resultant at a seat carrying two legs with equal tension. A straight
 * strand exerts zero net transverse force. A full reversal demands 2T.
 * Ignore coincident guides as the captured segment is drawn into a fold. */
export function foldResultant(path:readonly Point[],seat:number) {
  if(!Number.isInteger(seat) || seat<=0 || seat>=path.length-1) throw Error('Missing fold seat')
  const p=path[seat]
  function leg(step:number):Point {
    for(let i=seat+step;i>=0 && i<path.length;i+=step) {
      const x=path[i][0]-p[0],y=path[i][1]-p[1],z=path[i][2]-p[2]
      const d=Math.hypot(x,y,z)
      if(!Number.isFinite(d)) throw Error('Invalid fold point')
      if(d>1e-12) return [x/d,y/d,z/d]
    }
    throw Error('Missing fold leg')
  }
  const a=leg(-1),b=leg(1)
  return Math.min(2,Math.hypot(a[0]+b[0],a[1]+b[1],a[2]+b[2]))
}
