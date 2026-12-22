import type { MeshPhongMaterial } from 'three'

/** Procedural highlights for the lathe-turned sample. No texture files or extra render passes.
 * The pattern lives in part coordinates and rotates with the assembly. */
export function turnedFinish(material: MeshPhongMaterial) {
  material.shininess = 74
  material.specular.setHex(0x535353)
  material.onBeforeCompile = shader => {
    const varying = 'varying vec3 toolPoint;\nvarying vec3 toolNormal;\n'
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      toolPoint = position;
      toolNormal = normal;
    `)
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 radial = toolPoint.xz;
      float radius = max(length(radial), 1e-6);
      vec3 tangent = vec3(-radial.y, 0., radial.x) / radius;
      vec3 brush = mat3(viewMatrix) * tangent;
      float cap = smoothstep(.82, .99, abs(toolNormal.y));
      // Two broad studio strips reflected across the circular machining direction.
      float strip = abs(dot(brush, normalize(vec3(.94, .20, -.26))));
      float second = abs(dot(brush, normalize(vec3(-.24, .58, -.78))));
      float sheen = pow(strip, 12.) * 1.04 + pow(second, 4.) * .47;
      float grain = .020 * sin(radius * 7350.) * (1. - smoothstep(.00028, .0007, fwidth(radius)));
      vec3 reflected = reflect(vec3(0., 0., -1.), normal);
      float band = pow(max(0., 1. - abs(reflected.x * .8 - reflected.y * .4 + .22)), 6.);
      float rim = pow(1. - abs(normal.z), 3.);
      // Recessed walls get less studio light than the external tooth faces.
      float facing = dot(toolNormal.xz, radial / radius);
      float wall = (.28 + .85 * band + .20 * max(facing, 0.)) *
        (.56 + .62 * smoothstep(-.014, .012, toolPoint.y));
      float finish = mix(wall, .44 + sheen + grain, cap);
      outgoingLight = outgoingLight * finish + (.035 * rim + .3 * band * (1. - cap)) * vec3(.91,.95,1.);
      outgoingLight *= vec3(.956, .975, 1.0);
      #include <opaque_fragment>
    `)
  }
}
