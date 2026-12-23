/**
 * One byte per corner, indicating whether to draw the opposite edge.
 * Match exact Float32 endpoints within a part, independent of index and
 * direction. Open edges and creases of at least 25 degrees survive.
 */
export function featureEdges(positions:Float32Array, adjacent?:Int16Array) {
  if (positions.length%9) throw Error('Expected expanded triangles')
  const count = positions.length/3
  const flags = new Uint8Array(count).fill(1)
  if (!count) return flags
  const normals = new Float32Array(count)
  const bits = new Uint32Array(positions.buffer,positions.byteOffset,positions.length)
  // A slot refers to the first corner plus one. Store the second so
  // non-manifold edges with three or more incident faces stay outlined.
  const slots = new Uint32Array(2**Math.ceil(Math.log2(count*1.5)))
  const mate = new Int32Array(count)
  const mask = slots.length-1
  const threshold = Math.cos(25*Math.PI/180)
  function hash(i:number) {
    // Signed zero must hash identically on both sides of a seam.
    const x = positions[i] ? bits[i] : 0, y = positions[i+1] ? bits[i+1] : 0
    const z = positions[i+2] ? bits[i+2] : 0
    const h = Math.imul(Math.imul(x,16777619)^y,16777619)^z
    return Math.imul(h^(h>>>16),0x85ebca6b)
  }
  function same(i:number,j:number) {
    return positions[i]===positions[j] && positions[i+1]===positions[j+1] && positions[i+2]===positions[j+2]
  }
  for (let i=0;i<count;i+=3) {
    const a = i*3
    const x = positions[a+3]-positions[a], y = positions[a+4]-positions[a+1], z = positions[a+5]-positions[a+2]
    const u = positions[a+6]-positions[a], v = positions[a+7]-positions[a+1], w = positions[a+8]-positions[a+2]
    const nx = y*w-z*v, ny = z*u-x*w, nz = x*v-y*u
    const length = Math.hypot(nx,ny,nz)
    if (!length) { flags.fill(0,i,i+3); continue }
    normals[i] = nx/length
    normals[i+1] = ny/length
    normals[i+2] = nz/length
    for (let k=0;k<3;k++) {
      const b = a+3*((k+1)%3), c = a+3*((k+2)%3)
      const h = (hash(b)+hash(c))|0
      let slot = (h^(h>>>16))&mask
      while (slots[slot]) {
        const prior = slots[slot]-1
        const j = prior-prior%3
        const p = (j+(prior+1)%3)*3, q = (j+(prior+2)%3)*3
        const reversed = same(b,q) && same(c,p)
        if (reversed || (same(b,p) && same(c,q))) {
          if (mate[prior]) {
            flags[prior] = flags[mate[prior]-1] = 1
          } else {
            mate[prior] = i+k+1
            const dot = normals[i]*normals[j]+normals[i+1]*normals[j+1]+normals[i+2]*normals[j+2]
            if ((reversed ? dot : -dot)>threshold) {
              flags[i+k] = flags[prior] = 0
              // Store the neighbour in the local winding for view-dependent silhouettes.
              if (adjacent) {
                const scale = reversed ? 32767 : -32767
                for (let axis=0;axis<3;axis++) {
                  adjacent[3*(i+k)+axis] = Math.round(scale*normals[j+axis])
                  adjacent[3*prior+axis] = Math.round(scale*normals[i+axis])
                }
              }
            }
          }
          break
        }
        slot = (slot+1)&mask
      }
      if (!slots[slot]) slots[slot] = i+k+1
    }
  }
  return flags
}
