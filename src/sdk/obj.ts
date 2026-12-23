import { Vector3 } from 'three'
import type { Group, Importer, Part } from './document'
import { triangulateFace } from './geometry/obj-face'

const limit = 1_000_000

/** Grow in bounded typed arrays. Output parts receive independent transferable buffers. */
class Coordinates {
  private data = new Float32Array(384)
  length = 0
  add(x:number,y:number,z:number) {
    if (this.length + 3 > this.data.length) {
      const next = new Float32Array(Math.min(this.data.length*2,limit*9))
      next.set(this.data)
      this.data = next
    }
    this.data[this.length++] = x
    this.data[this.length++] = y
    this.data[this.length++] = z
  }
  point(index:number) { return new Vector3().fromArray(this.data,3*index) }
  take() {
    const data = this.data.slice(0,this.length)
    this.length = 0
    return data
  }
}

function scalar(token: string) {
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(token) || !Number.isFinite(Number(token)))
    throw Error('Invalid coordinate')
  return Number(token)
}

function index(token: string, count: number) {
  if (!/^[+-]?\d+$/.test(token)) throw Error('Invalid face index')
  const value = Number(token)
  if (value === 0 || Math.abs(value) > count) throw Error('Face index outside available data')
  return value > 0 ? value-1 : count+value
}

function reference(token:string,vertices:Coordinates,uv:number,normals:number) {
  const fields = token.split('/')
  if (fields.length > 3 || (fields.length > 1 && !fields.at(-1))) throw Error('Invalid face reference')
  if (fields[1]) index(fields[1],uv)
  if (fields[2]) index(fields[2],normals)
  return vertices.point(index(fields[0],vertices.length/3))
}

/** Polygonal OBJ only. Material and texture paths are inert text. */
export const obj: Importer = async (bytes,name,scale) => {
  if (bytes.byteLength > 25*1024*1024) throw Error('OBJ exceeds 25 MiB')
  if (!Number.isFinite(scale) || scale <= 0) throw Error('Invalid model scale')
  let text: string
  try { text = new TextDecoder('utf-8',{fatal:true}).decode(bytes) }
  catch { throw Error('Use UTF-8 text for OBJ') }
  if (text.includes('\0')) throw Error('Use a text OBJ without null bytes')
  const parts: Part[] = []
  const vertices = new Coordinates(), output = new Coordinates()
  let object: Group | undefined, group = '', serial = 0
  let uv = 0, normals = 0, triangles = 0, work = 0

  function flush() {
    if (!output.length) return
    if (parts.length >= 500) throw Error('OBJ exceeds 500 parts')
    const groups = group && object ? [object] : []
    parts.push({id:String(parts.length+1), name:group || object?.name || name,
      groups, positions:output.take(), shade:0x999999, lift:0})
  }

  function face(tokens:string[]) {
    const n = tokens.length
    if (n < 3 || n > 128) throw Error('Expected 3 to 128 corners per face')
    triangles += n-2
    if (triangles > limit) throw Error('OBJ exceeds one million triangles')
    work += n*n
    if (work > 16_000_000) throw Error('Too many polygon corners. Triangulate before export.')
    const points = tokens.map(t => reference(t,vertices,uv,normals))
    for (const tri of triangulateFace(points)) for (const i of tri) {
      const p = points[i]
      output.add(p.x,p.y,p.z)
    }
  }

  function parse(line:string) {
    if (line.length > 16384) throw Error('Line exceeds 16,384 characters')
    const record = line.split('#',1)[0].trim()
    if (!record) return
    const [op,...args] = record.split(/\s+/)
    if (op === 'f') return face(args)
    if (op === 'v') {
      if (![3,4,6,7].includes(args.length)) throw Error('Expected XYZ coordinates')
      if (vertices.length >= limit*3) throw Error('OBJ exceeds one million vertices')
      const values = args.map(scalar)
      if (values.length === 4 && values[3] !== 1) throw Error('Weighted vertices are unsupported')
      const [x,y,z] = values.slice(0,3).map(v => Math.fround(v*scale))
      if (![x,y,z].every(Number.isFinite)) throw Error('Coordinate exceeds mesh precision')
      vertices.add(x,y,z)
    } else if (op === 'vn' || op === 'vt') {
      if (args.length < (op === 'vn' ? 3 : 1) || args.length > 3) throw Error('Invalid normal or texture coordinate')
      args.forEach(scalar)
      if (op === 'vn') normals++
      else uv++
    } else if (op === 'o' || op === 'g') {
      flush()
      const label = args.join(' ')
      if (label.length > 256) throw Error('Name exceeds 256 characters')
      if (op === 'o') {
        object = label ? {id:'g'+(++serial),name:label} : undefined
        group = ''
      } else group = label === 'off' ? '' : label
    } else if (!['s','mtllib','usemtl'].includes(op)) {
      throw Error('Unsupported OBJ record ' + op.slice(0,32) + '. Export polygon faces only.')
    }
  }

  let lineNumber = 0
  try {
    for (let start=0;start<text.length;) {
      const end = text.indexOf('\n',start)
      lineNumber++
      parse(text.slice(start,end < 0 ? text.length : end))
      if (end < 0) break
      start = end+1
    }
    flush()
  } catch (e) {
    throw Error('OBJ line ' + lineNumber + ' · ' + (e instanceof Error ? e.message : 'Invalid data'))
  }
  if (!parts.length) throw Error('No polygon faces in OBJ')
  return parts
}
