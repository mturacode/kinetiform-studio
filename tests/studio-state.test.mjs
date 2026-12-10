import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_STUDIO_STATE,
  createSeededRandom,
  normalizeStudioState,
  parseStudioState,
  serializeStudioState,
} from '../src/studio-state.js';

test('normalizes invalid controls to safe defaults and clamps supported ranges', () => {
  assert.deepEqual(normalizeStudioState({
    shape: 'volcano',
    petals: 90,
    twist: 3.2,
    color: 'url(javascript:alert(1))',
    finish: 'liquid-gold',
    backdrop: 'flashing',
    lighting: 2.7,
    seed: -12,
    motion: 'yes',
  }), {
    ...DEFAULT_STUDIO_STATE,
    petals: 14,
    twist: 1,
    lighting: 1.4,
  });

  assert.deepEqual(normalizeStudioState({
    shape: 'ribbon',
    petals: 2,
    twist: -2,
    color: '#ABCDEF',
    finish: 'matte',
    backdrop: 'sand',
    lighting: 0.75,
    seed: 9001,
    motion: false,
  }), {
    shape: 'ribbon',
    petals: 3,
    twist: -1,
    color: '#abcdef',
    finish: 'matte',
    backdrop: 'sand',
    lighting: 0.75,
    seed: 9001,
    motion: false,
  });
});

test('share URL round-trips every supported setting without losing the base route', () => {
  const state = {
    shape: 'ribbon',
    petals: 10,
    twist: -0.47,
    color: '#a03ced',
    finish: 'matte',
    backdrop: 'violet',
    lighting: 0.83,
    seed: 9001,
    motion: false,
  };

  const sharedUrl = serializeStudioState(state, 'https://kinetiform.test/workshop');
  const parsedUrl = new URL(sharedUrl);

  assert.equal(parsedUrl.origin, 'https://kinetiform.test');
  assert.equal(parsedUrl.pathname, '/workshop');
  assert.deepEqual(parseStudioState(sharedUrl), state);
});

test('seeded random values are repeatable and match the documented xorshift sequence', () => {
  const random = createSeededRandom(42);
  assert.deepEqual([random(), random(), random()], [
    0.002643892541527748,
    0.660311977379024,
    0.11095708678476512,
  ]);
});
