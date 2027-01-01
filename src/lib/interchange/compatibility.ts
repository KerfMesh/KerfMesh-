import { meshFormats } from './index'
import { isProject } from '../project/filename'
import { projectLimit } from '../project'

export const guideRevision = '1.0'
export const modelByteLimit = 25*1024*1024
type Route = 'local'|'preview'|'project'|'convert'|'unsupported'|'companion'
export interface FormatInfo {
  readonly label:string
  readonly extensions:readonly string[]
  readonly route:Route
  readonly guidance:string
}

const external = 'No native reader. Resolve linked parts in the source application, then export one STEP assembly or use a licensed translator outside KerfMesh. No upload is enabled. Confirm the files and destination before translation. Check units, placement and part count after conversion.'
const neutral = 'No direct reader. Request a STEP export for CAD inspection or a GLB for visual review. Mesh exports lose native CAD faces.'
const drawing = 'No drawing reader in 3D Viewer. Request the original 3D model exported as STEP. A drawing alone cannot restore solid geometry.'
const formats:FormatInfo[] = [
  {label:'KerfMesh project v1–3',extensions:['km','kerfmesh'],route:'project',
    guidance:'Open one trusted project. Embedded STEP models require the hosted reader. Projects retain source files and saved settings.'},
  {label:'STEP Part 21',extensions:['step','stp'],route:'preview',
    guidance:'Open one self-contained file up to 25 MiB. Confirm the engine download first. Check units, assembly names and missing parts. Exporter coverage varies.'},
  ...meshFormats.formats.map(({label,extension})=>({
    label:label+(['glb','gltf'].includes(extension)?' 2.0':''),
    extensions:[extension],route:'local' as const,
    guidance:{
      gltf:'Select the .gltf with local buffers and PNG or JPEG images. Supports node animation and position morphs in metres. Omit skins, sparse data and required extensions.',
      glb:'Embed uncompressed geometry and images in one file. Supports node animation and position morphs in metres. External links and skins are blocked.',
      obj:'Choose the original units. Include referenced MTL files and PNG or JPEG textures, or use Geometry only to skip materials.',
      stl:'Choose the original units. Binary or ASCII triangle mesh. Assembly structure, textures and CAD faces are unavailable.',
    }[extension],
  })),
  {label:'Blender',extensions:['blend'],route:'convert',
    guidance:'Convert trusted .blend files locally in Blender. Use tools/blender/to_glb.py to bake fixed-topology shapes and motion, then open the exported GLB here.'},
  {label:'SOLIDWORKS',extensions:['sldasm','sldprt'],route:'convert',guidance:external},
  {label:'Inventor',extensions:['iam','ipt'],route:'convert',guidance:external},
  {label:'CATIA',extensions:['catproduct','catpart'],route:'convert',guidance:external},
  {label:'Creo, NX or other part / assembly',extensions:['prt','asm'],route:'convert',
    guidance:'The suffix alone cannot identify the CAD system or release. '+external},
  {label:'Parasolid',extensions:['x_t','x_b','xmt_txt','xmt_bin'],route:'convert',guidance:neutral},
  {label:'IGES',extensions:['igs','iges'],route:'convert',guidance:neutral},
  {label:'Other 3D exchange',extensions:['jt','sat','sab','ifc','3mf','fbx','3dm'],route:'convert',guidance:neutral},
  {label:'2D and CAD drawings',extensions:['dwg','dxf','slddrw','idw','catdrawing','drw','pdf'],route:'unsupported',guidance:drawing},
  {label:'Companion files',extensions:['mtl','bin','png','jpg','jpeg'],route:'companion',
    guidance:'Choose the .obj or .gltf model together with its referenced files. Companion files alone cannot open a scene.'},
  {label:'JSON report',extensions:['json'],route:'unsupported',
    guidance:'JSON reports contain no model. Choose the .km or .kerfmesh project.'},
  {label:'ZIP archive',extensions:['zip'],route:'unsupported',
    guidance:'Extract the files locally and choose one supported model with its referenced companions.'},
]
export const importFormats:readonly FormatInfo[] = Object.freeze(formats.map(format=>{
  Object.freeze(format.extensions)
  return Object.freeze(format)
}))

export function formatFor(name:string) {
  const suffix = name.toLowerCase().replace(/\.(prt|asm|drw)\.\d+$/,'.$1').split('.')
  if (suffix.length<2) return
  const ext = suffix.at(-1)!
  return importFormats.find(f=>f.extensions.includes(ext))
}

// Optional description only. The STEP engine validates the full file after consent.
export async function stepSchema(source:Blob) {
  const text = await source.slice(0,8192).text()
  if (!text.trimStart().startsWith('ISO-10303-21;')) return
  const header = text.split(/ENDSEC\s*;/i,1)[0].replace(/\/\*[\s\S]*?\*\//g,' ')
  return /\bFILE_SCHEMA\s*\(\s*\(\s*'([A-Za-z0-9_ -]{1,100})(?=['{])/i.exec(header)?.[1].trim()
}

export function searchFormats(query:string) {
  const term = query.trim().toLowerCase()
  if (!term) return importFormats
  const match = formatFor(term)
  if (match) return [match]
  return importFormats.filter(f=>f.label.toLowerCase().includes(term) ||
    f.extensions.some(ext=>('.'+ext).includes(term)))
}

type Plan = {file:File;companions:File[]} & (
  {action:'project'|'units'|'mesh'} | {action:'step';schema?:string} |
  {action:'blocked';reason:string;format?:FormatInfo}
)

/** File selection only. The parser still validates contents and resource references.
 * A project signature takes precedence over a download manager's replacement suffix. */
export async function planImport(files:readonly File[],stepAvailable:boolean):Promise<Plan> {
  if (!files.length) throw Error('Choose a model')
  const roots=files.filter(f=>/\.(obj|gltf)$/i.test(f.name))
  const file=roots[0] ?? files.find(f=>formatFor(f.name)?.route==='convert') ?? files[0]
  const companions=files.filter(f=>f!==file)
  const choice={file,companions}
  const format=formatFor(file.name)
  const blocked=(reason:string):Plan=>({...choice,action:'blocked',reason,format})
  if (files.length>1 && roots.length!==1) {
    if (format?.route==='convert') return blocked(format.label+' · '+format.guidance)
    return blocked('Select one .obj or .gltf with its companions, or open one model at a time.')
  }
  if (!file.size) return blocked('This file is empty. Save a complete local copy and try again.')
  if (files.length===1 && await isProject(file)) {
    if (file.size>projectLimit) return blocked('Project exceeds the archive limit. Re-save it with a smaller source model.')
    return {...choice,action:'project'}
  }
  if (!format) return blocked('Unrecognized file type. Check the original extension or request a STEP or GLB export.')
  if (format.route==='convert' || format.route==='unsupported' || format.route==='companion')
    return blocked(format.label+' · '+format.guidance)
  if (file.size>modelByteLimit) return blocked('Model exceeds 25 MiB. Export a smaller assembly or split it into subassemblies.')
  if (format.route==='preview') return stepAvailable ? {...choice,action:'step',schema:await stepSchema(file)} :
    blocked('Open STEP files in the hosted Viewer. The STEP reader is unavailable here.')
  if (companions.some(f=>{
    const route = formatFor(f.name)?.route
    return route==='local' || route==='preview' || route==='convert' || route==='project'
  })) return blocked('Multiple models selected. Choose one model and only its referenced companion files.')
  // OBJ users can still choose geometry only even if texture files exceed the limit.
  if (meshFormats.resolve(file.name)?.units==='choose') return {...choice,action:'units'}
  if (/\.glb$/i.test(file.name)) {
    const head = new DataView(await file.slice(0,12).arrayBuffer())
    if (head.byteLength<12 || head.getUint32(0,true)!==0x46546c67)
      return blocked('Invalid GLB header. Verify the original file or export a new binary GLB 2.0.')
    if (head.getUint32(4,true)!==2)
      return blocked('Unsupported GLB version '+head.getUint32(4,true)+'. Export a GLB 2.0.')
    if (head.getUint32(8,true)!==file.size)
      return blocked('GLB length mismatch. Download the full file again or re-export it.')
  }
  if (companions.length>64) return blocked('Select at most 64 companion files.')
  if (companions.reduce((n,f)=>n+f.size,file.size)>modelByteLimit)
    return blocked('Combined file limit is 25 MiB. Reduce texture sizes or export a smaller scene.')
  return {...choice,action:'mesh'}
}
