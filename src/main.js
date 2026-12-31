import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import './style.css';
import { CHARACTER_CONFIGS, ROOM_VIEWS } from './scene/config.js';
import { buildOfficeRoom } from './scene/officeRoom.js';
import { buildFurniture } from './scene/furniture.js';
import { ChibiCharacter, ActivitySpotCoordinator } from './scene/character.js';
import { StaffSidebar } from './ui/staffSidebar.js';
import { generateStaffReply } from './services/aiService.js';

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

// 2. Kamera Isometrik Sejati (OrthographicCamera) untuk Ibu Pejabat 5-Bilik (20x15)
const ISO_OFFSET = new THREE.Vector3(21, 18.2, 21);
const DEFAULT_TARGET = new THREE.Vector3(0, 0.7, 0.1);
const DEFAULT_CAM_POS = DEFAULT_TARGET.clone().add(ISO_OFFSET);

function getViewportSize() {
  const w = container.clientWidth || window.innerWidth;
  const h = container.clientHeight || window.innerHeight;
  return { w, h: Math.max(h, 1) };
}

function getFrustumSize(currentAspect) {
  // Pastikan kesemua 5 bilik + lounge tengah muat dengan kemas pada desktop & telefon iOS
  const minHorizontalSpan = currentAspect < 0.85 ? 26.5 : 23.8;
  const baseFrustum = currentAspect < 1.25 ? 24.5 : 20.8;
  return Math.max(baseFrustum, minHorizontalSpan / Math.max(currentAspect, 0.38));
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
  140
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
controls.enablePan = true;
controls.screenSpacePanning = false;
controls.minZoom = 0.65;
controls.maxZoom = 2.6;
controls.minPolarAngle = Math.PI / 5.5;
controls.maxPolarAngle = Math.PI / 2.35;
controls.minAzimuthAngle = 0.12;
controls.maxAzimuthAngle = Math.PI / 2 - 0.12;
controls.update();

// 6. Pencahayaan Ibu Pejabat Cerah, Minimalis & Seimbang
const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xdbe4ef, 1.02);
hemiLight.position.set(0, 18, 0);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffaf0, 1.32);
sunLight.position.set(13, 22, 12);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 60;
sunLight.shadow.camera.left = -16;
sunLight.shadow.camera.right = 16;
sunLight.shadow.camera.top = 14;
sunLight.shadow.camera.bottom = -14;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// Cahaya pengisi hangat lembut di zon belajar minimalis (Bilik 3 — Krim & Sage)
const studyFillLight = new THREE.PointLight(0xfff3de, 0.58, 11);
studyFillLight.position.set(7.2, 2.8, -5.2);
scene.add(studyFillLight);

// Cahaya studio cerah di Bilik 4 (Ring Light / Softbox)
const studioFillLight = new THREE.PointLight(0xe0f2fe, 0.6, 10);
studioFillLight.position.set(-6.8, 2.6, 5.2);
scene.add(studioFillLight);

// Cahaya hangat berhampiran Lounge Tengah
const loungeLight = new THREE.PointLight(0xfde68a, 0.55, 10);
loungeLight.position.set(-2.4, 2.3, 3.6);
scene.add(loungeLight);

// 7. Bina Bilik Pejabat & Perabot
const officeRoom = buildOfficeRoom();
scene.add(officeRoom.group);

const furniture = buildFurniture();
scene.add(furniture.group);

// 8. Bina 5 Karakter Chibi, Panel Status, Bar Bilik & Panel Sisi Tugas (Fasa 5)
const MIN_DESK_WORK_MS = 450;
const controlsContainer = document.getElementById('character-controls');
const buttonsById = new Map();
const rowsById = new Map();
const characters = [];
const charactersById = new Map();
const activeTasks = new Map();
const activityCoordinator = new ActivitySpotCoordinator();
let selectedCharacter = null;
let hoveredCharacter = null;

function formatCurrentTime() {
  return new Date().toLocaleTimeString('ms-MY', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

const staffSidebar = new StaffSidebar({
  onSubmitTask: (character, prompt, options) => {
    startAiTask(character, prompt, options);
  },
  onClose: () => {
    clearCharacterSelection();
  },
});

function updateSelectionHighlights(targetChar) {
  characters.forEach((ch) => {
    const isMatch = Boolean(targetChar && ch.id === targetChar.id);
    ch.setSelected(isMatch);
    const row = rowsById.get(ch.id);
    if (row) {
      row.classList.toggle('is-selected', isMatch);
    }
  });
}

function selectCharacter(character) {
  if (!character) return;
  selectedCharacter = character;
  updateSelectionHighlights(character);
  staffSidebar.open(character);
}

function clearCharacterSelection() {
  selectedCharacter = null;
  updateSelectionHighlights(null);
}

function clearTaskDelayTimer(task) {
  if (task && task.finishTimer) {
    window.clearTimeout(task.finishTimer);
    task.finishTimer = null;
  }
}

function completeAiTask(character, task, result) {
  if (activeTasks.get(character.id) !== task) return;
  clearTaskDelayTimer(task);
  activeTasks.delete(character.id);

  const actionsExecuted = Array.isArray(result.actionsExecuted)
    ? result.actionsExecuted
    : [];
  const hasSuccessfulAction = actionsExecuted.some((act) => act?.ok);

  character.setTaskBadge(null);
  character.showBubble(
    hasSuccessfulAction
      ? 'Tindakan Workspace siap! Balik ke sofa dulu.'
      : 'Tugas siap! Balik ke sofa dulu.',
    3200
  );

  staffSidebar.setTaskState(character.id, null);
  staffSidebar.addReply(character.id, {
    prompt: task.prompt,
    reply: result.text,
    model: result.modelUsed || result.model,
    modelUsed: result.modelUsed || result.model,
    modelTierUsed: result.modelTierUsed || task.modelTier,
    modelTierRequested: task.modelTier,
    fallbackUsed: Boolean(result.fallbackUsed),
    actionsExecuted,
    devWorkspaceNotice: result.devWorkspaceNotice || '',
    time: formatCurrentTime(),
  });

  // Selepas jawapan AI diterima, karakter jalan balik ke sofa (Rehat)
  character.setMode('rest');
  syncDeskAndUI(character);
}

function failAiTask(character, task, error) {
  if (activeTasks.get(character.id) !== task) return;
  clearTaskDelayTimer(task);
  activeTasks.delete(character.id);

  const errorMessage =
    error?.message ||
    'Gagal mendapatkan jawapan daripada Gemini AI. Sila cuba lagi.';

  character.setTaskBadge(null);
  character.showBubble('Maaf, berlaku ralat AI.', 3200);

  staffSidebar.setTaskState(character.id, null);
  staffSidebar.addReply(character.id, {
    prompt: task.prompt,
    reply: errorMessage,
    time: formatCurrentTime(),
    isError: true,
  });
  staffSidebar.restoreDraftIfEmpty(character.id, task.prompt);

  if (staffSidebar.getSelectedId() === character.id) {
    staffSidebar.showFormError(errorMessage);
  }

  // Pulangkan karakter ke sofa supaya tidak tersangkut dalam mod Kerja
  character.setMode('rest');
  syncDeskAndUI(character);
}

function settleTaskIfReady(character, task) {
  if (activeTasks.get(character.id) !== task) return;
  if (task.phase !== 'working') return;
  if (!task.settledResult && !task.settledError) return;

  const elapsedAtDesk = performance.now() - task.workStartedAt;
  const remaining = Math.max(0, MIN_DESK_WORK_MS - elapsedAtDesk);

  const finalize = () => {
    if (activeTasks.get(character.id) !== task) return;
    if (task.settledError) {
      failAiTask(character, task, task.settledError);
    } else if (task.settledResult) {
      completeAiTask(character, task, task.settledResult);
    }
  };

  if (remaining > 0) {
    clearTaskDelayTimer(task);
    task.finishTimer = window.setTimeout(finalize, remaining);
  } else {
    finalize();
  }
}

function beginDeskWorkPhase(character, task) {
  task.phase = 'working';
  task.workStartedAt = performance.now();
  task.lastReportedSec = 0;
  character.setTaskBadge('Kerja AI...');
  staffSidebar.setTaskState(character.id, {
    busy: true,
    phase: 'working',
    elapsedSeconds: 0,
  });

  // Jika panggilan AI sudah selesai semasa karakter berjalan ke meja, selesaikan dengan kemas
  settleTaskIfReady(character, task);
}

function startAiTask(character, prompt, options = {}) {
  if (activeTasks.has(character.id)) return;

  const staffDefaultTier = character.config.defaultModelTier || 'flash';
  const requestedTier =
    options?.modelTier === 'pro' ||
    options?.modelTier === 'flash' ||
    options?.modelTier === 'lite'
      ? options.modelTier
      : staffDefaultTier;
  const temperature =
    typeof options?.temperature === 'number'
      ? options.temperature
      : character.config.temperature;

  const abortController = new AbortController();
  const task = {
    prompt,
    modelTier: requestedTier,
    temperature,
    phase: 'walking_to_desk',
    workStartedAt: 0,
    lastReportedSec: -1,
    abortController,
    settledResult: null,
    settledError: null,
    finishTimer: null,
  };
  activeTasks.set(character.id, task);

  character.setTaskBadge('Ke Meja...');
  character.showBubble('Baik! Saya ke meja sekarang.', 2200);
  staffSidebar.setTaskState(character.id, {
    busy: true,
    phase: 'walking_to_desk',
    elapsedSeconds: 0,
  });

  if (character.activity === 'work') {
    beginDeskWorkPhase(character, task);
    syncDeskAndUI(character);
  } else {
    character.setMode('work');
    syncDeskAndUI(character);
  }

  // Jalankan panggilan Gemini API berserta profil model, temperature & konteks bilik staf
  generateStaffReply({
    prompt,
    systemPrompt: character.config.systemPrompt,
    roomKey: character.config.roomKey,
    staffName: character.config.name,
    modelTier: requestedTier,
    temperature,
    signal: abortController.signal,
  })
    .then((result) => {
      if (activeTasks.get(character.id) !== task) return;
      task.settledResult = result;
      if (task.phase === 'working') {
        settleTaskIfReady(character, task);
      }
    })
    .catch((error) => {
      if (activeTasks.get(character.id) !== task) return;
      if (error?.code === 'ABORTED') return;
      task.settledError = error;
      if (task.phase === 'working') {
        settleTaskIfReady(character, task);
      } else {
        // Jika gagal awal (contohnya ralat rangkaian/kunci API), hentikan terus tanpa menunggu sampai meja
        failAiTask(character, task, error);
      }
    });
}

function cancelAiTask(character) {
  const task = activeTasks.get(character.id);
  if (!task) return;

  clearTaskDelayTimer(task);
  task.abortController.abort();
  activeTasks.delete(character.id);

  character.setTaskBadge(null);
  staffSidebar.setTaskState(character.id, null);
  staffSidebar.addReply(character.id, {
    prompt: task.prompt,
    reply: 'Tugasan AI dibatalkan kerana status staf ditukar kepada Rehat.',
    time: formatCurrentTime(),
    cancelled: true,
  });
}

function syncDeskAndUI(character) {
  const activeTask = activeTasks.get(character.id);
  const isAtDesk = character.activity === 'work';
  const isProcessingAi = Boolean(
    activeTask && activeTask.phase === 'working' && isAtDesk
  );

  // Monitor hanya aktif menyala apabila karakter sedang duduk di meja ('work')
  // dan berkelip lembut apabila AI sedang aktif memproses tugas
  furniture.setDeskActive(character.id, isAtDesk);
  furniture.setDeskProcessing(character.id, isProcessingAi);
  character.setAiProcessing(isProcessingAi);

  // Apabila karakter sampai di meja untuk tugas aktif, kekal mod Kerja sepanjang menunggu jawapan API
  if (
    activeTask &&
    activeTask.phase === 'walking_to_desk' &&
    character.activity === 'work'
  ) {
    beginDeskWorkPhase(character, activeTask);
    furniture.setDeskProcessing(character.id, true);
    character.setAiProcessing(true);
  }

  const btn = buttonsById.get(character.id);
  if (btn) {
    btn.dataset.mode = character.targetMode;
    const textSpan = btn.querySelector('.btn-label');
    if (textSpan) {
      textSpan.textContent = character.targetMode === 'work' ? 'Kerja' : 'Rehat';
    }
  }

  staffSidebar.syncCharacter(character);
}

CHARACTER_CONFIGS.forEach((cfg) => {
  const character = new ChibiCharacter(
    cfg,
    syncDeskAndUI,
    selectCharacter,
    activityCoordinator
  );
  scene.add(character.group);
  characters.push(character);
  charactersById.set(cfg.id, character);

  // Bina baris kawalan UI untuk setiap karakter
  const row = document.createElement('div');
  row.className = 'character-row';
  row.innerHTML = `
    <button class="char-meta" type="button" title="Buka panel tugas ${cfg.name}">
      <span class="char-avatar" style="background:${cfg.accentColor}"></span>
      <div>
        <div class="char-name">${cfg.name}</div>
        <div class="char-role">${cfg.role}</div>
      </div>
    </button>
    <button class="toggle-btn" type="button" data-mode="${cfg.initialState}" aria-label="Tukar status ${cfg.name}">
      <span class="status-indicator"></span>
      <span class="btn-label">${cfg.initialState === 'work' ? 'Kerja' : 'Rehat'}</span>
    </button>
  `;

  const metaBtn = row.querySelector('.char-meta');
  metaBtn.addEventListener('click', () => {
    selectCharacter(character);
  });

  const toggleBtn = row.querySelector('.toggle-btn');
  toggleBtn.addEventListener('click', () => {
    const nextMode = character.targetMode === 'work' ? 'rest' : 'work';
    if (nextMode === 'rest') {
      cancelAiTask(character);
    }
    character.setMode(nextMode);
    syncDeskAndUI(character);
  });

  buttonsById.set(cfg.id, toggleBtn);
  rowsById.set(cfg.id, row);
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
    cancelAiTask(ch);
    ch.setMode('rest');
    syncDeskAndUI(ch);
  });
});

// Butang set semula sudut kamera isometrik & Sistem Fokus Kamera Bilik Lancar (Fasa 5)
const roomNavBarEl = document.getElementById('room-nav-bar');
const roomButtonsById = new Map();
let activeRoomViewId = 'all';

const cameraTransition = {
  active: false,
  target: DEFAULT_TARGET.clone(),
  position: DEFAULT_CAM_POS.clone(),
  zoom: 1.0,
};

function updateRoomNavActiveState(roomId) {
  activeRoomViewId = roomId;
  for (const [id, btn] of roomButtonsById.entries()) {
    const isCurrent = id === roomId;
    btn.classList.toggle('is-active', isCurrent);
    btn.setAttribute('aria-pressed', String(isCurrent));
  }
}

function focusRoomView(roomId) {
  const view = ROOM_VIEWS.find((v) => v.id === roomId) || ROOM_VIEWS[0];
  if (!view) return;

  const isCompactViewport = window.innerWidth <= 640;
  const targetVec = new THREE.Vector3(view.target.x, view.target.y, view.target.z);

  // Kekalkan sudut orientasi isometrik semasa (atau set semula jika 'Semua Bilik')
  const offset =
    view.id === 'all'
      ? ISO_OFFSET.clone()
      : camera.position.clone().sub(controls.target).normalize().multiplyScalar(ISO_OFFSET.length());

  cameraTransition.target.copy(targetVec);
  cameraTransition.position.copy(targetVec).add(offset);
  cameraTransition.zoom = isCompactViewport ? view.mobileZoom : view.zoom;
  cameraTransition.active = true;

  updateRoomNavActiveState(view.id);
}

if (roomNavBarEl) {
  ROOM_VIEWS.forEach((view) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'room-nav-btn';
    btn.dataset.roomId = view.id;
    btn.title = `Fokus kamera ke ${view.label}`;
    btn.innerHTML = `
      <span class="room-nav-dot" style="background:${view.accentColor}"></span>
      <span class="room-nav-label">${view.shortLabel}</span>
    `;
    btn.addEventListener('click', () => {
      focusRoomView(view.id);
    });
    roomNavBarEl.appendChild(btn);
    roomButtonsById.set(view.id, btn);
  });
  updateRoomNavActiveState('all');
}

// Hentikan animasi kamera automatik apabila pengguna menggerakkan/zum kamera secara manual
controls.addEventListener('start', () => {
  cameraTransition.active = false;
});

document.getElementById('btn-reset-camera').addEventListener('click', () => {
  focusRoomView('all');
});

// Butang minimumkan / kembangkan panel status pada skrin telefon
const controlPanelEl = document.getElementById('control-panel');
const togglePanelBtn = document.getElementById('btn-toggle-panel');
if (controlPanelEl && togglePanelBtn) {
  togglePanelBtn.addEventListener('click', () => {
    const collapsed = controlPanelEl.classList.toggle('is-collapsed');
    togglePanelBtn.setAttribute('aria-expanded', String(!collapsed));
    togglePanelBtn.textContent = collapsed ? '▴' : '▾';
    togglePanelBtn.title = collapsed
      ? 'Kembangkan panel status'
      : 'Minimumkan panel status';
  });
}

// 8b. Raycaster untuk klik & hover karakter 3D (mesra karakter yang sedang berjalan)
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const characterGroups = characters.map((ch) => ch.group);
let pointerDownPos = null;
let pointerDownChar = null;

function pickCharacterAtClientPoint(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointerNdc, camera);
  const hits = raycaster.intersectObjects(characterGroups, true);

  for (const hit of hits) {
    let obj = hit.object;
    while (obj) {
      if (obj.userData && obj.userData.characterId) {
        return charactersById.get(obj.userData.characterId) || null;
      }
      obj = obj.parent;
    }
  }
  return null;
}

function handlePointerDown(event) {
  if (!event.isPrimary) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  pointerDownPos = {
    x: event.clientX,
    y: event.clientY,
    pointerType: event.pointerType,
  };
  // Simpan karakter pada pointerdown supaya klik ke atas karakter berjalan tetap tepat
  pointerDownChar = pickCharacterAtClientPoint(event.clientX, event.clientY);
}

function handlePointerMove(event) {
  if (event.pointerType === 'touch') return;
  const hitChar = pickCharacterAtClientPoint(event.clientX, event.clientY);
  if (hoveredCharacter !== hitChar) {
    if (hoveredCharacter) hoveredCharacter.setHovered(false);
    hoveredCharacter = hitChar;
    if (hoveredCharacter) hoveredCharacter.setHovered(true);
  }
  renderer.domElement.style.cursor = hitChar ? 'pointer' : 'grab';
}

function handlePointerLeave() {
  if (hoveredCharacter) {
    hoveredCharacter.setHovered(false);
    hoveredCharacter = null;
  }
  renderer.domElement.style.cursor = 'default';
}

function handlePointerUp(event) {
  if (!event.isPrimary || !pointerDownPos) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  const dist = Math.hypot(
    event.clientX - pointerDownPos.x,
    event.clientY - pointerDownPos.y
  );
  const maxTapDist =
    pointerDownPos.pointerType === 'touch' || event.pointerType === 'touch'
      ? 14
      : 8;
  const downChar = pointerDownChar;
  pointerDownPos = null;
  pointerDownChar = null;

  // Bezakan klik/sentuhan sebenar daripada seretan OrbitControls
  if (dist > maxTapDist) return;

  const hitChar =
    pickCharacterAtClientPoint(event.clientX, event.clientY) || downChar;
  if (hitChar) {
    selectCharacter(hitChar);
  }
}

function handleKeyDown(event) {
  if (event.key === 'Escape' && staffSidebar.isOpen()) {
    staffSidebar.close();
  }
}

renderer.domElement.addEventListener('pointerdown', handlePointerDown);
renderer.domElement.addEventListener('pointermove', handlePointerMove);
renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
renderer.domElement.addEventListener('pointerup', handlePointerUp);
window.addEventListener('keydown', handleKeyDown);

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
  furniture.update(elapsed);
  characters.forEach((ch) => ch.update(delta, elapsed));

  // Kemas kini paparan masa menunggu jawapan Gemini AI bagi staf yang sedang di meja
  if (activeTasks.size > 0) {
    const now = performance.now();
    for (const [charId, task] of activeTasks.entries()) {
      if (task.phase !== 'working') continue;
      const elapsedSeconds = Math.floor((now - task.workStartedAt) / 1000);
      if (elapsedSeconds !== task.lastReportedSec) {
        task.lastReportedSec = elapsedSeconds;
        staffSidebar.setTaskState(charId, {
          busy: true,
          phase: 'working',
          elapsedSeconds,
        });
      }
    }
  }

  // Peluncuran kamera isometrik lancar (smooth pan & zoom) untuk Bar Navigasi Bilik
  if (cameraTransition.active) {
    const smoothAlpha = 1 - Math.exp(-Math.min(delta, 0.05) * 7.5);
    controls.target.lerp(cameraTransition.target, smoothAlpha);
    camera.position.lerp(cameraTransition.position, smoothAlpha);
    camera.zoom = THREE.MathUtils.lerp(camera.zoom, cameraTransition.zoom, smoothAlpha);
    camera.updateProjectionMatrix();

    const posDone = camera.position.distanceTo(cameraTransition.position) < 0.03;
    const tgtDone = controls.target.distanceTo(cameraTransition.target) < 0.02;
    const zoomDone = Math.abs(camera.zoom - cameraTransition.zoom) < 0.005;

    if (posDone && tgtDone && zoomDone) {
      controls.target.copy(cameraTransition.target);
      camera.position.copy(cameraTransition.position);
      camera.zoom = cameraTransition.zoom;
      camera.updateProjectionMatrix();
      cameraTransition.active = false;
    }
  }

  // Hadkan target pan agar pejabat sentiasa kekal dalam pandangan
  controls.target.x = THREE.MathUtils.clamp(controls.target.x, -10.5, 10.5);
  controls.target.z = THREE.MathUtils.clamp(controls.target.z, -8.0, 8.0);
  controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.2, 2.2);

  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

animate();

// Bersihkan konteks WebGL bila Vite HMR reload supaya tidak berlaku skrin putih
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    for (const task of activeTasks.values()) {
      clearTaskDelayTimer(task);
      task.abortController.abort();
    }
    activeTasks.clear();
    characters.forEach((ch) => ch.dispose());
    cancelAnimationFrame(rafId);
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('keydown', handleKeyDown);
    renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
    renderer.domElement.removeEventListener('pointermove', handlePointerMove);
    renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.removeEventListener('pointerup', handlePointerUp);
    resizeObserver.disconnect();
    controls.dispose();
    renderer.dispose();
    renderer.domElement.remove();
    labelRenderer.domElement.remove();
  });
}
