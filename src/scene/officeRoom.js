import * as THREE from 'three';
import { ROOM, PERSONAL_PALETTE } from './config.js';

/**
 * Membina lapisan papan lantai kayu cerah minimalis merentasi keseluruhan ibu pejabat.
 */
function createLightWoodFloor(width, depth) {
  const plankGroup = new THREE.Group();
  const plankCount = 15;
  const plankDepth = depth / plankCount;
  const shades = [0xf2eadf, 0xede3d5, 0xf5efe6, 0xeae0d1];

  const materials = shades.map(
    (color) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.78,
        metalness: 0.02,
      })
  );

  for (let i = 0; i < plankCount; i++) {
    const zPos = -depth / 2 + plankDepth * (i + 0.5);
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.06, 0.014, plankDepth - 0.028),
      materials[i % materials.length]
    );
    plank.position.set(0, 0.002, zPos);
    plank.receiveShadow = true;
    plankGroup.add(plank);
  }

  return plankGroup;
}

/**
 * Membina lapisan lantai zon halus (subtle floor inlay) untuk membezakan setiap bilik secara moden.
 */
function createZoneFloorInlay(x, z, w, d, color, borderColor) {
  const group = new THREE.Group();

  const border = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.016, d),
    new THREE.MeshStandardMaterial({
      color: borderColor,
      roughness: 0.88,
    })
  );
  border.position.set(x, 0.008, z);
  border.receiveShadow = true;
  group.add(border);

  const inner = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.22, 0.018, d - 0.22),
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.9,
    })
  );
  inner.position.set(x, 0.01, z);
  inner.receiveShadow = true;
  group.add(inner);

  return group;
}

/**
 * Membina dinding pemisah kaca separuh tinggi (low glass partition)
 * dengan tapak solid rendah, kaca lutsinar cerah, dan bingkai aluminium minimalis.
 */
function createGlassPartition({
  x1,
  z1,
  x2,
  z2,
  height = ROOM.partitionHeight,
  accentColor = 0xcbd5e1,
}) {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const length = Math.hypot(dx, dz);
  if (length < 0.05) return new THREE.Group();

  const group = new THREE.Group();
  const midX = (x1 + x2) / 2;
  const midZ = (z1 + z2) / 2;
  const angle = Math.atan2(dx, dz);

  // Align sepanjang paksi Z tempatan kemudian putar ke sudut sebenar
  group.position.set(midX, 0, midZ);
  group.rotation.y = angle;

  const baseHeight = 0.4;
  const topRailHeight = 0.06;
  const glassHeight = Math.max(0.4, height - baseHeight - topRailHeight);

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.65,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.42,
  });
  const accentTrimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.5,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.34,
    roughness: 0.08,
    metalness: 0.05,
    transmission: 0.15,
    depthWrite: false,
  });

  // Tapak bawah solid
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, baseHeight, length),
    baseMat
  );
  base.position.y = baseHeight / 2;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Jalur aksen nipis di atas tapak
  const accentLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.125, 0.035, length),
    accentTrimMat
  );
  accentLine.position.y = baseHeight + 0.015;
  group.add(accentLine);

  // Panel kaca separuh tinggi
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(0.035, glassHeight, Math.max(0.05, length - 0.08)),
    glassMat
  );
  glass.position.y = baseHeight + glassHeight / 2;
  group.add(glass);

  // Rel atas nipis
  const topRail = new THREE.Mesh(
    new THREE.BoxGeometry(0.085, topRailHeight, length),
    frameMat
  );
  topRail.position.y = height - topRailHeight / 2;
  topRail.castShadow = true;
  group.add(topRail);

  // Tiang hujung (posts) + tiang tengah jika panjang
  const postPositions = [-length / 2 + 0.035, length / 2 - 0.035];
  if (length > 3.6) {
    postPositions.push(0);
  }
  postPositions.forEach((pz) => {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, height, 0.07),
      frameMat
    );
    post.position.set(0, height / 2, pz);
    post.castShadow = true;
    group.add(post);
  });

  return group;
}

/**
 * Membina pokok pasu hiasan low-poly moden.
 */
export function createPottedPlant(scale = 1, potColor = 0xd98a6c) {
  const group = new THREE.Group();

  const potMat = new THREE.MeshStandardMaterial({
    color: potColor,
    roughness: 0.72,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x4b382a,
    roughness: 0.95,
  });
  const leafMat1 = new THREE.MeshStandardMaterial({
    color: 0x4caf7d,
    roughness: 0.62,
    flatShading: true,
  });
  const leafMat2 = new THREE.MeshStandardMaterial({
    color: 0x3b8f64,
    roughness: 0.62,
    flatShading: true,
  });

  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.22, 0.44, 10),
    potMat
  );
  pot.position.y = 0.22;
  pot.castShadow = true;
  pot.receiveShadow = true;
  group.add(pot);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.33, 0.31, 0.07, 10),
    potMat
  );
  rim.position.y = 0.43;
  rim.castShadow = true;
  group.add(rim);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.27, 0.04, 10),
    soilMat
  );
  soil.position.y = 0.44;
  group.add(soil);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.042, 0.46, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4c3b, roughness: 0.85 })
  );
  stem.position.y = 0.64;
  stem.castShadow = true;
  group.add(stem);

  const foliageOffsets = [
    { x: 0, y: 1.02, z: 0, r: 0.32, mat: leafMat1 },
    { x: 0.17, y: 0.84, z: 0.11, r: 0.21, mat: leafMat2 },
    { x: -0.16, y: 0.86, z: -0.1, r: 0.22, mat: leafMat2 },
    { x: 0.04, y: 1.24, z: -0.04, r: 0.19, mat: leafMat1 },
  ];

  foliageOffsets.forEach((f) => {
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(f.r, 0), f.mat);
    bush.position.set(f.x, f.y, f.z);
    bush.castShadow = true;
    bush.receiveShadow = true;
    group.add(bush);
  });

  group.scale.setScalar(scale);
  return group;
}

/**
 * Membina tingkap moden bercahaya siang lembut.
 */
function createWindow(width = 2.4, height = 1.65) {
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xcbeafe,
    emissive: 0x93c5fd,
    emissiveIntensity: 0.38,
    roughness: 0.15,
    metalness: 0.05,
  });

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.05),
    glassMat
  );
  group.add(glass);

  const bar = 0.09;
  const topBar = new THREE.Mesh(
    new THREE.BoxGeometry(width + bar * 2, bar, 0.12),
    frameMat
  );
  topBar.position.y = height / 2 + bar / 2;

  const bottomSill = new THREE.Mesh(
    new THREE.BoxGeometry(width + bar * 2.5, bar, 0.22),
    frameMat
  );
  bottomSill.position.set(0, -height / 2 - bar / 2, 0.05);

  const leftBar = new THREE.Mesh(
    new THREE.BoxGeometry(bar, height + bar, 0.12),
    frameMat
  );
  leftBar.position.x = -width / 2 - bar / 2;

  const rightBar = new THREE.Mesh(
    new THREE.BoxGeometry(bar, height + bar, 0.12),
    frameMat
  );
  rightBar.position.x = width / 2 + bar / 2;

  const vDiv = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, height, 0.08),
    frameMat
  );
  const hDiv = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.055, 0.08),
    frameMat
  );
  hDiv.position.y = height * 0.12;

  [topBar, bottomSill, leftBar, rightBar, vDiv, hDiv].forEach((part) => {
    part.castShadow = true;
    part.receiveShadow = true;
    group.add(part);
  });

  return group;
}

/**
 * BILIK 1 (Markas SRM): Papan Carta Organisasi SRM di dinding belakang.
 */
function createOrgChartBoard() {
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a8a,
    roughness: 0.45,
    metalness: 0.2,
  });
  const boardMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
  });
  const lineMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.5,
  });

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(2.85, 1.65, 0.06),
    frameMat
  );
  frame.castShadow = true;
  group.add(frame);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(2.7, 1.5, 0.07),
    boardMat
  );
  board.position.z = 0.01;
  group.add(board);

  // Header bar biru SRM
  const headerBar = new THREE.Mesh(
    new THREE.BoxGeometry(2.45, 0.18, 0.016),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
  );
  headerBar.position.set(0, 0.58, 0.05);
  group.add(headerBar);

  // Nod hierarki carta organisasi (MT -> EXCO -> Biro)
  const nodes = [
    // Presiden / YDP
    { x: 0, y: 0.3, w: 0.48, h: 0.16, color: 0x1d4ed8 },
    // Baris MT (3 nod)
    { x: -0.78, y: -0.02, w: 0.42, h: 0.14, color: 0x3b82f6 },
    { x: 0, y: -0.02, w: 0.42, h: 0.14, color: 0x3b82f6 },
    { x: 0.78, y: -0.02, w: 0.42, h: 0.14, color: 0x3b82f6 },
    // Baris EXCO (5 nod)
    { x: -1.0, y: -0.38, w: 0.34, h: 0.13, color: 0x60a5fa },
    { x: -0.5, y: -0.38, w: 0.34, h: 0.13, color: 0x93c5fd },
    { x: 0.0, y: -0.38, w: 0.34, h: 0.13, color: 0x60a5fa },
    { x: 0.5, y: -0.38, w: 0.34, h: 0.13, color: 0x93c5fd },
    { x: 1.0, y: -0.38, w: 0.34, h: 0.13, color: 0x60a5fa },
  ];

  nodes.forEach((n) => {
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(n.w, n.h, 0.018),
      new THREE.MeshStandardMaterial({ color: n.color, roughness: 0.5 })
    );
    card.position.set(n.x, n.y, 0.052);
    group.add(card);
  });

  // Garisan penyambung hierarki
  const connectors = [
    { x: 0, y: 0.16, w: 0.025, h: 0.22 },
    { x: 0, y: 0.14, w: 1.56, h: 0.025 },
    { x: -0.78, y: 0.07, w: 0.025, h: 0.14 },
    { x: 0.78, y: 0.07, w: 0.025, h: 0.14 },
    { x: 0, y: -0.18, w: 2.0, h: 0.025 },
    { x: -1.0, y: -0.26, w: 0.022, h: 0.16 },
    { x: -0.5, y: -0.26, w: 0.022, h: 0.16 },
    { x: 0.0, y: -0.26, w: 0.022, h: 0.16 },
    { x: 0.5, y: -0.26, w: 0.022, h: 0.16 },
    { x: 1.0, y: -0.26, w: 0.022, h: 0.16 },
  ];

  connectors.forEach((c) => {
    const line = new THREE.Mesh(
      new THREE.BoxGeometry(c.w, c.h, 0.01),
      lineMat
    );
    line.position.set(c.x, c.y, 0.048);
    group.add(line);
  });

  return group;
}

/**
 * BILIK 2 (Operasi SJK 2.0): Papan Putih Besar Carta Gantt & Kanban Berwarna-warni.
 */
function createGanttKanbanBoard() {
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.4,
    metalness: 0.3,
  });
  const boardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.22,
  });

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 1.75, 0.06),
    frameMat
  );
  frame.castShadow = true;
  group.add(frame);

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.64, 1.6, 0.07),
    boardMat
  );
  board.position.z = 0.01;
  group.add(board);

  // Bahagian Kiri: Carta Gantt 8 Minggu (bar warna-warni)
  const ganttBars = [
    { x: -1.15, y: 0.48, w: 0.72, color: 0xf59e0b },
    { x: -0.82, y: 0.26, w: 0.85, color: 0x3b82f6 },
    { x: -0.58, y: 0.04, w: 0.92, color: 0x10b981 },
    { x: -0.34, y: -0.18, w: 0.76, color: 0xec4899 },
    { x: -0.16, y: -0.4, w: 0.64, color: 0x8b5cf6 },
  ];

  // Garisan grid Gantt
  const gridMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.6,
  });
  for (let i = 0; i < 6; i++) {
    const vLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 1.28, 0.008),
      gridMat
    );
    vLine.position.set(-1.58 + i * 0.34, 0.04, 0.047);
    group.add(vLine);
  }

  ganttBars.forEach((bar) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(bar.w, 0.13, 0.018),
      new THREE.MeshStandardMaterial({ color: bar.color, roughness: 0.45 })
    );
    mesh.position.set(bar.x, bar.y, 0.052);
    group.add(mesh);
  });

  // Pembahagi tengah antara Gantt & Kanban
  const divider = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 1.4, 0.012),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5 })
  );
  divider.position.set(0.32, 0.0, 0.049);
  group.add(divider);

  // Bahagian Kanan: Lajur Kanban (To Do, Doing, Done) dengan nota pelekat warna-warni
  const kanbanHeaders = [
    { x: 0.64, color: 0xfb7185 },
    { x: 1.08, color: 0xfbbf24 },
    { x: 1.52, color: 0x34d399 },
  ];
  kanbanHeaders.forEach((col, colIdx) => {
    const hdr = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.1, 0.016),
      new THREE.MeshStandardMaterial({ color: col.color, roughness: 0.5 })
    );
    hdr.position.set(col.x, 0.58, 0.05);
    group.add(hdr);

    const cardColors = [
      [0xfef08a, 0xfecdd3, 0xfde68a],
      [0xbae6fd, 0xfed7aa, 0xc7d2fe],
      [0xbbf7d0, 0xa7f3d0],
    ][colIdx];

    cardColors.forEach((cColor, rowIdx) => {
      const sticky = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.2, 0.016),
        new THREE.MeshStandardMaterial({ color: cColor, roughness: 0.72 })
      );
      sticky.position.set(
        col.x + (rowIdx % 2 === 0 ? -0.01 : 0.01),
        0.32 - rowIdx * 0.28,
        0.053
      );
      sticky.rotation.z = rowIdx % 2 === 0 ? 0.03 : -0.03;
      group.add(sticky);
    });
  });

  // Rak penanda bawah
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.05, 0.14),
    frameMat
  );
  tray.position.set(0, -0.88, 0.08);
  group.add(tray);

  return group;
}

/**
 * BILIK 3 (Peribadi & Pengajian): Papan Jadual Bingkai Kayu Oak (Minimalis Sage, Krim & Emas).
 */
function createPersonalScheduleBoard() {
  const group = new THREE.Group();

  // Bingkai kayu oak cerah
  const oakFrameMat = new THREE.MeshStandardMaterial({
    color: PERSONAL_PALETTE.oak,
    roughness: 0.56,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: PERSONAL_PALETTE.gold,
    roughness: 0.3,
    metalness: 0.65,
  });

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(2.52, 1.6, 0.075),
    oakFrameMat
  );
  frame.castShadow = true;
  group.add(frame);

  // Garis trim emas halus di sekeliling papan
  const innerGoldTrim = new THREE.Mesh(
    new THREE.BoxGeometry(2.36, 1.44, 0.078),
    goldMat
  );
  innerGoldTrim.position.z = 0.004;
  group.add(innerGoldTrim);

  // Permukaan papan krim lembut
  const surface = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 1.38, 0.082),
    new THREE.MeshStandardMaterial({
      color: PERSONAL_PALETTE.cream,
      roughness: 0.5,
    })
  );
  surface.position.z = 0.008;
  group.add(surface);

  // Header Hijau Sage
  const header = new THREE.Mesh(
    new THREE.BoxGeometry(2.12, 0.16, 0.015),
    new THREE.MeshStandardMaterial({
      color: PERSONAL_PALETTE.sage,
      roughness: 0.48,
    })
  );
  header.position.set(0, 0.53, 0.055);
  group.add(header);

  // Aksen jalur emas kecil pada header
  const headerGoldAccent = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.025, 0.018),
    goldMat
  );
  headerGoldAccent.position.set(-0.74, 0.53, 0.058);
  group.add(headerGoldAccent);

  // Grid jadual mingguan pastel lembut tanpa merah jambu (sage, krim, oak lembut, emas cair)
  const minimalPalette = [
    0xd8e6dd, // sage pudar
    0xefe7da, // krim hangat
    0xe8d8c3, // oak lembut
    0xc4d8cb, // sage sederhana
    0xf2e7c9, // krim keemasan
  ];
  for (let col = 0; col < 5; col++) {
    for (let row = 0; row < 3; row++) {
      const cell = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.25, 0.014),
        new THREE.MeshStandardMaterial({
          color: minimalPalette[(col + row) % minimalPalette.length],
          roughness: 0.72,
        })
      );
      const cx = -0.84 + col * 0.42;
      const cy = 0.21 - row * 0.34;
      cell.position.set(cx, cy, 0.055);
      group.add(cell);

      // Pin emas kecil pada kad terpilih
      if ((col + row) % 3 === 0) {
        const pin = new THREE.Mesh(
          new THREE.SphereGeometry(0.018, 8, 8),
          goldMat
        );
        pin.position.set(cx, cy + 0.09, 0.068);
        group.add(pin);
      }
    }
  }

  // Rak penanda kayu nipis di bawah papan
  const woodTray = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.045, 0.13),
    oakFrameMat
  );
  woodTray.position.set(0, -0.81, 0.07);
  woodTray.castShadow = true;
  group.add(woodTray);

  return group;
}

/**
 * Membina Papan Komando Eksekutif HQ di dinding belakang Suite Boss Besar.
 */
function createBossCommandBoard() {
  const group = new THREE.Group();

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.55, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.45 })
  );
  frame.castShadow = true;
  group.add(frame);

  const goldTrim = new THREE.Mesh(
    new THREE.BoxGeometry(3.26, 1.61, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.3, metalness: 0.65 })
  );
  goldTrim.position.z = -0.025;
  group.add(goldTrim);

  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(2.98, 1.34, 0.02),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x0f172a,
      emissiveIntensity: 0.4,
      roughness: 0.25,
    })
  );
  screen.position.z = 0.045;
  group.add(screen);

  // 5 nod status jabatan (SRM, SJK, Personal, Dev, Kewangan) bercahaya di papan Boss
  const deptColors = [0x2563eb, 0xf59e0b, 0x6e9c82, 0x10b981, 0x8b5cf6];
  deptColors.forEach((col, i) => {
    const barH = 0.34 + (i % 3) * 0.16;
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, barH, 0.025),
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.65,
        roughness: 0.3,
      })
    );
    bar.position.set(-1.05 + i * 0.52, -0.45 + barH / 2, 0.062);
    group.add(bar);
  });

  // Garisan tajuk emas di bahagian atas skrin
  const headerBar = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.11, 0.025),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    })
  );
  headerBar.position.set(0, 0.44, 0.062);
  group.add(headerBar);

  return group;
}

/**
 * Membina hiasan dinding Bilik 4 (Makmal Kod, Rangkaian & Sistem — Lina):
 * papan seni bina rangkaian/sistem dan lampu tanda LED "DEV / SYS".
 */
function createDevLabWallDecor() {
  const group = new THREE.Group();

  // Papan seni bina sistem gelap bercahaya di dinding kiri
  const boardFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 1.45, 2.35),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.35 })
  );
  boardFrame.position.set(0.04, 2.1, 0);
  boardFrame.castShadow = true;
  group.add(boardFrame);

  const boardFace = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 1.3, 2.2),
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      emissive: 0x064e3b,
      emissiveIntensity: 0.25,
      roughness: 0.3,
    })
  );
  boardFace.position.set(0.075, 2.1, 0);
  group.add(boardFace);

  // Nod rajah seni bina (API, DB, Edge, Client)
  const nodes = [
    { y: 2.42, z: -0.68, c: 0x38bdf8 },
    { y: 2.42, z: 0.0, c: 0x10b981 },
    { y: 2.42, z: 0.68, c: 0xa78bfa },
    { y: 1.8, z: -0.34, c: 0xf59e0b },
    { y: 1.8, z: 0.34, c: 0x34d399 },
  ];
  nodes.forEach((n) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.22, 0.42),
      new THREE.MeshStandardMaterial({
        color: n.c,
        emissive: n.c,
        emissiveIntensity: 0.6,
        roughness: 0.3,
      })
    );
    box.position.set(0.09, n.y, n.z);
    group.add(box);
  });

  // Lampu kotak LED "DEV / SYS LAB"
  const signBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.34, 1.35),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
  );
  signBox.position.set(0.05, 3.4, 0);
  signBox.castShadow = true;
  group.add(signBox);

  const glowFace = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.22, 1.18),
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    })
  );
  glowFace.position.set(0.1, 3.4, 0);
  group.add(glowFace);

  return group;
}

/**
 * Jam dinding minimalis berdetik perlahan.
 */
function createWallClock() {
  const group = new THREE.Group();

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.07, 22),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.castShadow = true;
  group.add(rim);

  const face = new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.31, 0.076, 22),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 })
  );
  face.rotation.x = Math.PI / 2;
  group.add(face);

  const hourHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.034, 0.15, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x0f172a })
  );
  hourHand.position.set(0.04, 0.045, 0.046);
  hourHand.rotation.z = -0.65;
  group.add(hourHand);

  const minutePivot = new THREE.Group();
  minutePivot.position.z = 0.05;
  const minuteHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.22, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x2563eb })
  );
  minuteHand.position.y = 0.085;
  minutePivot.add(minuteHand);
  group.add(minutePivot);

  return { group, minutePivot };
}

/**
 * Membina bingkai poster minimalis di dinding kiri Bilik 1 (SRM).
 */
function createMinimalPoster(bgColor, accentColor) {
  const group = new THREE.Group();

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 1.05, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 })
  );
  frame.castShadow = true;
  group.add(frame);

  const canvas = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.92, 0.68),
    new THREE.MeshStandardMaterial({ color: bgColor, roughness: 0.78 })
  );
  canvas.position.x = 0.005;
  group.add(canvas);

  const circle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.17, 0.02, 16),
    new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.55 })
  );
  circle.rotation.z = Math.PI / 2;
  circle.position.set(0.04, 0.1, 0);
  group.add(circle);

  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.1, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 })
  );
  bar.position.set(0.04, -0.22, 0);
  group.add(bar);

  return group;
}

/**
 * Membina Ibu Pejabat AI 5-Bilik + Zon Rehat Tengah (Fasa 5):
 * - Lantai cerah minimalis dengan zon warna lembut per bilik
 * - Dinding luar penuh (Belakang & Kiri) gaya cutaway isometrik
 * - Dinding pemisah kaca separuh tinggi (low glass partitions) antara kesemua 5 bilik
 * - Hiasan dinding khusus setiap bilik
 */
export function buildOfficeRoom() {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'OfficeHQ_Executive6AI';

  const { width, depth, wallHeight, wallThickness, floorThickness } = ROOM;
  const halfW = width / 2;
  const halfD = depth / 2;

  // 1. Tapak Lantai Utama
  const floorBase = new THREE.Mesh(
    new THREE.BoxGeometry(width, floorThickness, depth),
    new THREE.MeshStandardMaterial({ color: 0xd8cbb8, roughness: 0.82 })
  );
  floorBase.position.y = -floorThickness / 2;
  floorBase.receiveShadow = true;
  roomGroup.add(floorBase);

  roomGroup.add(createLightWoodFloor(width, depth));

  // Tapak diorama moden di bawah lantai
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.28, 0.2, depth + 0.28),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82 })
  );
  plinth.position.y = -floorThickness - 0.1;
  roomGroup.add(plinth);

  // 2. Inlay Lantai Halus untuk setiap Bilik (Baris Atas: 4 Bilik, Baris Bawah: Dev Lab + Bilik Mesyuarat + Lounge + Kewangan/MCP)
  // Suite Eksekutif Boss Besar (x: -13 .. -6.5, z: -8 .. -1.2)
  roomGroup.add(createZoneFloorInlay(-9.75, -4.6, 6.1, 6.3, 0xfefce8, 0xfde68a));
  // Bilik 1 — Logistik & Inventori SRM (Aiman: x: -6.5 .. 0)
  roomGroup.add(createZoneFloorInlay(-3.25, -4.6, 6.1, 6.3, 0xeff6ff, 0xdbeafe));
  // Bilik 2 — Operasi Projek SJK 2.0 (Haziq: x: 0 .. +6.5)
  roomGroup.add(createZoneFloorInlay(3.25, -4.6, 6.1, 6.3, 0xfffbeb, 0xfef3c7));
  // Bilik 3 — Akademik, Gim & Kesihatan (Aina: x: +6.5 .. +13)
  roomGroup.add(
    createZoneFloorInlay(
      9.75,
      -4.6,
      6.1,
      6.3,
      PERSONAL_PALETTE.cream,
      PERSONAL_PALETTE.sageSoft
    )
  );
  // Bilik 4 — Makmal Kod, Rangkaian & Sistem (Lina: x: -13 .. -7.0, z: +1.2 .. +8.0)
  roomGroup.add(createZoneFloorInlay(-10.0, 4.6, 5.6, 6.3, 0xecfdf5, 0xa7f3d0));
  // Bilik Mesyuarat Eksekutif (x: -7.0 .. +0.6, z: +1.2 .. +8.0)
  roomGroup.add(createZoneFloorInlay(-3.2, 4.6, 7.1, 6.3, 0xe0f2fe, 0xbae6fd));
  // Bilik 5 — Kewangan, Kajian & Integrasi MCP (Mira: x: +7.0 .. +13.0, z: +1.2 .. +8.0)
  roomGroup.add(createZoneFloorInlay(10.0, 4.6, 5.6, 6.3, 0xf5f3ff, 0xddd6fe));

  // Garisan panduan halus lorong utama (z = -1.2 .. +1.2)
  const corridorRunner = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.8, 0.014, 1.55),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.88 })
  );
  corridorRunner.position.set(0, 0.007, 0);
  corridorRunner.receiveShadow = true;
  roomGroup.add(corridorRunner);

  // 3. Dinding Luar Penuh — Belakang (z = -halfD) & Kiri (x = -halfW)
  const totalWallH = wallHeight + floorThickness;
  const backWallMat = new THREE.MeshStandardMaterial({
    color: 0xfafaf9,
    roughness: 0.86,
  });
  const leftWallMat = new THREE.MeshStandardMaterial({
    color: 0xf4f5f7,
    roughness: 0.86,
  });

  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(width + wallThickness, totalWallH, wallThickness),
    backWallMat
  );
  backWall.position.set(
    -wallThickness / 2,
    wallHeight / 2 - floorThickness / 2,
    -halfD - wallThickness / 2
  );
  backWall.receiveShadow = true;
  backWall.castShadow = true;
  roomGroup.add(backWall);

  const leftWall = new THREE.Mesh(
    new THREE.BoxGeometry(wallThickness, totalWallH, depth),
    leftWallMat
  );
  leftWall.position.set(
    -halfW - wallThickness / 2,
    wallHeight / 2 - floorThickness / 2,
    0
  );
  leftWall.receiveShadow = true;
  leftWall.castShadow = true;
  roomGroup.add(leftWall);

  // Panel dinding eksekutif gelap-emas di bahagian belakang Suite Boss Besar
  const bossAccentWall = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, wallHeight - 0.2, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 })
  );
  bossAccentWall.position.set(-9.75, wallHeight / 2 + 0.08, -halfD + 0.015);
  bossAccentWall.receiveShadow = true;
  roomGroup.add(bossAccentWall);

  const bossGoldTrim = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.07, 0.048),
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.6 })
  );
  bossGoldTrim.position.set(-9.75, 1.15, -halfD + 0.025);
  roomGroup.add(bossGoldTrim);

  // Dinding aksen krim hangat minimalis di bahagian belakang Bilik 3 (Aina Personal & Gim)
  const personalAccentWall = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, wallHeight - 0.2, 0.03),
    new THREE.MeshStandardMaterial({
      color: PERSONAL_PALETTE.cream,
      roughness: 0.88,
    })
  );
  personalAccentWall.position.set(9.75, wallHeight / 2 + 0.08, -halfD + 0.015);
  personalAccentWall.receiveShadow = true;
  roomGroup.add(personalAccentWall);

  const personalWallTrim = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.07, 0.045),
    new THREE.MeshStandardMaterial({
      color: PERSONAL_PALETTE.oak,
      roughness: 0.62,
    })
  );
  personalWallTrim.position.set(9.75, 1.15, -halfD + 0.025);
  roomGroup.add(personalWallTrim);

  // Baseboard minimalis pada dinding luar
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd6cfc4,
    roughness: 0.72,
  });
  const backTrim = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.16, 0.06),
    trimMat
  );
  backTrim.position.set(0, 0.08, -halfD + 0.03);
  roomGroup.add(backTrim);

  const leftTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.16, depth),
    trimMat
  );
  leftTrim.position.set(-halfW + 0.03, 0.08, 0);
  roomGroup.add(leftTrim);

  // 4. Dinding Pemisah Kaca Separuh Tinggi (disejajarkan tepat dengan pintu & waypoints config.js)
  const partitions = [
    // Pemisah menegak baris atas (z = -8.0 .. -1.2)
    { x1: -6.5, z1: -8.0, x2: -6.5, z2: -1.2, accentColor: 0xeab308 }, // Boss | Aiman
    { x1: 0.0, z1: -8.0, x2: 0.0, z2: -1.2, accentColor: 0x3b82f6 }, // Aiman | Haziq
    { x1: 6.5, z1: -8.0, x2: 6.5, z2: -1.2, accentColor: PERSONAL_PALETTE.sage }, // Haziq | Aina

    // Dinding kaca depan Suite Boss (pintu terbuka di x = -8.8 .. -6.5)
    { x1: -13.0, z1: -1.2, x2: -8.8, z2: -1.2, accentColor: 0xeab308 },
    // Dinding kaca depan Bilik Aiman SRM (pintu terbuka di x = -2.3 .. 0.0)
    { x1: -6.5, z1: -1.2, x2: -2.3, z2: -1.2, accentColor: 0x2563eb },
    // Dinding kaca depan Bilik Haziq SJK (pintu terbuka di x = +4.2 .. +6.5)
    { x1: 0.0, z1: -1.2, x2: 4.2, z2: -1.2, accentColor: 0xf59e0b },
    // Dinding kaca depan Bilik Aina Personal (pintu terbuka di x = +6.5 .. +8.8)
    { x1: 8.8, z1: -1.2, x2: 13.0, z2: -1.2, accentColor: PERSONAL_PALETTE.sage },

    // Baris Bawah: Bilik 4 Lina Dev Lab (pintu terbuka x = -9.2 .. -7.0)
    { x1: -13.0, z1: 1.2, x2: -9.2, z2: 1.2, accentColor: 0x10b981 },
    { x1: -7.0, z1: 2.2, x2: -7.0, z2: 8.0, accentColor: 0x10b981 },

    // Bilik Mesyuarat Eksekutif (x = -7.0 .. +0.6, pintu berganda terbuka di x = -4.4 .. -2.0)
    { x1: -7.0, z1: 1.2, x2: -4.4, z2: 1.2, accentColor: 0x06b6d4 },
    { x1: -2.0, z1: 1.2, x2: 0.6, z2: 1.2, accentColor: 0x06b6d4 },
    { x1: 0.6, z1: 1.2, x2: 0.6, z2: 8.0, accentColor: 0x06b6d4 },

    // Bilik 5 Mira Kewangan & MCP (pintu terbuka x = +7.0 .. +9.2)
    { x1: 9.2, z1: 1.2, x2: 13.0, z2: 1.2, accentColor: 0x8b5cf6 },
    { x1: 7.0, z1: 2.2, x2: 7.0, z2: 8.0, accentColor: 0x8b5cf6 },
  ];

  partitions.forEach((p) => {
    roomGroup.add(createGlassPartition(p));
  });

  // 5. Hiasan Dinding Khusus Setiap Bilik
  // Suite Boss Besar: Papan Komando Eksekutif HQ + Poster Emas di dinding kiri
  const bossBoard = createBossCommandBoard();
  bossBoard.position.set(-9.75, 2.35, -halfD + 0.05);
  roomGroup.add(bossBoard);

  const bossPoster = createMinimalPoster(0x1e293b, 0xeab308);
  bossPoster.position.set(-halfW + 0.04, 2.45, -3.2);
  roomGroup.add(bossPoster);

  // Bilik 1 (Aiman SRM): Papan Carta Organisasi & Logistik
  const orgBoard = createOrgChartBoard();
  orgBoard.position.set(-3.25, 2.32, -halfD + 0.04);
  roomGroup.add(orgBoard);

  // Bilik 2 (Haziq SJK 2.0): Papan Putih Carta Gantt / Kanban + Jam Dinding
  const ganttBoard = createGanttKanbanBoard();
  ganttBoard.position.set(3.25, 2.25, -halfD + 0.04);
  roomGroup.add(ganttBoard);

  const clock = createWallClock();
  clock.group.position.set(5.7, 3.5, -halfD + 0.04);
  roomGroup.add(clock.group);

  // Bilik 3 (Aina Personal & Gim): Papan Jadual Kayu + Tingkap Cerah
  const scheduleBoard = createPersonalScheduleBoard();
  scheduleBoard.position.set(8.6, 2.28, -halfD + 0.04);
  roomGroup.add(scheduleBoard);

  const studyWindow = createWindow(2.05, 1.55);
  studyWindow.position.set(11.35, 2.32, -halfD + 0.04);
  roomGroup.add(studyWindow);

  // Bilik 4 (Lina Dev & Sistem Lab): Papan Seni Bina Sistem + Lampu LED DEV / SYS LAB
  const devLabDecor = createDevLabWallDecor();
  devLabDecor.position.set(-halfW + 0.02, 0, 4.6);
  roomGroup.add(devLabDecor);

  // 6. Pokok Hiasan di Penjuru Strategik, Bilik Mesyuarat & Lounge
  const plants = [
    { x: -12.35, z: -7.3, scale: 1.0, pot: 0xd4af37 },
    { x: -5.9, z: -7.3, scale: 0.85, pot: 0xd98a6c },
    { x: 0.65, z: -7.3, scale: 0.82, pot: 0xc28b69 },
    { x: 12.35, z: -1.85, scale: 0.82, pot: PERSONAL_PALETTE.oak },
    { x: -12.35, z: 0.0, scale: 0.85, pot: 0x34d399 },
    { x: 12.35, z: 0.0, scale: 0.85, pot: 0xa78bfa },
    // Pokok Bilik Mesyuarat Eksekutif
    { x: -6.35, z: 7.35, scale: 0.92, pot: 0x06b6d4 },
    { x: -0.05, z: 7.35, scale: 0.92, pot: 0x06b6d4 },
    // Pokok Lounge Tengah
    { x: 1.2, z: 7.25, scale: 0.95, pot: 0xd98a6c },
    { x: 6.35, z: 7.25, scale: 1.0, pot: 0xc98a64 },
  ];

  plants.forEach((pl) => {
    const plant = createPottedPlant(pl.scale, pl.pot);
    plant.position.set(pl.x, 0, pl.z);
    roomGroup.add(plant);
  });

  return {
    group: roomGroup,
    update(elapsedTime) {
      clock.minutePivot.rotation.z = -elapsedTime * 0.12;
    },
  };
}
