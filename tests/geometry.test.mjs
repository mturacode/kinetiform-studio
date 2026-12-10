import assert from 'node:assert/strict';
import test from 'node:test';
import { createFormGeometry } from '../src/geometry.js';
import { DEFAULT_STUDIO_STATE } from '../src/studio-state.js';

for (const shape of ['bloom', 'knot', 'ribbon']) {
  test(`${shape} creates a finite, colored, non-degenerate mesh`, () => {
    const geometry = createFormGeometry({ ...DEFAULT_STUDIO_STATE, shape });
    const positions = geometry.getAttribute('position');
    const normals = geometry.getAttribute('normal');
    const colors = geometry.getAttribute('color');
    const bounds = geometry.boundingBox;

    assert.ok(positions.count > 1000, 'the form has enough vertices for a smooth render');
    assert.equal(normals.count, positions.count, 'every vertex has a computed normal');
    assert.equal(colors.count, positions.count, 'every vertex has a color for the material gradient');
    assert.ok(bounds, 'geometry has a computed bounding box');
    assert.ok(bounds.max.x > bounds.min.x && bounds.max.y > bounds.min.y && bounds.max.z > bounds.min.z, 'geometry spans all three axes');
    assert.ok([...positions.array, ...normals.array, ...colors.array].every(Number.isFinite), 'geometry attributes contain no NaN or Infinity');
    geometry.dispose();
  });
}

test('the same normalized seed and controls create identical positions', () => {
  const settings = { ...DEFAULT_STUDIO_STATE, shape: 'bloom', seed: 42, petals: 9, twist: 0.4 };
  const first = createFormGeometry(settings);
  const second = createFormGeometry(settings);

  assert.deepEqual([...first.getAttribute('position').array], [...second.getAttribute('position').array]);
  first.dispose();
  second.dispose();
});
