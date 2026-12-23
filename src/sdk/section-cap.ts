/** Mesh-only section in model units. Project to cyclic axes and fill alternate
 * spans between crossings. Independent loops, islands and holes need no winding. */
export type CapResult = {status:'filled'|'empty'|'open'|'limit'; positions:Float32Array}
type Segment = {left:number; right:number; low:number; high:number; start:number; end:number}
const empty = (status:CapResult['status']):CapResult=>({status,positions:new Float32Array()})

// Count incident triangles on every undirected edge. A closed-looking slice
// through an open tube must not create a fictitious solid. Use compact slots
// referencing the original corner buffer rather than stringifying every edge.
function closed(q:Int32Array) {
  const count = q.length/3
  const slots = new Int32Array(2**Math.ceil(Math.log2(count*1.5)))
  const next = (a:number)=>a%9===6 ? a-6 : a+3
  const equal = (a:number,b:number)=>q[a]===q[b] && q[a+1]===q[b+1] && q[a+2]===q[b+2]
  const hash = (a:number)=>Math.imul(Math.imul(q[a],16777619)^q[a+1],16777619)^q[a+2]
  let balance = 0
  for (let t=0;t<q.length;t+=9) {
    if (equal(t,t+3) || equal(t,t+6) || equal(t+3,t+6)) continue
    for (let a=t;a<t+9;a+=3) {
      const b = next(a), h = (hash(a)+hash(b))|0
      let slot = Math.imul(h^(h>>>16),0x85ebca6b)&(slots.length-1)
      while (slots[slot]) {
        const i = Math.abs(slots[slot])-1, j = next(i)
        if ((equal(a,i) && equal(b,j)) || (equal(a,j) && equal(b,i))) break
        slot = (slot+1)&(slots.length-1)
      }
      if (slots[slot]<0) return false
      if (slots[slot]) { slots[slot] *= -1; balance-- }
      else { slots[slot] = a+1; balance++ }
    }
  }
  return balance===0
}

export function sectionCap(p:Float32Array,axis:number,offset:number,triangleLimit=100000):CapResult {
  if (p.length%9 || !Number.isInteger(axis) || axis<0 || axis>2 || !Number.isFinite(offset))
    throw Error('Invalid section input')
  const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity]
  for (let i=0;i<p.length;i++) {
    const j = i%3
    min[j] = Math.min(min[j],p[i])
    max[j] = Math.max(max[j],p[i])
  }
  if (!p.length) return empty('empty')
  const span = Math.max(...max.map((v,i)=>v-min[i]))
  if (!Number.isFinite(span)) throw Error('Non-finite mesh')
  if (offset<=min[axis] || offset>=max[axis]) return empty('empty')
  if (p.length>9000000) return empty('limit')
  const step = span*1e-8
  const q = new Int32Array(p.length)
  for (let i=0;i<p.length;i++) q[i] = Math.round((p[i]-min[i%3])/step)
  if (!closed(q)) return empty('open')

  const u = (axis+1)%3, v = (axis+2)%3
  const segments:Segment[] = []
  const knots = new Set<number>()
  const slice = (offset-min[axis])/step
  for (let t=0;t<p.length;t+=9) {
    let x = 0, y = 0, hit = false
    for (let i=t;i<t+9;i+=3) {
      const j = i===t+6 ? t : i+3
      // A half-open interval includes plane vertices once. Always interpolate
      // in the same direction so adjacent triangles share identical endpoints.
      const a = q[i+axis]<q[j+axis] ? i : j, b = a===i ? j : i
      if (q[a+axis]>slice || q[b+axis]<=slice) continue
      const f = (slice-q[a+axis])/(q[b+axis]-q[a+axis])
      const s = Math.round(q[a+u]+f*(q[b+u]-q[a+u]))
      const r = Math.round(q[a+v]+f*(q[b+v]-q[a+v]))
      if (!hit) { hit=true; x=s; y=r; continue }
      if (x===s) break
      if (segments.length>=100000) return empty('limit')
      knots.add(x)
      knots.add(s)
      segments.push({left:Math.min(x,s),right:Math.max(x,s),low:x<s?y:r,high:x<s?r:y,start:0,end:0})
      break
    }
  }

  const xs = [...knots].sort((a,b)=>a-b)
  segments.sort((a,b)=>a.left-b.left)
  const active = new Set<Segment>(), output:number[] = []
  let cursor=0, visits=0
  function vertex(x:number,y:number) {
    const i=output.length
    output[i+axis]=offset
    output[i+u]=min[u]+x*step
    output[i+v]=min[v]+y*step
  }
  for (let k=1;k<xs.length;k++) {
    const x=xs[k-1], next=xs[k]
    while (cursor<segments.length && segments[cursor].left===x) active.add(segments[cursor++])
    if ((visits+=active.size)>500000) return empty('limit')
    for (const s of active) {
      if (s.right<=x) { active.delete(s); continue }
      const slope=(s.high-s.low)/(s.right-s.left)
      s.start=s.low+(x-s.left)*slope
      s.end=s.low+(next-s.left)*slope
    }
    if (active.size%2) return empty('open')
    const rows=[...active].sort((a,b)=>(a.start+a.end)-(b.start+b.end))
    for (let i=0;i<rows.length;i++) {
      const a=rows[i], b=rows[i+1]
      if (b && (a.start>b.start+1 || a.end>b.end+1)) return empty('open')
      if (i%2) continue
      if (b.start-a.start>.5) { vertex(x,a.start); vertex(next,a.end); vertex(x,b.start) }
      if (b.end-a.end>.5) { vertex(x,b.start); vertex(next,a.end); vertex(next,b.end) }
      if (output.length>triangleLimit*9) return empty('limit')
    }
  }
  return output.length ? {status:'filled',positions:new Float32Array(output)} : empty('empty')
}
