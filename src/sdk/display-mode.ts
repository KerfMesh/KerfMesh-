import { drawingMode, drawingStyle } from './hidden-lines'
import { Color } from 'three'
import type { DisplayMode } from './contracts'
import type { DisplayMaterial } from './display-material'

export interface Stroke {
  mode:DisplayMode
  meshRGB:number
  meshColor:Color
  rgb:number
  color:Color
  width:number
  drawing?:ReturnType<typeof drawingStyle>
}

/** Compose with the original material, including the turned finish and alpha tests. */
export function installDisplayMode(material:DisplayMaterial) {
  const compile = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  const line:Stroke = {mode:'shaded',meshRGB:0,meshColor:new Color(),rgb:0,color:new Color(),width:1}
  material.userData.stroke = line
  material.customProgramCacheKey = ()=>key+'|'+line.mode
  material.onBeforeCompile = function (shader,renderer) {
    compile.call(this,shader,renderer)
    // Three reuses uniform records when activating an already compiled variant.
    shader.uniforms.kmMeshInk = {value:line.meshColor}
    shader.uniforms.kmInk = {value:line.color}
    shader.uniforms.kmWidth = {get value(){return line.width}}
    if (line.mode==='shaded') return
    const wire = line.mode==='wireframe'
    // The SDK uses non-indexed triangles. Each corner supplies one independent
    // barycentric coordinate. A masked-out edge has zero gradient everywhere.
    shader.vertexShader = 'attribute float kmEdge;\nvarying vec3 kmFeature;\n'+
      'varying vec3 kmBary;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        kmBary = vec3(0.);
        kmBary[gl_VertexID % 3] = 1.;
        kmFeature = kmEdge*kmBary;
      `)
    shader.fragmentShader = `
      varying vec3 kmBary;
      varying vec3 kmFeature;
      uniform vec3 kmMeshInk;
      uniform vec3 kmInk;
      uniform float kmWidth;
    `+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      vec3 kmX = dFdx(kmFeature), kmY = dFdy(kmFeature);
      vec3 kmSlope = sqrt(kmX*kmX + kmY*kmY);
      vec3 kmD = mix(vec3(1e6), kmFeature/max(kmSlope,vec3(1e-12)), greaterThan(kmSlope,vec3(0.)));
      float kmDistance = min(min(kmD.x,kmD.y),kmD.z);
      ${wire ? `
        gl_FragDepth = gl_FragCoord.z*.5 + (kmDistance <= kmWidth ? 0. : .5);
        vec3 kmDX = dFdx(kmBary), kmDY = dFdy(kmBary);
        vec3 kmT = kmBary/max(sqrt(kmDX*kmDX+kmDY*kmDY),vec3(1e-12));
        if (kmDistance > kmWidth && min(min(kmT.x,kmT.y),kmT.z) > kmWidth*.52) discard;
      ` : ''}
      #include <clipping_planes_fragment>
    `).replace('#include <opaque_fragment>',`
      outgoingLight = ${wire ? '(kmDistance <= kmWidth ? kmInk : kmMeshInk)' : 'mix(kmInk,outgoingLight,smoothstep(kmWidth-.5,kmWidth+.5,kmDistance))'};
      #include <opaque_fragment>
    `)
  }
}

export function lineStyle(material:DisplayMaterial,mode:DisplayMode,selected:boolean,dark:boolean,ratio:number) {
  const line:Stroke = material.userData.stroke
  if (mode!==line.mode) {
    line.mode = mode
    material.needsUpdate = true
  }
  const scale = Math.max(1,ratio)
  line.drawing = drawingMode(mode) ? drawingStyle(dark,selected,scale) : undefined
  if (line.drawing) {
    line.width = (selected ? 1.3 : .88)*scale
    return
  }
  const wire = mode==='wireframe'
  const ink = wire
    ? selected ? dark ? 0xffffff : 0x101216 : dark ? 0x9099a3 : 0x67717e
    : selected ? dark ? 0x1a2027 : 0xf5f7fa : 0x161a20
  line.meshRGB = dark ? selected ? 0x929aa4 : 0x545c66 : selected ? 0x8c959e : 0xcdd2d8
  line.meshColor.setHex(line.meshRGB)
  line.rgb = ink
  line.color.setHex(ink)
  line.width = (selected ? 1 : wire ? .78 : .62)*Math.max(1,ratio)
}
