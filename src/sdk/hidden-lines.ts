import { Color, CustomBlending, DoubleSide, GreaterDepth, LessEqualDepth, MaxEquation,
  MinEquation, NoBlending, OneFactor, ShaderMaterial, Vector4,
  DepthTexture, Mesh, PlaneGeometry, Vector2, WebGLRenderTarget, type OrthographicCamera, type Plane, type Scene, type WebGLRenderer } from 'three'
import type { Stroke } from './display-mode'
import type { DisplayMode } from './contracts'
import type { Surface } from './texture'

export function drawingMode(mode:DisplayMode) {
  return mode==='hlr' || mode==='hlv'
}

export function drawingStyle(dark:boolean,selected:boolean,ratio:number) {
  return {
    dark, ratio,
    paper:dark ? selected ? 0x394653 : 0x1c1f23 : selected ? 0xd6e0eb : 0xfafafa,
    ink:dark ? 0xf1f3f5 : 0x22272c,
    dash:dark ? 0x87919b : 0x939da6,
  }
}

// Only the opposite corner contributes to each varying. Suppressing a
// smooth interior edge makes its gradient zero across the whole triangle.
function drawingMaterial() {
  return new ShaderMaterial({
    side:DoubleSide,
    uniforms:{
      ink:{value:new Color()}, paper:{value:new Color()}, dash:{value:new Color()},
      strokeWidth:{value:1}, ratio:{value:1}, concealed:{value:false},
      cut:{value:new Vector4()}, baseMap:{value:null}, useMap:{value:false},
      alphaFactor:{value:1}, cutoff:{value:-1},
    },
    vertexShader:`
      attribute float kmEdge;
      attribute vec3 kmAdjacent;
      uniform vec4 cut;
      varying vec3 frontEdges, backEdges;
      varying float planeDistance;
      varying vec2 texCoords;
      void main() {
        int corner = gl_VertexID % 3;
        float facing = (normalMatrix*kmAdjacent).z;
        frontEdges = backEdges = vec3(0.);
        frontEdges[corner] = kmEdge>.5 || facing<=.000031 ? 1. : 0.;
        backEdges[corner] = kmEdge>.5 || facing>=-.000031 ? 1. : 0.;
        planeDistance = dot(cut,modelMatrix*vec4(position,1.));
        texCoords = uv;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 frontEdges, backEdges;
      varying float planeDistance;
      varying vec2 texCoords;
      uniform vec3 ink, paper, dash;
      uniform float strokeWidth, ratio, alphaFactor, cutoff;
      uniform bool concealed, useMap;
      uniform sampler2D baseMap;
      void main() {
        vec3 edges = gl_FrontFacing ? frontEdges : backEdges;
        vec4 distances = vec4(edges,planeDistance);
        vec4 dx = dFdx(distances), dy = dFdy(distances);
        vec4 slope = sqrt(dx*dx+dy*dy);
        vec4 d = mix(vec4(1e6),distances/max(slope,vec4(1e-15)),greaterThan(slope,vec4(0.)));
        float alpha = alphaFactor*(useMap ? texture2D(baseMap,texCoords).a : 1.);
        if (planeDistance<0. || (cutoff<0. ? alpha<=0. : alpha<cutoff)) discard;
        float nearest = min(min(d.x,d.y),min(d.z,d.w));
        if (concealed) {
          if (nearest>strokeWidth*.8) discard;
          int n = nearest==d.x ? 0 : nearest==d.y ? 1 : nearest==d.z ? 2 : 3;
          float along = abs(dx[n])<abs(dy[n]) ? gl_FragCoord.x : gl_FragCoord.y;
          if (mod(along/ratio,9.)>=5.) discard;
          gl_FragColor = vec4(dash,1.);
        } else {
          gl_FragColor = vec4(mix(ink,paper,smoothstep(strokeWidth-.5,strokeWidth+.5,nearest)),1.);
        }
        #include <colorspace_fragment>
      }`,
  })
}

// The nearest-surface depth texture recovers outer contours even where
// narrow bevels project to less than one fragment.
function contourPass() {
  const target = new WebGLRenderTarget(1,1,{depthTexture:new DepthTexture(1,1)})
  const quad = new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    depthTest:false, depthWrite:false, blending:NoBlending,
    uniforms:{
      imageMap:{value:target.texture}, depthMap:{value:target.depthTexture},
      ink:{value:new Color()}, limit:{value:0},
    },
    vertexShader:'void main() { gl_Position = vec4(position.xy,0.,1.); }',
    fragmentShader:`
      uniform sampler2D imageMap;
      uniform highp sampler2D depthMap;
      uniform vec3 ink;
      uniform float limit;
      float depthAt(ivec2 p) {
        return texelFetch(depthMap,clamp(p,ivec2(0),textureSize(depthMap,0)-1),0).r;
      }
      void main() {
        ivec2 p = ivec2(gl_FragCoord.xy);
        vec4 color = texelFetch(imageMap,p,0);
        float z = depthAt(p);
        vec2 x = vec2(depthAt(p+ivec2(1,0)),depthAt(p-ivec2(1,0)))-z;
        vec2 y = vec2(depthAt(p+ivec2(0,1)),depthAt(p-ivec2(0,1)))-z;
        float jump = max(max(x.x,x.y)-abs(min(x.x,x.y)),max(y.x,y.y)-abs(min(y.x,y.y)));
        bool outside = max(max(x.x,x.y),max(y.x,y.y))>=1.-z && z<1.;
        if (outside || jump>limit) color.rgb = ink;
        gl_FragColor = color;
        #include <colorspace_fragment>
      }`,
  }))
  quad.frustumCulled = false
  return {quad,target}
}

/** Borrow each mesh only during the synchronous render. Preserve the completed
 * visible depth buffer for the strictly deeper, ink-preserving dash pass. */
export class HiddenLines {
  private contours?:ReturnType<typeof contourPass>
  private size = new Vector2()
  private materials = new Map<Mesh,ShaderMaterial>()
  render(renderer:WebGLRenderer,scene:Scene,camera:OrthographicCamera,meshes:Mesh[],plane:Plane|undefined,showHidden:boolean) {
    const autoClear = renderer.autoClear
    const previous = renderer.getRenderTarget()
    const {quad,target} = this.contours ??= contourPass()
    renderer.getDrawingBufferSize(this.size)
    target.setSize(this.size.x,this.size.y)
    const uniforms = quad.material.uniforms
    uniforms.limit.value = 3*(camera.top-camera.bottom)/(camera.zoom*this.size.y*(camera.far-camera.near))
    const originals = new Map<Mesh,Mesh['material']>()
    try {
      for (const mesh of meshes) {
        if (!mesh.visible || Array.isArray(mesh.material)) continue
        const source = mesh.material
        const stroke:Stroke = source.userData.stroke
        const style = stroke.drawing!
        const surface:Surface|undefined = source.userData.surface
        const masked = surface && surface.alphaMode!=='OPAQUE'
        let material = this.materials.get(mesh)
        if (!material) {
          material = drawingMaterial()
          this.materials.set(mesh,material)
        }
        const u = material.uniforms
        uniforms.ink.value.setHex(style.ink)
        u.ink.value.setHex(style.ink)
        u.paper.value.setHex(style.paper)
        u.dash.value.setHex(style.dash)
        u.strokeWidth.value = stroke.width
        u.ratio.value = style.ratio
        u.baseMap.value = masked ? source.userData.baseMap : null
        u.useMap.value = !!u.baseMap.value
        u.alphaFactor.value = masked ? surface.alpha : 1
        u.cutoff.value = surface?.alphaMode==='MASK' ? surface.cutoff : -1
        if (plane) u.cut.value.set(...plane.normal.toArray(),plane.constant)
        else u.cut.value.set(0,0,0,1)
        u.concealed.value = false
        material.uniformsNeedUpdate = true
        material.depthFunc = LessEqualDepth
        material.depthWrite = true
        material.blending = NoBlending
        material.blendEquation = style.dark ? MaxEquation : MinEquation
        originals.set(mesh,source)
        mesh.material = material
      }
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      if (showHidden) {
        renderer.autoClear = false
        for (const mesh of originals.keys()) {
          const material = this.materials.get(mesh)!
          material.depthFunc = GreaterDepth
          material.depthWrite = false
          material.blending = CustomBlending
          material.blendSrc = material.blendDst = OneFactor
          material.uniforms.concealed.value = true
          material.uniformsNeedUpdate = true
        }
        renderer.render(scene,camera)
      }
      renderer.autoClear = autoClear
      renderer.setRenderTarget(previous)
      renderer.render(quad,camera)
    } finally {
      renderer.setRenderTarget(previous)
      renderer.autoClear = autoClear
      for (const [mesh,source] of originals) mesh.material = source
    }
  }

  dispose() {
    this.materials.forEach(m=>m.dispose())
    this.materials.clear()
    if (this.contours) {
      this.contours.target.dispose()
      this.contours.quad.geometry.dispose()
      this.contours.quad.material.dispose()
      this.contours = undefined
    }
  }
}
