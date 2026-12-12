import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { coralGeometry, createCoralVariants, CORAL_VARIANT_BUDGET } from '../src/asset-geometry.js';

function dispose(bank) {
  for (const { geometry } of bank) geometry.dispose();
}

test('coral bank has stable reusable names and deterministic seeded geometry', () => {
  const first = createCoralVariants(), repeat = createCoralVariants(42), different = createCoralVariants(43);
  assert.deepEqual(first.map(v => [v.name, v.fan]), [
    ['coral0', false], ['coral1', false], ['coral2', false], ['coral3', false],
    ['fan0', true], ['fan1', true], ['fan2', true], ['fan3', true],
  ]);
  for (let i = 0; i < first.length; i++) {
    const a = first[i].geometry, b = repeat[i].geometry, c = different[i].geometry;
    assert.notEqual(a, b, 'banks must not share mutable geometries');
    for (const attribute of ['position', 'normal', 'color', 'uv']) {
      assert.deepEqual(a.attributes[attribute].array, b.attributes[attribute].array);
    }
    assert.deepEqual(a.index.array, b.index.array);
    assert.notDeepEqual(a.attributes.position.array, c.attributes.position.array, 'seed changes branch plan, not just color');
  }
  dispose(first); dispose(repeat); dispose(different);
});

test('branching and fan templates have different branching topology and silhouettes, not uniform resizes', () => {
  const bank = createCoralVariants();
  for (const group of [bank.slice(0, 4), bank.slice(4)]) {
    assert.equal(new Set(group.map(v => v.geometry.index.count)).size, 4, 'four distinct branch/tip plans per family');
    const proportions = group.map(({ geometry }) => {
      const size = geometry.boundingBox.getSize(new THREE.Vector3());
      return size.x / size.y;
    });
    for (let i = 0; i < proportions.length; i++) for (let j = i + 1; j < proportions.length; j++) {
      assert.ok(Math.abs(proportions[i] - proportions[j]) > .05, 'nonuniform silhouette differences');
    }
  }
  for (const { geometry, fan } of bank) {
    const size = geometry.boundingBox.getSize(new THREE.Vector3());
    if (fan) assert.ok(size.z < .16 && size.z < size.x * .2, 'fans grow in a narrow plane');
    else assert.ok(size.z > .25, 'branching forms have volumetric crowns');
  }
  dispose(bank);
});

test('coral templates remain grounded, outward-facing, colored and WebGL1-sized across seeds', () => {
  for (const seed of [0, 1, 42, 47, 32767, -1, 2147483647]) {
    const bank = createCoralVariants(seed);
    for (const { name, geometry: g } of bank) {
      const p = g.attributes.position, n = g.attributes.normal, color = g.attributes.color;
      assert.ok(p.count <= CORAL_VARIANT_BUDGET.vertices, name);
      assert.ok(g.index.count <= CORAL_VARIANT_BUDGET.indices, name);
      assert.ok(g.index.array instanceof Uint16Array, 'no WebGL1 uint-index extension needed');
      assert.equal(n.count, p.count); assert.equal(color.count, p.count);
      assert.ok(Math.abs(g.boundingBox.min.y) < 1e-6, 'attachment sits on the substrate');
      assert.ok(g.boundingBox.max.y > .7 && g.boundingBox.max.y <= CORAL_VARIANT_BUDGET.height + 1e-6);
      assert.ok(Number.isFinite(g.boundingSphere.radius));
      for (let i = 0; i < p.count; i++) {
        assert.ok(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i)));
        assert.ok(Math.hypot(p.getX(i), p.getZ(i)) <= CORAL_VARIANT_BUDGET.radius + 1e-6);
        assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-5);
        for (let c = 0; c < 3; c++) assert.ok(color.array[i * 3 + c] >= .5 && color.array[i * 3 + c] <= 1);
      }
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), normal = new THREE.Vector3();
      for (let i = 0; i < g.index.count; i += 3) {
        const ia = g.index.getX(i), ib = g.index.getX(i + 1), ic = g.index.getX(i + 2);
        a.fromBufferAttribute(p, ia); b.fromBufferAttribute(p, ib); c.fromBufferAttribute(p, ic);
        const face = b.sub(a).cross(c.sub(a));
        if (face.lengthSq() < 1e-18) continue;
        normal.fromBufferAttribute(n, ia).add(new THREE.Vector3().fromBufferAttribute(n, ib)).add(new THREE.Vector3().fromBufferAttribute(n, ic));
        assert.ok(face.dot(normal) > 0, 'surface winding agrees with outward shading normals');
      }
      // The first tube starts vertically: its bottom ring must face away from its axis.
      const center = new THREE.Vector3();
      for (let i = 0; i < 7; i++) center.add(new THREE.Vector3().fromBufferAttribute(p, i));
      center.divideScalar(7);
      for (let i = 0; i < 7; i++) {
        const outward = a.fromBufferAttribute(p, i).sub(center).normalize();
        assert.ok(outward.dot(normal.fromBufferAttribute(n, i)) > .8, 'tube normals are outward, not merely consistently inverted');
      }
    }
    dispose(bank);
  }
});

test('legacy coralGeometry remains callable with its existing two arguments and topology', () => {
  for (const fan of [false, true]) {
    const geometry = coralGeometry(fan ? 47 : 42, fan);
    assert.equal(geometry.attributes.position.count, 1152);
    assert.equal(geometry.index.count, 4686);
    assert.equal(geometry.attributes.color.count, geometry.attributes.position.count);
    geometry.dispose();
  }
});
