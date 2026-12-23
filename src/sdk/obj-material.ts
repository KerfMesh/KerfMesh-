import { localPath, resources, type Companion } from '../lib/interchange/companions'
import { imageReader, type Appearance, type BaseMap, type Decode, type Wrap } from './texture'

interface Paint {
  appearance:Appearance
  diffuse?:string
  wrap:Wrap
  dissolve?:number
  transparency?:number
}

function unquote(path:string) {
  return path.startsWith('"') && path.endsWith('"') ? path.slice(1,-1) : path
}

function fraction(value:string) {
  const number = Number(value)
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) ||
      !Number.isFinite(number) || number<0 || number>1) throw Error('Expected a value between 0 and 1')
  return number
}

function parseLibrary(path:string,bytes:ArrayBuffer,paints:Map<string,Paint>) {
  let text:string
  try { text = new TextDecoder('utf-8',{fatal:true}).decode(bytes) }
  catch { throw Error('Use UTF-8 text for '+path) }
  if (text.includes('\0')) throw Error('Null byte in '+path)
  let current:Paint|undefined, line = 0
  const folder = path.slice(0,path.lastIndexOf('/')+1)
  try {
    for (const [raw] of text.matchAll(/[^\n]+|\n/g)) {
      if (raw === '\n') { line++; continue }
      if (raw.length>16384) throw Error('Line exceeds 16,384 characters')
      const record = raw.split('#',1)[0].trim()
      if (!record) continue
      const [key,...args] = record.split(/\s+/)
      const op = key.toLowerCase()
      const value = args.join(' ')
      if (op === 'newmtl') {
        if (!value || value.length>256) throw Error('Invalid material name')
        if (paints.has(value)) throw Error('Duplicate material · '+value)
        if (paints.size >= 4096) throw Error('More than 4096 materials')
        current = {appearance:{name:value,color:0xffffff},wrap:10497}
        paints.set(value,current)
      } else if (['kd','d','tr','map_kd'].includes(op)) {
        if (!current) throw Error('Expected newmtl before '+key)
        if (op === 'kd') {
          if (args.length!==3) throw Error('Expected RGB diffuse color')
          current.appearance.color = args.reduce((rgb,v)=>rgb*256+Math.round(fraction(v)*255),0)
        } else if (op === 'map_kd') {
          if (args[0] === '-clamp' && ['on','off'].includes(args[1])) {
            current.wrap = args[1] === 'on' ? 33071 : 10497
            args.splice(0,2)
          }
          const name = unquote(args.join(' ')).replaceAll('\\','/')
          if (!name || name.startsWith('-') || name.startsWith('/') || !/\.(png|jpe?g)$/i.test(name))
            throw Error('Use a local PNG or JPEG map_Kd with baked UVs')
          current.diffuse = localPath(folder+name,'OBJ').path
        } else if (op === 'd') current.dissolve = fraction(value)
        else current.transparency = fraction(value)
      }
    }
  } catch (e) {
    throw Error(path+' line '+(line+1)+' · '+(e instanceof Error ? e.message : 'Invalid MTL'))
  }
}

/** Resolve the libraries first. Images can only be requested once their source MTL is present. */
export function objMaterials(text:string,files:readonly Companion[],decode?:Decode) {
  const assets = resources(files,'OBJ')
  const libraries = new Map<string,ArrayBuffer>()
  const paints = new Map<string,Paint>()
  const used = new Set<Paint>()
  for (const [line] of text.matchAll(/^[ \t]*mtllib[ \t]+[^\r\n#]*/gm)) {
    if (line.length>16384) throw Error('OBJ material line exceeds 16,384 characters')
    const names = line.trim().slice(6).trim().split(/(?<=\.mtl)\s+|(?<=\.mtl")\s+/i)
    for (const raw of names) {
      const path = unquote(raw).replaceAll('\\','/')
      if (!/\.mtl$/i.test(path)) throw Error('Expected a local .mtl library')
      const bytes = assets.get(path)
      if (bytes) libraries.set(localPath(path,'OBJ').path,bytes)
    }
  }
  assets.checkMissing()
  for (const [path,bytes] of libraries) parseLibrary(path,bytes,paints)
  return {
    resolve(name:string) {
      if (!libraries.size || !name) return
      const paint = paints.get(name)
      if (!paint) throw Error('Unknown OBJ material · '+name)
      used.add(paint)
      return paint
    },
    async finish() {
      const views = new Map<ArrayBuffer,DataView>()
      const pending = new Map<Paint,DataView>()
      for (const paint of used) if (paint.diffuse) {
        const bytes = assets.get(paint.diffuse)
        if (!bytes) continue
        const view = views.get(bytes) ?? new DataView(bytes)
        views.set(bytes,view)
        pending.set(paint,view)
      }
      assets.finish()
      const read = imageReader(decode)
      const cached = new Map<string,BaseMap>()
      const translucent = new Set<BaseMap>()
      let budget = 8_388_608
      for (const paint of used) {
        const {appearance,wrap} = paint
        const alpha = paint.dissolve ?? 1-(paint.transparency ?? 0)
        const view = pending.get(paint)
        if (view) {
          const key = wrap+'/'+paint.diffuse
          let map = cached.get(key)
          if (!map) {
            const image = await read(view)
            budget -= image.width*image.height
            if (budget<0) throw Error('Too many texture sampler variants')
            map = {image,wrapS:wrap,wrapT:wrap}
            cached.set(key,map)
            for (let i=3;i<image.data.length;i+=4) {
              if (image.data[i]<255) { translucent.add(map); break }
            }
          }
          appearance.map = map
        }
        if (alpha<1 || (appearance.map && translucent.has(appearance.map)))
          appearance.surface = {alphaMode:'BLEND',alpha,cutoff:.5,metallic:0,roughness:.8}
      }
    },
  }
}
