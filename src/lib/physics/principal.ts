import { validInertia, type Tensor, type Vector3SI } from './body'

/** Centroidal principal moments in ascending order. Repeated roots have no unique direction. */
export function principalInertia(t:Tensor|null) {
  if (!t || !validInertia(t)) return null
  const scale=Math.max(t.xx,t.yy,t.zz)
  const m=[[t.xx,t.xy,t.xz],[t.xy,t.yy,t.yz],[t.xz,t.yz,t.zz]].map(row=>row.map(v=>v/scale))
  const basis=[[1,0,0],[0,1,0],[0,0,1]]
  // Jacobi rotations preserve symmetry and accumulate orthonormal world directions.
  for (let k=0;k<32;k++) {
    let a=0,b=1
    for (const i of [0,1]) if (Math.abs(m[i][2])>Math.abs(m[a][b])) {a=i;b=2}
    if (Math.abs(m[a][b])<1e-15) break
    const theta=Math.atan2(2*m[a][b],m[b][b]-m[a][a])/2
    const c=Math.cos(theta),s=Math.sin(theta)
    const rotate=(row:number[])=>{
      const u=row[a],v=row[b]
      row[a]=c*u-s*v
      row[b]=s*u+c*v
    }
    m.forEach(rotate)
    basis.forEach(rotate)
    for (let j=0;j<3;j++) {
      const u=m[a][j],v=m[b][j]
      m[a][j]=c*u-s*v
      m[b][j]=s*u+c*v
    }
    m[a][b]=m[b][a]=0
  }
  const values=m.map((row,i)=>row[i])
  if (values.some(v=>v< -1e-12 || !Number.isFinite(v*scale))) return null
  return values.map((v,i)=>{
    const repeated=values.some((other,j)=>i!==j && Math.abs(v-other)<=1e-9)
    const direction:Vector3SI|null=repeated ? null : [basis[0][i],basis[1][i],basis[2][i]]
    return {momentKgM2:Math.max(0,v)*scale,direction}
  }).sort((a,b)=>a.momentKgM2-b.momentKgM2)
}
