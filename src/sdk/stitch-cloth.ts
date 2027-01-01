import type { Part } from './document'
import { tileMM, weave } from './stitch-weave'

/** A finite swatch in material coordinates. The drawing follows the two contact
 * displacements supplied by a caller. Aperture sizes and radial falloff are
 * illustrative, not predictions of fibre damage or a textile constitutive law. */
const xs=[-17,-14.1,-11.6,-9.3,-7.4,-5.9,-4.6,-3.58,-2.84,-1.39,-.61,.04,
  .66,1.3,2.108,2.94,3.58,4.49,5.69,7.23,8.93,10.9,12.9,14.95,17]
const tracks=[9,14]
const spacing=[-.5,-.46,-.34,-.30,-.19,-.145,0,.145,.19,.30,.34,.46]
const count=12, margin=12, rows=margin*2+count*spacing.length
const colors=[0x44637a,0x698091,0x1e374c,0x304b62]
const labels=['Twill','Reverse','Punctures','Cut edge']
const perimeter=[[0,-2],[1,-2],[1,-1],[1,0],[1,1],[1,2],
  [0,2],[-1,2],[-1,1],[-1,0],[-1,-1],[-1,-2]]
const radius=.28, front=.95
const unpierced:[boolean,boolean]=[false,false]
const cell=(x:number,z:number)=>2*(x+xs.length*z)
const ringStart=cell(0,rows+1)
const points=ringStart+2*count*tracks.length*perimeter.length

// Vertex IDs are paired, even for the face and odd for the reverse.
function topology() {
  const {top,back,edge:wall}=weave()
  const maps=[top,back,wall,wall]
  const faces=colors.map(()=>[] as number[])
  function quad(color:number,a:number,b:number,c:number,d:number) {
    faces[color].push(a,b,c,a,c,d)
  }
  function cloth(a:number,b:number,c:number,d:number) {
    quad(0,a,b,c,d)
    quad(1,a+1,d+1,c+1,b+1)
  }
  function edge(a:number,b:number) { quad(3,a,a+1,b+1,b) }
  function grid() {
    for (let z=0;z<rows;z++) {
      const row=z%spacing.length
      const opening=z>=margin && z<rows-margin && [4,5,6,7].includes(row)
      for (let x=0;x<xs.length-1;x++) {
        if (opening && tracks.some(i=>x===i-1 || x===i)) continue
        cloth(cell(x,z),cell(x,z+1),cell(x+1,z+1),cell(x+1,z))
      }
      edge(cell(0,z),cell(0,z+1))
      edge(cell(xs.length-1,z+1),cell(xs.length-1,z))
    }
    for (let x=0;x<xs.length-1;x++) {
      edge(cell(x+1,0),cell(x,0))
      edge(cell(x,rows),cell(x+1,rows))
    }
  }
  grid()
  let id=ringStart
  for (let k=0;k<count;k++) for (const x of tracks) {
    const row=margin+k*spacing.length+6
    const border=perimeter.map(([dx,dz])=>cell(x+dx,row+dz))
    for (let i=0;i<border.length;i++) {
      const j=(i+1)%border.length, a=id+2*i, b=id+2*j
      cloth(border[i],a,b,border[j])
      quad(2,a,a+1,b+1,b)
    }
    id+=2*border.length
  }
  return faces.map((indices,i)=>{
    const part:Part={id:'cloth-'+i,name:'Cloth · '+labels[i],shade:colors[i],lift:0,
      positions:new Float32Array(indices.length*3),uv:new Float32Array(indices.length*2),
      appearance:{name:labels[i],color:i===2?0x676c7a:0xffffff,map:maps[i]}}
    return {part,indices:new Uint16Array(indices)}
  })
}

function materialRow(row:number,pitch:number) {
  if (row<margin) return -10+row/margin*(10-pitch/2)
  if (row>=rows-margin) return 58-(rows-row)/margin*(58-(count-.5)*pitch)
  const i=row-margin
  return pitch*(Math.floor(i/spacing.length)+spacing[i%spacing.length])
}

function weight(x:number,z:number) {
  const q=Math.max(0,1-(x*x+z*z)/8)
  return q*q
}

function project(v:Float32Array,indices:Uint16Array,out:Float32Array,trim:boolean) {
  const cut=Math.fround(front/1000)
  for (let i=0,j=0;i<indices.length;i+=3,j+=9) {
    const a=3*indices[i], b=3*indices[i+1], c=3*indices[i+2]
    // Drop fully trimmed faces. Preserve the front selvage as the section wall.
    if (trim && v[a+2]>=cut && v[b+2]>=cut && v[c+2]>=cut) {
      out.fill(0,j,j+9)
      continue
    }
    out[j]=v[a]; out[j+1]=v[a+1]; out[j+2]=v[a+2]
    out[j+3]=v[b]; out[j+4]=v[b+1]; out[j+5]=v[b+2]
    out[j+6]=v[c]; out[j+7]=v[c+1]; out[j+8]=v[c+2]
  }
}

// Feed is a rigid translation. Subtract it from the displacement so a fibre
// stays with the fabric even at the changing front edge of a section.
function surfaceUV(part:Part,feedMM:number) {
  const {positions:p,uv}=part
  if (!uv) return
  for(let i=0,j=0;i<p.length;i+=3,j+=2) {
    uv[j]=p[i]*1000/tileMM
    uv[j+1]=(p[i+2]*1000+feedMM)/tileMM
  }
}

function edgeUV(part:Part,ids:Uint16Array,feedMM:number) {
  const {positions:p,uv}=part
  if (!uv) return
  for(let i=0,j=0;i<p.length;i+=3,j+=2) {
    // X on the section edge, Z on the parallel edges, both on bore walls.
    uv[j]=(p[i]*1000+p[i+2]*1000+feedMM)/tileMM
    uv[j+1]=ids[j/2]%2
  }
}

function validCount(n:number) {
  return Number.isInteger(n) && n>=0 && n<=count
}
function within(value:number,limit:number) {
  return Number.isFinite(value) && Math.abs(value)<=limit
}
function validate(feed:number,deflect:[number,number],holes:number,pitch:number,thickness:number) {
  if (!within(feed,58) || !validCount(holes))
    throw Error('Invalid feed or stitch count')
  if (!within(pitch,5) || pitch<3.5 || !within(thickness,10) || thickness<=0)
    throw Error('Invalid swatch pitch or thickness')
  if (!within(deflect[0],10) || !within(deflect[1],10))
    throw Error('Invalid swatch displacement')
}

/** All inputs are mm. Returned non-indexed triangle buffers are in metres.
 * Positive deflection presses down. Negative deflection lifts on withdrawal.
 * "holes" counts sewn pairs. During penetration the next pair opens one bore
 * at a time. When the jaws withdraw the two bores relax and travel with the seam.
 * An unused bore collapses to a filled fan with zero-area wall triangles. */
export function makeStitchCloth() {
  const mesh=topology(), parts=mesh.map(m=>m.part)
  const vertices=new Float32Array(3*points)
  const dx=new Float64Array(perimeter.length), dz=new Float64Array(perimeter.length)
  let feed=0, pitch=0, thickness=0, deflectA=0, deflectB=0, trimmed=false
  let sewn=-1, aOpen=false, bOpen=false
  function put(index:number,x:number,z:number) {
    z-=feed
    if (trimmed) z=Math.min(z,front)
    const y=Math.abs(z)>3?0:-deflectA*weight(x-xs[tracks[0]],z)-deflectB*weight(x-xs[tracks[1]],z)
    const i=index*3
    vertices[i]=vertices[i+3]=x/1000
    vertices[i+1]=y/1000
    vertices[i+4]=(y-thickness)/1000
    vertices[i+2]=vertices[i+5]=z/1000
  }
  function bore(id:number,k:number,side:number,open:boolean) {
    const center=xs[tracks[side]]-(open && !side ? .30 : 0)
    const relaxed=k<sewn ? radius : 0
    const rx=open ? (side ? .62 : .91) : relaxed
    const rz=open ? (side ? .62 : .51) : relaxed
    for (let i=0;i<perimeter.length;i++)
      put(id+2*i,center+rx*dx[i],k*pitch+rz*dz[i])
  }
  function rebuild() {
    for (let row=0;row<=rows;row++) {
      const z=materialRow(row,pitch)
      for (let x=0;x<xs.length;x++) put(cell(x,row),xs[x],z)
    }
    let id=ringStart
    for (let k=0;k<count;k++) {
      bore(id,k,0,k===sewn && aOpen)
      bore(id+2*perimeter.length,k,1,k===sewn && bOpen)
      id+=4*perimeter.length
    }
    for (let i=0;i<mesh.length;i++) {
      const m=mesh[i]
      project(vertices,m.indices,m.part.positions,trimmed && i!==3)
      if(i<2) surfaceUV(m.part,feed)
      else edgeUV(m.part,m.indices,feed)
    }
  }
  function update(feedMM:number,deflectMM:[number,number],holes:number,pitchMM:number,thicknessMM:number,
      pierced:[boolean,boolean]=unpierced,cutaway=false) {
    validate(feedMM,deflectMM,holes,pitchMM,thicknessMM)
    if (feed===feedMM && pitch===pitchMM && thickness===thicknessMM && sewn===holes &&
        deflectA===deflectMM[0] && deflectB===deflectMM[1] && aOpen===pierced[0] &&
        bOpen===pierced[1] && trimmed===cutaway) return false
    feed=feedMM; pitch=pitchMM; thickness=thicknessMM; sewn=holes
    aOpen=pierced[0]; bOpen=pierced[1]; trimmed=cutaway
    deflectA=deflectMM[0]; deflectB=deflectMM[1]
    rebuild()
    return true
  }
  for (let i=0;i<perimeter.length;i++) {
    dx[i]=Math.sin(2*Math.PI*i/perimeter.length)
    dz[i]=-Math.cos(2*Math.PI*i/perimeter.length)
  }
  update(0,[0,0],0,4.2,.585)
  return {parts,update}
}
