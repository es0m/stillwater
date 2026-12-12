import * as THREE from 'three';

const deformation = `
  uniform float uTreeTime;
  attribute vec4 treeRoot;
  vec3 treeOffset(float height) {
    float t = clamp(height / max(treeRoot.w, .001), 0., 1.);
    float weight = t * t * (3. - 2. * t);
    float phase = treeRoot.x * .071 + treeRoot.z * .053;
    float gust = sin(uTreeTime * .51 + phase);
    float ripple = sin(uTreeTime * .83 + phase * 1.73);
    return vec3(.014 * gust + .006 * ripple, 0., .009 * sin(uTreeTime * .43 + phase + .8) + .004 * ripple) * treeRoot.w * weight;
  }
`;

// Includes coherent bend (.025h) and inherited blade flutter for every scale
// emitted by createTree. Expand computed batch bounds by the tallest tree's margin.
export function treeWindBounds(height) {
  return Math.max(0, height) * .09;
}

// CPU reference uses the same law as GLSL, for pinning/bounds checks.
export function treeWindOffset(root, height, time) {
  const t = Math.max(0, Math.min(1, height / Math.max(root[3], .001))), weight = t * t * (3 - 2 * t);
  const phase = root[0] * .071 + root[2] * .053, gust = Math.sin(time * .51 + phase), ripple = Math.sin(time * .83 + phase * 1.73);
  return [
    (.014 * gust + .006 * ripple) * root[3] * weight,
    0,
    (.009 * Math.sin(time * .43 + phase + .8) + .004 * ripple) * root[3] * weight,
  ];
}

export function animateTree(material, time) {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey(), depthHook = material.userData.animateDepth;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.uniforms.uTreeTime = time;
    shader.vertexShader = deformation + shader.vertexShader;
    if (!material.isMeshDepthMaterial) {
      shader.vertexShader = shader.vertexShader.replace('#include <defaultnormal_vertex>',
        THREE.ShaderChunk.defaultnormal_vertex.replace('transformedNormal = normalMatrix * transformedNormal;', `
          float treeH = (instanceMatrix * vec4(position, 1.)).y - treeRoot.y;
          vec3 treeSlope = (treeOffset(treeH + .025) - treeOffset(treeH - .025)) / .05;
          transformedNormal.y -= dot(transformedNormal.xz, treeSlope.xz);
          transformedNormal = normalMatrix * transformedNormal;
        `));
    }
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      vec4 treePosition = instanceMatrix * vec4(transformed, 1.);
      treePosition.xyz += treeOffset(treePosition.y - treeRoot.y);
      vec4 mvPosition = modelViewMatrix * treePosition;
      gl_Position = projectionMatrix * mvPosition;
    `).replace('#include <worldpos_vertex>', 'vec4 worldPosition = modelMatrix * treePosition;');
  };
  material.customProgramCacheKey = () => `stillwater-tree-v1-${key}`;
  material.userData.animateDepth = depth => {
    depthHook?.call(material.userData, depth);
    animateTree(depth, time);
  };
  return material;
}
