import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import {
  COMMON_ACTIVITY_SPOTS,
  ROOM_ACTIVITY_SPOTS,
  PERSONAL_PALETTE,
} from './config.js';

/**
 * Interpolasi sudut terpendek dalam radian untuk pusingan karakter yang licin.
 */
function lerpAngle(current, target, alpha) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

/**
 * Menjana laluan keluar selamat dari mana-mana koordinat (px, pz) di dalam ibu pejabat
 * ke lorong utama (z = 0.0) tanpa menembusi dinding kaca atau perabot.
 */
function getExitToCorridor(px, pz) {
  // Sudah berada di lorong utama (z = -1.2 .. +1.2)
  if (pz >= -1.2 && pz <= 1.2) {
    return [{ x: px, z: 0.0 }];
  }

  // Barisan Bilik Atas (z < -1.2)
  if (pz < -1.2) {
    // Suite Eksekutif Boss Besar (x < -6.5) -> pintu di x = -7.6
    if (px < -6.5) {
      if (pz < -5.0) {
        return [
          { x: -7.6, z: pz },
          { x: -7.6, z: -1.2 },
          { x: -7.6, z: 0.0 },
        ];
      }
      return [
        { x: -7.6, z: -2.6 },
        { x: -7.6, z: -1.2 },
        { x: -7.6, z: 0.0 },
      ];
    }

    // Bilik 1 — Logistik & Inventori SRM (-6.5 <= x < 0.0) -> pintu di x = -1.15
    if (px < 0.0) {
      if (px < -4.7 && pz < -3.0) {
        return [
          { x: -5.1, z: -2.8 },
          { x: -1.15, z: -2.8 },
          { x: -1.15, z: -1.2 },
          { x: -1.15, z: 0.0 },
        ];
      }
      if (pz < -5.0) {
        return [
          { x: -1.15, z: pz },
          { x: -1.15, z: -1.2 },
          { x: -1.15, z: 0.0 },
        ];
      }
      return [
        { x: -1.15, z: -1.2 },
        { x: -1.15, z: 0.0 },
      ];
    }

    // Bilik 2 — Operasi Projek SJK 2.0 (0.0 <= x < 6.5) -> pintu di x = 5.3
    if (px < 6.5) {
      if (px < 2.0 && pz < -3.0) {
        return [
          { x: 1.55, z: -2.8 },
          { x: 5.3, z: -2.8 },
          { x: 5.3, z: -1.2 },
          { x: 5.3, z: 0.0 },
        ];
      }
      if (pz < -5.0) {
        return [
          { x: 5.3, z: pz },
          { x: 5.3, z: -1.2 },
          { x: 5.3, z: 0.0 },
        ];
      }
      return [
        { x: 5.3, z: -1.2 },
        { x: 5.3, z: 0.0 },
      ];
    }

    // Bilik 3 — Akademik, Gim & Kesihatan (x >= 6.5) -> pintu di x = 7.6
    if (pz < -5.0) {
      return [
        { x: 7.6, z: pz },
        { x: 7.6, z: -1.2 },
        { x: 7.6, z: 0.0 },
      ];
    }
    return [
      { x: 7.6, z: -2.8 },
      { x: 7.6, z: -1.2 },
      { x: 7.6, z: 0.0 },
    ];
  }

  // Barisan Bilik Bawah (z > 1.2)
  // Bilik 4 — Makmal Kod & Sistem Lina (x < -7.0) -> pintu di x = -8.1
  if (px < -7.0) {
    if (pz > 5.4) {
      return [
        { x: -8.1, z: pz },
        { x: -8.1, z: 1.2 },
        { x: -8.1, z: 0.0 },
      ];
    }
    if (pz > 2.8 && px < -8.6) {
      return [
        { x: -8.1, z: pz },
        { x: -8.1, z: 1.2 },
        { x: -8.1, z: 0.0 },
      ];
    }
    return [
      { x: -8.1, z: 1.2 },
      { x: -8.1, z: 0.0 },
    ];
  }

  // Bilik Mesyuarat Eksekutif (-7.0 <= x <= 0.6) -> pintu berganda di x = -3.2
  if (px <= 0.6) {
    if (pz > 5.6) {
      const sideX = px < -3.2 ? -5.95 : -0.45;
      return [
        { x: px, z: 6.75 },
        { x: sideX, z: 6.75 },
        { x: sideX, z: 2.35 },
        { x: -3.2, z: 2.35 },
        { x: -3.2, z: 1.2 },
        { x: -3.2, z: 0.0 },
      ];
    }
    return [
      { x: px, z: 2.35 },
      { x: -3.2, z: 2.35 },
      { x: -3.2, z: 1.2 },
      { x: -3.2, z: 0.0 },
    ];
  }

  // Bilik 5 — Kewangan, Kajian & Integrasi MCP Mira (x > 7.0) -> pintu di x = 8.1
  if (px > 7.0) {
    if (px > 11.2 && pz > 3.5) {
      return [
        { x: 11.55, z: 2.9 },
        { x: 8.1, z: 2.9 },
        { x: 8.1, z: 1.2 },
        { x: 8.1, z: 0.0 },
      ];
    }
    if (pz > 2.8 && px > 8.6) {
      return [
        { x: 8.1, z: pz },
        { x: 8.1, z: 1.2 },
        { x: 8.1, z: 0.0 },
      ];
    }
    return [
      { x: 8.1, z: 1.2 },
      { x: 8.1, z: 0.0 },
    ];
  }

  // Zon Rehat Tengah / Lounge (0.6 < x <= 7.0) -> laluan masuk di x = 5.55
  if (px < 2.2 && pz > 3.9) {
    return [
      { x: 2.35, z: pz },
      { x: 2.35, z: 3.85 },
      { x: 5.55, z: 3.85 },
      { x: 5.55, z: 0.0 },
    ];
  }
  if (pz < 3.4 && px < 5.0) {
    return [
      { x: px, z: 3.85 },
      { x: 5.55, z: 3.85 },
      { x: 5.55, z: 0.0 },
    ];
  }
  return [
    { x: 5.55, z: 3.85 },
    { x: 5.55, z: 0.0 },
  ];
}

/**
 * Menggabungkan laluan keluar & laluan masuk destinasi sambil membuang pusingan balik
 * yang bertindih (contoh: berjalan dalam bilik/lounge yang sama tanpa keluar ke lorong).
 */
function buildCleanRoute(startX, startZ, destCorridorPath) {
  const exitPts = getExitToCorridor(startX, startZ);
  const raw = [...exitPts, ...destCorridorPath];

  // 1. Buang titik berturutan yang terlalu dekat
  const deduped = [];
  for (const pt of raw) {
    const prev = deduped[deduped.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.z - prev.z) > 0.14) {
      deduped.push({ x: pt.x, z: pt.z });
    }
  }

  // 2. Singkirkan gelung keluar-masuk pada hab bersama (cth. pintu bilik / hab lounge)
  for (let i = 0; i < deduped.length; i++) {
    let matchIdx = -1;
    for (let j = deduped.length - 1; j > i; j--) {
      if (Math.hypot(deduped[j].x - deduped[i].x, deduped[j].z - deduped[i].z) < 0.3) {
        matchIdx = j;
        break;
      }
    }
    if (matchIdx > i) {
      deduped.splice(i + 1, matchIdx - i);
    }
  }

  // 3. Jika titik pertama terlalu dekat dengan kedudukan semasa, langkauinya
  while (
    deduped.length > 1 &&
    Math.hypot(deduped[0].x - startX, deduped[0].z - startZ) < 0.16
  ) {
    deduped.shift();
  }

  return deduped.map((p) => ({ x: p.x, z: p.z }));
}

/**
 * Membina geometri kepala + rambut + aksesori chibi unik bagi setiap karakter.
 */
function buildChibiHead(config) {
  const headGroup = new THREE.Group();
  // Relatif kepada torsoGroup (bermula di pinggang y = 0.36 -> 0.36 + 0.71 = 1.07)
  headGroup.position.y = 0.71;

  const skinMat = new THREE.MeshStandardMaterial({
    color: config.skinColor,
    roughness: 0.65,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: config.hairColor,
    roughness: 0.72,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.2,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.85,
    transparent: true,
    opacity: 0.45,
  });

  // Kepala bulat chibi
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.255, 18, 16), skinMat);
  head.scale.set(1.04, 0.98, 1.0);
  head.castShadow = true;
  headGroup.add(head);

  // Mata & kilauan mata (menghadap +Z)
  [-0.09, 0.09].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), eyeMat);
    eye.position.set(ex, -0.01, 0.235);
    eye.scale.set(0.95, 1.15, 0.6);
    headGroup.add(eye);

    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.01, 6, 6),
      glintMat
    );
    glint.position.set(ex + 0.01, 0.006, 0.255);
    headGroup.add(glint);
  });

  // Pipi lembut
  [-0.145, 0.145].forEach((bx) => {
    const blush = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 8, 8),
      blushMat
    );
    blush.scale.set(1.2, 0.65, 0.35);
    blush.position.set(bx, -0.055, 0.215);
    headGroup.add(blush);
  });

  // Gaya rambut berdasarkan karakter
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.272, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.position.set(0, 0.02, -0.015);
  hairCap.rotation.x = -0.18;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  if (config.hairStyle === 'bob') {
    [-0.22, 0.22].forEach((sx) => {
      const side = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.075, 0.16, 6, 8),
        hairMat
      );
      side.position.set(sx, -0.06, -0.02);
      side.castShadow = true;
      headGroup.add(side);
    });
    const backHair = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.28, 0.15),
      hairMat
    );
    backHair.position.set(0, -0.08, -0.19);
    backHair.castShadow = true;
    headGroup.add(backHair);

    const bangs = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.09, 0.09),
      hairMat
    );
    bangs.position.set(0, 0.15, 0.21);
    bangs.rotation.x = 0.22;
    headGroup.add(bangs);
  } else if (config.hairStyle === 'short') {
    const tuft1 = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.16, 6),
      hairMat
    );
    tuft1.position.set(-0.04, 0.26, 0.1);
    tuft1.rotation.set(0.45, 0, 0.25);
    const tuft2 = new THREE.Mesh(
      new THREE.ConeGeometry(0.07, 0.14, 6),
      hairMat
    );
    tuft2.position.set(0.07, 0.25, 0.12);
    tuft2.rotation.set(0.55, 0, -0.2);
    headGroup.add(tuft1, tuft2);
  } else if (config.hairStyle === 'bun') {
    const bun = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 12, 12),
      hairMat
    );
    bun.position.set(0, 0.26, -0.14);
    bun.castShadow = true;
    headGroup.add(bun);

    const bangs = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.08, 0.08),
      hairMat
    );
    bangs.position.set(0.03, 0.15, 0.215);
    bangs.rotation.z = -0.12;
    headGroup.add(bangs);
  } else if (config.hairStyle === 'parted') {
    const sideSweep = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.085, 0.1),
      hairMat
    );
    sideSweep.position.set(-0.04, 0.175, 0.2);
    sideSweep.rotation.z = 0.2;
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.08, 0.2),
      hairMat
    );
    crown.position.set(0.06, 0.245, 0.02);
    crown.rotation.z = -0.14;
    headGroup.add(sideSweep, crown);
  } else if (config.hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.2, 6, 10),
      hairMat
    );
    tail.position.set(0, 0.04, -0.29);
    tail.rotation.x = 0.45;
    tail.castShadow = true;
    headGroup.add(tail);

    const scrunchy = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.02, 8, 14),
      new THREE.MeshStandardMaterial({ color: 0xc4b5fd, roughness: 0.5 })
    );
    scrunchy.position.set(0, 0.14, -0.24);
    scrunchy.rotation.x = Math.PI / 2 + 0.35;
    headGroup.add(scrunchy);

    const bangs = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.08),
      hairMat
    );
    bangs.position.set(0, 0.155, 0.215);
    bangs.rotation.x = 0.18;
    headGroup.add(bangs);
  }

  // Aksesori unik
  if (config.accessory === 'glasses') {
    // Bingkai cermin mata Emas Lembut minimalis untuk Aina
    const glassMat = new THREE.MeshStandardMaterial({
      color: PERSONAL_PALETTE.gold,
      roughness: 0.28,
      metalness: 0.68,
    });
    [-0.09, 0.09].forEach((gx) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.055, 0.01, 8, 16),
        glassMat
      );
      ring.position.set(gx, -0.01, 0.255);
      headGroup.add(ring);
    });
    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.014, 0.014),
      glassMat
    );
    bridge.position.set(0, -0.005, 0.255);
    headGroup.add(bridge);
  } else if (config.accessory === 'headphones') {
    const hpMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
    });
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.285, 0.025, 8, 20, Math.PI),
      hpMat
    );
    band.position.y = 0.03;
    headGroup.add(band);

    [-0.275, 0.275].forEach((hx) => {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.055, 12),
        hpMat
      );
      cup.rotation.z = Math.PI / 2;
      cup.position.set(hx, 0.01, 0);
      headGroup.add(cup);

      const dot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.06, 10),
        accentMat
      );
      dot.rotation.z = Math.PI / 2;
      dot.position.set(hx, 0.01, 0);
      headGroup.add(dot);
    });
  } else if (config.accessory === 'pin') {
    const pin = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.045, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xfacc15,
        emissiveIntensity: 0.25,
        roughness: 0.3,
      })
    );
    pin.position.set(0.18, 0.16, 0.17);
    headGroup.add(pin);
  } else if (config.accessory === 'visor') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.268, 0.02, 8, 20, Math.PI),
      new THREE.MeshStandardMaterial({
        color: 0xa78bfa,
        roughness: 0.4,
      })
    );
    band.position.set(0, 0.05, 0.02);
    band.rotation.x = -0.15;
    headGroup.add(band);
  } else if (config.accessory === 'boss_crown') {
    // Cermin mata eksekutif + mahkota pin emas mini untuk Boss Besar
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.25,
      roughness: 0.25,
      metalness: 0.78,
    });
    const crownBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.095, 0.065, 6),
      goldMat
    );
    crownBase.position.set(0, 0.305, 0.01);
    crownBase.castShadow = true;
    headGroup.add(crownBase);

    for (let i = 0; i < 4; i += 1) {
      const ang = (i * Math.PI) / 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.075, 5), goldMat);
      spike.position.set(Math.cos(ang) * 0.085, 0.355, 0.01 + Math.sin(ang) * 0.085);
      headGroup.add(spike);
    }

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.3,
      metalness: 0.55,
    });
    [-0.09, 0.09].forEach((gx) => {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.016), frameMat);
      rim.position.set(gx, -0.01, 0.255);
      headGroup.add(rim);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.016, 0.016), frameMat);
    bridge.position.set(0, -0.005, 0.255);
    headGroup.add(bridge);
  } else if (config.accessory === 'dev_headset') {
    // Headset jurutera kod dengan mikrofon sisi bercahaya hijau zamrud untuk Lina
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.65,
    });
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.02, 8, 18, Math.PI),
      darkMat
    );
    band.position.y = 0.03;
    headGroup.add(band);

    [-0.27, 0.27].forEach((hx) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 12), darkMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(hx, 0.01, 0);
      headGroup.add(cup);

      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.055, 10), ledMat);
      ring.rotation.z = Math.PI / 2;
      ring.position.set(hx, 0.01, 0);
      headGroup.add(ring);
    });

    const micArm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.22), darkMat);
    micArm.position.set(-0.22, -0.06, 0.14);
    micArm.rotation.y = 0.35;
    headGroup.add(micArm);
  }

  return headGroup;
}

/**
 * Penyelaras perkongsian titik aktiviti supaya dua staf tidak bertindih di titik sama
 * (contohnya Dispenser Air di lounge).
 */
export class ActivitySpotCoordinator {
  constructor() {
    this.occupiedBySpot = new Map();
  }

  isOccupiedByOther(spotId, characterId) {
    const holder = this.occupiedBySpot.get(spotId);
    return Boolean(holder && holder !== characterId);
  }

  reserve(spotId, characterId) {
    if (!spotId) return false;
    if (this.isOccupiedByOther(spotId, characterId)) return false;
    this.occupiedBySpot.set(spotId, characterId);
    return true;
  }

  release(spotId, characterId) {
    if (!spotId) return;
    if (this.occupiedBySpot.get(spotId) === characterId) {
      this.occupiedBySpot.delete(spotId);
    }
  }

  releaseAllFor(characterId) {
    for (const [spotId, holder] of this.occupiedBySpot.entries()) {
      if (holder === characterId) {
        this.occupiedBySpot.delete(spotId);
      }
    }
  }
}

/**
 * Kelas ChibiCharacter menguruskan mesh 3D, animasi prosedural yang hidup,
 * rondaan/aktiviti autonomi semasa Rehat, keutamaan mutlak tugasan AI, dan label CSS2D.
 */
export class ChibiCharacter {
  constructor(config, onStateChange, onSelect, activityCoordinator = null) {
    this.config = config;
    this.id = config.id;
    this.onStateChange = onStateChange;
    this.onSelect = onSelect;
    this.activityCoordinator = activityCoordinator;

    this.targetMode = config.initialState; // 'work' | 'rest'
    this.activity = config.initialState; // 'work' | 'rest' | 'idle_activity' | 'walking'
    this.walkGoal = config.initialState === 'work' ? 'work' : 'sofa'; // 'work' | 'sofa' | 'idle_activity'
    this.waypoints = [];
    this.walkSpeed = 4.15;
    this.phaseOffset = Math.random() * Math.PI * 2;
    this.walkCycle = 0;

    this.isSelected = false;
    this.isHovered = false;
    this.isAiProcessing = false;
    this.taskBadgeText = null;
    this._bubbleTimer = null;

    // Sokongan Mod Kolaborasi / Huddle di pusat pejabat (Fasa 8)
    this.huddleSpot = null;
    this.huddleLookTarget = { x: 0, z: 0 };
    this.isSpeakingInHuddle = false;
    this.huddleLabel = 'Berbincang';

    // Aktiviti autonomi semasa Rehat
    this.eligibleSpots = [
      ...COMMON_ACTIVITY_SPOTS,
      ...(ROOM_ACTIVITY_SPOTS[this.id] || []),
    ];
    this.reservedSpotId = null;
    this.activeIdleSpot = null;
    this.pendingSpot = null;
    this.lastVisitedSpotId = null;
    this.idleCountdown =
      this.targetMode === 'rest' ? randomRange(10, 22) : 0;

    // Pemasa pandangan kepala semula jadi semasa duduk rehat di sofa
    this.glanceTimer = randomRange(1.8, 4.5);
    this.glanceTargetY = 0;
    this.glanceTargetZ = 0;

    // Laluan standard dari lorong utama (z = 0.0) ke meja kerja & sofa
    this._corridorToWorkPath = this._deriveCorridorToWork();
    this._corridorToRestPath = this._deriveCorridorToRest();

    this.group = new THREE.Group();
    this.group.name = `Character_${config.id}`;

    this.bodyRoot = new THREE.Group();
    this.group.add(this.bodyRoot);

    this._buildMesh();
    this._buildHitBox();
    this._buildSelectionRing();
    this._buildNameLabel();

    // Tag semua anak mesh dengan characterId untuk Raycaster
    this.group.traverse((obj) => {
      if (obj !== this.selectionRing && obj !== this.selectionOuterRing) {
        obj.userData.characterId = this.id;
      }
    });

    // Letakkan pada kedudukan awal
    const startSeat =
      this.targetMode === 'work' ? config.workSeat : config.restSeat;
    this.group.position.set(startSeat.x, 0, startSeat.z);
    this.group.rotation.y = startSeat.rotY;

    this._updateLabelUI();
  }

  _deriveCorridorToWork() {
    const wtr = this.config.workToRestWaypoints || [];
    const firstCorridorIdx = wtr.findIndex((p) => Math.abs(p.z) < 0.05);
    const workLeg =
      firstCorridorIdx >= 0 ? wtr.slice(0, firstCorridorIdx + 1).reverse() : [];
    return [
      ...workLeg.map((p) => ({ x: p.x, z: p.z })),
      { x: this.config.workSeat.x, z: this.config.workSeat.z },
    ];
  }

  _deriveCorridorToRest() {
    const wtr = this.config.workToRestWaypoints || [];
    let lastCorridorIdx = -1;
    for (let i = wtr.length - 1; i >= 0; i--) {
      if (Math.abs(wtr[i].z) < 0.05) {
        lastCorridorIdx = i;
        break;
      }
    }
    const restLeg = lastCorridorIdx >= 0 ? wtr.slice(lastCorridorIdx) : [];
    return [
      ...restLeg.map((p) => ({ x: p.x, z: p.z })),
      { x: this.config.restSeat.x, z: this.config.restSeat.z },
    ];
  }

  _buildMesh() {
    const { shirtColor, pantsColor, skinColor } = this.config;

    const shirtMat = new THREE.MeshStandardMaterial({
      color: shirtColor,
      roughness: 0.65,
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: pantsColor,
      roughness: 0.78,
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.6,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: skinColor,
      roughness: 0.65,
    });

    // Kumpulan bahagian atas badan (pivot di pinggang y = 0.36) untuk nafas & kecondongan semula jadi
    this.torsoGroup = new THREE.Group();
    this.torsoGroup.position.y = 0.36;
    this.bodyRoot.add(this.torsoGroup);

    // Badan (torso chibi sedikit meruncing ke atas)
    this.torsoMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.21, 0.44, 12),
      shirtMat
    );
    this.torsoMesh.position.y = 0.22;
    this.torsoMesh.castShadow = true;
    this.torsoMesh.receiveShadow = true;
    this.torsoGroup.add(this.torsoMesh);

    // Kolar putih kecil
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.14, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 })
    );
    collar.position.y = 0.45;
    this.torsoGroup.add(collar);

    // Tali leher rasmi kecil untuk Aiman (Penyelaras SRM)
    if (this.config.accessory === 'tie') {
      const tie = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.24, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
      );
      tie.position.set(0, 0.3, 0.185);
      this.torsoGroup.add(tie);
    }

    // Kepala chibi
    this.headGroup = buildChibiHead(this.config);
    this.torsoGroup.add(this.headGroup);

    // Tangan kiri & kanan (pivot di bahu, relatif kepada torsoGroup)
    const createArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.225, 0.39, 0);

      const sleeve = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.055, 0.18, 6, 8),
        shirtMat
      );
      sleeve.position.y = -0.12;
      sleeve.castShadow = true;
      pivot.add(sleeve);

      const hand = new THREE.Mesh(
        new THREE.SphereGeometry(0.052, 8, 8),
        skinMat
      );
      hand.position.y = -0.25;
      hand.castShadow = true;
      pivot.add(hand);

      return pivot;
    };

    this.leftArm = createArm(-1);
    this.rightArm = createArm(1);
    this.torsoGroup.add(this.leftArm, this.rightArm);

    // Prop cawan air mini di tangan kanan (kelihatan semasa aktiviti Minum Air)
    const cupGroup = new THREE.Group();
    const cupBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.034, 0.09, 10),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        roughness: 0.3,
      })
    );
    const waterTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.01, 10),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.18,
      })
    );
    waterTop.position.y = 0.035;
    cupGroup.add(cupBody, waterTop);
    cupGroup.position.set(0, -0.27, 0.065);
    cupGroup.rotation.x = Math.PI / 2;
    cupGroup.visible = false;
    this.waterCupMesh = cupGroup;
    this.rightArm.add(cupGroup);

    // Kaki kiri & kanan (pivot di pinggul)
    const createLeg = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.095, 0.36, 0);

      const leg = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.062, 0.18, 6, 8),
        pantsMat
      );
      leg.position.y = -0.15;
      leg.castShadow = true;
      pivot.add(leg);

      const shoe = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.08, 0.18),
        shoeMat
      );
      shoe.position.set(0, -0.32, 0.03);
      shoe.castShadow = true;
      pivot.add(shoe);

      return pivot;
    };

    this.leftLeg = createLeg(-1);
    this.rightLeg = createLeg(1);
    this.bodyRoot.add(this.leftLeg, this.rightLeg);
  }

  _buildHitBox() {
    // Silinder halimunan luas supaya klik Raycaster mudah & tepat walaupun karakter sedang berjalan
    const hitGeo = new THREE.CylinderGeometry(0.56, 0.56, 1.64, 14);
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });
    this.hitMesh = new THREE.Mesh(hitGeo, hitMat);
    this.hitMesh.position.y = 0.82;
    this.hitMesh.userData.characterId = this.id;
    this.bodyRoot.add(this.hitMesh);
  }

  _buildSelectionRing() {
    const accent = new THREE.Color(this.config.accentColor);

    const ringGeo = new THREE.RingGeometry(0.46, 0.57, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: accent,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.selectionRing = new THREE.Mesh(ringGeo, ringMat);
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.selectionRing.position.y = 0.035;
    this.selectionRing.raycast = () => {};
    this.group.add(this.selectionRing);

    const outerGeo = new THREE.RingGeometry(0.58, 0.65, 32);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.selectionOuterRing = new THREE.Mesh(outerGeo, outerMat);
    this.selectionOuterRing.rotation.x = -Math.PI / 2;
    this.selectionOuterRing.position.y = 0.033;
    this.selectionOuterRing.raycast = () => {};
    this.group.add(this.selectionOuterRing);
  }

  _buildNameLabel() {
    const wrapper = document.createElement('div');
    wrapper.className = 'character-tag-stack';

    const bubble = document.createElement('div');
    bubble.className = 'character-bubble';
    bubble.hidden = true;
    wrapper.appendChild(bubble);

    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'character-label';
    el.title = `Klik untuk buka panel tugas ${this.config.name}`;
    el.innerHTML = `
      <span class="label-dot" style="background:${this.config.accentColor}"></span>
      <span class="label-name">${this.config.name}</span>
      <span class="label-status"></span>
    `;
    // Halang OrbitControls daripada memintas sentuhan/klik pada lencana karakter bergerak
    el.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
    });
    el.addEventListener('click', (event) => {
      event.stopPropagation();
      if (this.onSelect) this.onSelect(this);
    });
    wrapper.appendChild(el);

    this.bubbleEl = bubble;
    this.labelEl = el;
    this.labelStatusEl = el.querySelector('.label-status');

    const labelObj = new CSS2DObject(wrapper);
    labelObj.position.set(0, 1.68, 0);
    this.bodyRoot.add(labelObj);
  }

  setSelected(selected) {
    this.isSelected = Boolean(selected);
    if (this.labelEl) {
      this.labelEl.classList.toggle('is-selected', this.isSelected);
    }
  }

  setHovered(hovered) {
    this.isHovered = Boolean(hovered);
    if (this.labelEl) {
      this.labelEl.classList.toggle('is-hovered', this.isHovered);
    }
  }

  setAiProcessing(processing) {
    this.isAiProcessing = Boolean(processing);
  }

  setTaskBadge(text) {
    this.taskBadgeText = text || null;
    this._updateLabelUI();
  }

  showBubble(text, durationMs = 3400) {
    if (!this.bubbleEl) return;
    if (this._bubbleTimer) {
      clearTimeout(this._bubbleTimer);
      this._bubbleTimer = null;
    }
    this.bubbleEl.textContent = text;
    this.bubbleEl.hidden = false;
    this.bubbleEl.classList.remove('is-visible');
    void this.bubbleEl.offsetWidth;
    this.bubbleEl.classList.add('is-visible');

    this._bubbleTimer = window.setTimeout(() => {
      this.bubbleEl.classList.remove('is-visible');
      this._bubbleTimer = window.setTimeout(() => {
        this.bubbleEl.hidden = true;
      }, 220);
    }, durationMs);
  }

  getActivityDescription() {
    if (this.activity === 'collaborate') {
      return this.isSpeakingInHuddle
        ? 'Sedang berkongsi idea & berbincang bersama pasukan AI.'
        : 'Sedang mendengar & berkolaborasi di zon mesyuarat pasukan.';
    }
    if (this.activity === 'work') {
      return 'Sedang bekerja di meja komputer.';
    }
    if (this.activity === 'idle_activity' && this.activeIdleSpot) {
      return this.activeIdleSpot.sidebarDetail;
    }
    if (this.activity === 'walking') {
      if (this.walkGoal === 'collaborate') {
        return 'Sedang menuju ke zon mesyuarat untuk bekerjasama...';
      }
      if (this.walkGoal === 'work') {
        return 'Sedang berjalan menuju ke meja kerja...';
      }
      if (this.walkGoal === 'idle_activity' && this.pendingSpot) {
        return this.pendingSpot.walkDetail;
      }
      return 'Sedang berjalan pulang ke sofa rehat...';
    }
    return 'Sedang berehat santai di sofa.';
  }

  _updateLabelUI() {
    if (!this.labelStatusEl) return;

    const stateAttr = this.taskBadgeText
      ? 'task'
      : this.activity === 'collaborate'
        ? 'task'
        : this.activity === 'idle_activity'
          ? 'idle_activity'
          : this.activity;
    this.labelEl.dataset.state = stateAttr;

    if (this.taskBadgeText) {
      this.labelStatusEl.textContent = this.taskBadgeText;
    } else if (this.activity === 'collaborate') {
      this.labelStatusEl.textContent = this.isSpeakingInHuddle
        ? 'Bercakap...'
        : this.huddleLabel || 'Kolaborasi';
    } else if (this.activity === 'work') {
      this.labelStatusEl.textContent = 'Kerja';
    } else if (this.activity === 'idle_activity' && this.activeIdleSpot) {
      this.labelStatusEl.textContent = this.activeIdleSpot.label;
    } else if (this.activity === 'rest') {
      this.labelStatusEl.textContent = 'Rehat';
    } else if (this.walkGoal === 'collaborate') {
      this.labelStatusEl.textContent = 'Ke Mesyuarat';
    } else if (this.walkGoal === 'work') {
      this.labelStatusEl.textContent = 'Ke Meja';
    } else if (this.walkGoal === 'idle_activity' && this.pendingSpot) {
      this.labelStatusEl.textContent = this.pendingSpot.walkLabel;
    } else {
      this.labelStatusEl.textContent = 'Ke Sofa';
    }
  }

  /**
   * Memanggil karakter berjalan ke kerusi persidangan di Bilik Mesyuarat Eksekutif
   * untuk kolaborasi / deep research / mesyuarat pasukan secara visual.
   */
  goToHuddle(seatOrPos, lookTarget = { x: -3.2, z: 4.75 }, label = 'Mesyuarat') {
    this.targetMode = 'work';
    this.idleCountdown = 0;
    this._releaseReservedSpot();
    this.activeIdleSpot = null;
    this.pendingSpot = null;
    if (this.waterCupMesh) this.waterCupMesh.visible = false;

    this.huddleSpot = {
      x: seatOrPos.x,
      z: seatOrPos.z,
      rotY: typeof seatOrPos.rotY === 'number' ? seatOrPos.rotY : null,
      isSeated: Boolean(seatOrPos.approach),
    };
    this.huddleLookTarget = { x: lookTarget.x, z: lookTarget.z };
    this.huddleLabel = label;
    this.isSpeakingInHuddle = false;

    const distToSpot = Math.hypot(
      this.group.position.x - seatOrPos.x,
      this.group.position.z - seatOrPos.z
    );
    if (distToSpot < 0.22) {
      this.activity = 'collaborate';
      this.walkGoal = 'collaborate';
      this.waypoints = [];
      this._updateLabelUI();
      if (this.onStateChange) this.onStateChange(this);
      return;
    }

    this.walkGoal = 'collaborate';
    const approachPath = Array.isArray(seatOrPos.approach) && seatOrPos.approach.length > 0
      ? seatOrPos.approach
      : [
          { x: seatOrPos.x, z: 0.0 },
          { x: seatOrPos.x, z: seatOrPos.z },
        ];
    this.waypoints = buildCleanRoute(
      this.group.position.x,
      this.group.position.z,
      approachPath
    );
    this.activity = 'walking';
    this._updateLabelUI();
    if (this.onStateChange) this.onStateChange(this);
  }

  setHuddleSpeaking(isSpeaking, lookAtPos = null) {
    this.isSpeakingInHuddle = Boolean(isSpeaking);
    if (lookAtPos && typeof lookAtPos.x === 'number' && typeof lookAtPos.z === 'number') {
      this.huddleLookTarget = { x: lookAtPos.x, z: lookAtPos.z };
    }
    this._updateLabelUI();
  }

  leaveHuddle(nextMode = 'rest') {
    this.huddleSpot = null;
    this.isSpeakingInHuddle = false;
    this.setTaskBadge(null);
    this.setMode(nextMode);
  }

  _releaseReservedSpot() {
    if (this.reservedSpotId && this.activityCoordinator) {
      this.activityCoordinator.release(this.reservedSpotId, this.id);
    }
    this.reservedSpotId = null;
  }

  /**
   * Memilih titik aktiviti rawak yang kosong (tidak diduduki staf lain) dan mula berjalan ke sana.
   */
  _startNextIdleActivity(preferSofa = false) {
    if (this.targetMode !== 'rest') return;

    // Jika sedang di titik aktiviti, lepaskan tempahan terdahulu
    const prevSpotId = this.activeIdleSpot ? this.activeIdleSpot.id : null;
    if (prevSpotId) {
      this.lastVisitedSpotId = prevSpotId;
    }
    this._releaseReservedSpot();
    this.activeIdleSpot = null;
    this.pendingSpot = null;
    if (this.waterCupMesh) this.waterCupMesh.visible = false;

    // Selepas selesai aktiviti berdiri, 65% pulang ke sofa, 35% jalan ke titik aktiviti lain
    if (preferSofa && Math.random() < 0.65) {
      this._walkToSofa();
      return;
    }

    // Tapis titik aktiviti yang tidak bertindih dengan staf lain
    const available = this.eligibleSpots.filter((spot) => {
      if (spot.id === prevSpotId) return false;
      if (
        this.activityCoordinator &&
        this.activityCoordinator.isOccupiedByOther(spot.id, this.id)
      ) {
        return false;
      }
      return true;
    });

    if (available.length === 0) {
      if (this.activity !== 'rest') {
        this._walkToSofa();
      } else {
        this.idleCountdown = randomRange(10, 22);
      }
      return;
    }

    // Elakkan ulang titik yang sama berturut-turut jika ada pilihan lain
    const freshChoices = available.filter(
      (s) => s.id !== this.lastVisitedSpotId
    );
    const pool = freshChoices.length > 0 ? freshChoices : available;
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    if (
      this.activityCoordinator &&
      !this.activityCoordinator.reserve(chosen.id, this.id)
    ) {
      this.idleCountdown = randomRange(10, 22);
      return;
    }

    this.reservedSpotId = chosen.id;
    this.pendingSpot = chosen;
    this.walkGoal = 'idle_activity';
    this.waypoints = buildCleanRoute(
      this.group.position.x,
      this.group.position.z,
      chosen.corridorPath
    );
    this.activity = 'walking';
    this._updateLabelUI();
    if (this.onStateChange) this.onStateChange(this);
  }

  _walkToSofa() {
    this._releaseReservedSpot();
    this.activeIdleSpot = null;
    this.pendingSpot = null;
    if (this.waterCupMesh) this.waterCupMesh.visible = false;

    this.walkGoal = 'sofa';
    this.waypoints = buildCleanRoute(
      this.group.position.x,
      this.group.position.z,
      this._corridorToRestPath
    );
    this.activity = 'walking';
    this._updateLabelUI();
    if (this.onStateChange) this.onStateChange(this);
  }

  /**
   * Menetapkan mod sasaran ('work' atau 'rest') dengan keutamaan mutlak kepada tugasan AI / Kerja.
   */
  setMode(newMode) {
    if (newMode !== 'work' && newMode !== 'rest') return;

    if (newMode === 'work') {
      // Batalkan sebarang aktiviti santai / rondaan / huddle serta-merta!
      this.targetMode = 'work';
      this.huddleSpot = null;
      this.isSpeakingInHuddle = false;
      this.idleCountdown = 0;
      this._releaseReservedSpot();
      this.activeIdleSpot = null;
      this.pendingSpot = null;
      if (this.waterCupMesh) this.waterCupMesh.visible = false;

      if (this.activity === 'work') {
        this._updateLabelUI();
        return;
      }

      this.walkGoal = 'work';
      this.waypoints = buildCleanRoute(
        this.group.position.x,
        this.group.position.z,
        this._corridorToWorkPath
      );
      this.activity = 'walking';
      this._updateLabelUI();
      if (this.onStateChange) this.onStateChange(this);
      return;
    }

    // Mod Rehat
    if (
      this.targetMode === 'rest' &&
      (this.activity === 'rest' ||
        this.activity === 'idle_activity' ||
        (this.activity === 'walking' && this.walkGoal !== 'work'))
    ) {
      return;
    }

    this.targetMode = 'rest';
    this.isAiProcessing = false;
    this.huddleSpot = null;
    this.isSpeakingInHuddle = false;
    this._walkToSofa();
  }

  dispose() {
    if (this._bubbleTimer) {
      clearTimeout(this._bubbleTimer);
      this._bubbleTimer = null;
    }
    if (this.labelEl?.parentElement) {
      this.labelEl.parentElement.remove();
    }
    this._releaseReservedSpot();
  }

  update(delta, elapsedTime) {
    const dt = Math.min(delta, 0.05);
    const t = elapsedTime + this.phaseOffset;

    // 1. Animasi gelang pilihan / hover di lantai bawah karakter
    if (this.selectionRing && this.selectionOuterRing) {
      const targetOpacity = this.isSelected ? 0.88 : this.isHovered ? 0.45 : 0;
      const targetOuter = this.isSelected ? 0.38 : this.isHovered ? 0.16 : 0;
      this.selectionRing.material.opacity = THREE.MathUtils.lerp(
        this.selectionRing.material.opacity,
        targetOpacity,
        dt * 12
      );
      this.selectionOuterRing.material.opacity = THREE.MathUtils.lerp(
        this.selectionOuterRing.material.opacity,
        targetOuter,
        dt * 12
      );
      const pulse = this.isSelected
        ? 1 + Math.sin(elapsedTime * 4.5) * 0.06
        : 1;
      this.selectionRing.scale.setScalar(pulse);
      this.selectionOuterRing.scale.setScalar(pulse * 1.04);
    }

    // 2. Keadaan BERJALAN (mengikut waypoints)
    if (this.activity === 'walking' && this.waypoints.length > 0) {
      const nextPt = this.waypoints[0];
      const dx = nextPt.x - this.group.position.x;
      const dz = nextPt.z - this.group.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist <= this.walkSpeed * dt + 0.04) {
        this.group.position.x = nextPt.x;
        this.group.position.z = nextPt.z;
        this.waypoints.shift();

        if (this.waypoints.length === 0) {
          if (this.walkGoal === 'collaborate') {
            this.activity = 'collaborate';
            this.idleCountdown = 0;
          } else if (this.walkGoal === 'work') {
            this.activity = 'work';
            this.idleCountdown = 0;
          } else if (this.walkGoal === 'idle_activity' && this.pendingSpot) {
            this.activity = 'idle_activity';
            this.activeIdleSpot = this.pendingSpot;
            this.pendingSpot = null;
            this.idleCountdown = randomRange(5, 10);
            if (this.waterCupMesh) {
              this.waterCupMesh.visible = this.activeIdleSpot.pose === 'drink';
            }
          } else {
            this.activity = 'rest';
            this.activeIdleSpot = null;
            this.idleCountdown = randomRange(10, 22);
            this.glanceTimer = randomRange(1.8, 4.0);
          }
          this._updateLabelUI();
          if (this.onStateChange) this.onStateChange(this);
        }
      } else {
        const vx = (dx / dist) * this.walkSpeed;
        const vz = (dz / dist) * this.walkSpeed;
        this.group.position.x += vx * dt;
        this.group.position.z += vz * dt;

        const targetAngle = Math.atan2(dx, dz);
        this.group.rotation.y = lerpAngle(
          this.group.rotation.y,
          targetAngle,
          Math.min(1, dt * 12)
        );
      }

      // Animasi prosedural berjalan: hayunan kaki/lengan berselang-seli & lantunan badan lembut
      this.walkCycle += dt * 11.5;
      const swing = Math.sin(this.walkCycle);
      const bounce = Math.abs(Math.cos(this.walkCycle)) * 0.068;

      this.bodyRoot.position.y = THREE.MathUtils.lerp(
        this.bodyRoot.position.y,
        bounce,
        dt * 15
      );
      this.torsoGroup.position.y = THREE.MathUtils.lerp(
        this.torsoGroup.position.y,
        0.36,
        dt * 12
      );
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(
        this.torsoGroup.rotation.x,
        0.065,
        dt * 10
      );
      this.torsoGroup.rotation.z = THREE.MathUtils.lerp(
        this.torsoGroup.rotation.z,
        swing * 0.045,
        dt * 12
      );
      this.torsoMesh.scale.set(1, 1, 1);

      this.leftLeg.rotation.x = THREE.MathUtils.lerp(
        this.leftLeg.rotation.x,
        swing * 0.7,
        dt * 16
      );
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(
        this.rightLeg.rotation.x,
        -swing * 0.7,
        dt * 16
      );
      this.leftArm.position.y = THREE.MathUtils.lerp(
        this.leftArm.position.y,
        0.39,
        dt * 12
      );
      this.rightArm.position.y = THREE.MathUtils.lerp(
        this.rightArm.position.y,
        0.39,
        dt * 12
      );
      this.leftArm.rotation.x = THREE.MathUtils.lerp(
        this.leftArm.rotation.x,
        -swing * 0.58,
        dt * 16
      );
      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        swing * 0.58,
        dt * 16
      );
      this.leftArm.rotation.z = THREE.MathUtils.lerp(
        this.leftArm.rotation.z,
        0.12,
        dt * 10
      );
      this.rightArm.rotation.z = THREE.MathUtils.lerp(
        this.rightArm.rotation.z,
        -0.12,
        dt * 10
      );
      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        0.02,
        dt * 10
      );
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        0,
        dt * 10
      );
      this.headGroup.rotation.z = THREE.MathUtils.lerp(
        this.headGroup.rotation.z,
        -swing * 0.03,
        dt * 10
      );
      return;
    }

    // 2b. Keadaan BERKOLABORASI / BERBINCANG DI ZON MESYUARAT
    if (this.activity === 'collaborate') {
      const breath = Math.sin(t * 2.4);
      const lookDx = this.huddleLookTarget.x - this.group.position.x;
      const lookDz = this.huddleLookTarget.z - this.group.position.z;
      const targetRot =
        Math.hypot(lookDx, lookDz) > 0.08
          ? Math.atan2(lookDx, lookDz)
          : this.group.rotation.y;

      this.group.rotation.y = lerpAngle(this.group.rotation.y, targetRot, dt * 8);

      const isSeatedMeeting = Boolean(this.huddleSpot?.isSeated);
      const talkBounce = this.isSpeakingInHuddle
        ? Math.abs(Math.sin(t * 7.5)) * (isSeatedMeeting ? 0.022 : 0.036)
        : 0;
      this.bodyRoot.position.y = THREE.MathUtils.lerp(
        this.bodyRoot.position.y,
        (isSeatedMeeting ? 0.16 : 0) + talkBounce,
        dt * 12
      );
      this.torsoGroup.position.y = THREE.MathUtils.lerp(
        this.torsoGroup.position.y,
        0.36 + breath * 0.01,
        dt * 10
      );
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(
        this.torsoGroup.rotation.x,
        this.isSpeakingInHuddle ? 0.08 + Math.sin(t * 5.2) * 0.03 : 0.03,
        dt * 8
      );
      this.torsoGroup.rotation.z = THREE.MathUtils.lerp(
        this.torsoGroup.rotation.z,
        this.isSpeakingInHuddle ? Math.sin(t * 4.5) * 0.045 : Math.sin(t * 1.3) * 0.018,
        dt * 8
      );
      this.torsoMesh.scale.set(
        1 + breath * 0.022,
        1 + breath * 0.026,
        1 + breath * 0.022
      );

      // Kaki duduk di kerusi persidangan Bilik Mesyuarat (atau berdiri jika bukan di kerusi)
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(
        this.leftLeg.rotation.x,
        isSeatedMeeting ? -1.32 : -0.04,
        dt * 10
      );
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(
        this.rightLeg.rotation.x,
        isSeatedMeeting ? -1.32 : 0.04,
        dt * 10
      );
      this.leftArm.position.y = THREE.MathUtils.lerp(this.leftArm.position.y, 0.39, dt * 10);
      this.rightArm.position.y = THREE.MathUtils.lerp(this.rightArm.position.y, 0.39, dt * 10);

      if (this.isSpeakingInHuddle) {
        // Gaya tangan aktif menerangkan idea semasa bercakap
        this.rightArm.rotation.x = THREE.MathUtils.lerp(
          this.rightArm.rotation.x,
          -0.95 + Math.sin(t * 8.2) * 0.35,
          dt * 14
        );
        this.leftArm.rotation.x = THREE.MathUtils.lerp(
          this.leftArm.rotation.x,
          -0.72 + Math.cos(t * 6.8) * 0.28,
          dt * 14
        );
        this.rightArm.rotation.z = THREE.MathUtils.lerp(
          this.rightArm.rotation.z,
          -0.25 - Math.sin(t * 5.2) * 0.14,
          dt * 10
        );
        this.leftArm.rotation.z = THREE.MathUtils.lerp(
          this.leftArm.rotation.z,
          0.25 + Math.cos(t * 5.2) * 0.14,
          dt * 10
        );
        this.headGroup.rotation.x = THREE.MathUtils.lerp(
          this.headGroup.rotation.x,
          Math.sin(t * 6.5) * 0.09,
          dt * 10
        );
        this.headGroup.rotation.y = THREE.MathUtils.lerp(
          this.headGroup.rotation.y,
          Math.sin(t * 2.6) * 0.2,
          dt * 8
        );
        this.headGroup.rotation.z = THREE.MathUtils.lerp(
          this.headGroup.rotation.z,
          Math.sin(t * 3.8) * 0.06,
          dt * 8
        );
      } else {
        // Gaya mendengar penuh perhatian & mengangguk sesekali
        this.rightArm.rotation.x = THREE.MathUtils.lerp(
          this.rightArm.rotation.x,
          -0.32 + Math.sin(t * 1.8) * 0.05,
          dt * 8
        );
        this.leftArm.rotation.x = THREE.MathUtils.lerp(
          this.leftArm.rotation.x,
          -0.28 + Math.cos(t * 1.5) * 0.04,
          dt * 8
        );
        this.rightArm.rotation.z = THREE.MathUtils.lerp(this.rightArm.rotation.z, -0.14, dt * 8);
        this.leftArm.rotation.z = THREE.MathUtils.lerp(this.leftArm.rotation.z, 0.14, dt * 8);
        this.headGroup.rotation.x = THREE.MathUtils.lerp(
          this.headGroup.rotation.x,
          0.03 + Math.max(0, Math.sin(t * 2.4)) * 0.1,
          dt * 7
        );
        this.headGroup.rotation.y = THREE.MathUtils.lerp(
          this.headGroup.rotation.y,
          Math.sin(t * 0.9) * 0.08,
          dt * 6
        );
        this.headGroup.rotation.z = THREE.MathUtils.lerp(this.headGroup.rotation.z, 0, dt * 6);
      }
      return;
    }

    // 3. Keadaan BEKERJA DI MEJA
    if (this.activity === 'work') {
      const breath = Math.sin(t * 2.5);
      const typingSpeed = this.isAiProcessing ? 16.5 : 13.0;
      const cadence = 0.72 + 0.28 * Math.sin(t * 2.6);

      this.group.rotation.y = lerpAngle(
        this.group.rotation.y,
        this.config.workSeat.rotY,
        dt * 10
      );
      this.bodyRoot.position.y = THREE.MathUtils.lerp(
        this.bodyRoot.position.y,
        0.15,
        dt * 10
      );
      this.torsoGroup.position.y = THREE.MathUtils.lerp(
        this.torsoGroup.position.y,
        0.36 + breath * 0.008,
        dt * 10
      );
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(
        this.torsoGroup.rotation.x,
        0.095 + breath * 0.012,
        dt * 8
      );
      this.torsoGroup.rotation.z = THREE.MathUtils.lerp(
        this.torsoGroup.rotation.z,
        Math.sin(t * 1.4) * 0.02,
        dt * 8
      );
      this.torsoMesh.scale.set(
        1 + breath * 0.02,
        1 + breath * 0.024,
        1 + breath * 0.02
      );

      // Kaki bengkok duduk
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(
        this.leftLeg.rotation.x,
        -1.35,
        dt * 10
      );
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(
        this.rightLeg.rotation.x,
        -1.35,
        dt * 10
      );

      // Kedua-dua tangan aktif menaip di atas papan kekunci
      const typeLeft = -1.02 + Math.sin(t * typingSpeed) * 0.16 * cadence;
      const typeRight = -1.02 + Math.cos(t * typingSpeed) * 0.16 * cadence;
      this.leftArm.position.y = THREE.MathUtils.lerp(
        this.leftArm.position.y,
        0.39 + breath * 0.006,
        dt * 10
      );
      this.rightArm.position.y = THREE.MathUtils.lerp(
        this.rightArm.position.y,
        0.39 + breath * 0.006,
        dt * 10
      );
      this.leftArm.rotation.x = THREE.MathUtils.lerp(
        this.leftArm.rotation.x,
        typeLeft,
        dt * 18
      );
      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        typeRight,
        dt * 18
      );
      this.leftArm.rotation.z = THREE.MathUtils.lerp(
        this.leftArm.rotation.z,
        -0.2 + Math.sin(t * 4.5) * 0.04,
        dt * 10
      );
      this.rightArm.rotation.z = THREE.MathUtils.lerp(
        this.rightArm.rotation.z,
        0.2 - Math.cos(t * 4.5) * 0.04,
        dt * 10
      );

      // Kepala mengangguk fokus ke skrin monitor
      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        0.09 + Math.sin(t * 2.8) * 0.048,
        dt * 8
      );
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        Math.sin(t * 1.05) * 0.11,
        dt * 6
      );
      this.headGroup.rotation.z = THREE.MathUtils.lerp(
        this.headGroup.rotation.z,
        Math.sin(t * 0.8) * 0.025,
        dt * 6
      );
      return;
    }

    // 4. Keadaan MEMERIKSA / BERDIRI AKTIF (Aktiviti Autonomi Semasa Rehat)
    if (this.activity === 'idle_activity' && this.activeIdleSpot) {
      const breath = Math.sin(t * 2.1);
      const isDrink = this.activeIdleSpot.pose === 'drink';

      this.group.rotation.y = lerpAngle(
        this.group.rotation.y,
        this.activeIdleSpot.position.rotY,
        dt * 9
      );
      this.bodyRoot.position.y = THREE.MathUtils.lerp(
        this.bodyRoot.position.y,
        0,
        dt * 10
      );
      this.torsoGroup.position.y = THREE.MathUtils.lerp(
        this.torsoGroup.position.y,
        0.36 + breath * 0.01,
        dt * 10
      );
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(
        this.torsoGroup.rotation.x,
        isDrink ? -0.02 : 0.03,
        dt * 8
      );
      this.torsoGroup.rotation.z = THREE.MathUtils.lerp(
        this.torsoGroup.rotation.z,
        Math.sin(t * 1.1) * 0.025,
        dt * 6
      );
      this.torsoMesh.scale.set(
        1 + breath * 0.024,
        1 + breath * 0.028,
        1 + breath * 0.024
      );

      // Kaki berdiri santai
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(
        this.leftLeg.rotation.x,
        -0.04,
        dt * 10
      );
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(
        this.rightLeg.rotation.x,
        0.04,
        dt * 10
      );

      this.leftArm.position.y = THREE.MathUtils.lerp(
        this.leftArm.position.y,
        0.39 + breath * 0.008,
        dt * 10
      );
      this.rightArm.position.y = THREE.MathUtils.lerp(
        this.rightArm.position.y,
        0.39 + breath * 0.008,
        dt * 10
      );

      if (isDrink) {
        // Memegang cawan air dan menghirup perlahan-lahan
        const sipWave = Math.max(0, Math.sin(t * 1.55));
        this.rightArm.rotation.x = THREE.MathUtils.lerp(
          this.rightArm.rotation.x,
          -0.84 - sipWave * 0.48,
          dt * 9
        );
        this.rightArm.rotation.z = THREE.MathUtils.lerp(
          this.rightArm.rotation.z,
          0.16 + sipWave * 0.14,
          dt * 9
        );
        this.leftArm.rotation.x = THREE.MathUtils.lerp(
          this.leftArm.rotation.x,
          -0.12,
          dt * 8
        );
        this.leftArm.rotation.z = THREE.MathUtils.lerp(
          this.leftArm.rotation.z,
          0.16,
          dt * 8
        );
        this.headGroup.rotation.x = THREE.MathUtils.lerp(
          this.headGroup.rotation.x,
          -0.04 - sipWave * 0.15 + Math.sin(t * 2.0) * 0.03,
          dt * 7
        );
        this.headGroup.rotation.y = THREE.MathUtils.lerp(
          this.headGroup.rotation.y,
          Math.sin(t * 0.7) * 0.12,
          dt * 5
        );
        this.headGroup.rotation.z = THREE.MathUtils.lerp(
          this.headGroup.rotation.z,
          0,
          dt * 6
        );
      } else {
        // Gaya memeriksa papan/rak/studio dengan tangan terangkat sedikit & mengangguk perlahan
        this.rightArm.rotation.x = THREE.MathUtils.lerp(
          this.rightArm.rotation.x,
          -0.78 + Math.sin(t * 1.9) * 0.11,
          dt * 9
        );
        this.rightArm.rotation.z = THREE.MathUtils.lerp(
          this.rightArm.rotation.z,
          0.15,
          dt * 8
        );
        this.leftArm.rotation.x = THREE.MathUtils.lerp(
          this.leftArm.rotation.x,
          -0.24 + Math.cos(t * 1.3) * 0.05,
          dt * 8
        );
        this.leftArm.rotation.z = THREE.MathUtils.lerp(
          this.leftArm.rotation.z,
          0.16,
          dt * 8
        );
        this.headGroup.rotation.x = THREE.MathUtils.lerp(
          this.headGroup.rotation.x,
          -0.09 + Math.sin(t * 2.2) * 0.075,
          dt * 7
        );
        this.headGroup.rotation.y = THREE.MathUtils.lerp(
          this.headGroup.rotation.y,
          Math.sin(t * 0.9) * 0.24,
          dt * 5
        );
        this.headGroup.rotation.z = THREE.MathUtils.lerp(
          this.headGroup.rotation.z,
          Math.sin(t * 0.65) * 0.05,
          dt * 5
        );
      }

      // Pemasa aktiviti berdiri (5 hingga 10 saat)
      if (this.targetMode === 'rest') {
        this.idleCountdown -= dt;
        if (this.idleCountdown <= 0) {
          this._startNextIdleActivity(true);
        }
      }
      return;
    }

    // 5. Keadaan DUDUK REHAT DI SOFA
    if (this.activity === 'rest') {
      const breath = Math.sin(t * 1.85);

      this.group.rotation.y = lerpAngle(
        this.group.rotation.y,
        this.config.restSeat.rotY,
        dt * 9
      );
      this.bodyRoot.position.y = THREE.MathUtils.lerp(
        this.bodyRoot.position.y,
        0.19,
        dt * 10
      );

      // Gerakan bernafas halus (naik turun dada & bahu)
      this.torsoGroup.position.y = THREE.MathUtils.lerp(
        this.torsoGroup.position.y,
        0.36 + breath * 0.011,
        dt * 10
      );
      this.torsoGroup.rotation.x = THREE.MathUtils.lerp(
        this.torsoGroup.rotation.x,
        -0.055 + breath * 0.014,
        dt * 8
      );
      this.torsoGroup.rotation.z = THREE.MathUtils.lerp(
        this.torsoGroup.rotation.z,
        0,
        dt * 8
      );
      this.torsoMesh.scale.set(
        1 + breath * 0.028,
        1 + breath * 0.032,
        1 + breath * 0.028
      );

      // Kaki duduk santai
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(
        this.leftLeg.rotation.x,
        -1.28,
        dt * 10
      );
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(
        this.rightLeg.rotation.x,
        -1.15,
        dt * 10
      );

      // Bahu & tangan berehat mengikut rentak pernafasan
      this.leftArm.position.y = THREE.MathUtils.lerp(
        this.leftArm.position.y,
        0.39 + breath * 0.009,
        dt * 10
      );
      this.rightArm.position.y = THREE.MathUtils.lerp(
        this.rightArm.position.y,
        0.39 + breath * 0.009,
        dt * 10
      );
      this.leftArm.rotation.x = THREE.MathUtils.lerp(
        this.leftArm.rotation.x,
        -0.25 + breath * 0.03,
        dt * 8
      );
      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        -0.25 + breath * 0.03,
        dt * 8
      );
      this.leftArm.rotation.z = THREE.MathUtils.lerp(
        this.leftArm.rotation.z,
        0.28,
        dt * 8
      );
      this.rightArm.rotation.z = THREE.MathUtils.lerp(
        this.rightArm.rotation.z,
        -0.28,
        dt * 8
      );

      // Sekali-sekala menoleh kepala ke kiri/kanan melihat staf lain di sofa
      this.glanceTimer -= dt;
      if (this.glanceTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.36) {
          this.glanceTargetY = randomRange(0.28, 0.52); // Toleh kiri
          this.glanceTargetZ = -0.05;
        } else if (roll < 0.72) {
          this.glanceTargetY = randomRange(-0.52, -0.28); // Toleh kanan
          this.glanceTargetZ = 0.05;
        } else {
          this.glanceTargetY = randomRange(-0.08, 0.08); // Pandang hadapan
          this.glanceTargetZ = 0;
        }
        this.glanceTimer = randomRange(2.4, 5.2);
      }

      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        -0.05 + breath * 0.032,
        dt * 6
      );
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        this.glanceTargetY,
        dt * 3.8
      );
      this.headGroup.rotation.z = THREE.MathUtils.lerp(
        this.headGroup.rotation.z,
        this.glanceTargetZ,
        dt * 4.0
      );

      // Pemasa rawak individu (10 hingga 22 saat) untuk bangun & lakukan aktiviti autonomi
      if (this.targetMode === 'rest') {
        this.idleCountdown -= dt;
        if (this.idleCountdown <= 0) {
          this._startNextIdleActivity(false);
        }
      }
    }
  }
}
