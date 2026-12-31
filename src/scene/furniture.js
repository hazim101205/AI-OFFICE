import * as THREE from 'three';
import { CHARACTER_CONFIGS, SOFA_CONFIG } from './config.js';

/**
 * Membina satu meja pejabat dengan komputer, papan kekunci, tetikus, cawan, dan kerusi.
 * Memulangkan rujukan skrin monitor supaya kecerahan boleh dikawal ikut status Kerja/Rehat.
 */
function createDeskUnit(config) {
  const unit = new THREE.Group();
  unit.name = `DeskUnit_${config.id}`;

  const deskGroup = new THREE.Group();
  deskGroup.position.set(config.deskPos.x, 0, config.deskPos.z);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xdcb88e,
    roughness: 0.62,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.35,
  });
  const darkPlastic = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.35,
    metalness: 0.4,
  });

  // Permukaan meja (lebar 2.0, tinggi 0.78, dalam 1.0)
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 1.0), woodMat);
  top.position.y = 0.76;
  top.castShadow = true;
  top.receiveShadow = true;
  deskGroup.add(top);

  // 4 kaki meja
  const legOffsets = [
    [-0.9, -0.42],
    [0.9, -0.42],
    [-0.9, 0.42],
    [0.9, 0.42],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.07), legMat);
    leg.position.set(lx, 0.36, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    deskGroup.add(leg);
  });

  // Laci kecil di bawah sebelah kiri meja
  const drawerBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.52, 0.78),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 })
  );
  drawerBox.position.set(-0.62, 0.34, 0.02);
  drawerBox.castShadow = true;
  drawerBox.receiveShadow = true;
  deskGroup.add(drawerBox);

  // Pemegang laci (nampak dari depan +Z)
  [0.44, 0.22].forEach((hy) => {
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.025, 0.03),
      legMat
    );
    handle.position.set(-0.62, hy, 0.42);
    deskGroup.add(handle);
  });

  // Komputer Monitor (diletakkan sedikit ke sisi kanan meja & rendah supaya muka chibi jelas)
  const monitorGroup = new THREE.Group();
  monitorGroup.position.set(0.18, 0.8, 0.16);

  const standBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.025, 0.22),
    silverMat
  );
  standBase.position.y = 0.012;
  const standNeck = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.22, 0.06),
    silverMat
  );
  standNeck.position.set(0, 0.12, 0.03);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.46, 0.045),
    darkPlastic
  );
  bezel.position.set(0, 0.36, 0);
  bezel.castShadow = true;

  // Skrin menghadap -Z (ke arah karakter yang duduk di z = -3.55)
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.38), screenMat);
  screen.position.set(0, 0.36, -0.025);
  screen.rotation.y = Math.PI;

  // Lampu penunjuk kecil di belakang monitor (nampak dari kamera isometrik!)
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });
  const backLogo = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.012), ledMat);
  backLogo.position.set(0, 0.36, 0.028);

  monitorGroup.add(standBase, standNeck, bezel, screen, backLogo);
  deskGroup.add(monitorGroup);

  // Papan kekunci (dekat dengan karakter, di z = -0.22)
  const keyboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.024, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
  );
  keyboard.position.set(0.08, 0.812, -0.22);
  keyboard.castShadow = true;
  deskGroup.add(keyboard);

  // Pad tetikus + Tetikus
  const mousePad = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.008, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
  );
  mousePad.position.set(0.52, 0.804, -0.21);
  deskGroup.add(mousePad);

  const mouse = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.028, 0.11),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  mouse.position.set(0.52, 0.822, -0.21);
  deskGroup.add(mouse);

  // Cawan kopi kecil berwarna sepadan dengan karakter
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.05, 0.11, 10),
    new THREE.MeshStandardMaterial({
      color: config.shirtColor,
      roughness: 0.45,
    })
  );
  mug.position.set(-0.68, 0.855, -0.14);
  mug.castShadow = true;
  deskGroup.add(mug);

  // Buku nota kecil
  const notebook = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.025, 0.34),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.75 })
  );
  notebook.position.set(-0.62, 0.813, 0.18);
  notebook.rotation.y = 0.18;
  deskGroup.add(notebook);

  unit.add(deskGroup);

  // Kerusi Pejabat (diletakkan di posisi duduk kerja, menghadap +Z)
  const chairGroup = new THREE.Group();
  chairGroup.position.set(config.workSeat.x, 0, config.workSeat.z);

  const chairFabric = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.8,
  });

  // Tapak beroda & tiang
  const chairStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 0.36, 8),
    legMat
  );
  chairStem.position.y = 0.22;
  chairGroup.add(chairStem);

  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.05), legMat);
    spoke.position.y = 0.05;
    spoke.rotation.y = (i * Math.PI) / 4;
    chairGroup.add(spoke);
  }

  // Kusyen tempat duduk (y = 0.42)
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.09, 0.58),
    chairFabric
  );
  seat.position.y = 0.42;
  seat.castShadow = true;
  seat.receiveShadow = true;
  chairGroup.add(seat);

  // Penyandar belakang kerusi (di -Z supaya karakter duduk menghadap +Z)
  const backrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.52, 0.09),
    chairFabric
  );
  backrest.position.set(0, 0.72, -0.27);
  backrest.castShadow = true;
  chairGroup.add(backrest);

  unit.add(chairGroup);

  return {
    group: unit,
    setActive(isActive) {
      if (isActive) {
        screenMat.color.setHex(0x38bdf8);
        screenMat.emissive.setHex(0x38bdf8);
        screenMat.emissiveIntensity = 0.85;
        ledMat.color.setHex(0x22c55e);
        ledMat.emissive.setHex(0x22c55e);
        ledMat.emissiveIntensity = 1.1;
      } else {
        screenMat.color.setHex(0x1e293b);
        screenMat.emissive.setHex(0x0f172a);
        screenMat.emissiveIntensity = 0.12;
        ledMat.color.setHex(0xf59e0b);
        ledMat.emissive.setHex(0xf59e0b);
        ledMat.emissiveIntensity = 0.5;
      }
    },
  };
}

/**
 * Membina kawasan sofa rehat (karpet, sofa 3 tempat duduk, bantal, meja kopi).
 */
function createLoungeArea() {
  const lounge = new THREE.Group();
  lounge.name = 'LoungeArea';

  // Karpet lembut zon rehat
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(4.3, 0.025, 5.1),
    new THREE.MeshStandardMaterial({
      color: 0xdbe6ef,
      roughness: 0.95,
    })
  );
  rug.position.set(-3.1, 0.012, SOFA_CONFIG.z);
  rug.receiveShadow = true;
  lounge.add(rug);

  // Jalur bingkai karpet
  const rugBorder = new THREE.Mesh(
    new THREE.BoxGeometry(3.9, 0.028, 4.7),
    new THREE.MeshStandardMaterial({
      color: 0xeaf1f7,
      roughness: 0.95,
    })
  );
  rugBorder.position.set(-3.1, 0.014, SOFA_CONFIG.z);
  rugBorder.receiveShadow = true;
  lounge.add(rugBorder);

  // Sofa 3 tempat duduk menghadap +X
  const sofa = new THREE.Group();
  sofa.position.set(SOFA_CONFIG.x, 0, SOFA_CONFIG.z);

  const sofaFabric = new THREE.MeshStandardMaterial({
    color: 0x5c7c99,
    roughness: 0.85,
  });
  const sofaCushionMat = new THREE.MeshStandardMaterial({
    color: 0x6b8dab,
    roughness: 0.85,
  });
  const woodLegMat = new THREE.MeshStandardMaterial({
    color: 0x8b6240,
    roughness: 0.7,
  });

  // Tapak utama sofa
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 0.24, SOFA_CONFIG.length),
    sofaFabric
  );
  base.position.y = 0.24;
  base.castShadow = true;
  base.receiveShadow = true;
  sofa.add(base);

  // 4 kaki kayu sofa
  [
    [-0.48, -2.0],
    [0.48, -2.0],
    [-0.48, 2.0],
    [0.48, 2.0],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.032, 0.14, 8),
      woodLegMat
    );
    leg.position.set(lx, 0.07, lz);
    leg.castShadow = true;
    sofa.add(leg);
  });

  // 3 Kusyen duduk yang jelas untuk 3 karakter
  [-1.2, 0, 1.2].forEach((cz) => {
    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.17, 1.15),
      sofaCushionMat
    );
    cushion.position.set(0.1, 0.43, cz);
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    sofa.add(cushion);
  });

  // Penyandar belakang sofa (di sebelah -X, menghadap dinding kiri)
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.78, SOFA_CONFIG.length),
    sofaFabric
  );
  back.position.set(-0.46, 0.72, 0);
  back.castShadow = true;
  back.receiveShadow = true;
  sofa.add(back);

  // 2 Sandaran tangan kiri & kanan (di hujung Z)
  [-SOFA_CONFIG.length / 2 + 0.14, SOFA_CONFIG.length / 2 - 0.14].forEach(
    (az) => {
      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(1.18, 0.56, 0.28),
        sofaFabric
      );
      arm.position.set(0, 0.56, az);
      arm.castShadow = true;
      arm.receiveShadow = true;
      sofa.add(arm);
    }
  );

  // 2 Bantal hiasan comel di penjuru sofa
  const pillowColors = [0xfde68a, 0xfecdd3];
  [-1.62, 1.62].forEach((pz, idx) => {
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.32, 0.32),
      new THREE.MeshStandardMaterial({
        color: pillowColors[idx],
        roughness: 0.9,
      })
    );
    pillow.position.set(-0.16, 0.68, pz);
    pillow.rotation.z = -0.15;
    pillow.rotation.y = idx === 0 ? 0.22 : -0.22;
    pillow.castShadow = true;
    sofa.add(pillow);
  });

  lounge.add(sofa);

  // Meja kopi rendah di hadapan sofa (jarak cukup lega untuk laluan berjalan)
  const table = new THREE.Group();
  table.position.set(-1.65, 0, SOFA_CONFIG.z);

  const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.07, 1.9),
    new THREE.MeshStandardMaterial({ color: 0xe3c39d, roughness: 0.6 })
  );
  tableTop.position.y = 0.42;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  table.add(tableTop);

  [
    [-0.36, -0.82],
    [0.36, -0.82],
    [-0.36, 0.82],
    [0.36, 0.82],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.028, 0.4, 8),
      woodLegMat
    );
    leg.position.set(lx, 0.2, lz);
    leg.castShadow = true;
    table.add(leg);
  });

  // Majalah & cawan kopi di atas meja kopi
  const magazine = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.02, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.7 })
  );
  magazine.position.set(0.08, 0.465, -0.35);
  magazine.rotation.y = 0.24;
  table.add(magazine);

  const coffeeCup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.05, 0.1, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
  );
  coffeeCup.position.set(-0.1, 0.505, 0.38);
  coffeeCup.castShadow = true;
  table.add(coffeeCup);

  lounge.add(table);

  return lounge;
}

/**
 * Membina kabinet sisi & dispenser air di bahagian kanan bilik untuk keseimbangan ruang.
 */
function createSideUtilityCorner() {
  const group = new THREE.Group();

  // Kabinet rendah
  const cabinet = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.95, 1.4),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 })
  );
  cabinet.position.set(5.2, 0.475, 1.35);
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  group.add(cabinet);

  // Dispenser air (water cooler)
  const coolerBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.95, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
  );
  coolerBase.position.set(5.25, 0.475, 2.55);
  coolerBase.castShadow = true;
  coolerBase.receiveShadow = true;
  group.add(coolerBase);

  const waterJug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.48, 12),
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.72,
      roughness: 0.15,
    })
  );
  waterJug.position.set(5.25, 1.18, 2.55);
  waterJug.castShadow = true;
  group.add(waterJug);

  return group;
}

/**
 * Membina kesemua perabot pejabat: 3 meja komputer, 1 sofa rehat + meja kopi, dan perabot sisi.
 */
export function buildFurniture() {
  const furnitureGroup = new THREE.Group();
  furnitureGroup.name = 'Furniture';

  const desksById = new Map();

  CHARACTER_CONFIGS.forEach((cfg) => {
    const deskUnit = createDeskUnit(cfg);
    furnitureGroup.add(deskUnit.group);
    desksById.set(cfg.id, deskUnit);
  });

  furnitureGroup.add(createLoungeArea());
  furnitureGroup.add(createSideUtilityCorner());

  return {
    group: furnitureGroup,
    setDeskActive(characterId, isActive) {
      const desk = desksById.get(characterId);
      if (desk) desk.setActive(isActive);
    },
  };
}
