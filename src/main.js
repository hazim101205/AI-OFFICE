import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import './style.css';
import {
  CHARACTER_CONFIGS,
  ROOM_VIEWS,
  MEETING_ROOM_CONFIG,
} from './scene/config.js';
import { buildOfficeRoom } from './scene/officeRoom.js';
import { buildFurniture } from './scene/furniture.js';
import { ChibiCharacter, ActivitySpotCoordinator } from './scene/character.js';
import { buildCollaborationFx } from './scene/collaborationFx.js';
import { CommandHub } from './ui/commandHub.js';
import { escapeHtml } from './ui/markdownRenderer.js';
import {
  generateStaffReply,
  fetchWorkspaceBriefing,
  fetchSystemHealth,
  isApiKeyConfigured,
} from './services/aiService.js';
import { officeStore } from './services/officeStore.js';
import { soundFx } from './services/soundFx.js';
import {
  planTeamApproach,
  runCollaborativeTask,
  runDeepResearch,
  generateBriefingNarrative,
} from './services/collaborationService.js';
import { initBridgeOffice } from './ui/bridgeUI.js';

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
    <strong>${escapeHtml(title)}</strong>
    <p>${escapeHtml(detail)}</p>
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
  for (let i = 0; i < attempts.length; i += 1) {
    try {
      const r = attempts[i]();
      return { renderer: r, isFallback: i > 0 };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error('Gagal memulakan WebGLRenderer.');
}

// 1. Scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdce7f3);

// 2. Kamera Isometrik Sejati (OrthographicCamera)
const ISO_OFFSET = new THREE.Vector3(24, 20.8, 24);
const DEFAULT_TARGET = new THREE.Vector3(0, 0.7, 0.1);
const DEFAULT_CAM_POS = DEFAULT_TARGET.clone().add(ISO_OFFSET);

function getViewportSize() {
  const w = container.clientWidth || window.innerWidth;
  const h = container.clientHeight || window.innerHeight;
  return { w, h: Math.max(h, 1) };
}

function getFrustumSize(currentAspect) {
  const minHorizontalSpan = currentAspect < 0.85 ? 31.5 : 29.0;
  const baseFrustum = currentAspect < 1.25 ? 27.5 : 23.2;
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

// 3. WebGL Renderer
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

// 4. CSS2D Renderer untuk label & gelembung perbualan
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(initW, initH);
labelRenderer.domElement.style.position = 'absolute';
labelRenderer.domElement.style.top = '0';
labelRenderer.domElement.style.left = '0';
labelRenderer.domElement.style.pointerEvents = 'none';
container.appendChild(labelRenderer.domElement);

// 5. Kawalan Orbit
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

// 6. Pencahayaan
const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xdbe4ef, 1.02);
hemiLight.position.set(0, 18, 0);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffaf0, 1.32);
sunLight.position.set(13, 22, 12);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 70;
sunLight.shadow.camera.left = -20;
sunLight.shadow.camera.right = 20;
sunLight.shadow.camera.top = 16;
sunLight.shadow.camera.bottom = -16;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const studyFillLight = new THREE.PointLight(0xfff3de, 0.58, 12);
studyFillLight.position.set(9.8, 2.8, -5.2);
scene.add(studyFillLight);

const studioFillLight = new THREE.PointLight(0xe0f2fe, 0.6, 11);
studioFillLight.position.set(-10.0, 2.6, 5.2);
scene.add(studioFillLight);

const loungeLight = new THREE.PointLight(0xfde68a, 0.55, 11);
loungeLight.position.set(3.8, 2.4, 4.6);
scene.add(loungeLight);

const meetingLight = new THREE.PointLight(0x38bdf8, 0.52, 11);
meetingLight.position.set(MEETING_ROOM_CONFIG.centerX, 2.8, MEETING_ROOM_CONFIG.centerZ);
scene.add(meetingLight);

// 6b. Sistem Suasana Pencahayaan Pejabat 3D (Auto Waktu MY / Siang / Senja / Malam)
const LIGHTING_THEMES = {
  day: {
    label: 'Siang',
    icon: '☀️',
    bg: new THREE.Color(0xdce7f3),
    hemiSky: new THREE.Color(0xf8fafc),
    hemiGround: new THREE.Color(0xdbe4ef),
    hemiIntensity: 1.02,
    sunColor: new THREE.Color(0xfffaf0),
    sunIntensity: 1.32,
    sunPos: new THREE.Vector3(13, 22, 12),
    studyIntensity: 0.58,
    studioIntensity: 0.6,
    loungeIntensity: 0.55,
    meetingIntensity: 0.52,
    exposure: 1.05,
    bodyClass: 'theme-day',
  },
  sunset: {
    label: 'Senja',
    icon: '🌇',
    bg: new THREE.Color(0xd8c2bc),
    hemiSky: new THREE.Color(0xffedd5),
    hemiGround: new THREE.Color(0x9a7b86),
    hemiIntensity: 0.78,
    sunColor: new THREE.Color(0xfdba74),
    sunIntensity: 1.22,
    sunPos: new THREE.Vector3(18, 12, 10),
    studyIntensity: 1.05,
    studioIntensity: 0.85,
    loungeIntensity: 1.15,
    meetingIntensity: 0.95,
    exposure: 0.98,
    bodyClass: 'theme-sunset',
  },
  night: {
    label: 'Malam',
    icon: '🌙',
    bg: new THREE.Color(0x0f172a),
    hemiSky: new THREE.Color(0x475569),
    hemiGround: new THREE.Color(0x1e293b),
    hemiIntensity: 0.52,
    sunColor: new THREE.Color(0x93c5fd),
    sunIntensity: 0.48,
    sunPos: new THREE.Vector3(-10, 18, 14),
    studyIntensity: 1.65,
    studioIntensity: 1.55,
    loungeIntensity: 1.6,
    meetingIntensity: 1.55,
    exposure: 0.92,
    bodyClass: 'theme-night',
  },
};

const LIGHTING_CYCLE = ['auto', 'day', 'sunset', 'night'];
const savedPrefs = officeStore.getPreferences();
let selectedLightingMode = LIGHTING_CYCLE.includes(savedPrefs.lightingTheme)
  ? savedPrefs.lightingTheme
  : 'auto';

function getMalaysiaHour() {
  try {
    const h = Number(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kuala_Lumpur',
        hour: '2-digit',
        hour12: false,
      }).format(new Date())
    );
    return Number.isFinite(h) ? h : new Date().getHours();
  } catch {
    return new Date().getHours();
  }
}

function getEffectiveLightingKey() {
  if (selectedLightingMode !== 'auto') return selectedLightingMode;
  const h = getMalaysiaHour();
  if (h >= 7 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'sunset';
  return 'night';
}

function syncLightingButtonUI() {
  const effectiveKey = getEffectiveLightingKey();
  const preset = LIGHTING_THEMES[effectiveKey] || LIGHTING_THEMES.day;
  const iconEl = document.getElementById('lighting-icon');
  const labelEl = document.getElementById('lighting-label');
  if (iconEl) {
    iconEl.textContent = selectedLightingMode === 'auto' ? '🌗' : preset.icon;
  }
  if (labelEl) {
    labelEl.textContent =
      selectedLightingMode === 'auto' ? `Auto · ${preset.label}` : preset.label;
  }
  document.body.classList.remove('theme-day', 'theme-sunset', 'theme-night');
  document.body.classList.add(preset.bodyClass);
}

function applyLightingInstant() {
  const preset = LIGHTING_THEMES[getEffectiveLightingKey()] || LIGHTING_THEMES.day;
  scene.background.copy(preset.bg);
  hemiLight.color.copy(preset.hemiSky);
  hemiLight.groundColor.copy(preset.hemiGround);
  hemiLight.intensity = preset.hemiIntensity;
  sunLight.color.copy(preset.sunColor);
  sunLight.intensity = preset.sunIntensity;
  sunLight.position.copy(preset.sunPos);
  studyFillLight.intensity = preset.studyIntensity;
  studioFillLight.intensity = preset.studioIntensity;
  loungeLight.intensity = preset.loungeIntensity;
  meetingLight.intensity = preset.meetingIntensity;
  renderer.toneMappingExposure = preset.exposure;
  syncLightingButtonUI();
}

function updateLightingSmooth(dt) {
  const preset = LIGHTING_THEMES[getEffectiveLightingKey()] || LIGHTING_THEMES.day;
  const alpha = Math.min(1, dt * 3.2);
  scene.background.lerp(preset.bg, alpha);
  hemiLight.color.lerp(preset.hemiSky, alpha);
  hemiLight.groundColor.lerp(preset.hemiGround, alpha);
  hemiLight.intensity = THREE.MathUtils.lerp(hemiLight.intensity, preset.hemiIntensity, alpha);
  sunLight.color.lerp(preset.sunColor, alpha);
  sunLight.intensity = THREE.MathUtils.lerp(sunLight.intensity, preset.sunIntensity, alpha);
  sunLight.position.lerp(preset.sunPos, alpha);
  studyFillLight.intensity = THREE.MathUtils.lerp(studyFillLight.intensity, preset.studyIntensity, alpha);
  studioFillLight.intensity = THREE.MathUtils.lerp(studioFillLight.intensity, preset.studioIntensity, alpha);
  loungeLight.intensity = THREE.MathUtils.lerp(loungeLight.intensity, preset.loungeIntensity, alpha);
  meetingLight.intensity = THREE.MathUtils.lerp(meetingLight.intensity, preset.meetingIntensity, alpha);
  renderer.toneMappingExposure = THREE.MathUtils.lerp(
    renderer.toneMappingExposure,
    preset.exposure,
    alpha
  );
}

function cycleLightingMode() {
  const idx = LIGHTING_CYCLE.indexOf(selectedLightingMode);
  selectedLightingMode = LIGHTING_CYCLE[(idx + 1) % LIGHTING_CYCLE.length];
  officeStore.updatePreferences({ lightingTheme: selectedLightingMode });
  syncLightingButtonUI();
  soundFx.playClick();
}

applyLightingInstant();

// 6c. Inisialisasi Kesan Bunyi Pejabat
soundFx.setEnabled(savedPrefs.soundEnabled !== false);
function syncSoundButtonUI() {
  const btn = document.getElementById('btn-toggle-sound');
  const icon = document.getElementById('sound-icon');
  const on = soundFx.isEnabled();
  if (btn) btn.setAttribute('aria-pressed', String(on));
  if (icon) icon.textContent = on ? '🔊' : '🔇';
}
syncSoundButtonUI();

document.getElementById('btn-cycle-lighting')?.addEventListener('click', cycleLightingMode);
document.getElementById('btn-toggle-sound')?.addEventListener('click', () => {
  const next = !soundFx.isEnabled();
  soundFx.setEnabled(next);
  officeStore.updatePreferences({ soundEnabled: next });
  syncSoundButtonUI();
  if (next) soundFx.playClick();
});

// 7. Bina Pejabat, Perabot & Kesan Visual 3D Kolaborasi (Fasa 8)
const officeRoom = buildOfficeRoom();
scene.add(officeRoom.group);

const furniture = buildFurniture();
scene.add(furniture.group);

const collabFx = buildCollaborationFx();
scene.add(collabFx.group);

// 8. Bina 5 Karakter Chibi, Panel Status & Hab Komando AI (Fasa 8)
const controlsContainer = document.getElementById('character-controls');
const buttonsById = new Map();
const rowsById = new Map();
const characters = [];
const charactersById = new Map();
const activityCoordinator = new ActivitySpotCoordinator();
let selectedCharacter = null;
let hoveredCharacter = null;

// Keadaan sesi AI aktif (tunggal / kolaborasi / deep research)
let activeOperation = null;
let commandHub = null;
let bridgeOffice = null;

function updateSelectionHighlights(targetChar) {
  characters.forEach((ch) => {
    const isMatch = Boolean(targetChar && ch.id === targetChar.id);
    ch.setSelected(isMatch);
    const row = rowsById.get(ch.id);
    if (row) row.classList.toggle('is-selected', isMatch);
  });
}

function selectCharacter(character) {
  if (!character) return;
  selectedCharacter = character;
  updateSelectionHighlights(character);
  soundFx.playClick();
  if (commandHub) {
    commandHub.open(character.id);
  }
  bridgeOffice?.inspect(character.id);
}

function clearCharacterSelection() {
  selectedCharacter = null;
  updateSelectionHighlights(null);
}

function syncDeskAndUI(character) {
  const isAtDesk = character.activity === 'work';
  const isProcessingAi = Boolean(
    activeOperation &&
      activeOperation.participantIds.includes(character.id) &&
      (isAtDesk || character.activity === 'collaborate')
  );

  furniture.setDeskActive(character.id, isAtDesk);
  furniture.setDeskProcessing(character.id, isProcessingAi && isAtDesk);
  character.setAiProcessing(isProcessingAi);

  const btn = buttonsById.get(character.id);
  if (btn) {
    btn.dataset.mode = character.targetMode;
    const textSpan = btn.querySelector('.btn-label');
    if (textSpan) {
      textSpan.textContent =
        character.activity === 'collaborate'
          ? 'Huddle'
          : character.targetMode === 'work'
            ? 'Kerja'
            : 'Rehat';
    }
  }

  if (commandHub) {
    commandHub.syncCharacterStatus(character);
  }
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

  const row = document.createElement('div');
  row.className = 'character-row';
  row.innerHTML = `
    <button class="char-meta" type="button" title="Buka sembang bersama ${cfg.name}">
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

  row.querySelector('.char-meta').addEventListener('click', () => {
    selectCharacter(character);
  });

  const toggleBtn = row.querySelector('.toggle-btn');
  toggleBtn.addEventListener('click', () => {
    const nextMode = character.targetMode === 'work' ? 'rest' : 'work';
    if (
      nextMode === 'rest' &&
      activeOperation &&
      activeOperation.participantIds.includes(character.id)
    ) {
      cancelActiveOperation('Tugasan dibatalkan kerana status staf ditukar kepada Rehat.');
    }
    character.setMode(nextMode);
    syncDeskAndUI(character);
  });

  buttonsById.set(cfg.id, toggleBtn);
  rowsById.set(cfg.id, row);
  controlsContainer.appendChild(row);
  syncDeskAndUI(character);
});

// =========================================================
// Penyelarasan Bilik Mesyuarat 3D (Kolaborasi, Deep Research & Panggil Mesyuarat)
// =========================================================
function assignMeetingRoomSeats(participantIds) {
  const seats = MEETING_ROOM_CONFIG.seats;
  // Susun supaya Boss Besar sentiasa duduk di kerusi kepala meja (Seat 0)
  const ordered = [...participantIds].sort((a, b) =>
    a === 'boss' ? -1 : b === 'boss' ? 1 : 0
  );
  const map = new Map();
  ordered.forEach((id, idx) => {
    map.set(id, seats[idx % seats.length]);
  });
  return map;
}

function summonHuddle(participantIds, mode = 'collab') {
  const chars = participantIds
    .map((id) => charactersById.get(id))
    .filter(Boolean);
  const seatMap = assignMeetingRoomSeats(chars.map((c) => c.id));
  const tableCenter = {
    x: MEETING_ROOM_CONFIG.centerX,
    z: MEETING_ROOM_CONFIG.centerZ,
  };
  const label = mode === 'research' ? 'Research' : 'Mesyuarat';

  chars.forEach((ch) => {
    const seat = seatMap.get(ch.id) || MEETING_ROOM_CONFIG.seats[0];
    ch.setTaskBadge(mode === 'research' ? 'Research...' : 'Mesyuarat...');
    ch.showBubble(
      ch.id === 'boss'
        ? mode === 'research'
          ? 'Semua ke Bilik Mesyuarat untuk Deep Research!'
          : 'Semua ke Bilik Mesyuarat! Kita bincang sekarang.'
        : mode === 'research'
          ? 'Menuju ke Bilik Mesyuarat untuk Deep Research!'
          : 'Baik Boss! Menuju ke Bilik Mesyuarat!',
      2800
    );
    ch.goToHuddle(seat, tableCenter, label);
    syncDeskAndUI(ch);
  });

  furniture.setMeetingActive(mode);
  collabFx.setSession(mode, chars);
  focusRoomView('meeting');
}

function callExecutiveMeeting() {
  const allIds = characters.map((c) => c.id);
  summonHuddle(allIds, 'collab');
  bridgeOffice?.onMeetingStarted();
  soundFx.playClick();
  if (commandHub) {
    commandHub.open('all');
    commandHub.setInteractionMode('collab');
  }
}

function highlightHuddleSpeaker(speakerId, targetId, participantIds, bubbleText = null) {
  const speaker = charactersById.get(speakerId);
  const target = charactersById.get(targetId);
  if (!speaker) return;

  const tableCenter = {
    x: MEETING_ROOM_CONFIG.centerX,
    z: MEETING_ROOM_CONFIG.centerZ,
  };
  const lookPos = target ? target.group.position : tableCenter;
  speaker.setHuddleSpeaking(true, lookPos);
  if (bubbleText) {
    speaker.showBubble(bubbleText, 4600);
  }
  collabFx.setActiveSpeaker(speakerId);

  participantIds.forEach((pid) => {
    if (pid === speakerId) return;
    const other = charactersById.get(pid);
    if (other) {
      other.setHuddleSpeaking(false, speaker.group.position);
    }
  });
}

function fireHuddleExchangeFx(fromId, toId, snippet) {
  const fromChar = charactersById.get(fromId);
  const toChar = charactersById.get(toId);
  if (fromChar && snippet) {
    fromChar.showBubble(snippet, 4400);
  }
  if (fromChar && toChar) {
    const colorHex = new THREE.Color(fromChar.config.accentColor).getHex();
    collabFx.triggerExchangePulse(
      fromChar.group.position,
      toChar.group.position,
      colorHex
    );
    soundFx.playOrb();
  }
}

function releaseHuddle(participantIds, completionBubble = 'Mesyuarat selesai! Balik ke posisi masing-masing.') {
  furniture.setMeetingActive(null);
  collabFx.setSession(null, []);
  collabFx.setActiveSpeaker(null);
  participantIds.forEach((id) => {
    const ch = charactersById.get(id);
    if (!ch) return;
    ch.setTaskBadge(null);
    if (completionBubble) {
      ch.showBubble(completionBubble, 3200);
    }
    ch.leaveHuddle(ch.id === 'boss' ? 'work' : 'rest');
    syncDeskAndUI(ch);
  });
}

// =========================================================
// Pengendalian Operasi AI (Tunggal, Kolaborasi & Deep Research)
// =========================================================
function cancelActiveOperation(reasonText = 'Operasi AI dibatalkan oleh pengguna.') {
  if (!activeOperation) return;
  const op = activeOperation;
  activeOperation = null;

  op.abortController.abort();
  if (op.isHuddle) {
    releaseHuddle(op.participantIds, 'Operasi dibatalkan.');
  } else {
    op.participantIds.forEach((id) => {
      const ch = charactersById.get(id);
      if (!ch) return;
      ch.setTaskBadge(null);
      ch.setMode('rest');
      syncDeskAndUI(ch);
    });
  }

  officeStore.addMessage(op.channelId, {
    senderType: 'ai',
    staffName: 'AI-OFFICE',
    text: reasonText,
    cancelled: true,
  });

  commandHub.hideLiveTheater();
  if (commandHub.getActiveChannel() === op.channelId) {
    commandHub.renderMessages();
  }
}

function summarizeCleanPreview(markdownText) {
  return String(markdownText || '')
    .replace(/[#>*_`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);
}

async function runSingleStaffOperation({
  op,
  character,
  prompt,
  modelTier,
  temperature,
}) {
  op.participantIds = [character.id];
  character.setTaskBadge('Kerja AI...');
  character.showBubble('Baik! Saya uruskan sekarang.', 2600);
  character.setMode('work');
  syncDeskAndUI(character);

  commandHub.updateTheaterProgress({
    title: `${character.config.name} sedang memproses arahan...`,
    stepLabel: character.config.roomShortName,
    statusText: `${character.config.name} (${character.config.role}) sedang bekerja di meja komputer...`,
    participantIds: [character.id],
    activeSpeakerId: character.id,
  });

  const history = officeStore.getConversationHistoryForApi(op.channelId, 8);
  const currentProgram = officeStore.getPreferences().currentProgram || 'SJK 2.0';
  const effectiveSystemPrompt =
    character.id === 'haziq' && currentProgram !== 'SJK 2.0'
      ? `${character.config.systemPrompt}\n\n[Kemas Kini Fokus Program Terkini]\nPengguna telah mengemas kini program fokus semasa anda kepada: "${currentProgram}". Utamakan perancangan fasa, pemantauan kemajuan & laporan bagi program "${currentProgram}" (sambil mengekalkan akses folder Drive sedia ada).`
      : character.config.systemPrompt;

  const result = await generateStaffReply({
    prompt,
    systemPrompt: effectiveSystemPrompt,
    roomKey: character.config.roomKey,
    staffName: character.config.name,
    modelTier,
    temperature,
    conversationHistory: history,
    signal: op.abortController.signal,
  });

  if (activeOperation !== op) return;
  activeOperation = null;

  const actionsExecuted = Array.isArray(result.actionsExecuted)
    ? result.actionsExecuted
    : [];
  character.setTaskBadge(null);
  character.showBubble(
    actionsExecuted.some((a) => a?.ok)
      ? 'Tindakan Workspace siap! Balik ke sofa dulu.'
      : 'Tugas siap! Balik ke sofa dulu.',
    3200
  );
  character.setMode('rest');
  syncDeskAndUI(character);

  officeStore.addMessage(op.channelId, {
    senderType: 'ai',
    kind: 'single',
    staffId: character.id,
    staffName: character.config.name,
    staffRole: character.config.role,
    staffColor: character.config.accentColor,
    text: result.text,
    modelUsed: result.modelUsed || result.model,
    modelTierUsed: result.modelTierUsed || modelTier,
    fallbackUsed: Boolean(result.fallbackUsed),
    actionsExecuted,
    groundingSources: result.groundingSources || [],
    devWorkspaceNotice: result.devWorkspaceNotice || '',
  });

  officeStore.addTaskLog({
    prompt,
    mode: 'single',
    staffIds: [character.id],
    staffNames: [character.config.name],
    channelId: op.channelId,
    status: 'done',
    summary: summarizeCleanPreview(result.text),
    actionsExecuted,
  });

  soundFx.playDone();
  commandHub.hideLiveTheater();
  if (commandHub.getActiveChannel() === op.channelId) {
    commandHub.renderMessages();
  } else {
    commandHub.markChannelUnread(op.channelId);
  }
  commandHub.setBriefingData(commandHub.latestBriefing);
}

async function handleHubSubmit({
  channelId,
  prompt,
  mode, // 'auto' | 'collab' | 'research'
  selectedTeamIds,
  researchDepth,
  researchWebSearch = true,
  modelTierSelection,
  modelTierEffective,
}) {
  if (activeOperation) return;
  soundFx.playSend();

  const modeBadge =
    mode === 'research'
      ? `🔬 Deep Research (${researchDepth} Pusingan)`
      : mode === 'collab'
        ? '🤝 Mod Kolaborasi'
        : selectedTeamIds.length > 0 && channelId === 'all'
          ? `Pasukan: ${selectedTeamIds
              .map((id) => charactersById.get(id)?.config.name || id)
              .join(', ')}`
          : '';

  officeStore.addMessage(channelId, {
    senderType: 'user',
    mode,
    modeBadge,
    text: prompt,
  });
  commandHub.renderMessages();

  const abortController = new AbortController();
  const op = {
    channelId,
    prompt,
    mode,
    startedAt: performance.now(),
    lastSec: 0,
    abortController,
    participantIds: [],
    isHuddle: false,
    finishResearchEarly: false,
  };
  activeOperation = op;

  try {
    // 1. MOD DEEP RESEARCH JANGKA PANJANG
    if (mode === 'research') {
      op.isHuddle = true;
      commandHub.showLiveTheater({
        title: `🔬 Deep Research Jangka Panjang (${researchDepth} Pusingan)`,
        mode: 'research',
        participants: CHARACTER_CONFIGS.map((c) => c.id),
        stepLabel: `Pusingan 1/${researchDepth}`,
        statusText: 'Memanggil pasukan penyelidik AI ke zon mesyuarat 3D...',
      });

      const res = await runDeepResearch({
        topic: prompt,
        staffConfigs: CHARACTER_CONFIGS,
        depth: researchDepth,
        modelTier: modelTierSelection,
        enableWebSearch: researchWebSearch,
        signal: abortController.signal,
        shouldFinishEarly: () => Boolean(op.finishResearchEarly),
        onEvent: (ev) => {
          if (activeOperation !== op) return;
          if (ev.type === 'research_init') {
            op.participantIds = ev.participants;
            summonHuddle(ev.participants, 'research');
            commandHub.updateTheaterProgress({
              participantIds: ev.participants,
              stepLabel: `0/${ev.totalRounds} Pusingan`,
              statusText: 'Pasukan penyelidik sedang berkumpul untuk bertukar maklumat...',
              percent: 6,
            });
          } else if (ev.type === 'research_round_start') {
            const pct = Math.round(((ev.round - 0.5) / (ev.totalRounds + 1)) * 100);
            highlightHuddleSpeaker(
              ev.speakerId,
              ev.targetId,
              op.participantIds,
              `Pusingan ${ev.round}: ${ev.phaseLabel}...`
            );
            commandHub.updateTheaterProgress({
              stepLabel: `Pusingan ${ev.round}/${ev.totalRounds}`,
              statusText: `${ev.speakerName} (${ev.roleTitle}) sedang menyiasat & menyediakan nota untuk ${ev.targetName}...`,
              percent: pct,
              activeSpeakerId: ev.speakerId,
            });
          } else if (ev.type === 'research_exchange') {
            const ex = ev.exchange;
            fireHuddleExchangeFx(ex.fromId, ex.toId, ex.bubbleSnippet);
            commandHub.appendTheaterExchange(ex);
            const pct = Math.round((ex.round / (ex.totalRounds + 1)) * 100);
            commandHub.updateTheaterProgress({
              percent: pct,
              statusText: `${ex.fromName} menghantar penemuan ke ${ex.toName}${ev.totalSources ? ` · ${ev.totalSources} sumber web` : ''}`,
            });
          } else if (ev.type === 'research_compiling') {
            highlightHuddleSpeaker(
              ev.speakerId,
              op.participantIds[0],
              op.participantIds,
              'Menyusun Laporan Deep Research muktamad...'
            );
            commandHub.updateTheaterProgress({
              stepLabel: 'Menyusun Laporan',
              statusText: `${ev.speakerName} sedang menggabungkan ${ev.completedRounds} pusingan dapatan menjadi laporan penuh...`,
              percent: 92,
              activeSpeakerId: ev.speakerId,
            });
          }
        },
      });

      if (activeOperation !== op) return;
      activeOperation = null;
      releaseHuddle(
        op.participantIds,
        `Deep Research ${res.completedRounds} pusingan siap!`
      );

      officeStore.addMessage(channelId, {
        senderType: 'ai',
        kind: 'research',
        staffId: 'boss',
        staffName: 'Boss Besar & Pasukan Penyelidik',
        completedRounds: res.completedRounds,
        participants: res.participants,
        exchanges: res.exchanges,
        text: res.text,
        actionsExecuted: res.actionsExecuted || [],
        groundingSources: res.groundingSources,
        modelUsed: res.modelUsed,
        modelTierUsed: res.modelTierUsed,
        fallbackUsed: res.fallbackUsed,
        devWorkspaceNotice: res.devWorkspaceNotice,
      });

      officeStore.addTaskLog({
        prompt,
        mode: 'research',
        staffIds: res.participants.map((p) => p.id),
        staffNames: res.participants.map((p) => p.name),
        channelId,
        status: 'done',
        summary: `Laporan Deep Research (${res.completedRounds} pusingan): ${summarizeCleanPreview(res.text)}`,
        actionsExecuted: res.actionsExecuted || [],
      });

      soundFx.playDone();
      commandHub.hideLiveTheater();
      if (commandHub.getActiveChannel() === channelId) {
        commandHub.renderMessages();
      } else {
        commandHub.markChannelUnread(channelId);
      }
      commandHub.setBriefingData(commandHub.latestBriefing);
      return;
    }

    // 2. SALURAN STAF TUNGGAL (MOD AUTO)
    if (channelId !== 'all' && mode === 'auto') {
      const staff = charactersById.get(channelId);
      if (!staff) throw new Error('Staf tidak ditemui.');

      commandHub.showLiveTheater({
        title: `${staff.config.name} menerima arahan...`,
        mode: 'single',
        participants: [staff.id],
        stepLabel: 'Menuju ke Meja',
        statusText: `${staff.config.name} sedang membuka stesen kerja...`,
      });

      await runSingleStaffOperation({
        op,
        character: staff,
        prompt,
        modelTier: modelTierEffective,
        temperature: staff.config.temperature,
      });
      return;
    }

    // 3. SALURAN SEMUA AI ATAU MOD KOLABORASI DIPAKSA
    commandHub.showLiveTheater({
      title: 'Menyelaras Pasukan AI...',
      mode: 'collab',
      participants:
        selectedTeamIds.length > 0
          ? selectedTeamIds
          : CHARACTER_CONFIGS.map((c) => c.id),
      stepLabel: 'Perancangan',
      statusText: 'Penyelaras sedang mengenal pasti staf terbaik & pembahagian tugas...',
    });

    const forcedSelection =
      channelId !== 'all' && mode === 'collab'
        ? [
            channelId,
            ...CHARACTER_CONFIGS.map((c) => c.id)
              .filter((id) => id !== channelId)
              .slice(0, 2),
          ]
        : selectedTeamIds;

    const plan = await planTeamApproach({
      prompt,
      staffConfigs: CHARACTER_CONFIGS,
      selectedIds: forcedSelection,
      forceCollab: mode === 'collab',
      modelTier: modelTierSelection === 'auto' ? 'lite' : modelTierSelection,
      signal: abortController.signal,
    });

    if (activeOperation !== op) return;

    if (!plan.needsCollaboration && plan.participants.length === 1) {
      const chosen = charactersById.get(plan.participants[0]) || characters[0];
      const tier =
        modelTierSelection === 'auto'
          ? chosen.config.defaultModelTier || 'flash'
          : modelTierSelection;
      await runSingleStaffOperation({
        op,
        character: chosen,
        prompt,
        modelTier: tier,
        temperature: chosen.config.temperature,
      });
      return;
    }

    // Jalankan Kolaborasi Sebenar Berbilang Staf AI!
    op.isHuddle = true;
    op.participantIds = plan.participants;
    let totalSteps = plan.participants.length + Math.min(plan.participants.length, 3) + 1;

    const collabResult = await runCollaborativeTask({
      prompt,
      plan,
      staffConfigs: CHARACTER_CONFIGS,
      modelTierOverride: modelTierSelection,
      signal: abortController.signal,
      onEvent: (ev) => {
        if (activeOperation !== op) return;
        if (ev.type === 'collab_plan') {
          totalSteps = ev.totalSteps || totalSteps;
          summonHuddle(ev.participants, 'collab');
          commandHub.setDelegationBoard(ev.delegations || []);
          commandHub.updateTheaterProgress({
            title: `🏛 Mesyuarat Pasukan (${ev.participants.length} Staf AI)`,
            participantIds: ev.participants,
            stepLabel: `0/${totalSteps} Langkah`,
            statusText: ev.reason || 'Pasukan sedang mengambil tempat di Bilik Mesyuarat 3D...',
            percent: 8,
          });
        } else if (ev.type === 'step_start') {
          const pct = Math.round(((ev.stepIndex - 0.5) / totalSteps) * 100);
          commandHub.updateDelegationStatus(ev.speakerId, 'active');
          highlightHuddleSpeaker(
            ev.speakerId,
            ev.targetId,
            op.participantIds,
            ev.statusText
          );
          commandHub.updateTheaterProgress({
            stepLabel: `${ev.stage}`,
            statusText: ev.statusText,
            percent: pct,
            activeSpeakerId: ev.speakerId,
          });
        } else if (ev.type === 'exchange') {
          const ex = ev.exchange;
          commandHub.updateDelegationStatus(ex.fromId, 'done');
          fireHuddleExchangeFx(ex.fromId, ex.toId, ex.bubbleSnippet);
          commandHub.appendTheaterExchange(ex);
        }
      },
    });

    if (activeOperation !== op) return;
    activeOperation = null;
    releaseHuddle(op.participantIds, 'Kolaborasi pasukan selesai! Hebat semua!');

    officeStore.addMessage(channelId, {
      senderType: 'ai',
      kind: 'collab',
      staffId: collabResult.leadId,
      staffName: collabResult.leadName,
      participants: collabResult.participants,
      exchanges: collabResult.exchanges,
      text: collabResult.text,
      actionsExecuted: collabResult.actionsExecuted,
      groundingSources: collabResult.groundingSources,
      modelUsed: collabResult.modelUsed,
      modelTierUsed: collabResult.modelTierUsed,
      fallbackUsed: collabResult.fallbackUsed,
      devWorkspaceNotice: collabResult.devWorkspaceNotice,
    });

    officeStore.addTaskLog({
      prompt,
      mode: 'collab',
      staffIds: collabResult.participants.map((p) => p.id),
      staffNames: collabResult.participants.map((p) => p.name),
      channelId,
      status: 'done',
      summary: summarizeCleanPreview(collabResult.text),
      actionsExecuted: collabResult.actionsExecuted,
    });

    soundFx.playDone();
    commandHub.hideLiveTheater();
    if (commandHub.getActiveChannel() === channelId) {
      commandHub.renderMessages();
    } else {
      commandHub.markChannelUnread(channelId);
    }
    commandHub.setBriefingData(commandHub.latestBriefing);
  } catch (err) {
    if (activeOperation !== op) return;
    activeOperation = null;
    soundFx.playError();

    if (op.isHuddle) {
      releaseHuddle(op.participantIds, 'Maaf, berlaku ralat semasa sesi.');
    } else {
      op.participantIds.forEach((id) => {
        const ch = charactersById.get(id);
        if (!ch) return;
        ch.setTaskBadge(null);
        ch.showBubble('Maaf, berlaku ralat AI.', 3000);
        ch.setMode('rest');
        syncDeskAndUI(ch);
      });
    }

    const msg =
      err?.message || 'Gagal memproses arahan AI. Sila cuba sebentar lagi.';
    officeStore.addMessage(channelId, {
      senderType: 'ai',
      staffName: 'AI-OFFICE',
      text: msg,
      isError: true,
    });
    commandHub.restoreDraftIfEmpty(channelId, prompt);
    commandHub.hideLiveTheater();
    if (commandHub.getActiveChannel() === channelId) {
      commandHub.renderMessages();
      commandHub.showFormError(msg);
    }
  }
}

// =========================================================
// Sistem Taklimat Log Masuk Automatik (Drive, Jadual & Kerja Lalu)
// =========================================================
let briefingAbortController = null;

async function runLoginBriefing(isManualRefresh = false) {
  if (briefingAbortController) {
    briefingAbortController.abort();
  }
  briefingAbortController = new AbortController();
  const signal = briefingAbortController.signal;

  const meta = isManualRefresh ? officeStore.getMeta() : officeStore.recordLogin();
  commandHub.setBriefingLoading();

  // Ucapan mesra karakter 3D setiap kali pengguna log masuk (diketuai Boss Besar)
  if (!isManualRefresh) {
    const boss = charactersById.get('boss');
    const haziq = charactersById.get('haziq');
    if (boss) {
      boss.showBubble('Selamat kembali! Saya sedang sediakan taklimat harian HQ...', 4500);
    }
    if (haziq) {
      window.setTimeout(() => {
        if (!activeOperation) {
          haziq.showBubble('Bilik Mesyuarat sedia! Klik "Mesyuarat" untuk kumpul semua 6 AI.', 4000);
        }
      }, 2400);
    }
  }

  const briefingData = await fetchWorkspaceBriefing({ signal });
  if (signal.aborted) return;

  // v2.0: taklimat sebenar daripada bridge (briefing.json)
  let bridgeNarrative = '';
  if (briefingData?.bridge) {
    const br = briefingData.bridge;
    bridgeNarrative = [
      `**${br.greeting || 'Taklimat Terkini MARKAS-AI'}**`,
      br.summary ? `- ${br.summary}` : '',
      ...(br.alerts || []).map((a) => `- ⚠ **${a.source}:** ${a.text}`),
    ]
      .filter(Boolean)
      .join('\n');
  }

  const cachedNarrative = bridgeNarrative || officeStore.getMeta().lastBriefingNarrative || '';
  commandHub.setBriefingData(briefingData, cachedNarrative);

  if (!isManualRefresh) {
    commandHub.showLoginBriefingToast({
      meta,
      briefingData,
      narrative: bridgeNarrative,
    });
  }

  if (bridgeNarrative) {
    officeStore.saveBriefingNarrative(bridgeNarrative);
    commandHub.setBriefingNarrative(bridgeNarrative);
    return;
  }

  // Jana ringkasan eksekutif AI ringkas (jika kunci API / Netlify tersedia)
  if (isApiKeyConfigured()) {
    try {
      const previousWorkText = officeStore.buildPreviousWorkContext(6);
      const narrative = await generateBriefingNarrative({
        briefingData,
        previousWorkText,
        staffConfigs: CHARACTER_CONFIGS,
        signal,
      });
      if (signal.aborted) return;
      officeStore.saveBriefingNarrative(narrative);
      commandHub.setBriefingNarrative(narrative);
    } catch {
      // Fallback ringkasan deterministik jika AI sedang terhad
      const calCount = briefingData?.calendar?.events?.length || 0;
      const taskCount = briefingData?.tasks?.items?.length || 0;
      const prevLogs = officeStore.getTaskLogs(5);
      const fallbackText = [
        '**Selamat kembali ke AI-OFFICE!**',
        briefingData?.workspaceEnabled
          ? `- Jadual 7 hari akan datang: **${calCount} acara** · Google Tasks tertunggak: **${taskCount} tugasan**.`
          : '- Mod pembangunan lokal aktif: pautan terus ke kesemua **5 folder Google Drive** sedia diakses di bawah.',
        prevLogs.length > 0
          ? `- Rekod kerja terdahulu: **${prevLogs.length} tugasan terbaru** sedia untuk disambung semula.`
          : '- Tiada tugasan tertunggak — pasukan 6 staf AI (Boss Besar + 5 Pakar) sedia menerima arahan atau bersidang di Bilik Mesyuarat.',
      ].join('\n');
      commandHub.setBriefingNarrative(fallbackText);
    }
  } else {
    const prevLogs = officeStore.getTaskLogs(5);
    const localNote = [
      '**Selamat kembali ke AI-OFFICE!**',
      `- Rekod kerja sebelum ini: **${prevLogs.length} tugasan** disimpan secara tempatan.`,
      '- Semua 5 pautan Google Drive bilik tersedia di bawah. (Tetapkan `VITE_GEMINI_API_KEY` atau jalankan di Netlify untuk ringkasan AI & penyelarasan Workspace langsung.)',
    ].join('\n');
    commandHub.setBriefingNarrative(localNote);
  }
}

// Inisialisasi CommandHub
commandHub = new CommandHub({
  characters,
  onSubmitPrompt: handleHubSubmit,
  onCancelActive: () => cancelActiveOperation(),
  onFinishResearchEarly: () => {
    if (activeOperation && activeOperation.mode === 'research') {
      activeOperation.finishResearchEarly = true;
    }
  },
  onRefreshBriefing: () => runLoginBriefing(true),
  onRetryPrompt: ({ channelId, prompt, mode, preferLite }) => {
    if (activeOperation || !prompt) return;
    const { selection, effectiveTier } = commandHub.getSelectedModelTier(channelId);
    const nextTier = preferLite ? 'lite' : selection;
    handleHubSubmit({
      channelId,
      prompt,
      mode: mode || 'auto',
      selectedTeamIds: Array.from(commandHub.selectedTeamIds || []),
      researchDepth: Number(commandHub.researchDepthSelectEl?.value) || 6,
      researchWebSearch: commandHub.researchWebSearch !== false,
      modelTierSelection: nextTier,
      modelTierEffective: preferLite ? 'lite' : effectiveTier,
    });
  },
  onSaveToDrive: (msg) => {
    const targetStaffId = msg.staffId && charactersById.has(msg.staffId) ? msg.staffId : 'aina';
    commandHub.switchChannel(targetStaffId);
    commandHub.setInteractionMode('auto');
    const titleHint =
      msg.kind === 'research' ? 'Laporan Deep Research AI-OFFICE' : 'Pelan Kolaborasi Pasukan AI-OFFICE';
    const excerpt = String(msg.text || '').slice(0, 14000);
    const nextPrompt = `Cipta dokumen Google Docs baharu bertajuk "${titleHint}" terus ke Google Drive dengan kandungan berikut:\n\n${excerpt}`;
    commandHub.inputEl.value = nextPrompt;
    commandHub.draftByChannel.set(targetStaffId, nextPrompt);
    commandHub._autoResizeInput();
    commandHub.inputEl.focus();
  },
  onSelectChannel: (channelId) => {
    const ch = charactersById.get(channelId);
    if (ch) {
      selectedCharacter = ch;
      updateSelectionHighlights(ch);
    } else {
      clearCharacterSelection();
    }
  },
  onClose: () => {
    clearCharacterSelection();
  },
});

// v2.0: lapisan OpenBot Bridge (status langsung, Kanban, Mesyuarat Pintar, Hologram)
bridgeOffice = initBridgeOffice({
  scene,
  charactersById,
  collabFx,
  commandHub,
  focusRoomView,
  summonHuddle,
  releaseHuddle,
  syncChar: syncDeskAndUI,
  onBriefingUpdated: () => runLoginBriefing(true),
});

// Butang pantas Semua Kerja / Panggil Mesyuarat / Semua Rehat
document.getElementById('btn-all-work').addEventListener('click', () => {
  bridgeOffice?.postAction('all_work');
  furniture.setMeetingActive(null);
  collabFx.setSession(null, []);
  characters.forEach((ch) => {
    ch.setMode('work');
    syncDeskAndUI(ch);
  });
});

document.getElementById('btn-call-meeting')?.addEventListener('click', callExecutiveMeeting);
document.getElementById('btn-call-meeting-top')?.addEventListener('click', callExecutiveMeeting);

document.getElementById('btn-all-rest').addEventListener('click', () => {
  bridgeOffice?.postAction('all_rest');
  if (activeOperation) {
    cancelActiveOperation('Semua staf ditukar kepada Rehat.');
  }
  furniture.setMeetingActive(null);
  collabFx.setSession(null, []);
  characters.forEach((ch) => {
    ch.setMode('rest');
    syncDeskAndUI(ch);
  });
});

// Bar Navigasi Bilik & Kamera Lancar
const roomNavBarEl = document.getElementById('room-nav-bar');
const roomButtonsById = new Map();

const cameraTransition = {
  active: false,
  target: DEFAULT_TARGET.clone(),
  position: DEFAULT_CAM_POS.clone(),
  zoom: 1.0,
};

function updateRoomNavActiveState(roomId) {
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
  const offset =
    view.id === 'all'
      ? ISO_OFFSET.clone()
      : camera.position
          .clone()
          .sub(controls.target)
          .normalize()
          .multiplyScalar(ISO_OFFSET.length());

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

controls.addEventListener('start', () => {
  cameraTransition.active = false;
});

document.getElementById('btn-reset-camera').addEventListener('click', () => {
  focusRoomView('all');
});

const controlPanelEl = document.getElementById('control-panel');
const togglePanelBtn = document.getElementById('btn-toggle-panel');
if (controlPanelEl && togglePanelBtn) {
  togglePanelBtn.addEventListener('click', () => {
    const collapsed = controlPanelEl.classList.toggle('is-collapsed');
    togglePanelBtn.setAttribute('aria-expanded', String(!collapsed));
    togglePanelBtn.textContent = collapsed ? '▴' : '▾';
  });
}

// 8b. Raycaster untuk klik & hover karakter 3D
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

  if (dist > maxTapDist) return;

  const hitChar =
    pickCharacterAtClientPoint(event.clientX, event.clientY) || downChar;
  if (hitChar) {
    selectCharacter(hitChar);
  }
}

// Modal Pintasan Kekunci & Diagnostik Kesihatan Sistem
const shortcutsModalEl = document.getElementById('shortcuts-modal');
const modalHealthEl = document.getElementById('modal-system-health');

function renderModalHealth(health) {
  if (!modalHealthEl) return;
  if (!health) {
    modalHealthEl.textContent = 'Menyemak status bridge OpenBot...';
    return;
  }
  modalHealthEl.innerHTML = `
    <div class="health-grid">
      <div class="health-row"><span>Bridge OpenBot</span><strong class="${health.bridgeOnline ? 'ok-text' : 'warn-text'}">${health.bridgeOnline ? '✓ Online (:3100)' : '✕ OFFLINE — jalankan bun run office'}</strong></div>
      <div class="health-row"><span>Webhook OpenBot</span><strong class="${health.webhookConfigured ? 'ok-text' : 'muted-text'}">${health.webhookConfigured ? '✓ Aktif' : '○ Mod fail sahaja'}</strong></div>
      <div class="health-row"><span>Ejen Disambung</span><strong>${health.agents || 0} / 6</strong></div>
      <div class="health-row"><span>Folder Kongsi</span><strong class="ok-text">${escapeHtml(health.bridgeDir || '-')}</strong></div>
    </div>
  `;
}
async function refreshSystemHealth() {
  const health = await fetchSystemHealth();
  commandHub.setSystemHealth(health);
  renderModalHealth(health);
}

function setShortcutsModalOpen(open) {
  if (!shortcutsModalEl) return;
  shortcutsModalEl.hidden = !open;
  if (open) {
    refreshSystemHealth();
  }
}

document.getElementById('btn-shortcuts-help')?.addEventListener('click', () => {
  soundFx.playClick();
  setShortcutsModalOpen(shortcutsModalEl?.hidden !== false);
});
document.getElementById('btn-close-shortcuts')?.addEventListener('click', () => {
  setShortcutsModalOpen(false);
});
shortcutsModalEl?.addEventListener('click', (event) => {
  if (event.target === shortcutsModalEl) setShortcutsModalOpen(false);
});

function isTypingInField(target) {
  if (!target) return false;
  const tag = (target.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function handleKeyDown(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (commandHub.isOpen()) {
      commandHub.switchChannel('all');
    } else {
      commandHub.open('all');
    }
    soundFx.playClick();
    return;
  }
  if (event.key === 'Escape') {
    if (shortcutsModalEl && !shortcutsModalEl.hidden) {
      setShortcutsModalOpen(false);
      return;
    }
    if (commandHub.isOpen()) {
      commandHub.close();
    }
    return;
  }

  if (isTypingInField(event.target) || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }

  // Pintasan 1–8 untuk lompat kamera terus ke setiap bilik & Bilik Mesyuarat!
  if (event.key >= '1' && event.key <= '8') {
    const view = ROOM_VIEWS[Number(event.key) - 1];
    if (view) {
      focusRoomView(view.id);
      soundFx.playClick();
    }
    return;
  }

  if (event.key.toLowerCase() === 'm') {
    callExecutiveMeeting();
    return;
  }

  if (event.key.toLowerCase() === 'l') {
    cycleLightingMode();
    return;
  }

  if (event.key === '?') {
    event.preventDefault();
    setShortcutsModalOpen(shortcutsModalEl?.hidden !== false);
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
  collabFx.update(delta, elapsed);
  characters.forEach((ch) => ch.update(delta, elapsed));
  updateLightingSmooth(delta);

  // Kemas kini pemasa langsung Teater AI
  if (activeOperation) {
    const sec = Math.floor((performance.now() - activeOperation.startedAt) / 1000);
    if (sec !== activeOperation.lastSec) {
      activeOperation.lastSec = sec;
      commandHub.updateTheaterTimer(sec);
    }
  }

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

  controls.target.x = THREE.MathUtils.clamp(controls.target.x, -13.5, 13.5);
  controls.target.z = THREE.MathUtils.clamp(controls.target.z, -8.5, 8.5);
  controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.2, 2.4);

  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

animate();

// Jalankan Taklimat Log Masuk Automatik & Semakan Kesihatan Sistem AI
runLoginBriefing(false);
refreshSystemHealth();

// Pembersihan HMR Vite
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    if (activeOperation) {
      activeOperation.abortController.abort();
      activeOperation = null;
    }
    if (briefingAbortController) {
      briefingAbortController.abort();
    }
    collabFx.dispose();
    bridgeOffice?.dispose();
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
