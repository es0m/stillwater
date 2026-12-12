import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { weatherRockDensity } from '../src/rock-weathering.js';
import { rockGeometry, mountainGeometry } from '../src/asset-geometry.js';
import { createAssetMaterials } from '../src/asset-materials.js';

const weather = (sample, x, y, z) => weatherRockDensity(x, y, z, sample(x, y, z), sample);
function boundary(sample, start, direction, max = 4) {
  let low = 0, high = max;
  for (let i = 0; i < 24; i++) {
    const t = (low + high) / 2;
    const p = start.map((v, a) => v + direction[a] * t);
    if (weather(sample, ...p) > 0) high = t; else low = t;
  }
  return (low + high) / 2;
}

test('weathering is deterministic, erosion-only and exactly local, with bounded sampler work', () => {
  let calls = 0;
  const sample = (x, y, z) => { calls++; return x; };
  for (const x of [-100, -6, 6, 100]) {
    calls = 0;
    assert.equal(weatherRockDensity(x, 12, 14, x, sample, 1), x);
    assert.equal(calls, 0, 'distant field samples must not evaluate neighbors');
  }
  for (let x = -6; x <= 6; x += .5) {
    calls = 0;
    const a = weatherRockDensity(x, -19, 23, x, sample);
    assert.ok(calls <= 8);
    assert.equal(a, weatherRockDensity(x, -19, 23, x, sample));
    assert.ok(a <= x && a >= x - 2.4 - 1e-12);
    if (x <= 0) assert.ok(a <= 0, 'no collision or detached solid added to water');
  }
  for (const edge of [-6, 6]) {
    assert.ok(Math.abs(weather(sample, edge - 1e-6, -19, 23) - weather(sample, edge + 1e-6, -19, 23)) < 3e-6);
  }
});

test('two-meter samples resolve repeated ledges, asymmetrical joints and longitudinal gullies on cliffs', () => {
  for (const normal of [[1, 0, 0], [.6, 0, .8], [0, 0, -1]]) {
    const sample = (x, y, z) => x * normal[0] + z * normal[2];
    const side = [-normal[2], 0, normal[0]];
    const cuts = [];
    let verticalBreaks = 0, horizontalBreaks = 0;
    for (let s = -28; s <= 28; s += 2) {
      let previous;
      for (let y = -40; y <= 20; y += 2) {
        const start = [side[0] * s, y, side[2] * s];
        const cut = boundary(sample, start, normal);
        assert.ok(cut > .04 && cut <= 2.4 + 1e-6);
        cuts.push(cut);
        if (previous !== undefined && Math.abs(cut - previous) > .5) verticalBreaks++;
        if (s > -28) {
          const other = boundary(sample, [side[0] * (s - 2), y, side[2] * (s - 2)], normal);
          if (Math.abs(cut - other) > .4) horizontalBreaks++;
        }
        previous = cut;
      }
    }
    assert.ok(Math.max(...cuts) - Math.min(...cuts) > 1.4);
    assert.ok(verticalBreaks > 100 && horizontalBreaks > 30, 'real multi-axis relief survives surface-net spacing');
  }
});

test('horizontal floors, roofs and shallow slopes remain supported while steep slopes transition continuously', () => {
  for (const sample of [(x, y, z) => -y, (x, y, z) => y, (x, y, z) => .3 * x - y]) {
    for (const x of [-9, 0, 13]) for (const z of [-19, 7]) {
      const y = sample(1, 0, 0) ? .3 * x : 0;
      assert.equal(weather(sample, x, y, z), sample(x, y, z));
    }
  }
  let previous;
  for (let ny = .45; ny <= .9; ny += .001) {
    const nx = Math.sqrt(1 - ny * ny), sample = (x, y, z) => nx * x + ny * y;
    const cut = boundary(sample, [0, 0, 0], [nx, ny, 0]);
    if (previous !== undefined) assert.ok(Math.abs(cut - previous) < .04, 'no hard slope seam');
    previous = cut;
  }
});

test('thin shells and fins are protected and field scaling does not enlarge cutback', () => {
  for (const thickness of [1.5, 2.5, 4]) {
    const sample = x => Math.min(x, thickness - x);
    for (let x = -.5; x <= thickness + .5; x += .25) {
      assert.equal(weather(sample, x, -12, 16), sample(x), 'inward probe sees the unsupported back face');
    }
  }
  for (const scale of [.01, .2, .5, 1, 2, 10, 100]) {
    const sample = x => x * scale;
    for (let y = -20; y < 20; y += 2) {
      const actual = boundary(sample, [0, y, 14], [1, 0, 0]);
      assert.ok(actual <= 2.4 + 1e-6);
      assert.ok(Math.abs(actual - boundary(x => x, [0, y, 14], [1, 0, 0])) < 1e-6,
        'multiplying a density field must not shrink or grow geometric erosion');
    }
  }
});

test('steep heightfield planes retain world-space relief on shifted two-meter lattices with bounded broad-phase work', () => {
  const lattice = [-3.1, -1.1, .9, 2.9, 4.9];
  const extract = (sample, y, z, gradientBound, originX = 0) => {
    let previous;
    for (const offset of lattice) {
      const x = originX + offset;
      const value = weatherRockDensity(x, y, z, sample(x, y, z), sample, gradientBound);
      if (value >= 0 && previous) {
        return previous.x + (x - previous.x) * -previous.value / (value - previous.value);
      }
      previous = { x, value };
    }
    assert.fail('shifted extraction lattice must cross the weathered cliff');
  };
  for (const slope of [10, 32, 100]) {
    const raw = x => slope * x;
    const extracted = [];
    let crossedCell = 0;
    for (let y = -24; y <= 24; y += 2) for (let z = -16; z <= 16; z += 2) {
      const bounded = extract(raw, y, z, slope);
      const unbounded = extract(raw, y, z);
      const unit = extract(x => x, y, z, 1);
      assert.ok(Math.abs(bounded - unit) < 1e-10 && Math.abs(unbounded - unit) < 1e-10);
      if (bounded > .9) crossedCell++;
      extracted.push(bounded);
    }
    assert.ok(crossedCell > 100, 'erosion must reach solid lattice samples outside the old raw ±6 gate');
    assert.ok(Math.max(...extracted) - Math.min(...extracted) > 1.4,
      'surface-net interpolation retains meter-scale relief, not a sub-voxel perturbation');
    let calls = 0;
    const counted = x => { calls++; return slope * x; };
    const value = counted(7); calls = 0;
    assert.equal(weatherRockDensity(7, 0, 0, value, counted, slope), value);
    assert.equal(calls, 0, 'a conservative column bound still rejects distant samples without gradients');
    const heightfield = (x, y) => slope * x - y;
    const length = Math.hypot(slope, 1);
    const normalized = (x, y) => heightfield(x, y) / length;
    for (let y = -24; y <= 24; y += 2) {
      const actual = extract(heightfield, y, 14, slope + 1, y / slope);
      const expected = extract(normalized, y, 14, 1, y / slope);
      assert.ok(Math.abs(actual - expected) < 1e-10,
        'floorHeight(x,z)-y must weather like its normalized plane, including its vertical derivative');
    }
  }
});

test('nonlinear density scaling cannot cut through more than 2.4 meters of real rock', () => {
  const sample = (x, y, z) => Math.expm1((Math.hypot(x, y, z) - 12) * .7) * 10;
  for (let angle = 0; angle < Math.PI * 2; angle += .11) {
    for (const distance of [2.41, 2.7, 3.2, 4]) {
      const radius = 12 + distance;
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      assert.ok(weather(sample, x, 0, z) > 0, 'all rock beyond maximum cutback stays solid even when raw gradients grow rapidly');
    }
  }
});

test('precomputed local gradients preserve identical relief while avoiding repeated heightfield samples', () => {
  for (const gradient of [[.2, -1, .1], [10, -1, 3], [0, 0, -32]]) {
    const cached = [...gradient, Math.hypot(...gradient)];
    let calls = 0;
    const sample = (x, y, z) => { calls++; return gradient[0] * x + gradient[1] * y + gradient[2] * z; };
    for (let x = -6; x <= 6; x += .75) for (let y = -4; y <= 4; y += 2) {
      const z = .7, value = sample(x, y, z);
      const expected = weatherRockDensity(x, y, z, value, sample, cached[3]);
      calls = 0;
      const actual = weatherRockDensity(x, y, z, value, sample, cached[3], cached);
      assert.ok(Math.abs(actual - expected) < 1e-10);
      assert.ok(calls <= 2, 'only backing and bounded outward offset require new field evaluations');
      if (Math.abs(gradient[1]) / cached[3] >= .83 || Math.abs(value) >= 6 * cached[3]) {
        assert.equal(calls, 0, 'flat support and distant voxels never query the field with reusable column metadata');
      }
    }
  }
  const thin = x => Math.min(x, 4 - x);
  assert.equal(weatherRockDensity(.25, 0, 0, thin(.25), thin, 1, [1, 0, 0, 1]), thin(.25));
});

test('inner spherical chambers and curved metaball-like corridors gain relief without sealing their passages', () => {
  const chamber = (x, y, z) => Math.hypot(x, y, z) - 18;
  const corridor = (x, y, z) => Math.hypot(x - Math.sin(z * .035) * 2, y) - 5.5;
  for (const sample of [chamber, corridor]) {
    assert.equal(weather(sample, 0, 0, 0), sample(0, 0, 0), 'deep clear water stays identical');
    for (let z = -16; z <= 16; z += 2) {
      assert.ok(weather(sample, 0, 0, z) < 0, 'the existing swim route stays open');
    }
  }
  assert.equal(weather(chamber, 0, 18, 0), 0);
  assert.equal(weather(chamber, 0, -18, 0), 0);
  const cuts = [];
  for (let z = -24; z <= 24; z += 2) {
    const x = Math.sin(z * .035) * 2 + 5.5;
    cuts.push(boundary(corridor, [x, 0, z], [1, 0, 0]));
  }
  assert.ok(Math.max(...cuts) - Math.min(...cuts) > .8);
  assert.ok(weather(chamber, 18, 0, 0) < -.1, 'inner chamber sidewalls are actually cut back');
});

test('standalone rocks retain deterministic closed angular cleavage and mountains have welded periodic relief', () => {
  const a = rockGeometry(71), b = rockGeometry(71), c = rockGeometry(72);
  assert.deepEqual(a.attributes.position.array, b.attributes.position.array);
  assert.notDeepEqual(a.attributes.position.array, c.attributes.position.array);
  let faceted = 0, vertices = 0;
  const p = a.attributes.position, n = a.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const dot = (p.getX(i) * n.getX(i) + p.getY(i) * n.getY(i) + p.getZ(i) * n.getZ(i))
      / Math.hypot(p.getX(i), p.getY(i), p.getZ(i));
    assert.ok(Number.isFinite(dot));
    if (dot < .94) faceted++;
    vertices++;
  }
  assert.ok(faceted / vertices > .08, 'cleavage changes broad geometry normals, not just fine grain');
  const edges = new Map(), index = a.index.array;
  for (let i = 0; i < index.length; i += 3) for (let j = 0; j < 3; j++) {
    const x = index[i + j], y = index[i + (j + 1) % 3], key = `${Math.min(x, y)},${Math.max(x, y)}`;
    edges.set(key, (edges.get(key) || 0) + 1);
  }
  assert.ok([...edges.values()].every(count => count === 2));
  const mountain = mountainGeometry(), mp = mountain.attributes.position;
  assert.ok(mountain.index.array instanceof Uint16Array);
  for (let j = 0; j <= 80; j++) {
    assert.ok(Math.abs(mp.getY(j * 385) - mp.getY(j * 385 + 384)) < 1e-5, 'no seam in mountain weathering');
  }
  for (const geometry of [a, b, c, mountain]) geometry.dispose();
});

test('limestone and terrain finishing keep image maps, restrained matte joints and GLSL1 compatibility', async () => {
  const before = globalThis.document, load = THREE.TextureLoader.prototype.loadAsync;
  const context = new Proxy({
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
  }, { get: (target, key) => target[key] || (() => {}) });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  THREE.TextureLoader.prototype.loadAsync = () => Promise.reject(new Error('offline test'));
  try {
    const materials = createAssetMaterials({ value: 0 });
    await materials.ready;
    for (const material of [materials.rock, materials.textured('terrain')]) {
      const shader = {
        uniforms: {},
        vertexShader: THREE.ShaderLib.standard.vertexShader,
        fragmentShader: THREE.ShaderLib.standard.fragmentShader,
      };
      material.onBeforeCompile(shader);
      assert.ok(shader.uniforms.uFinishColor && shader.uniforms.uFinishDetail);
      assert.match(shader.fragmentShader, /float rockFinish=/);
      assert.match(shader.fragmentShader, /finishDetail.g=mix/);
      assert.match(shader.fragmentShader, /texture2D\(source/);
      assert.doesNotMatch(shader.fragmentShader, /#version 300|textureLod|texelFetch/);
      material.dispose();
    }
    const coral = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    materials.coral.onBeforeCompile(coral);
    assert.doesNotMatch(coral.fragmentShader, /rockFinish|rockWarp/);
    for (const value of Object.values(materials)) if (value?.dispose) value.dispose();
  } finally {
    globalThis.document = before;
    THREE.TextureLoader.prototype.loadAsync = load;
  }
});
