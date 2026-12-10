import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { createFormGeometry } from './geometry.js';
import { normalizeStudioState } from './studio-state.js';

const BACKDROP_COLORS = Object.freeze({
  midnight: '#11191b',
  sand: '#d8cbb8',
  violet: '#20182b',
});

const FINISHES = Object.freeze({
  polished: { metalness: 0.7, roughness: 0.19, clearcoat: 0.95, clearcoatRoughness: 0.12 },
  satin: { metalness: 0.42, roughness: 0.38, clearcoat: 0.48, clearcoatRoughness: 0.26 },
  matte: { metalness: 0.13, roughness: 0.74, clearcoat: 0.05, clearcoatRoughness: 0.8 },
});

export function createStudioScene(container, initialState) {
  let state = normalizeStudioState(initialState);
  let sculptureMesh;
  let disposed = false;
  let animationFrame = 0;
  let lastFrameTime = 0;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-label', 'Kinetiform 3D sculpture viewport');
  renderer.domElement.setAttribute('aria-describedby', 'view-keyboard-help');
  renderer.domElement.setAttribute('role', 'application');
  renderer.domElement.tabIndex = 0;
  renderer.domElement.className = 'scene-canvas';
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACKDROP_COLORS[state.backdrop]);

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(3.7, 2.65, 5.3);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.9, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.minDistance = 3.15;
  controls.maxDistance = 8.5;
  controls.maxPolarAngle = Math.PI * 0.82;
  controls.update();

  function handleViewportKeydown(event) {
    const orbitStep = Math.PI / 36;
    const zoomStep = 0.35;
    const spherical = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));

    switch (event.key) {
      case 'ArrowLeft':
        spherical.theta += orbitStep;
        break;
      case 'ArrowRight':
        spherical.theta -= orbitStep;
        break;
      case 'ArrowUp':
        spherical.phi = Math.max(0.12, spherical.phi - orbitStep);
        break;
      case 'ArrowDown':
        spherical.phi = Math.min(Math.PI * 0.82, spherical.phi + orbitStep);
        break;
      case '+':
      case '=':
        spherical.radius = Math.max(controls.minDistance, spherical.radius - zoomStep);
        break;
      case '-':
      case '_':
        spherical.radius = Math.min(controls.maxDistance, spherical.radius + zoomStep);
        break;
      default:
        return;
    }

    event.preventDefault();
    spherical.makeSafe();
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
    camera.lookAt(controls.target);
    controls.update();
  }
  renderer.domElement.addEventListener('keydown', handleViewportKeydown);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnvironment = new RoomEnvironment();
  const environment = pmremGenerator.fromScene(roomEnvironment, 0.04).texture;
  roomEnvironment.dispose();
  pmremGenerator.dispose();
  scene.environment = environment;

  const hemisphereLight = new THREE.HemisphereLight(0xf4f0df, 0x352b44, 0.9);
  scene.add(hemisphereLight);

  const keyLight = new THREE.DirectionalLight(0xfff5df, 3.1);
  keyLight.position.set(-3.6, 5.2, 4.3);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -4;
  keyLight.shadow.camera.right = 4;
  keyLight.shadow.camera.top = 4;
  keyLight.shadow.camera.bottom = -4;
  keyLight.shadow.bias = -0.00016;
  scene.add(keyLight);

  const fillLight = new THREE.PointLight(0xbca8ff, 1.35, 12);
  fillLight.position.set(3.6, 2.4, 1.8);
  scene.add(fillLight);

  const rimLight = new THREE.PointLight(0x8bffd1, 1.8, 11);
  rimLight.position.set(-3.4, 2.1, -3.1);
  scene.add(rimLight);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 36),
    new THREE.ShadowMaterial({ color: 0x070b0c, opacity: 0.3 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.025;
  floor.receiveShadow = true;
  scene.add(floor);

  const sculpture = new THREE.Group();
  scene.add(sculpture);

  function buildMaterial(finish) {
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      vertexColors: true,
      side: THREE.DoubleSide,
      ...FINISHES[finish],
    });
  }

  function clearSculpture() {
    for (const child of [...sculpture.children]) {
      sculpture.remove(child);
      child.geometry?.dispose();
      if (Array.isArray(child.material)) child.material.forEach((material) => material.dispose());
      else child.material?.dispose();
    }
    sculptureMesh = undefined;
  }

  function rebuildSculpture() {
    clearSculpture();
    const geometry = createFormGeometry(state);
    const size = geometry.boundingBox.getSize(new THREE.Vector3());
    const maxDimension = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 2.25 / maxDimension;
    sculptureMesh = new THREE.Mesh(geometry, buildMaterial(state.finish));
    sculptureMesh.scale.setScalar(scale);
    sculptureMesh.position.y = -geometry.boundingBox.min.y * scale + 0.025;
    sculptureMesh.castShadow = true;
    sculptureMesh.receiveShadow = true;
    sculpture.add(sculptureMesh);
  }

  function applyLighting() {
    hemisphereLight.intensity = 0.9 * state.lighting;
    keyLight.intensity = 3.1 * state.lighting;
    fillLight.intensity = 1.35 * state.lighting;
    rimLight.intensity = 1.8 * state.lighting;
  }

  rebuildSculpture();
  applyLighting();

  function resize() {
    if (disposed) return;
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  function render(now = 0) {
    if (disposed) return;
    const elapsed = lastFrameTime ? Math.min((now - lastFrameTime) / 1000, 0.05) : 0;
    lastFrameTime = now;
    if (state.motion) sculpture.rotation.y += elapsed * 0.13;
    controls.update();
    renderer.render(scene, camera);
    animationFrame = window.requestAnimationFrame(render);
  }
  animationFrame = window.requestAnimationFrame(render);

  return {
    update(nextInput) {
      const next = normalizeStudioState(nextInput);
      const geometryChanged = next.shape !== state.shape
        || next.petals !== state.petals
        || next.twist !== state.twist
        || next.color !== state.color
        || next.seed !== state.seed;
      const finishChanged = next.finish !== state.finish;
      state = next;

      if (geometryChanged) rebuildSculpture();
      else if (finishChanged && sculptureMesh) sculptureMesh.material = buildMaterial(state.finish);

      scene.background.set(BACKDROP_COLORS[state.backdrop]);
      applyLighting();
    },

    async exportPng() {
      renderer.render(scene, camera);
      return new Promise((resolve, reject) => {
        renderer.domElement.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error('The browser could not capture the current render.'));
        }, 'image/png');
      });
    },

    async exportGlb() {
      const exportScene = new THREE.Scene();
      exportScene.add(sculpture.clone(true));
      return new GLTFExporter().parseAsync(exportScene, { binary: true, onlyVisible: true });
    },

    dispose() {
      disposed = true;
      window.cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('keydown', handleViewportKeydown);
      controls.dispose();
      clearSculpture();
      floor.geometry.dispose();
      floor.material.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
