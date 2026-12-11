import * as THREE from 'three';

const deformation = `
  uniform float uKelpTime;
  uniform vec4 uKelpDiver;
  attribute vec4 kelpRoot;
  vec3 kelpOffset(float height) {
    float h = max(0., height), t = min(h / max(kelpRoot.w, 1.), 1.15);
    float phase = kelpRoot.x * .045 + kelpRoot.z * .033;
    float swell = sin(uKelpTime * .62 + phase - h * .11);
    float crossFlow = sin(uKelpTime * .37 - kelpRoot.x * .024 + kelpRoot.z * .051 - h * .17);
    vec2 bend = vec2(.07 + .11 * swell + .035 * crossFlow, .035 + .09 * crossFlow) * h * t;
    vec3 delta = vec3(kelpRoot.x, kelpRoot.y + h, kelpRoot.z) - uKelpDiver.xyz;
    float wake = (1. - smoothstep(0., 4.5, length(delta))) * uKelpDiver.w * t;
    bend += (delta.xz / max(length(delta.xz), .2)) * wake * .9;
    return vec3(bend.x, -.5 * dot(bend, bend) / max(h, 1.), bend.y);
  }
`;

export function animateKelp(material, time, diver) {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = shader => {
    compile.call(material, shader);
    shader.uniforms.uKelpTime = time;
    shader.uniforms.uKelpDiver = diver;
    shader.vertexShader = deformation + shader.vertexShader;
    if (!material.isMeshDepthMaterial) {
      shader.vertexShader = shader.vertexShader.replace('#include <defaultnormal_vertex>',
        THREE.ShaderChunk.defaultnormal_vertex.replace('transformedNormal = normalMatrix * transformedNormal;', `
          float kelpH = (instanceMatrix * vec4(position, 1.)).y - kelpRoot.y;
          vec3 kelpSlope = (kelpOffset(kelpH + .025) - kelpOffset(kelpH - .025)) / .05;
          // Inverse-transpose of the height-driven bend keeps normals attached.
          transformedNormal.y = (transformedNormal.y - dot(transformedNormal.xz, kelpSlope.xz)) / max(.3, 1. + kelpSlope.y);
          transformedNormal = normalMatrix * transformedNormal;
        `));
    }
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      vec4 kelpPosition = instanceMatrix * vec4(transformed, 1.);
      kelpPosition.xyz += kelpOffset(kelpPosition.y - kelpRoot.y);
      vec4 mvPosition = modelViewMatrix * kelpPosition;
      gl_Position = projectionMatrix * mvPosition;
    `).replace('#include <worldpos_vertex>', 'vec4 worldPosition = modelMatrix * kelpPosition;');
  };
  material.customProgramCacheKey = () => `stillwater-kelp-v1-${key}`;
  material.userData.animateDepth = depth => animateKelp(depth, time, diver);
  return material;
}
