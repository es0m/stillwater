import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { random, noise, shorelineRadius } from './world-data.js';

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
export const TREE_SPECIES = Object.freeze(['spruce', 'pine', 'alder']);
const palettes = {
  spruce: ['#b2c39e', '#c4ceab', '#99b38e', '#d2d7b6'],
  pine: ['#c5ceaa', '#d7d8b5', '#adc39b', '#c2cca2'],
  alder: ['#c0cb92', '#d3d5a3', '#a8bf89', '#b6c798'],
};

function locationSeed(x, z, seed) {
  return (seed ^ Math.imul(Math.round(x * 32), 73856093) ^ Math.imul(Math.round(z * 32), 19349663)) >>> 0;
}

export function treeSpeciesAt(x, y, z, seed = 421) {
  const choice = random(locationSeed(x, z, seed))();
  const patch = noise(x * .018 + seed * .01, z * .018 - 19);
  const shore = y < 12 && shorelineRadius(x, z) < 1.16;
  if (choice < (shore ? .62 : .10)) return 'alder';
  return choice < (shore ? .80 : .40 + patch * .23) ? 'pine' : 'spruce';
}

// Coordinates and root metadata are in the identity-transformed batch's local space.
// The callback receives exactly the same records as the returned array.
export function createTree({ x, y, z, height, phase = 0, seed = 421, species = treeSpeciesAt(x, y, z, seed) }, emit) {
  if (!TREE_SPECIES.includes(species)) throw new RangeError(`Unknown tree species: ${species}`);
  if (![x, y, z, height, phase, seed].every(Number.isFinite) || height <= 0) throw new RangeError('Tree coordinates and positive height must be finite');
  const rng = random(locationSeed(x, z, seed)), records = [], root = [x, y, z, height];
  const point = (a, h, r) => [Math.cos(a) * r, h, Math.sin(a) * r];
  const color = () => palettes[species][Math.floor(rng() * palettes[species].length)];
  function add(part, p, s, q = null, tint = null) {
    const record = { part, p: [x + p[0], y + p[1], z + p[2]], s, color: tint, root, ...(q ? { q } : {}) };
    records.push(record);
    emit?.(record);
  }
  function quaternion(direction, spin = 0) {
    return new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...direction).normalize())
      .multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin)).toArray();
  }
  function wood(part, a, b, radius) {
    const delta = b.map((v, i) => v - a[i]);
    add(part, a.map((v, i) => (v + b[i]) / 2), [radius, Math.hypot(...delta), radius], quaternion(delta));
  }
  function frond(p, length, angle, rise, width = .85) {
    add('needles', p, [length * width, length, length * width], quaternion([Math.cos(angle), rise, Math.sin(angle)], rng() * TAU), color());
  }
  for (let i = 0; i < 4; i++) {
    const a = phase + i * TAU / 4, reach = height * (.075 + rng() * .025);
    wood('branches', [0, height * .035, 0], point(a, -.04, reach), height * .009);
  }
  if (species === 'spruce') {
    const knee = [height * .014, height * .64, -height * .009];
    wood('trunks', [0, 0, 0], knee, .36 + height * .014);
    wood('trunks', knee, [0, height, 0], height * .017);
    const tiers = 8, slenderness = .79 + rng() * .26;
    for (let tier = 0; tier < tiers; tier++) {
      const t = tier / tiers, h = height * (.22 + t * .72), count = tier > 5 ? 5 : 6;
      const reach = height * (.28 * Math.pow(1 - t, 1.12) + .022) * slenderness;
      for (let j = 0; j < count; j++) {
        const a = phase + tier * 1.79 + j / count * TAU + rng() * .24, l = reach * (.85 + rng() * .27);
        const start = point(a, h + (rng() - .5) * height * .024, height * .008);
        frond(start, l, a, -.05 + t * .5);
        if (j % 2 === 0) wood('branches', start, point(a, start[1] + l * .08, l * .83), height * (.004 - t * .0025));
      }
    }
    add('needles', [0, height * .88, 0], [height * .043, height * .15, height * .043], null, color());
  } else if (species === 'pine') {
    const lean = phase + rng(), knee = point(lean, height * .58, height * .035), tip = point(lean, height * .95, height * .07);
    wood('trunks', [0, 0, 0], knee, .39 + height * .015);
    wood('trunks', knee, tip, height * .020);
    for (let tier = 0; tier < 5; tier++) {
      const t = tier / 5, h = height * (.48 + t * .41), reach = height * (.32 - t * .17);
      for (let j = 0; j < 5; j++) {
        const a = phase + tier * 2.13 + j * TAU / 5 + rng() * .4, l = reach * (.8 + rng() * .38);
        const start = point(lean, h, height * .045), end = point(a, h + l * .22, l);
        wood('branches', start, end, height * (.0065 - t * .0035));
        for (let k = 0; k < 2; k++) {
          const p = start.map((v, i) => v + (end[i] - v) * (.48 + k * .33));
          frond(p, l * (.64 - k * .08), a + (k ? .4 : -.35), .45 + rng() * .25, 1.1);
        }
      }
    }
    frond(tip, height * .095, phase, 2, 1.3);
  } else {
    const fork = point(phase, height * .45, height * .025);
    wood('trunks', [0, 0, 0], fork, .4 + height * .016);
    for (let limb = 0; limb < 5; limb++) {
      const a = phase + limb * TAU / 5 + rng() * .26;
      const reach = height * (.19 + rng() * .07), h = height * (.69 + rng() * .13);
      const joint = point(a, h, reach);
      wood('branches', fork, joint, height * .025);
      for (let twig = 0; twig < 3; twig++) {
        const angle = a + (twig - 1) * .68;
        const end = point(angle, h + height * (.055 + rng() * .08), reach + height * .12);
        wood('branches', joint, end, height * .008);
        for (let cluster = 0; cluster < 2; cluster++) {
          const size = height * (.15 + rng() * .035);
          const p = joint.map((v, i) => v + (end[i] - v) * (.5 + cluster * .5));
          p[1] -= size * .26;
          add('broadLeaves', p, [size * 1.4, size, size * 1.4], quaternion([.2 * Math.cos(angle), 1, .2 * Math.sin(angle)], angle + rng()), color());
        }
      }
    }
    add('broadLeaves', [fork[0], height * .77, fork[2]], [height * .26, height * .22, height * .26], null, color());
  }
  return records;
}

// Shared, small reusable geometry; no per-tree leaf meshes or cone crowns.
export function createTreeGeometries() {
  function cards(count) {
    const planes = Array.from({ length: count }, (_, i) => {
      const plane = new THREE.PlaneGeometry(1, 1);
      plane.translate(0, .5, 0);
      plane.rotateY(i * Math.PI / count);
      return plane;
    });
    const merged = mergeGeometries(planes);
    planes.forEach(plane => plane.dispose());
    return merged;
  }
  return {
    trunks: new THREE.CylinderGeometry(.65, 1, 1, 14, 5),
    branches: new THREE.CylinderGeometry(.35, 1, 1, 6),
    needles: cards(2),
    broadLeaves: cards(3),
  };
}
