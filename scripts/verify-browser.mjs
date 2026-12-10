import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = resolve(import.meta.dirname, '..');
const chromiumPath = ['/usr/bin/chromium', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'].find(existsSync);
if (!chromiumPath) throw new Error('Chromium was not found. Install a system Chromium and rerun npm run verify.');

async function freePort() {
  const server = createServer();
  await new Promise((resolveListen, reject) => server.listen(0, '127.0.0.1', (error) => error ? reject(error) : resolveListen()));
  const port = server.address().port;
  await new Promise((resolveClose) => server.close(resolveClose));
  return port;
}

async function waitFor(testFn, label, timeoutMs = 15000) {
  const start = Date.now();
  let lastError;
  while (Date.now() - start < timeoutMs) {
    try {
      const value = await testFn();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await delay(150);
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${lastError.message}` : ''}`);
}

const previewPort = await freePort();
const cdpPort = await freePort();
const previewUrl = `http://127.0.0.1:${previewPort}`;
const browserDir = await mkdtemp(join(tmpdir(), 'kinetiform-chromium-'));
const downloadDir = join(browserDir, 'downloads');
const screenshotPath = join(tmpdir(), 'kinetiform-verification.png');
await mkdir(downloadDir);
const vite = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(previewPort), '--strictPort'], {
  cwd: root,
  stdio: 'ignore',
});
let chrome;
let socket;
const pending = new Map();
const browserErrors = [];
let commandId = 0;

function send(method, params = {}) {
  const id = ++commandId;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolvePromise, reject) => pending.set(id, { resolve: resolvePromise, reject, method }));
}

async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? 'Browser evaluation failed');
  }
  return result.result?.value;
}

async function capturePage() {
  const screenshot = await send('Page.captureScreenshot', { format: 'png' });
  return Buffer.from(screenshot.data, 'base64');
}

const completedDownloads = new Set();
async function waitForDownload(extension) {
  return waitFor(async () => {
    const files = await readdir(downloadDir);
    const name = files.find((file) => file.endsWith(extension) && !file.endsWith('.crdownload') && !completedDownloads.has(file));
    if (!name) return false;
    const bytes = await readFile(join(downloadDir, name));
    if (bytes.length <= 256) return false;
    completedDownloads.add(name);
    return { name, bytes };
  }, `${extension} download`);
}

try {
  await waitFor(async () => {
    if (vite.exitCode !== null) throw new Error(`Vite preview exited with ${vite.exitCode}`);
    try { return (await fetch(previewUrl)).ok; } catch { return false; }
  }, 'Vite preview');

  chrome = spawn(chromiumPath, [
    '--headless=new', '--no-sandbox', '--disable-dev-shm-usage',
    '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
    '--use-gl=angle', '--use-angle=swiftshader',
    '--remote-debugging-address=127.0.0.1', `--remote-debugging-port=${cdpPort}`,
    `--user-data-dir=${browserDir}`, '--window-size=1440,1000', previewUrl,
  ], { stdio: 'ignore' });

  const version = await waitFor(async () => {
    if (chrome.exitCode !== null) throw new Error(`Chromium exited with ${chrome.exitCode}`);
    try {
      const response = await fetch(`http://127.0.0.1:${cdpPort}/json/version`);
      return response.ok ? response.json() : false;
    } catch { return false; }
  }, 'Chromium DevTools');
  const target = await waitFor(async () => {
    const response = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
    const targets = await response.json();
    return targets.find((entry) => entry.type === 'page' && entry.url.startsWith(previewUrl));
  }, 'preview tab');

  socket = new WebSocket(target.webSocketDebuggerUrl || version.webSocketDebuggerUrl);
  await new Promise((resolveOpen, reject) => {
    socket.addEventListener('open', resolveOpen, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', (event) => {
    const data = JSON.parse(event.data);
    if (data.method === 'Runtime.exceptionThrown') browserErrors.push(data.params.exceptionDetails.text);
    if (data.method === 'Runtime.consoleAPICalled' && data.params.type === 'error') {
      browserErrors.push(data.params.args.map((arg) => arg.value ?? arg.description).join(' '));
    }
    if (data.id && pending.has(data.id)) {
      const request = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) request.reject(new Error(`${request.method}: ${data.error.message}`));
      else request.resolve(data.result ?? {});
    }
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadDir });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

  await waitFor(async () => evaluate('window.__KINETIFORM_READY__ === true && !!document.querySelector("#scene canvas")'), 'Kinetiform WebGL scene');
  const initial = await evaluate(`(() => {
    const canvas = document.querySelector('#scene canvas');
    return {
      title: document.title,
      shape: document.querySelector('#shape-name').textContent,
      selectedShape: document.querySelector('#shape-select').value,
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      webgl2: !!canvas.getContext('webgl2'),
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      externalStyleImports: Array.from(document.styleSheets).flatMap((sheet) => {
        try { return Array.from(sheet.cssRules).filter((rule) => rule.type === 3).map((rule) => rule.href); }
        catch { return []; }
      }).filter((href) => new URL(href, window.location.href).origin !== window.location.origin),
    };
  })()`);
  assert.match(initial.title, /Kinetiform Studio/);
  assert.equal(initial.selectedShape, 'bloom');
  assert.equal(initial.shape, 'Bloom');
  assert.deepEqual(initial.externalStyleImports, [], 'the built app has no external CSS/font requests');
  assert.ok(initial.canvasWidth > 200 && initial.canvasHeight > 200, 'the renderer has a real-sized canvas');
  assert.equal(initial.webgl2, true, 'Three.js created a WebGL2 context');
  assert.equal(initial.horizontalOverflow, false, 'desktop layout has no horizontal overflow');

  await evaluate(`(() => {
    const shape = document.querySelector('#shape-select');
    shape.value = 'knot';
    shape.dispatchEvent(new Event('change', { bubbles: true }));
    const twist = document.querySelector('#twist-control');
    twist.value = '0.67';
    twist.dispatchEvent(new Event('input', { bubbles: true }));
    const lighting = document.querySelector('#lighting-control');
    lighting.value = '1.25';
    lighting.dispatchEvent(new Event('input', { bubbles: true }));
    const finish = document.querySelector('#finish-select');
    finish.value = 'matte';
    finish.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await waitFor(async () => evaluate("document.querySelector('#shape-name').textContent === 'Knot' && document.querySelector('#twist-readout').textContent.includes('0.67') && document.querySelector('#lighting-readout').textContent.includes('1.25')"), 'live shape and lighting controls');
  assert.equal(await evaluate("document.querySelector('#finish-select').value"), 'matte');

  await evaluate("document.querySelector('#motion-toggle').click(); document.querySelector('#scene canvas').focus();");
  await delay(120);
  const screenshotBeforeKeyboard = await capturePage();
  const arrowHandled = await evaluate(`(() => {
    const canvas = document.querySelector('#scene canvas');
    const event = new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true });
    canvas.dispatchEvent(event);
    return event.defaultPrevented;
  })()`);
  await delay(120);
  assert.equal(arrowHandled, true, 'arrow-key orbit prevents page navigation while the viewport is focused');
  const screenshotAfterOrbit = await capturePage();
  assert.notDeepEqual(screenshotAfterOrbit, screenshotBeforeKeyboard, 'arrow-key orbit changes the rendered view');

  const zoomInHandled = await evaluate(`(() => {
    const event = new KeyboardEvent('keydown', { key: '+', bubbles: true, cancelable: true });
    document.querySelector('#scene canvas').dispatchEvent(event);
    return event.defaultPrevented;
  })()`);
  await delay(120);
  assert.equal(zoomInHandled, true, 'plus-key zoom is handled in the focused viewport');
  const screenshotAfterZoomIn = await capturePage();
  assert.notDeepEqual(screenshotAfterZoomIn, screenshotAfterOrbit, 'plus-key zoom changes the rendered view');

  const zoomOutHandled = await evaluate(`(() => {
    const event = new KeyboardEvent('keydown', { key: '-', bubbles: true, cancelable: true });
    document.querySelector('#scene canvas').dispatchEvent(event);
    return event.defaultPrevented;
  })()`);
  await delay(120);
  assert.equal(zoomOutHandled, true, 'minus-key zoom is handled in the focused viewport');
  const screenshotAfterZoomOut = await capturePage();
  assert.notDeepEqual(screenshotAfterZoomOut, screenshotAfterZoomIn, 'minus-key zoom changes the rendered view');

  const seedBefore = await evaluate("document.querySelector('#seed-readout').textContent");
  await evaluate("document.querySelector('#randomize').click()");
  await waitFor(async () => (await evaluate("document.querySelector('#seed-readout').textContent")) !== seedBefore, 'seeded randomize');
  await evaluate("document.querySelector('#share').click()");
  const sharedUrl = await evaluate("document.querySelector('#share-link').value");
  const shared = new URL(sharedUrl);
  assert.equal(shared.searchParams.get('shape'), await evaluate("document.querySelector('#shape-select').value"));
  assert.equal(shared.searchParams.get('finish'), await evaluate("document.querySelector('#finish-select').value"));
  assert.equal(shared.searchParams.get('lighting'), '1.25');
  assert.ok(shared.searchParams.get('seed'), 'share URL contains the deterministic seed');

  await evaluate("document.querySelector('#export-png').click()");
  const png = await waitForDownload('.png');
  assert.deepEqual([...png.bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'PNG export has a valid PNG signature');
  await evaluate("document.querySelector('#export-glb').click()");
  const glb = await waitForDownload('.glb');
  assert.equal(glb.bytes.toString('ascii', 0, 4), 'glTF', 'GLB export has the glTF binary header');
  assert.equal(glb.bytes.readUInt32LE(4), 2, 'GLB is version 2');

  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await waitFor(async () => evaluate("document.querySelector('#scene').getBoundingClientRect().width > 300"), 'mobile scene layout');
  const mobile = await evaluate(`({
    viewport: window.innerWidth,
    pageWidth: document.documentElement.scrollWidth,
    sceneWidth: Math.round(document.querySelector('#scene').getBoundingClientRect().width),
    sceneHeight: Math.round(document.querySelector('#scene').getBoundingClientRect().height),
    controlsVisible: document.querySelector('#shape-select').getBoundingClientRect().width > 0,
  })`);
  assert.ok(mobile.pageWidth <= mobile.viewport + 1, 'mobile layout has no horizontal overflow');
  assert.ok(mobile.sceneHeight >= 280, 'mobile scene remains usable');
  assert.equal(mobile.controlsVisible, true, 'mobile controls remain visible');

  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  const screenshot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(screenshotPath, Buffer.from(screenshot.data, 'base64'));
  assert.deepEqual(browserErrors, [], `browser runtime errors: ${browserErrors.join('; ')}`);
  console.log(JSON.stringify({ result: 'PASS', initial, mobile, exports: { png: png.name, pngBytes: png.bytes.length, glb: glb.name, glbBytes: glb.bytes.length }, screenshot: screenshotPath, browserErrors: browserErrors.length }, null, 2));
} finally {
  if (socket && socket.readyState === WebSocket.OPEN) socket.close();
  for (const child of [chrome, vite]) {
    if (child && child.exitCode === null) child.kill('SIGTERM');
  }
  await delay(250);
  await rm(browserDir, { recursive: true, force: true });
}
