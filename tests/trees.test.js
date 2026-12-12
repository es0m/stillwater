import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTree, createTreeGeometries, treeSpeciesAt, TREE_SPECIES } from '../src/tree-generation.js';
import { animateTree, treeWindBounds, treeWindOffset } from '../src/tree-motion.js';
import { createAssetMaterials } from '../src/asset-materials.js';

const specimen = { x: 17, y: 4, z: 12, height: 16, phase: .7 };
const geometries = createTreeGeometries();
function matrix(record) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...record.p),
    record.q ? new THREE.Quaternion(...record.q) : new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), record.yaw || 0),
    new THREE.Vector3(...record.s),
  );
}
function vertices(record) {
  const position = geometries[record.part].attributes.position, transform = matrix(record);
  return Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(transform));
}

test('tree profiles are reproducible, independently seeded, and emit complete batch records', () => {
  for (const species of TREE_SPECIES) {
    const emitted = [], records = createTree({ ...specimen, species }, record => emitted.push(record));
    assert.deepEqual(records, createTree({ ...specimen, species }));
    assert.deepEqual(emitted, records);
    assert.notDeepEqual(records, createTree({ ...specimen, species, seed: 422 }));
    for (const r of records) {
      assert.deepEqual(r.root, [17, 4, 12, 16]);
      assert.ok([...r.p, ...r.s, ...(r.q || [])].every(Number.isFinite));
      assert.ok(r.s.every(v => v > 0));
      if (r.q) assert.ok(Math.abs(Math.hypot(...r.q) - 1) < 1e-12);
    }
  }
  assert.throws(() => createTree({ ...specimen, species: 'cone' }), RangeError);
  assert.throws(() => createTree({ ...specimen, height: 0 }), RangeError);
});

test('low shoreline habitat favors alder without erasing either conifer', () => {
  let low = 0, high = 0;
  const species = new Set();
  for (let x = -350; x <= 350; x += 7) {
    for (let z = -100; z <= 60; z += 13) {
      const a = treeSpeciesAt(x, 5, z), b = treeSpeciesAt(x, 40, z);
      assert.equal(a, treeSpeciesAt(x, 5, z));
      species.add(a); species.add(b);
      low += a === 'alder'; high += b === 'alder';
    }
  }
  assert.equal(species.size, 3);
  assert.ok(low > high * 3);
});

test('silhouettes differ in crown onset, breadth and actual branching, not just colors', () => {
  const profiles = {};
  for (const species of TREE_SPECIES) {
    const records = createTree({ ...specimen, species });
    const foliage = records.filter(r => r.part === 'needles' || r.part === 'broadLeaves');
    const points = foliage.flatMap(vertices);
    profiles[species] = {
      onset: Math.min(...foliage.map(r => r.p[1])) - specimen.y,
      radius: Math.max(...points.map(p => Math.hypot(p.x - specimen.x, p.z - specimen.z))),
      height: Math.max(...points.map(p => p.y)) - specimen.y,
    };
    assert.ok(records.filter(r => r.part === 'branches').length >= 20);
    assert.ok(profiles[species].height > specimen.height * .85);
  }
  assert.ok(profiles.spruce.onset < specimen.height * .26);
  assert.ok(profiles.pine.onset > specimen.height * .45);
  assert.ok(profiles.alder.onset > specimen.height * .60);
  assert.ok(profiles.alder.radius > profiles.spruce.radius * 1.15);
  assert.ok(profiles.pine.radius > profiles.spruce.radius * 1.1);
});

test('shared geometry and per-tree instance/vertex work stay within the existing forest budget', () => {
  assert.ok(Object.values(geometries).every(g => g.attributes.position.count <= 148));
  let instances = 0, vertexWork = 0;
  for (let i = 0; i < 180; i++) {
    const species = TREE_SPECIES[i % 3];
    const records = createTree({ ...specimen, x: i * 7.3, height: 8 + i % 15, seed: 421 + i, species });
    const work = records.reduce((sum, r) => sum + geometries[r.part].attributes.position.count, 0);
    assert.ok(records.length <= 86);
    assert.ok(work < 1900);
    for (const r of records) {
      const flutter = r.part === 'needles' || r.part === 'broadLeaves' ? Math.max(...r.s) * Math.hypot(.13, .075) : 0;
      assert.ok(flutter + r.root[3] * Math.hypot(.020, .013) <= treeWindBounds(r.root[3]));
    }
    instances += records.length; vertexWork += work;
  }
  // Old forest: 1 trunk, 31 branches, 55 crossed-card needle clusters per tree.
  assert.ok(instances < 180 * 87);
  assert.ok(vertexWork <= 180 * (148 + 31 * 40 + 55 * 8));
});

test('wind pins roots, is coherent within a tree, and bounds include transformed foliage flutter', () => {
  assert.equal(treeWindBounds(-2), 0);
  const root = [17, 4, 12, 16], tip = treeWindOffset(root, 16, 3), lower = treeWindOffset(root, 4, 3);
  lower.forEach((v, i) => assert.ok(Math.abs(v - tip[i] * .15625) < 1e-12));
  assert.notDeepEqual(tip, treeWindOffset([70, 4, 12, 16], 16, 3));
  let moved = false;
  for (const species of TREE_SPECIES) for (const height of [8, 16, 22]) {
    const records = createTree({ ...specimen, height, species });
    for (const time of [0, 1.7, 19, 113]) {
      assert.ok(treeWindOffset(records[0].root, 0, time).every(v => v === 0));
      assert.ok(treeWindOffset(records[0].root, -1, time).every(v => v === 0));
      for (const r of records) {
        const transform = matrix(r), geometry = geometries[r.part], position = geometry.attributes.position;
        const phase = r.p[0] * .31 + r.p[2] * .23;
        for (let i = 0; i < position.count; i++) {
          const local = new THREE.Vector3().fromBufferAttribute(position, i), original = local.clone().applyMatrix4(transform);
          if (r.part === 'needles' || r.part === 'broadLeaves') {
            local.x += Math.sin(time * .62 + phase + local.y * 2.7) * local.y * .13;
            local.z += Math.cos(time * .43 + phase + local.y * 3.1) * local.y * .075;
          }
          const animated = local.applyMatrix4(transform);
          animated.add(new THREE.Vector3(...treeWindOffset(r.root, animated.y - r.root[1], time)));
          const displacement = animated.distanceTo(original);
          assert.ok(displacement <= treeWindBounds(height) + 1e-10);
          moved ||= displacement > .01;
        }
      }
    }
  }
  assert.ok(moved);
});

test('wind composes shader/cache/depth hooks and transforms lit normals in GLSL1', () => {
  const material = new THREE.MeshStandardMaterial(), time = { value: 3 };
  let colorCompiles = 0, depthCompiles = 0;
  material.onBeforeCompile = shader => { colorCompiles++; shader.vertexShader = '// existing-color\n' + shader.vertexShader; };
  material.customProgramCacheKey = () => 'existing-cache';
  material.userData.animateDepth = depth => {
    depth.onBeforeCompile = shader => { depthCompiles++; shader.vertexShader = '// existing-depth\n' + shader.vertexShader; };
    depth.customProgramCacheKey = () => 'existing-depth-cache';
  };
  animateTree(material, time);
  const color = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader };
  material.onBeforeCompile(color);
  const depthMaterial = new THREE.MeshDepthMaterial();
  material.userData.animateDepth(depthMaterial);
  const depth = { uniforms: {}, vertexShader: THREE.ShaderLib.depth.vertexShader };
  depthMaterial.onBeforeCompile(depth);
  assert.equal(colorCompiles, 1); assert.equal(depthCompiles, 1);
  assert.equal(color.uniforms.uTreeTime, time); assert.equal(depth.uniforms.uTreeTime, time);
  assert.match(material.customProgramCacheKey(), /existing-cache/);
  assert.match(depthMaterial.customProgramCacheKey(), /existing-depth-cache/);
  assert.match(color.vertexShader, /transformedNormal.y -= dot/);
  assert.match(color.vertexShader, /vec4 worldPosition = modelMatrix \* treePosition/);
  for (const shader of [color, depth]) {
    assert.match(shader.vertexShader, /attribute vec4 treeRoot;/);
    assert.match(shader.vertexShader, /treePosition.xyz \+= treeOffset/);
    assert.doesNotMatch(shader.vertexShader, /#version 300|gl_VertexID|textureLod/);
  }
});

test('tree-only materials preserve existing blade motion in color and alpha-tested depth', async () => {
  const documentBefore = globalThis.document, loadBefore = THREE.TextureLoader.prototype.loadAsync;
  const noOp = () => {};
  const context = new Proxy({
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  }, { get: (target, key) => target[key] || noOp });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  THREE.TextureLoader.prototype.loadAsync = () => Promise.reject(new Error('No external textures needed'));
  try {
    const time = { value: 0 }, materials = createAssetMaterials(time);
    await materials.ready;
    for (const name of ['treeBark', 'treeNeedles', 'treeLeaves']) {
      const source = materials[name], depth = new THREE.MeshDepthMaterial({ map: source.map, alphaTest: source.alphaTest, side: source.side });
      source.userData.animateDepth(depth);
      const shaders = [
        { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader },
        { uniforms: {}, vertexShader: THREE.ShaderLib.depth.vertexShader },
      ];
      source.onBeforeCompile(shaders[0]); depth.onBeforeCompile(shaders[1]);
      const bend = shader => shader.vertexShader.slice(shader.vertexShader.indexOf('vec4 treePosition'), shader.vertexShader.indexOf('gl_Position = projectionMatrix * mvPosition;'));
      assert.equal(bend(shaders[0]), bend(shaders[1]));
      for (const shader of shaders) {
        assert.equal(shader.uniforms.uTreeTime, time);
        if (name !== 'treeBark') {
          assert.equal(shader.uniforms.uPlantTime, time);
          assert.match(shader.vertexShader, /transformed.x \+= sin\(uPlantTime/);
        }
      }
      if (name !== 'treeBark') {
        assert.equal(source.alphaTest, .35);
        assert.equal(source.side, THREE.DoubleSide);
      }
    }
    for (const name of ['bark', 'needles', 'grass']) {
      const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
      materials[name].onBeforeCompile(shader);
      assert.doesNotMatch(shader.vertexShader, /treeRoot|uTreeTime/);
    }
    assert.ok(materials.kelp.userData.animateDepth);
    assert.ok(materials.kelpStem.userData.animateDepth);
    for (const value of Object.values(materials)) if (value?.dispose) value.dispose();
  } finally {
    globalThis.document = documentBefore;
    THREE.TextureLoader.prototype.loadAsync = loadBefore;
  }
});
