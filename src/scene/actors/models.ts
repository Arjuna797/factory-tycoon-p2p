import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const ni = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const list = parts.map((p) => {
    const g = ni(p);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
    return g;
  });
  const m = mergeGeometries(list, false)!;
  m.computeVertexNormals();
  return m;
}
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
  g.rotateX(rx);
  g.rotateY(ry);
  g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
};

function extrudeSide(points: [number, number][], depth: number, bevel = 0.025): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 2) {
    const c = points[i];
    const e = points[i + 1] ?? points[0];
    s.quadraticCurveTo(c[0], c[1], e[0], e[1]);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/**
 * VoltRide S1 — an original scooter design built from primitives (length ≈ 1.8 m along +X).
 * Returns three merged geometries: painted body, graphite trim/tyres, and emissive lights.
 */
export function scooterGeometries() {
  const rearBody = extrudeSide([[-0.92, 0.36], [-1.0, 0.62], [-0.78, 0.74], [-0.45, 0.78], [-0.12, 0.6], [-0.08, 0.42], [-0.2, 0.34], [-0.6, 0.3], [-0.92, 0.36]], 0.3);
  const apron = extrudeSide([[0.3, 0.32], [0.46, 0.6], [0.5, 0.98], [0.58, 1.02], [0.64, 0.92], [0.6, 0.5], [0.52, 0.3], [0.4, 0.28], [0.3, 0.32]], 0.32);
  const fender = at(new THREE.TorusGeometry(0.25, 0.045, 8, 18, Math.PI * 0.9), 0.62, 0.34, 0, 0, 0, Math.PI * 0.05);
  const body = merge([rearBody, apron, fender]);

  const deck = at(new THREE.BoxGeometry(0.78, 0.07, 0.3), -0.1, 0.3, 0);
  const seat = extrudeSide([[-0.86, 0.76], [-0.84, 0.86], [-0.6, 0.88], [-0.36, 0.88], [-0.2, 0.84], [-0.24, 0.76], [-0.5, 0.74], [-0.7, 0.74], [-0.86, 0.76]], 0.26, 0.03);
  const stem = at(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 10), 0.6, 0.98, 0, 0, 0, -0.32);
  const bar = at(new THREE.CylinderGeometry(0.022, 0.022, 0.66, 10), 0.68, 1.22, 0, Math.PI / 2);
  const grips = [-0.31, 0.31].map((z) => at(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10), 0.68, 1.22, z, Math.PI / 2));
  const mirrors = [-0.26, 0.26].map((z) => at(new THREE.BoxGeometry(0.05, 0.08, 0.1), 0.62, 1.36, z));
  const wheels = [-0.66, 0.66].flatMap((x) => [at(new THREE.TorusGeometry(0.19, 0.065, 10, 24), x, 0.255, 0), at(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 18), x, 0.255, 0, Math.PI / 2)]);
  const fork = at(new THREE.BoxGeometry(0.05, 0.45, 0.16), 0.64, 0.48, 0, 0, 0, -0.32);
  const swing = at(new THREE.BoxGeometry(0.4, 0.07, 0.08), -0.5, 0.27, 0.12);
  const trim = merge([deck, seat, stem, bar, ...grips, ...mirrors, ...wheels, fork, swing]);

  const head = at(new THREE.SphereGeometry(0.07, 14, 10), 0.66, 1.08, 0);
  head.scale(0.6, 1, 1);
  const tail = at(new THREE.BoxGeometry(0.04, 0.04, 0.2), -0.99, 0.62, 0);
  const drl = at(new THREE.BoxGeometry(0.03, 0.025, 0.26), 0.62, 0.9, 0);
  const lights = merge([head, tail, drl]);
  return { body, trim, lights };
}

/** Low-poly mannequin worker: body (grey workwear), head, helmet, hi-vis band. */
export function workerGeometries() {
  const torso = at(new THREE.CapsuleGeometry(0.2, 0.55, 4, 10), 0, 1.05, 0);
  const legs = [-0.1, 0.1].map((z) => at(new THREE.CapsuleGeometry(0.085, 0.62, 3, 8), 0, 0.42, z));
  const arms = [-0.27, 0.27].map((z) => at(new THREE.CapsuleGeometry(0.065, 0.48, 3, 8), 0.04, 1.05, z, 0, 0, 0.12));
  const body = merge([torso, ...legs, ...arms]);
  const head = at(new THREE.SphereGeometry(0.12, 12, 10), 0, 1.56, 0);
  const helmet = at(new THREE.SphereGeometry(0.135, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, 1.6, 0);
  const brim = at(new THREE.CylinderGeometry(0.16, 0.16, 0.015, 16), 0.02, 1.6, 0);
  const vest = at(new THREE.CylinderGeometry(0.215, 0.215, 0.1, 14, 1, true), 0, 1.12, 0);
  return { body, head, helmet: merge([helmet, brim]), vest };
}

export function dummy(): THREE.Object3D {
  return new THREE.Object3D();
}
