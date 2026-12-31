import * as THREE from 'three';
import { ROOM } from './config.js';

/**
 * Membina lapisan papan lantai kayu low-poly yang kemas di atas tapak lantai.
 */
function createWoodFloorPlanks(width, depth) {
  const plankGroup = new THREE.Group();
  const plankCount = 10;
  const plankDepth = depth / plankCount;
  const shades = [0xe8d7bc, 0xe1ceae, 0xeadbc2, 0xdec9a7];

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
      new THREE.BoxGeometry(width - 0.04, 0.012, plankDepth - 0.03),
      materials[i % materials.length]
    );
    plank.position.set(0, 0.002, zPos);
    plank.receiveShadow = true;
    plankGroup.add(plank);
  }

  return plankGroup;
}

/**
 * Membina pokok pasu low-poly menggunakan geometri asas Three.js.
 */
function createPottedPlant(scale = 1) {
  const group = new THREE.Group();

  const potMat = new THREE.MeshStandardMaterial({
    color: 0xd97757,
    roughness: 0.78,
  });
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x4b382a,
    roughness: 0.95,
  });
  const leafMat1 = new THREE.MeshStandardMaterial({
    color: 0x4caf7d,
    roughness: 0.65,
    flatShading: true,
  });
  const leafMat2 = new THREE.MeshStandardMaterial({
    color: 0x3b8f64,
    roughness: 0.65,
    flatShading: true,
  });

  // Pasu
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.24, 0.48, 8),
    potMat
  );
  pot.position.y = 0.24;
  pot.castShadow = true;
  pot.receiveShadow = true;
  group.add(pot);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.33, 0.08, 8),
    potMat
  );
  rim.position.y = 0.46;
  rim.castShadow = true;
  group.add(rim);

  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.29, 0.04, 8),
    soilMat
  );
  soil.position.y = 0.47;
  group.add(soil);

  // Batang & rimbunan daun low-poly
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.045, 0.45, 6),
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.85 })
  );
  stem.position.y = 0.65;
  stem.castShadow = true;
  group.add(stem);

  const foliageOffsets = [
    { x: 0, y: 1.05, z: 0, r: 0.34, mat: leafMat1 },
    { x: 0.18, y: 0.86, z: 0.12, r: 0.22, mat: leafMat2 },
    { x: -0.17, y: 0.88, z: -0.1, r: 0.24, mat: leafMat2 },
    { x: 0.05, y: 1.28, z: -0.04, r: 0.2, mat: leafMat1 },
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
 * Membina tingkap pada dinding belakang dengan cahaya siang lembut.
 */
function createWindow() {
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.5,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x7dd3fc,
    emissiveIntensity: 0.42,
    roughness: 0.15,
    metalness: 0.05,
  });

  // Panel kaca
  const glass = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.85, 0.06), glassMat);
  group.add(glass);

  // Bingkai luar
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.14), frameMat);
  topBar.position.y = 0.96;
  const bottomSill = new THREE.Mesh(
    new THREE.BoxGeometry(3.52, 0.12, 0.26),
    frameMat
  );
  bottomSill.position.set(0, -0.96, 0.06);
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.14), frameMat);
  leftBar.position.x = -1.64;
  const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.14), frameMat);
  rightBar.position.x = 1.64;

  // Pembahagi tingkap
  const vDiv = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.88, 0.1), frameMat);
  const hDiv = new THREE.Mesh(new THREE.BoxGeometry(3.24, 0.07, 0.1), frameMat);
  hDiv.position.y = 0.18;

  [topBar, bottomSill, leftBar, rightBar, vDiv, hDiv].forEach((part) => {
    part.castShadow = true;
    part.receiveShadow = true;
    group.add(part);
  });

  return group;
}

/**
 * Membina papan putih (whiteboard) dengan nota pelekat warna-warni.
 */
function createWhiteboard() {
  const group = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.4,
    metalness: 0.3,
  });
  const boardMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
  });

  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.45, 0.06), frameMat);
  frame.castShadow = true;
  group.add(frame);

  const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 0.07), boardMat);
  board.position.z = 0.01;
  group.add(board);

  // Nota pelekat (sticky notes)
  const notes = [
    { x: -0.78, y: 0.28, color: 0xfef08a, rot: 0.05 },
    { x: -0.45, y: 0.26, color: 0xfbcfe8, rot: -0.04 },
    { x: -0.75, y: -0.08, color: 0xbae6fd, rot: -0.03 },
    { x: -0.1, y: 0.3, color: 0xbbf7d0, rot: 0.06 },
    { x: 0.65, y: 0.25, color: 0xfde68a, rot: -0.05 },
    { x: 0.68, y: -0.12, color: 0xc7d2fe, rot: 0.04 },
  ];

  notes.forEach((n) => {
    const note = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.24, 0.015),
      new THREE.MeshStandardMaterial({ color: n.color, roughness: 0.7 })
    );
    note.position.set(n.x, n.y, 0.05);
    note.rotation.z = n.rot;
    group.add(note);
  });

  // Garisan carta ringkas pada papan putih
  const lineMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.5 });
  const line1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.01), lineMat);
  line1.position.set(0.1, -0.25, 0.05);
  const line2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.03, 0.01),
    new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.5 })
  );
  line2.position.set(-0.02, -0.38, 0.05);
  group.add(line1, line2);

  // Rak penanda bawah
  const tray = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.14), frameMat);
  tray.position.set(0, -0.72, 0.07);
  group.add(tray);

  return group;
}

/**
 * Membina jam dinding low-poly yang berdetik perlahan.
 */
function createWallClock() {
  const group = new THREE.Group();

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.07, 20),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.castShadow = true;
  group.add(rim);

  const face = new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.31, 0.075, 20),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
  );
  face.rotation.x = Math.PI / 2;
  group.add(face);

  const hourHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.035, 0.16, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x0f172a })
  );
  hourHand.position.set(0.04, 0.05, 0.045);
  hourHand.rotation.z = -0.65;
  group.add(hourHand);

  const minutePivot = new THREE.Group();
  minutePivot.position.z = 0.05;
  const minuteHand = new THREE.Mesh(
    new THREE.BoxGeometry(0.025, 0.23, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e })
  );
  minuteHand.position.y = 0.09;
  minutePivot.add(minuteHand);
  group.add(minutePivot);

  return { group, minutePivot };
}

/**
 * Membina bingkai poster seni geometri untuk dinding kiri.
 */
function createWallFrame(bgColor, accentColor) {
  const group = new THREE.Group();

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 1.05, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
  );
  frame.castShadow = true;
  group.add(frame);

  const canvas = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.9, 0.7),
    new THREE.MeshStandardMaterial({ color: bgColor, roughness: 0.8 })
  );
  canvas.position.x = 0.005;
  group.add(canvas);

  const shape1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.02, 16),
    new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.6 })
  );
  shape1.rotation.z = Math.PI / 2;
  shape1.position.set(0.04, 0.12, -0.08);
  group.add(shape1);

  const shape2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.26, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
  );
  shape2.position.set(0.04, -0.18, 0.06);
  group.add(shape2);

  return group;
}

/**
 * Membina rak dinding kecil bersama buku-buku low-poly.
 */
function createWallShelf() {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xc9a27c,
    roughness: 0.68,
  });
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 1.75), woodMat);
  shelf.castShadow = true;
  shelf.receiveShadow = true;
  group.add(shelf);

  const bookColors = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0x8b5cf6];
  bookColors.forEach((color, idx) => {
    const h = 0.28 + (idx % 3) * 0.05;
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, h, 0.11),
      new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
    );
    book.position.set(0.01, 0.035 + h / 2, -0.62 + idx * 0.13);
    book.castShadow = true;
    group.add(book);
  });

  // Mini blok hiasan
  const decor = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.12, 0),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
  );
  decor.position.set(0.02, 0.16, 0.48);
  decor.castShadow = true;
  group.add(decor);

  return group;
}

/**
 * Membina struktur bilik pejabat isometrik: lantai, 2 dinding, dan hiasan.
 */
export function buildOfficeRoom() {
  const roomGroup = new THREE.Group();
  roomGroup.name = 'OfficeRoom';

  const { width, depth, wallHeight, wallThickness, floorThickness } = ROOM;
  const halfW = width / 2;
  const halfD = depth / 2;

  // 1. Lantai kayu low-poly (tapak asas + lapisan papan kayu hangat)
  const floorBaseMat = new THREE.MeshStandardMaterial({
    color: 0xc9b293,
    roughness: 0.82,
  });

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(width, floorThickness, depth),
    floorBaseMat
  );
  floor.position.y = -floorThickness / 2;
  floor.receiveShadow = true;
  roomGroup.add(floor);

  const woodPlanks = createWoodFloorPlanks(width, depth);
  roomGroup.add(woodPlanks);

  // Tapak diorama gelap nipis di bawah lantai untuk kesan bersih
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.16, 0.14, depth + 0.16),
    new THREE.MeshStandardMaterial({ color: 0x263244, roughness: 0.85 })
  );
  plinth.position.y = -floorThickness - 0.07;
  roomGroup.add(plinth);

  // 2. Dinding Belakang (z = -halfD)
  const backWallMat = new THREE.MeshStandardMaterial({
    color: 0xf6f2ea,
    roughness: 0.88,
  });
  const totalWallH = wallHeight + floorThickness;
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

  // 3. Dinding Kiri (x = -halfW)
  const leftWallMat = new THREE.MeshStandardMaterial({
    color: 0xeee8dc,
    roughness: 0.88,
  });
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

  // Baseboard kayu kemas di kedua-dua dinding
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd1b99a,
    roughness: 0.72,
  });
  const backTrim = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.18, 0.06),
    trimMat
  );
  backTrim.position.set(0, 0.09, -halfD + 0.03);
  backTrim.receiveShadow = true;
  roomGroup.add(backTrim);

  const leftTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.18, depth),
    trimMat
  );
  leftTrim.position.set(-halfW + 0.03, 0.09, 0);
  leftTrim.receiveShadow = true;
  roomGroup.add(leftTrim);

  // Hiasan Dinding Belakang
  const officeWindow = createWindow();
  officeWindow.position.set(-2.3, 2.35, -halfD + 0.04);
  roomGroup.add(officeWindow);

  const whiteboard = createWhiteboard();
  whiteboard.position.set(2.85, 2.25, -halfD + 0.04);
  roomGroup.add(whiteboard);

  const clock = createWallClock();
  clock.group.position.set(0.35, 3.3, -halfD + 0.04);
  roomGroup.add(clock.group);

  // Hiasan Dinding Kiri
  const frame1 = createWallFrame(0xfef3c7, 0xf43f5e);
  frame1.position.set(-halfW + 0.04, 2.45, 1.05);
  roomGroup.add(frame1);

  const frame2 = createWallFrame(0xe0f2fe, 0x3b82f6);
  frame2.position.set(-halfW + 0.04, 2.45, 2.65);
  roomGroup.add(frame2);

  const wallShelf = createWallShelf();
  wallShelf.position.set(-halfW + 0.17, 2.35, -2.55);
  roomGroup.add(wallShelf);

  // Pokok pasu low-poly di penjuru bilik
  const plantBackLeft = createPottedPlant(1.05);
  plantBackLeft.position.set(-5.3, 0, -4.35);
  roomGroup.add(plantBackLeft);

  const plantBackRight = createPottedPlant(0.95);
  plantBackRight.position.set(5.35, 0, -4.3);
  roomGroup.add(plantBackRight);

  const plantFrontRight = createPottedPlant(0.85);
  plantFrontRight.position.set(5.1, 0, 3.85);
  roomGroup.add(plantFrontRight);

  // Lampu lantai moden di sebelah sofa
  const lampGroup = new THREE.Group();
  const lampMetal = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.4,
    metalness: 0.5,
  });
  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.3, 0.06, 12),
    lampMetal
  );
  lampBase.position.y = 0.03;
  const lampPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 2.15, 8),
    lampMetal
  );
  lampPole.position.y = 1.1;
  lampPole.castShadow = true;

  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.34, 0.42, 12, 1, false),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.55,
      roughness: 0.6,
    })
  );
  lampShade.position.y = 2.12;
  lampShade.castShadow = true;

  lampGroup.add(lampBase, lampPole, lampShade);
  lampGroup.position.set(-5.25, 0, 4.45);
  roomGroup.add(lampGroup);

  return {
    group: roomGroup,
    update(elapsedTime) {
      clock.minutePivot.rotation.z = -elapsedTime * 0.12;
    },
  };
}
