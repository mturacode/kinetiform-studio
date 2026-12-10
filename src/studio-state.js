export const DEFAULT_STUDIO_STATE = Object.freeze({
  shape: 'bloom',
  petals: 7,
  twist: 0.22,
  color: '#c6ff88',
  finish: 'polished',
  backdrop: 'midnight',
  lighting: 1,
  seed: 8167,
  motion: true,
});

export const SHAPES = Object.freeze(['bloom', 'knot', 'ribbon']);
export const FINISHES = Object.freeze(['polished', 'satin', 'matte']);
export const BACKDROPS = Object.freeze(['midnight', 'sand', 'violet']);

const MAX_SEED = 2_147_483_647;

function finiteNumber(value, fallback) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
  return fallback;
}

function rounded(value, places = 2) {
  const scale = 10 ** places;
  return Math.round(value * scale) / scale;
}

function boundedNumber(value, fallback, min, max) {
  return rounded(Math.min(max, Math.max(min, finiteNumber(value, fallback))));
}

export function normalizeStudioState(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const rawSeed = finiteNumber(source.seed, DEFAULT_STUDIO_STATE.seed);
  const seed = Number.isInteger(rawSeed) && rawSeed > 0 && rawSeed <= MAX_SEED
    ? rawSeed
    : DEFAULT_STUDIO_STATE.seed;
  const color = typeof source.color === 'string' && /^#[\da-f]{6}$/i.test(source.color)
    ? source.color.toLowerCase()
    : DEFAULT_STUDIO_STATE.color;

  return {
    shape: SHAPES.includes(source.shape) ? source.shape : DEFAULT_STUDIO_STATE.shape,
    petals: Math.round(boundedNumber(source.petals, DEFAULT_STUDIO_STATE.petals, 3, 14)),
    twist: boundedNumber(source.twist, DEFAULT_STUDIO_STATE.twist, -1, 1),
    color,
    finish: FINISHES.includes(source.finish) ? source.finish : DEFAULT_STUDIO_STATE.finish,
    backdrop: BACKDROPS.includes(source.backdrop) ? source.backdrop : DEFAULT_STUDIO_STATE.backdrop,
    lighting: boundedNumber(source.lighting, DEFAULT_STUDIO_STATE.lighting, 0.6, 1.4),
    seed,
    motion: typeof source.motion === 'boolean' ? source.motion : DEFAULT_STUDIO_STATE.motion,
  };
}

function toSearchParams(input) {
  if (input instanceof URLSearchParams) return input;
  if (input instanceof URL) return input.searchParams;
  if (typeof input !== 'string' || input.trim() === '') return new URLSearchParams();
  const text = input.trim();
  if (text.includes('://') || text.startsWith('/')) {
    return new URL(text, 'https://kinetiform.local').searchParams;
  }
  return new URLSearchParams(text.replace(/^\?/, ''));
}

export function parseStudioState(input = '') {
  const params = toSearchParams(input);
  const motion = params.get('motion');
  const parsedMotion = motion === null
    ? undefined
    : ['1', 'true'].includes(motion.toLowerCase())
      ? true
      : ['0', 'false'].includes(motion.toLowerCase())
        ? false
        : undefined;

  return normalizeStudioState({
    shape: params.get('shape') ?? undefined,
    petals: params.get('petals') ?? undefined,
    twist: params.get('twist') ?? undefined,
    color: params.get('color') ?? undefined,
    finish: params.get('finish') ?? undefined,
    backdrop: params.get('backdrop') ?? undefined,
    lighting: params.get('lighting') ?? undefined,
    seed: params.get('seed') ?? undefined,
    motion: parsedMotion,
  });
}

export function serializeStudioState(input, baseUrl = 'https://kinetiform.local/') {
  const state = normalizeStudioState(input);
  const url = new URL(baseUrl, 'https://kinetiform.local/');
  const params = new URLSearchParams({
    shape: state.shape,
    petals: String(state.petals),
    twist: state.twist.toFixed(2),
    color: state.color,
    finish: state.finish,
    backdrop: state.backdrop,
    lighting: state.lighting.toFixed(2),
    seed: String(state.seed),
    motion: state.motion ? '1' : '0',
  });
  url.search = params.toString();
  url.hash = '';
  return url.toString();
}

export function createSeededRandom(seed) {
  let value = (Math.trunc(finiteNumber(seed, DEFAULT_STUDIO_STATE.seed)) >>> 0) || 0x6d2b79f5;
  return () => {
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    return (value >>> 0) / 4_294_967_296;
  };
}
