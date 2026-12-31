import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import './style.css';
import { CHARACTER_CONFIGS } from './scene/config.js';
import { buildOfficeRoom } from './scene/officeRoom.js';
import { buildFurniture } from './scene/furniture.js';
import { ChibiCharacter } from './scene/character.js';

const container = document.getElementById('canvas-container');

function showErrorBanner(title, detail) {
  let banner = document.getElementById('runtime-error-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'runtime-error-banner';
    banner.className = 'error-banner';
    document.getElementById('app').appendChild(banner);
  }
  banner.innerHTML = `
    <strong>${title}</strong>
    <p>${detail}</p>
  `;
}

function createSafeWebGLRenderer() {
  const attempts = [
    () =>
      new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'default',
      }),
    () =>
      new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        failIfMajorPerformanceCaveat: false,
      }),
    () => {
      const canvas = document.createElement('canvas');
      const ctx =
        canvas.getContext('webgl2', { antialias: false }) ||
        canvas.getContext('webgl', { antialias: false }) ||
        canvas.getContext('experimental-webgl');
      if (!ctx) {
        throw new Error(
          'Pelayar tidak menyokong atau menyekat WebGL (Hardware Acceleration / Brave Shields mungkin mematikan WebGL).'
        );
      }
      return new THREE.WebGLRenderer({ canvas, context: ctx, antialias: false });
    },
  ];

  let lastError = null;
  for (let i = 0; i < attempts.length; i++) {
    try {
      const r = attempts[i]();
      return { renderer: r, isFallback: i > 0 };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('Gagal memulakan WebGLRenderer.');
}

// 1. Scene dengan warna latar belakang lembut secara langsung (lebih stabil dari alpha:true)
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdce7f3);

// 2. Kamera Isometrik Sejati (OrthographicCamera)
const DEFAULT_CAM_POS = new THREE.Vector3(15, 12.6, 15);
const DEFAULT_TARGET = new THREE.Vector3(-0.35, 0.75, -0.25);

function getViewportSize() {
  const w = container.clientWidth || window.innerWidth;
  const h = container.clientHeight || window.innerHeight;
  return { w, h: Math.max(h, 1) };
}

function getFrustumSize(currentAspect) {
  return currentAspect < 1.25 ? 16.4 : 14.2;
}

const { w: initW, h: initH } = getViewportSize();
const aspect = initW / initH;
const initialFrustum = getFrustumSize(aspect);
const camera = new THREE.OrthographicCamera(
  (-initialFrustum * aspect) / 2,
  (initialFrustum * aspect) / 2,
  initialFrustum / 2,
  -initialFrustum / 2,
  0.1,
  100
);
camera.position.copy(DEFAULT_CAM_POS);
camera.lookAt(DEFAULT_TARGET);

// 3. WebGL Renderer dengan fallback automatik
let renderer;
let isFallbackRenderer = false;
try {
  const created = createSafeWebGLRenderer();
  renderer = created.renderer;
  isFallbackRenderer = created.isFallback;
} catch (err) {
  console.error('WebGL initialization failed:', err);
  showErrorBanner(
    'WebGL tidak dapat dimulakan di pelayar ini',
    `${err.message || err} — Cuba aktifkan "Use graphics acceleration" dalam tetapan pelayar atau matikan sekatan WebGL/Fingerprinting untuk localhost.`
  );
  throw err;
}

renderer.setSize(initW, initH);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isFallbackRenderer ? 1 : 2));
renderer.shadowMap.enabled = !isFallbackRenderer;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

// Pulihkan konteks secara automatik jika GPU/WebGL terputus
renderer.domElement.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  showErrorBanner(
    'Konteks WebGL terputus sementara',
    'GPU atau pelayar menetapkan semula konteks 3D. Sila muat semula halaman (F5) jika paparan tidak kembali.'
  );
});

renderer.domElement.addEventListener('webglcontextrestored', () => {
  const banner = document.getElementById('runtime-error-banner');
  if (banner) banner.remove();
});

// 4. CSS2D Renderer untuk label nama tajam di atas kepala karakter
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(initW, initH);
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.top = '0';
labelRenderer.domElement.style.left = '0';
labelRenderer.domElement.style.pointerEvents = 'none';
container.appendChild(labelRenderer.domElement);

// 5. Kawalan Orbit Ringan (kekalkan sudut isometrik kemas tanpa menembusi dinding/lantai)
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(DEFAULT_TARGET);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minZoom = 0.72;
controls.maxZoom = 1.85;
controls.minPolarAngle = Math.PI / 5.5;
controls.maxPolarAngle = Math.PI / 2.35;
controls.minAzimuthAngle = 0.15;
controls.maxAzimuthAngle = Math.PI / 2 - 0.15;
controls.update();

// 6. Pencahayaan Pejabat Hangat & Seimbang
const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.95);
hemiLight.position.set(0, 12, 0);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
sunLight.position.set(9, 15, 8);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 1024;
sunLight.shadow.mapSize.height = 1024;
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 40;
sunLight.shadow.camera.left = -10;
sunLight.shadow.camera.right = 10;
sunLight.shadow.camera.top = 10;
sunLight.shadow.camera.bottom = -10;
sunLight.shadow.bias = -0.0006;
scene.add(sunLight);

// Cahaya pengisi lembut dari tingkap
const windowFillLight = new THREE.PointLight(0xbae6fd, 0.55, 11);
windowFillLight.position.set(-2.2, 2.5, -3.2);
scene.add(windowFillLight);

// Cahaya hangat berhampiran lampu lantai sofa
const loungeLight = new THREE.PointLight(0xfde68a, 0.65, 8);
loungeLight.position.set(-4.6, 2.1, 3.8);
scene.add(loungeLight);

// 7. Bina Bilik Pejabat & Perabot
const officeRoom = buildOfficeRoom();
scene.add(officeRoom.group);

const furniture = buildFurniture();
scene.add(furniture.group);

// 8. Bina 3 Karakter Chibi & Sambung ke Panel UI
const controlsContainer = document.getElementById('character-controls');
const buttonsById = new Map();
const characters = [];

function syncDeskAndUI(character) {
  // Monitor hanya aktif menyala apabila karakter sedang duduk di meja ('work')
  furniture.setDeskActive(character.id, character.activity === 'work');

  const btn = buttonsById.get(character.id);
  if (btn) {
    btn.dataset.mode = character.targetMode;
    const textSpan = btn.querySelector('.btn-label');
    if (textSpan) {
      textSpan.textContent = character.targetMode === 'work' ? 'Kerja' : 'Rehat';
    }
  }
}

CHARACTER_CONFIGS.forEach((cfg) => {
  const character = new ChibiCharacter(cfg, syncDeskAndUI);
  scene.add(character.group);
  characters.push(character);

  // Bina baris kawalan UI untuk setiap karakter
  const row = document.createElement('div');
  row.className = 'character-row';
  row.innerHTML = `
    <div class="char-meta">
      <span class="char-avatar" style="background:${cfg.accentColor}"></span>
      <div>
        <div class="char-name">${cfg.name}</div>
        <div class="char-role">${cfg.role}</div>
      </div>
    </div>
    <button class="toggle-btn" type="button" data-mode="${cfg.initialState}" aria-label="Tukar status ${cfg.name}">
      <span class="status-indicator"></span>
      <span class="btn-label">${cfg.initialState === 'work' ? 'Kerja' : 'Rehat'}</span>
    </button>
  `;

  const toggleBtn = row.querySelector('.toggle-btn');
  toggleBtn.addEventListener('click', () => {
    const nextMode = character.targetMode === 'work' ? 'rest' : 'work';
    character.setMode(nextMode);
    syncDeskAndUI(character);
  });

  buttonsById.set(cfg.id, toggleBtn);
  controlsContainer.appendChild(row);
  syncDeskAndUI(character);
});

// Butang pantas Semua Kerja / Semua Rehat
document.getElementById('btn-all-work').addEventListener('click', () => {
  characters.forEach((ch) => {
    ch.setMode('work');
    syncDeskAndUI(ch);
  });
});

document.getElementById('btn-all-rest').addEventListener('click', () => {
  characters.forEach((ch) => {
    ch.setMode('rest');
    syncDeskAndUI(ch);
  });
});

// Butang set semula sudut kamera isometrik
document.getElementById('btn-reset-camera').addEventListener('click', () => {
  camera.position.copy(DEFAULT_CAM_POS);
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  controls.target.copy(DEFAULT_TARGET);
  controls.update();
});

// 9. Responsif saiz tetingkap
function handleResize() {
  const { w, h } = getViewportSize();
  const currentAspect = w / h;
  const frustum = getFrustumSize(currentAspect);

  camera.left = (-frustum * currentAspect) / 2;
  camera.right = (frustum * currentAspect) / 2;
  camera.top = frustum / 2;
  camera.bottom = -frustum / 2;
  camera.updateProjectionMatrix();

  renderer.setSize(w, h);
  labelRenderer.setSize(w, h);
}
window.addEventListener('resize', handleResize);
const resizeObserver = new ResizeObserver(handleResize);
resizeObserver.observe(container);

// 10. Gelung Animasi Utama
const clock = new THREE.Clock();
let rafId = 0;

function animate() {
  rafId = requestAnimationFrame(animate);
  const delta = clock.getDelta();
  const elapsed = clock.getElapsedTime();

  officeRoom.update(elapsed);
  characters.forEach((ch) => ch.update(delta, elapsed));

  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

animate();

// Bersihkan konteks WebGL bila Vite HMR reload supaya tidak berlaku skrin putih
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', handleResize);
    resizeObserver.disconnect();
    controls.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    labelRenderer.domElement.remove();
  });
}
