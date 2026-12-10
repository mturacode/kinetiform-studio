import * as THREE from 'three';
import { createSeededRandom, normalizeStudioState } from './studio-state.js';

export function createFormGeometry(input) {
  const state = normalizeStudioState(input);
  let geometry;

  switch (state.shape) {
    case 'knot':
      geometry = createKnotGeometry(state);
      break;
    case 'ribbon':
      geometry = createRibbonGeometry(state);
      break;
    case 'bloom':
    default:
      geometry = createBloomGeometry(state);
      break;
  }

  geometry.computeVertexNormals();
  applyPalette(geometry, state.color, state.seed);
  geometry.center();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function createBloomGeometry(state) {
  const rings = 76;
  const slices = 128;
  const positions = [];
  const indices = [];
  const random = createSeededRandom(state.seed);
  const phase = random() * Math.PI * 2;

  for (let ring = 0; ring <= rings; ring += 1) {
    const phi = (ring / rings) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let slice = 0; slice <= slices; slice += 1) {
      const theta = (slice / slices) * Math.PI * 2;
      const petalWave = Math.cos(state.petals * theta + phase + state.twist * phi * 2);
      const fineWave = Math.sin((state.petals + 2) * theta - phase * 0.7) * 0.045;
      const radius = 0.91 + petalWave * 0.22 + fineWave;
      const angle = theta + state.twist * (phi - Math.PI / 2) * 0.8;
      positions.push(
        radius * sinPhi * Math.cos(angle),
        1.16 * cosPhi + 0.07 * Math.sin(state.petals * theta + phase) * sinPhi,
        radius * sinPhi * Math.sin(angle),
      );
    }
  }

  const row = slices + 1;
  for (let ring = 0; ring < rings; ring += 1) {
    for (let slice = 0; slice < slices; slice += 1) {
      const a = ring * row + slice;
      const b = a + row;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}

function createKnotGeometry(state) {
  const p = 2 + Math.round(Math.abs(state.twist) * 1.5);
  const q = 3 + (state.petals % 3);
  const tube = 0.22 + (state.petals / 14) * 0.08;
  return new THREE.TorusKnotGeometry(0.92, tube, 288, 32, p, q);
}

function createRibbonGeometry(state) {
  const longitudinalSegments = 220;
  const widthSegments = 28;
  const positions = [];
  const indices = [];
  const random = createSeededRandom(state.seed);
  const phase = random() * Math.PI * 2;
  const turns = 1.45 + (state.petals / 14) * 0.55;

  for (let along = 0; along <= longitudinalSegments; along += 1) {
    const t = (along / longitudinalSegments) * Math.PI * 2;
    const angle = t * turns + state.twist * t * 0.35 + phase;
    const centerRadius = 0.96 + Math.sin(state.petals * t + phase) * 0.07;
    const centerX = centerRadius * Math.cos(angle);
    const centerY = 0.52 * Math.sin(t * 2 + phase * 0.4) + 0.1 * Math.cos(state.petals * t * 0.25 + phase);
    const centerZ = centerRadius * Math.sin(angle);
    const widthAngle = angle + Math.PI / 2 + state.twist * 0.45 * Math.sin(t);
    const width = 0.25 + 0.11 * (1 + Math.cos(state.petals * t + phase)) * 0.5;

    for (let across = 0; across <= widthSegments; across += 1) {
      const u = (across / widthSegments) * 2 - 1;
      const curve = u * width;
      positions.push(
        centerX + Math.cos(widthAngle) * curve,
        centerY + Math.sin(t * 2 + phase) * curve * 0.16,
        centerZ + Math.sin(widthAngle) * curve,
      );
    }
  }

  const row = widthSegments + 1;
  for (let along = 0; along < longitudinalSegments; along += 1) {
    for (let across = 0; across < widthSegments; across += 1) {
      const a = along * row + across;
      const b = a + row;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  return geometry;
}

function applyPalette(geometry, hexColor, seed) {
  const positions = geometry.getAttribute('position');
  const colors = new Float32Array(positions.count * 3);
  const base = new THREE.Color(hexColor);
  const hsl = {};
  base.getHSL(hsl);
  const random = createSeededRandom(seed);
  const hueOffset = 0.12 + random() * 0.1;
  const accent = new THREE.Color().setHSL(
    (hsl.h + hueOffset) % 1,
    Math.min(1, hsl.s * 0.9 + 0.08),
    Math.min(0.88, hsl.l * 1.15 + 0.04),
  );
  const temporary = new THREE.Color();

  for (let index = 0; index < positions.count; index += 1) {
    const vertical = THREE.MathUtils.clamp((positions.getY(index) + 1.2) / 2.4, 0, 1);
    const striation = (Math.sin(positions.getX(index) * 4.2 + seed * 0.013) + 1) * 0.07;
    temporary.copy(base).lerp(accent, THREE.MathUtils.clamp(vertical * 0.76 + striation, 0, 1));
    colors[index * 3] = temporary.r;
    colors[index * 3 + 1] = temporary.g;
    colors[index * 3 + 2] = temporary.b;
  }

  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
