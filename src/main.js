import './styles.css';
import { createStudioScene } from './studio-scene.js';
import {
  DEFAULT_STUDIO_STATE,
  SHAPES,
  createSeededRandom,
  normalizeStudioState,
  parseStudioState,
  serializeStudioState,
} from './studio-state.js';

const app = document.querySelector('#app');
const shapeLabels = { bloom: 'Bloom', knot: 'Knot', ribbon: 'Ribbon' };
const finishLabels = { polished: 'Polished', satin: 'Satin', matte: 'Matte' };
const backdropLabels = { midnight: 'Midnight', sand: 'Sand', violet: 'Violet' };
const colorSwatches = ['#c6ff88', '#68e1c6', '#ffad86', '#b5a4ff', '#ffd66f', '#fb7da7'];

app.innerHTML = `
  <main class="app-shell">
    <aside class="control-panel" aria-label="Sculpture settings">
      <a class="brand-lockup" href="#top" aria-label="Kinetiform Studio home">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 34 34" fill="none">
            <path d="M17 3.5 29.2 10.3v13.4L17 30.5 4.8 23.7V10.3L17 3.5Z" stroke="currentColor" stroke-width="1.3"/>
            <path d="m17 8 7.8 4.4v9.2L17 26l-7.8-4.4v-9.2L17 8Z" stroke="currentColor" stroke-width="1.3"/>
            <circle cx="17" cy="17" r="3.2" fill="currentColor"/>
          </svg>
        </span>
        <span class="brand-copy"><strong>KINETIFORM</strong><small>FORM STUDY 001</small></span>
      </a>

      <div class="panel-heading">
        <p class="eyebrow">PROCEDURAL OBJECTS</p>
        <h1>Make a form.<br /><em>Find its light.</em></h1>
        <p class="panel-description">A small 3D studio for shapes that feel a little unfamiliar.</p>
      </div>

      <div class="control-stack">
        <section class="control-section" aria-labelledby="form-heading">
          <div class="section-heading"><span id="form-heading">01 / FORM</span><span class="section-index">GEOMETRY</span></div>
          <label class="field-label" for="shape-select">Form family</label>
          <select id="shape-select" class="select-control">
            <option value="bloom">Bloom · soft radial form</option>
            <option value="knot">Knot · continuous loop</option>
            <option value="ribbon">Ribbon · folded surface</option>
          </select>

          <div class="range-field">
            <div class="range-heading"><label class="field-label" id="detail-label" for="petals-control">Petal count</label><output id="petals-readout" for="petals-control">7</output></div>
            <input id="petals-control" type="range" min="3" max="14" step="1" value="7" aria-label="Form detail" />
            <div class="range-ends"><span>QUIET</span><span>COMPLEX</span></div>
          </div>

          <div class="range-field">
            <div class="range-heading"><label class="field-label" for="twist-control">Twist</label><output id="twist-readout" for="twist-control">0.22</output></div>
            <input id="twist-control" type="range" min="-1" max="1" step="0.01" value="0.22" />
            <div class="range-ends"><span>UNTWIST</span><span>TURN</span></div>
          </div>
        </section>

        <section class="control-section" aria-labelledby="surface-heading">
          <div class="section-heading"><span id="surface-heading">02 / SURFACE</span><span class="section-index">MATERIAL</span></div>
          <div class="range-heading color-heading"><span class="field-label">Palette</span><label class="color-picker-wrap" for="color-control"><span id="color-readout">#C6FF88</span><input id="color-control" type="color" value="#c6ff88" aria-label="Custom sculpture color" /></label></div>
          <div class="color-swatches" role="group" aria-label="Quick color palette">
            ${colorSwatches.map((color) => `<button type="button" class="color-swatch" data-color="${color}" aria-label="Use color ${color}" style="--swatch:${color}"></button>`).join('')}
          </div>
          <label class="field-label finish-label" for="finish-select">Finish</label>
          <select id="finish-select" class="select-control">
            <option value="polished">Polished · reflective</option>
            <option value="satin">Satin · soft sheen</option>
            <option value="matte">Matte · quiet surface</option>
          </select>
        </section>

        <section class="control-section" aria-labelledby="light-heading">
          <div class="section-heading"><span id="light-heading">03 / STUDIO</span><span class="section-index">LIGHT + SPACE</span></div>
          <div class="range-field lighting-field">
            <div class="range-heading"><label class="field-label" for="lighting-control">Light intensity</label><output id="lighting-readout" for="lighting-control">1.00</output></div>
            <input id="lighting-control" type="range" min="0.6" max="1.4" step="0.01" value="1" />
            <div class="range-ends"><span>LOW</span><span>BRIGHT</span></div>
          </div>
          <span class="field-label backdrop-label">Backdrop</span>
          <div class="backdrop-options" role="group" aria-label="Studio backdrop">
            <button type="button" class="backdrop-option" data-backdrop="midnight" aria-label="Midnight backdrop" aria-pressed="true"><span class="backdrop-chip chip-midnight"></span><span>Midnight</span></button>
            <button type="button" class="backdrop-option" data-backdrop="sand" aria-label="Sand backdrop" aria-pressed="false"><span class="backdrop-chip chip-sand"></span><span>Sand</span></button>
            <button type="button" class="backdrop-option" data-backdrop="violet" aria-label="Violet backdrop" aria-pressed="false"><span class="backdrop-chip chip-violet"></span><span>Violet</span></button>
          </div>
        </section>
      </div>

      <div class="panel-bottom">
        <button type="button" id="motion-toggle" class="motion-toggle" aria-pressed="true">
          <span class="motion-symbol" aria-hidden="true"><span></span></span>
          <span>Slow rotation</span><strong id="motion-readout">ON</strong>
        </button>
        <button type="button" id="randomize" class="randomize-button"><span aria-hidden="true">↗</span> Find another form</button>
        <button type="button" id="reset-state" class="reset-button">Reset to starting form</button>
      </div>
    </aside>

    <section class="workspace" id="top" aria-label="3D form workspace">
      <header class="workspace-toolbar">
        <div class="active-form">
          <span class="live-dot" aria-hidden="true"></span>
          <span id="shape-name">Bloom</span>
          <span class="form-divider">/</span>
          <span class="eyebrow">LIVE PREVIEW</span>
        </div>
        <div class="export-actions">
          <button type="button" id="share" class="button button-quiet"><span aria-hidden="true">↗</span> Share</button>
          <button type="button" id="export-png" class="button button-quiet">Save PNG</button>
          <button type="button" id="export-glb" class="button button-primary"><span aria-hidden="true">↓</span> Export GLB</button>
        </div>
      </header>

      <div id="scene" class="scene-view">
        <div class="scene-grid" aria-hidden="true"></div>
        <div class="scene-corner scene-corner-top"><span>FIG. 01</span><span>GENERATIVE STUDY</span></div>
        <div class="scene-titleplate"><span class="titleplate-line"></span><span id="scene-caption">A soft study in repetition</span></div>
        <div class="scene-footer">
          <div id="view-keyboard-help" class="scene-instruction"><span class="drag-icon" aria-hidden="true">⌖</span><span>TAB TO FOCUS · ARROWS OR DRAG TO ORBIT <i>·</i> +/- OR SCROLL TO ZOOM</span></div>
          <div class="seed-readout"><span>SEED</span><strong id="seed-readout">008167</strong></div>
        </div>
      </div>

      <footer class="workspace-footer">
        <span id="interaction-status" role="status" aria-live="polite">Ready. Drag the form to find another angle.</span>
        <span class="footer-note"><span class="footer-pulse" aria-hidden="true"></span> RUNNING LOCALLY</span>
      </footer>
    </section>

    <div id="share-dock" class="share-dock" hidden>
      <label for="share-link"><strong>SHARE THIS FORM</strong><span>Everything you chose is in this link.</span></label>
      <input id="share-link" type="url" readonly aria-label="Share URL" />
      <button type="button" id="close-share" aria-label="Close share link">×</button>
    </div>
  </main>
`;

const byId = (id) => document.getElementById(id);
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const query = new URLSearchParams(window.location.search);
let state = parseStudioState(window.location.href);
if (prefersReducedMotion.matches && !query.has('motion')) {
  state = normalizeStudioState({ ...state, motion: false });
}

const sceneContainer = byId('scene');
const status = byId('interaction-status');
const scene = createStudioScene(sceneContainer, state);

function showStatus(message) {
  status.textContent = message;
}

function updateLocation() {
  const url = serializeStudioState(state, window.location.href);
  window.history.replaceState(null, '', url);
}

function syncControls() {
  byId('shape-select').value = state.shape;
  byId('shape-name').textContent = shapeLabels[state.shape];
  byId('scene-caption').textContent = {
    bloom: 'A soft study in repetition',
    knot: 'One line, turning back on itself',
    ribbon: 'A surface caught mid-fold',
  }[state.shape];
  byId('detail-label').textContent = state.shape === 'bloom' ? 'Petal count' : 'Curve detail';
  byId('petals-control').value = String(state.petals);
  byId('petals-readout').textContent = String(state.petals).padStart(2, '0');
  byId('twist-control').value = String(state.twist);
  byId('twist-readout').textContent = state.twist.toFixed(2);
  byId('color-control').value = state.color;
  byId('color-readout').textContent = state.color.toUpperCase();
  byId('finish-select').value = state.finish;
  byId('lighting-control').value = String(state.lighting);
  byId('lighting-readout').textContent = state.lighting.toFixed(2);
  byId('seed-readout').textContent = String(state.seed).padStart(6, '0');
  byId('motion-toggle').setAttribute('aria-pressed', String(state.motion));
  byId('motion-readout').textContent = state.motion ? 'ON' : 'OFF';

  document.querySelectorAll('[data-color]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.color === state.color));
  });
  document.querySelectorAll('[data-backdrop]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.backdrop === state.backdrop));
  });
}

function applyState(patch, message) {
  state = normalizeStudioState({ ...state, ...patch });
  scene.update(state);
  syncControls();
  updateLocation();
  if (message) showStatus(message);
}

function resetStudio() {
  const resetState = prefersReducedMotion.matches
    ? normalizeStudioState({ ...DEFAULT_STUDIO_STATE, motion: false })
    : DEFAULT_STUDIO_STATE;
  state = normalizeStudioState(resetState);
  scene.update(state);
  syncControls();
  updateLocation();
  showStatus('Back to the starting form.');
}

byId('shape-select').addEventListener('change', (event) => {
  applyState({ shape: event.currentTarget.value }, `${shapeLabels[event.currentTarget.value]} form selected.`);
});
byId('petals-control').addEventListener('input', (event) => applyState({ petals: event.currentTarget.value }));
byId('twist-control').addEventListener('input', (event) => applyState({ twist: event.currentTarget.value }));
byId('color-control').addEventListener('input', (event) => applyState({ color: event.currentTarget.value }));
byId('finish-select').addEventListener('change', (event) => {
  applyState({ finish: event.currentTarget.value }, `${finishLabels[event.currentTarget.value]} finish applied.`);
});
byId('lighting-control').addEventListener('input', (event) => applyState({ lighting: event.currentTarget.value }));

document.querySelectorAll('[data-color]').forEach((button) => {
  button.addEventListener('click', () => applyState({ color: button.dataset.color }, 'Palette color applied.'));
});
document.querySelectorAll('[data-backdrop]').forEach((button) => {
  button.addEventListener('click', () => applyState({ backdrop: button.dataset.backdrop }, `${backdropLabels[button.dataset.backdrop]} studio selected.`));
});

byId('motion-toggle').addEventListener('click', () => {
  const motion = !state.motion;
  applyState({ motion }, `Slow rotation ${motion ? 'on' : 'off'}.`);
});

byId('randomize').addEventListener('click', () => {
  const seed = state.seed >= 2_147_483_647 ? 1 : state.seed + 1;
  const random = createSeededRandom(seed);
  const colors = colorSwatches.filter((color) => color !== state.color);
  const next = {
    seed,
    shape: SHAPES[Math.floor(random() * SHAPES.length)],
    petals: 3 + Math.floor(random() * 12),
    twist: Math.round((random() * 2 - 1) * 100) / 100,
    color: colors[Math.floor(random() * colors.length)],
  };
  applyState(next, 'A new form, made from its seed.');
});

byId('reset-state').addEventListener('click', resetStudio);

byId('share').addEventListener('click', async () => {
  const shareDock = byId('share-dock');
  const shareField = byId('share-link');
  const link = serializeStudioState(state, window.location.href);
  shareField.value = link;
  shareDock.hidden = false;
  shareField.focus();
  shareField.select();

  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard is unavailable.');
    await navigator.clipboard.writeText(link);
    showStatus('Share link copied.');
  } catch {
    showStatus('Share link ready — copy it from the field.');
  }
});
byId('close-share').addEventListener('click', () => {
  byId('share-dock').hidden = true;
  byId('share').focus();
});

function downloadBlob(blob, fileName) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
}

async function runExport(buttonId, action, fileName, successMessage) {
  const button = byId(buttonId);
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  showStatus(`Preparing ${fileName}…`);
  try {
    const result = await action();
    const blob = result instanceof Blob ? result : new Blob([result], { type: 'model/gltf-binary' });
    downloadBlob(blob, fileName);
    showStatus(successMessage);
  } catch (error) {
    console.error(error);
    showStatus(`Could not export ${fileName}. Try again after the scene finishes loading.`);
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}

byId('export-png').addEventListener('click', () => runExport(
  'export-png',
  () => scene.exportPng(),
  'kinetiform-render.png',
  'PNG render saved.',
));
byId('export-glb').addEventListener('click', () => runExport(
  'export-glb',
  () => scene.exportGlb(),
  'kinetiform-form.glb',
  'GLB model exported.',
));

prefersReducedMotion.addEventListener('change', (event) => {
  if (event.matches && state.motion) applyState({ motion: false }, 'Rotation paused for reduced-motion preference.');
});

syncControls();
window.addEventListener('beforeunload', () => scene.dispose(), { once: true });
window.__KINETIFORM_READY__ = true;
