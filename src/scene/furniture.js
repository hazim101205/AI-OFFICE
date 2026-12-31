import * as THREE from 'three';
import { CHARACTER_CONFIGS, LOUNGE_CONFIG } from './config.js';

/**
 * Membina monitor komputer tunggal dengan sokongan kemas kini status aktif/malap.
 */
function createMonitorMesh({
  width = 0.74,
  height = 0.44,
  activeColor = 0x38bdf8,
} = {}) {
  const group = new THREE.Group();

  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.35,
    metalness: 0.4,
  });
  const darkPlastic = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
  });

  const standBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.024, 0.2),
    silverMat
  );
  standBase.position.y = 0.012;

  const standNeck = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.2, 0.055),
    silverMat
  );
  standNeck.position.set(0, 0.11, 0.03);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.042),
    darkPlastic
  );
  bezel.position.set(0, 0.34, 0);
  bezel.castShadow = true;

  const screenMat = new THREE.MeshStandardMaterial({
    color: activeColor,
    emissive: activeColor,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.08, height - 0.08),
    screenMat
  );
  screen.position.set(0, 0.34, -0.023);
  screen.rotation.y = Math.PI;

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });
  const backLogo = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.038, 0.012),
    ledMat
  );
  backLogo.position.set(0, 0.34, 0.026);

  group.add(standBase, standNeck, bezel, screen, backLogo);

  return {
    group,
    setActive(isActive) {
      if (isActive) {
        screenMat.color.setHex(activeColor);
        screenMat.emissive.setHex(activeColor);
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
        ledMat.emissiveIntensity = 0.45;
      }
    },
  };
}

/**
 * Membina meja kerja & kerusi mengikut tema bilik setiap staf.
 * Memulangkan rujukan kawalan aktif (monitor & lampu/skrin tambahan).
 */
function createDeskUnit(config) {
  const unit = new THREE.Group();
  unit.name = `DeskUnit_${config.id}`;

  const deskGroup = new THREE.Group();
  deskGroup.position.set(config.deskPos.x, 0, config.deskPos.z);

  const isPersonal = config.deskStyle === 'personal';
  const isStudio = config.deskStyle === 'studio';
  const isArchive = config.deskStyle === 'archive';
  const isSjk = config.deskStyle === 'sjk';

  const deskWidth = isSjk || isStudio || isArchive ? 2.3 : 2.05;
  const deskDepth = isSjk ? 1.06 : 1.0;

  const topColor = isPersonal
    ? 0xfefefe
    : isStudio
      ? 0xe2e8f0
      : isArchive
        ? 0xede9fe
        : 0xe6caa4;
  const legColor = isPersonal ? 0xd6b593 : 0x334155;

  const topMat = new THREE.MeshStandardMaterial({
    color: topColor,
    roughness: isPersonal ? 0.48 : 0.6,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: legColor,
    roughness: 0.45,
    metalness: isPersonal ? 0.08 : 0.32,
  });

  // Permukaan meja
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(deskWidth, 0.075, deskDepth),
    topMat
  );
  top.position.y = 0.76;
  top.castShadow = true;
  top.receiveShadow = true;
  deskGroup.add(top);

  // 4 kaki meja
  const lxOff = deskWidth / 2 - 0.1;
  const lzOff = deskDepth / 2 - 0.09;
  [
    [-lxOff, -lzOff],
    [lxOff, -lzOff],
    [-lxOff, lzOff],
    [lxOff, lzOff],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.72, 0.068),
      legMat
    );
    leg.position.set(lx, 0.36, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    deskGroup.add(leg);
  });

  // Laci kecil bawah meja
  const drawerColor = isPersonal ? 0xfce7f3 : 0xf1f5f9;
  const drawerBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.5, 0.76),
    new THREE.MeshStandardMaterial({ color: drawerColor, roughness: 0.65 })
  );
  drawerBox.position.set(-deskWidth / 2 + 0.36, 0.33, 0.02);
  drawerBox.castShadow = true;
  drawerBox.receiveShadow = true;
  deskGroup.add(drawerBox);

  [0.43, 0.22].forEach((hy) => {
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.024, 0.03),
      legMat
    );
    handle.position.set(-deskWidth / 2 + 0.36, hy, 0.41);
    deskGroup.add(handle);
  });

  const activeControllables = [];

  if (isStudio) {
    // BILIK 4 (Studio Kandungan): Meja Suntingan Dwi-Monitor!
    const leftMon = createMonitorMesh({
      width: 0.72,
      height: 0.43,
      activeColor: 0x34d399,
    });
    leftMon.group.position.set(-0.22, 0.8, 0.17);
    leftMon.group.rotation.y = 0.16;
    deskGroup.add(leftMon.group);
    activeControllables.push(leftMon);

    const rightMon = createMonitorMesh({
      width: 0.72,
      height: 0.43,
      activeColor: 0x38bdf8,
    });
    rightMon.group.position.set(0.54, 0.8, 0.15);
    rightMon.group.rotation.y = -0.16;
    deskGroup.add(rightMon.group);
    activeControllables.push(rightMon);

    // Mikrofon kondenser mini di meja studio
    const micBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.075, 0.025, 10),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
    );
    micBase.position.set(-0.82, 0.81, -0.05);
    const micStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.18, 8),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5 })
    );
    micStem.position.set(-0.82, 0.9, -0.05);
    const micHead = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.042, 0.07, 6, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 })
    );
    micHead.position.set(-0.82, 1.02, -0.05);
    deskGroup.add(micBase, micStem, micHead);
  } else {
    // Monitor tunggal moden
    const screenColor = isPersonal
      ? 0xf472b6
      : isSjk
        ? 0xfbbf24
        : isArchive
          ? 0xa78bfa
          : 0x38bdf8;
    const mon = createMonitorMesh({
      width: isArchive ? 0.88 : 0.76,
      height: 0.45,
      activeColor: screenColor,
    });
    mon.group.position.set(0.18, 0.8, 0.17);
    deskGroup.add(mon.group);
    activeControllables.push(mon);
  }

  // Papan kekunci & tetikus
  const keyboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.024, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
  );
  keyboard.position.set(0.08, 0.812, -0.22);
  keyboard.castShadow = true;
  deskGroup.add(keyboard);

  const mousePad = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.008, 0.21),
    new THREE.MeshStandardMaterial({
      color: isPersonal ? 0xf9a8d4 : 0x475569,
      roughness: 0.88,
    })
  );
  mousePad.position.set(0.52, 0.804, -0.21);
  deskGroup.add(mousePad);

  const mouse = new THREE.Mesh(
    new THREE.BoxGeometry(0.072, 0.026, 0.105),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
  );
  mouse.position.set(0.52, 0.82, -0.21);
  deskGroup.add(mouse);

  // Cawan kopi mengikut warna tema staf
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.048, 0.105, 10),
    new THREE.MeshStandardMaterial({
      color: config.shirtColor,
      roughness: 0.45,
    })
  );
  mug.position.set(-0.62, 0.85, -0.18);
  mug.castShadow = true;
  deskGroup.add(mug);

  // Prop meja khusus per bilik
  if (isPersonal) {
    // BILIK 3 (Peribadi & Pengajian): Lampu Meja Pastel comel + Buku Pengajian
    const lampGroup = new THREE.Group();
    lampGroup.position.set(-0.76, 0.8, 0.18);

    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.03, 12),
      new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.5 })
    );
    lampBase.position.y = 0.015;
    const lampArm1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 })
    );
    lampArm1.position.set(-0.02, 0.18, 0);
    lampArm1.rotation.z = -0.18;
    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.16, 12),
      new THREE.MeshStandardMaterial({
        color: 0xfdf2f8,
        emissive: 0xfef08a,
        emissiveIntensity: 0.55,
        roughness: 0.4,
      })
    );
    lampShade.position.set(0.06, 0.35, 0);
    lampShade.rotation.z = -0.4;
    lampGroup.add(lampBase, lampArm1, lampShade);
    deskGroup.add(lampGroup);

    // Tindanan buku nota UTM pastel
    const book1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.04, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xc4b5fd, roughness: 0.72 })
    );
    book1.position.set(0.76, 0.82, 0.12);
    book1.rotation.y = -0.12;
    const book2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.035, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.72 })
    );
    book2.position.set(0.75, 0.858, 0.11);
    book2.rotation.y = 0.08;
    deskGroup.add(book1, book2);
  } else if (isSjk) {
    // BILIK 2 (SJK 2.0): Pelan projek / kertas kerja berwarna di meja
    const paper1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.015, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 })
    );
    paper1.position.set(-0.78, 0.808, 0.16);
    paper1.rotation.y = 0.12;
    const folder = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.03, 0.26),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.68 })
    );
    folder.position.set(0.84, 0.815, 0.16);
    folder.rotation.y = -0.16;
    deskGroup.add(paper1, folder);
  } else if (isArchive) {
    // BILIK 5 (Arkib Media): Dok SSD/NAS + peranti Phone & iPad di atas meja arkib
    const nasBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.16, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
    );
    nasBox.position.set(-0.82, 0.88, 0.18);
    nasBox.castShadow = true;
    const nasLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.02, 0.01),
      new THREE.MeshStandardMaterial({
        color: 0xa78bfa,
        emissive: 0x8b5cf6,
        emissiveIntensity: 0.9,
      })
    );
    nasLed.position.set(-0.82, 0.91, 0.305);
    const tablet = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.016, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35 })
    );
    tablet.position.set(0.84, 0.808, 0.14);
    tablet.rotation.y = -0.18;
    deskGroup.add(nasBox, nasLed, tablet);
  } else {
    // BILIK 1 (Markas SRM): Folder rasmi SRM
    const folder1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.032, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.65 })
    );
    folder1.position.set(-0.68, 0.816, 0.18);
    folder1.rotation.y = 0.15;
    deskGroup.add(folder1);
  }

  unit.add(deskGroup);

  // Kerusi Pejabat
  const chairGroup = new THREE.Group();
  chairGroup.position.set(config.workSeat.x, 0, config.workSeat.z);

  const chairFabric = new THREE.MeshStandardMaterial({
    color: isPersonal ? 0x9d7bb0 : 0x475569,
    roughness: 0.8,
  });

  const chairStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.35, 8),
    legMat
  );
  chairStem.position.y = 0.21;
  chairGroup.add(chairStem);

  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.038, 0.048),
      legMat
    );
    spoke.position.y = 0.05;
    spoke.rotation.y = (i * Math.PI) / 4;
    chairGroup.add(spoke);
  }

  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.088, 0.56),
    chairFabric
  );
  seat.position.y = 0.42;
  seat.castShadow = true;
  seat.receiveShadow = true;
  chairGroup.add(seat);

  const backrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.5, 0.085),
    chairFabric
  );
  backrest.position.set(0, 0.71, -0.26);
  backrest.castShadow = true;
  chairGroup.add(backrest);

  unit.add(chairGroup);

  return {
    group: unit,
    setActive(isActive) {
      activeControllables.forEach((ctrl) => ctrl.setActive(isActive));
    },
  };
}

/**
 * BILIK 1 (Markas SRM): Kabinet Fail Rasmi (2 unit bersebelahan dinding kiri).
 */
function createSrmFileCabinets() {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.55,
    metalness: 0.15,
  });
  const drawerFrontMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.5,
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.4,
    metalness: 0.35,
  });

  [-5.5, -4.45].forEach((cz) => {
    const cab = new THREE.Group();
    cab.position.set(-9.35, 0, cz);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.38, 0.88), bodyMat);
    body.position.y = 0.69;
    body.castShadow = true;
    body.receiveShadow = true;
    cab.add(body);

    [0.24, 0.68, 1.12].forEach((dy) => {
      const face = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.38, 0.78),
        drawerFrontMat
      );
      face.position.set(0.37, dy, 0);
      cab.add(face);

      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.04, 0.24),
        handleMat
      );
      handle.position.set(0.4, dy + 0.06, 0);
      cab.add(handle);
    });

    // Kotak fail warna biru di atas kabinet
    const binder = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.28, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.65 })
    );
    binder.position.set(-0.05, 1.52, -0.18);
    binder.castShadow = true;
    cab.add(binder);

    group.add(cab);
  });

  return group;
}

/**
 * BILIK 2 (Operasi SJK 2.0): Meja sisi logistik & kotak fail program SJK 2.0.
 */
function createSjkProjectSideTable() {
  const group = new THREE.Group();
  group.position.set(2.45, 0, -5.85);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xe6caa4,
    roughness: 0.62,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.68, 0.72), woodMat);
  base.position.y = 0.34;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const boxColors = [0xf59e0b, 0x3b82f6, 0x10b981];
  boxColors.forEach((col, idx) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.26, 0.42),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.68 })
    );
    box.position.set(-0.32 + idx * 0.32, 0.81, 0);
    box.castShadow = true;
    group.add(box);
  });

  return group;
}

/**
 * BILIK 3 (Peribadi & Pengajian): Rak Buku Minimalis Pastel.
 */
function createPersonalBookshelf() {
  const group = new THREE.Group();
  group.position.set(9.28, 0, -5.2);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xf5ebe0,
    roughness: 0.65,
  });

  // Rangka rak buku (menghadap -X ke dalam Bilik 3)
  const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 2.05, 1.55),
    woodMat
  );
  backPanel.position.set(0.26, 1.025, 0);
  backPanel.castShadow = true;
  group.add(backPanel);

  [-0.75, 0.75].forEach((sz) => {
    const side = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 2.05, 0.06),
      woodMat
    );
    side.position.set(0, 1.025, sz);
    side.castShadow = true;
    group.add(side);
  });

  const shelfHeights = [0.06, 0.56, 1.06, 1.56, 2.02];
  shelfHeights.forEach((sy) => {
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.055, 1.54),
      woodMat
    );
    plank.position.set(0, sy, 0);
    plank.castShadow = true;
    plank.receiveShadow = true;
    group.add(plank);
  });

  // Deretan buku warna pastel lembut
  const pastelBooks = [
    0xf9a8d4, 0xc4b5fd, 0x93c5fd, 0x86efac, 0xfde68a, 0xfdba74, 0xfecdd3,
  ];
  [0.56, 1.06, 1.56].forEach((sy, rowIdx) => {
    for (let i = 0; i < 6; i++) {
      const bh = 0.28 + ((i + rowIdx) % 3) * 0.04;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, bh, 0.12),
        new THREE.MeshStandardMaterial({
          color: pastelBooks[(i + rowIdx * 2) % pastelBooks.length],
          roughness: 0.72,
        })
      );
      book.position.set(-0.02, sy + 0.03 + bh / 2, -0.52 + i * 0.17);
      book.castShadow = true;
      group.add(book);
    }
  });

  return group;
}

/**
 * BILIK 4 (Studio Kandungan): Ring Light, Softbox, dan Tripod Kamera.
 */
function createStudioEquipment() {
  const group = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.45,
  });

  const makeTripodBase = (parent, height = 1.65) => {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.03, height, 8),
      darkMetal
    );
    pole.position.y = height / 2 + 0.2;
    pole.castShadow = true;
    parent.add(pole);

    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.65, 6),
        darkMetal
      );
      leg.position.set(Math.sin(ang) * 0.18, 0.24, Math.cos(ang) * 0.18);
      leg.rotation.z = -Math.sin(ang) * 0.55;
      leg.rotation.x = Math.cos(ang) * 0.55;
      leg.castShadow = true;
      parent.add(leg);
    }
  };

  // 1. Ring Light Studio di (-5.15, 0, 5.75) menghadap meja studio
  const ringLight = new THREE.Group();
  ringLight.position.set(-5.15, 0, 5.75);
  ringLight.rotation.y = -0.6;
  makeTripodBase(ringLight, 1.55);

  const ringGlow = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.038, 12, 28),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef9c3,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    })
  );
  ringGlow.position.y = 2.02;
  ringLight.add(ringGlow);

  // Pemegang telefon di tengah ring light
  const phoneHolder = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.16, 0.03),
    darkMetal
  );
  phoneHolder.position.y = 2.0;
  ringLight.add(phoneHolder);
  group.add(ringLight);

  // 2. Softbox Lampu Studio di (-8.75, 0, 6.0) menghadap meja studio
  const softbox = new THREE.Group();
  softbox.position.set(-8.75, 0, 6.0);
  softbox.rotation.y = 0.65;
  makeTripodBase(softbox, 1.7);

  const boxBack = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 0.36, 4),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 })
  );
  boxBack.position.set(0, 2.05, 0.12);
  boxBack.rotation.x = Math.PI / 2;
  boxBack.rotation.y = Math.PI / 4;
  boxBack.castShadow = true;
  softbox.add(boxBack);

  const diffuser = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.62, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 0.78,
      roughness: 0.3,
    })
  );
  diffuser.position.set(0, 2.05, -0.05);
  softbox.add(diffuser);
  group.add(softbox);

  // 3. Tripod Kamera di (-6.85, 0, 6.45) menghadap -Z ke arah meja & studio
  const camTripod = new THREE.Group();
  camTripod.position.set(-6.85, 0, 6.45);
  makeTripodBase(camTripod, 1.25);

  const camBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.18, 0.18),
    darkMetal
  );
  camBody.position.set(0, 1.54, 0);
  camBody.castShadow = true;
  camTripod.add(camBody);

  const camLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.075, 0.18, 14),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.25,
      metalness: 0.6,
    })
  );
  camLens.rotation.x = Math.PI / 2;
  camLens.position.set(0, 1.54, -0.15);
  camTripod.add(camLens);

  const recLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 8, 8),
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.0,
    })
  );
  recLed.position.set(0.09, 1.6, -0.095);
  camTripod.add(recLed);

  group.add(camTripod);

  return group;
}

/**
 * BILIK 5 (Suntingan & Arkib Media): Skrin Tontonan Besar & Rak Simpanan Media.
 */
function createArchiveRoomEquipment() {
  const group = new THREE.Group();

  // 1. Konsol & Skrin Tontonan Besar (Large Preview Screen) di belakang Bilik 5 (x=7.9, z=2.0)
  // Menghadap +Z supaya jelas dilihat dari kamera isometrik!
  const screenStation = new THREE.Group();
  screenStation.position.set(7.9, 0, 2.02);

  const consoleTable = new THREE.Mesh(
    new THREE.BoxGeometry(2.55, 0.52, 0.58),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 })
  );
  consoleTable.position.y = 0.26;
  consoleTable.castShadow = true;
  consoleTable.receiveShadow = true;
  screenStation.add(consoleTable);

  const tvStand = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.36, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45 })
  );
  tvStand.position.set(0, 0.66, -0.05);
  screenStation.add(tvStand);

  const tvBezel = new THREE.Mesh(
    new THREE.BoxGeometry(2.45, 1.38, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 })
  );
  tvBezel.position.set(0, 1.48, -0.02);
  tvBezel.castShadow = true;
  screenStation.add(tvBezel);

  const previewScreenMat = new THREE.MeshStandardMaterial({
    color: 0x6366f1,
    emissive: 0x8b5cf6,
    emissiveIntensity: 0.45,
    roughness: 0.22,
  });
  const previewScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.28, 1.2),
    previewScreenMat
  );
  previewScreen.position.set(0, 1.48, 0.025);
  screenStation.add(previewScreen);

  // Bar garis masa suntingan video hiasan di bawah skrin tontonan
  const timelineTracks = [
    { x: -0.45, y: 1.06, w: 0.9, color: 0x38bdf8 },
    { x: 0.45, y: 1.06, w: 0.72, color: 0x34d399 },
    { x: -0.1, y: 0.96, w: 1.45, color: 0xf472b6 },
  ];
  timelineTracks.forEach((tr) => {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(tr.w, 0.055, 0.01),
      new THREE.MeshStandardMaterial({
        color: tr.color,
        emissive: tr.color,
        emissiveIntensity: 0.35,
      })
    );
    bar.position.set(tr.x, tr.y, 0.032);
    screenStation.add(bar);
  });

  group.add(screenStation);

  // 2. Rak Simpanan Media (Storage Rack) di sebelah kanan Bilik 5 (x=9.32, z=4.95)
  const rack = new THREE.Group();
  rack.position.set(9.32, 0, 4.95);

  const rackMetal = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.45,
    metalness: 0.45,
  });
  const shelfWood = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.65,
  });

  [
    [-0.28, -0.92],
    [0.28, -0.92],
    [-0.28, 0.92],
    [0.28, 0.92],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 2.0, 0.055),
      rackMetal
    );
    post.position.set(px, 1.0, pz);
    post.castShadow = true;
    rack.add(post);
  });

  [0.14, 0.72, 1.3, 1.88].forEach((sy, idx) => {
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.05, 1.9),
      shelfWood
    );
    shelf.position.y = sy;
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    rack.add(shelf);

    // Kotak arkib & bekas hard drive berwarna-warni di setiap tingkat rak
    if (idx < 3) {
      const colors = [0x8b5cf6, 0x38bdf8, 0xf59e0b, 0x10b981];
      for (let b = 0; b < 3; b++) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.34, 0.46),
          new THREE.MeshStandardMaterial({
            color: colors[(b + idx) % colors.length],
            roughness: 0.68,
          })
        );
        box.position.set(0, sy + 0.195, -0.58 + b * 0.58);
        box.castShadow = true;
        rack.add(box);

        // Label putih kecil pada setiap kotak arkib
        const lbl = new THREE.Mesh(
          new THREE.BoxGeometry(0.02, 0.09, 0.22),
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
        );
        lbl.position.set(-0.215, sy + 0.21, -0.58 + b * 0.58);
        rack.add(lbl);
      }
    }
  });

  group.add(rack);

  return {
    group,
    setActive(isActive) {
      previewScreenMat.emissiveIntensity = isActive ? 0.75 : 0.22;
    },
  };
}

/**
 * ZON REHAT (Lounge Tengah):
 * - Karpet besar lembut
 * - Sofa Besar Bentuk L (5 tempat duduk jelas untuk Aiman, Haziq, Aina, Lina, Mira)
 * - Meja kopi moden
 * - Dispenser air (water cooler) + sudut kopi
 * - Lampu lantai hangat
 */
function createCentralLoungeArea() {
  const lounge = new THREE.Group();
  lounge.name = 'CentralLounge';

  const { centerX, centerZ, rugWidth, rugDepth } = LOUNGE_CONFIG;

  // 1. Karpet lembut zon rehat tengah
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(rugWidth, 0.024, rugDepth),
    new THREE.MeshStandardMaterial({ color: 0xdbe6ef, roughness: 0.94 })
  );
  rug.position.set(centerX, 0.012, centerZ);
  rug.receiveShadow = true;
  lounge.add(rug);

  const rugInner = new THREE.Mesh(
    new THREE.BoxGeometry(rugWidth - 0.42, 0.028, rugDepth - 0.42),
    new THREE.MeshStandardMaterial({ color: 0xeef4f9, roughness: 0.95 })
  );
  rugInner.position.set(centerX, 0.014, centerZ);
  rugInner.receiveShadow = true;
  lounge.add(rugInner);

  // 2. Sofa Besar Bentuk L (L-Shaped Sofa)
  const sofa = new THREE.Group();
  const sofaFabric = new THREE.MeshStandardMaterial({
    color: 0x5c7c99,
    roughness: 0.85,
  });
  const sofaCushionMat = new THREE.MeshStandardMaterial({
    color: 0x6f92b2,
    roughness: 0.84,
  });
  const woodLegMat = new THREE.MeshStandardMaterial({
    color: 0x9c724c,
    roughness: 0.68,
  });

  // Sayap Belakang Sofa (sepanjang X: x = -2.95 .. +1.65 -> lebar 4.6, pusat x = -0.65, z = 2.68)
  const backWingBase = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 0.24, 1.12),
    sofaFabric
  );
  backWingBase.position.set(-0.65, 0.24, 2.68);
  backWingBase.castShadow = true;
  backWingBase.receiveShadow = true;
  sofa.add(backWingBase);

  const backWingRest = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 0.78, 0.26),
    sofaFabric
  );
  backWingRest.position.set(-0.65, 0.72, 2.24);
  backWingRest.castShadow = true;
  backWingRest.receiveShadow = true;
  sofa.add(backWingRest);

  // Sandaran tangan hujung kanan sayap belakang
  const rightArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.56, 1.12),
    sofaFabric
  );
  rightArm.position.set(1.52, 0.56, 2.68);
  rightArm.castShadow = true;
  sofa.add(rightArm);

  // 3 Kusyen duduk jelas untuk Aiman (-1.55), Haziq (-0.35), Aina (0.85)
  [-1.55, -0.35, 0.85].forEach((cx) => {
    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(1.14, 0.16, 0.88),
      sofaCushionMat
    );
    cushion.position.set(cx, 0.43, 2.76);
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    sofa.add(cushion);
  });

  // Sayap Sisi Kiri Sofa (sepanjang Z: z = 3.24 .. 6.18 -> panjang 2.94, pusat z = 4.71, x = -2.42)
  const sideWingBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.24, 2.98),
    sofaFabric
  );
  sideWingBase.position.set(-2.42, 0.24, 4.71);
  sideWingBase.castShadow = true;
  sideWingBase.receiveShadow = true;
  sofa.add(sideWingBase);

  const sideWingRest = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.78, 4.06),
    sofaFabric
  );
  sideWingRest.position.set(-2.85, 0.72, 4.17);
  sideWingRest.castShadow = true;
  sideWingRest.receiveShadow = true;
  sofa.add(sideWingRest);

  // Sandaran tangan hujung depan sayap kiri
  const frontArm = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.56, 0.26),
    sofaFabric
  );
  frontArm.position.set(-2.42, 0.56, 6.08);
  frontArm.castShadow = true;
  sofa.add(frontArm);

  // 2 Kusyen duduk jelas untuk Lina (z=4.15) dan Mira (z=5.35)
  [4.15, 5.35].forEach((cz) => {
    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.88, 0.16, 1.14),
      sofaCushionMat
    );
    cushion.position.set(-2.34, 0.43, cz);
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    sofa.add(cushion);
  });

  // Kaki kayu sofa L
  [
    [-2.85, 2.25],
    [1.52, 2.25],
    [1.52, 3.12],
    [-2.85, 6.05],
    [-1.96, 6.05],
    [-1.96, 3.24],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.032, 0.14, 8),
      woodLegMat
    );
    leg.position.set(lx, 0.07, lz);
    leg.castShadow = true;
    sofa.add(leg);
  });

  // Bantal hiasan warna-warni comel di sofa L
  const pillows = [
    { x: -2.42, z: 2.55, color: 0xfde68a, ry: 0.7 },
    { x: 1.24, z: 2.52, color: 0xfbcfe8, ry: -0.25 },
    { x: -2.55, z: 5.75, color: 0xa7f3d0, ry: 0.28 },
  ];
  pillows.forEach((p) => {
    const pil = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.3, 0.15),
      new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.9 })
    );
    pil.position.set(p.x, 0.67, p.z);
    pil.rotation.y = p.ry;
    pil.rotation.x = -0.14;
    pil.castShadow = true;
    sofa.add(pil);
  });

  lounge.add(sofa);

  // 3. Meja Kopi Moden di tengah ruang L (x = 0.25, z = 4.95)
  const coffeeTable = new THREE.Group();
  coffeeTable.position.set(0.25, 0, 4.95);

  const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.07, 1.05),
    new THREE.MeshStandardMaterial({ color: 0xe6caa4, roughness: 0.58 })
  );
  tableTop.position.y = 0.42;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  coffeeTable.add(tableTop);

  [
    [-0.8, -0.4],
    [0.8, -0.4],
    [-0.8, 0.4],
    [0.8, 0.4],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.026, 0.4, 8),
      woodLegMat
    );
    leg.position.set(lx, 0.2, lz);
    leg.castShadow = true;
    coffeeTable.add(leg);
  });

  // Majalah, cawan & pasu mini di atas meja kopi
  const magazine = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.02, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.7 })
  );
  magazine.position.set(-0.42, 0.465, 0.08);
  magazine.rotation.y = 0.22;
  coffeeTable.add(magazine);

  const cup1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.048, 0.095, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
  );
  cup1.position.set(0.36, 0.5, -0.14);
  cup1.castShadow = true;
  coffeeTable.add(cup1);

  const cup2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.048, 0.095, 10),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.35 })
  );
  cup2.position.set(0.55, 0.5, 0.14);
  cup2.castShadow = true;
  coffeeTable.add(cup2);

  lounge.add(coffeeTable);

  // 4. Dispenser Air (Water Cooler) + Meja Cawan di sisi kanan Lounge (x = 2.95, z = 5.45)
  const coolerGroup = new THREE.Group();
  coolerGroup.position.set(2.95, 0, 5.45);

  const coolerBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.94, 0.56),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 })
  );
  coolerBase.position.y = 0.47;
  coolerBase.castShadow = true;
  coolerBase.receiveShadow = true;
  coolerGroup.add(coolerBase);

  const tapPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.22, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4 })
  );
  tapPanel.position.set(-0.27, 0.72, 0);
  coolerGroup.add(tapPanel);

  const waterJug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.46, 14),
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.75,
      roughness: 0.12,
    })
  );
  waterJug.position.y = 1.17;
  waterJug.castShadow = true;
  coolerGroup.add(waterJug);
  lounge.add(coolerGroup);

  // Kabinet pantri kecil bersebelahan dispenser air
  const pantryCabinet = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.85, 0.85),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.62 })
  );
  pantryCabinet.position.set(2.95, 0.425, 4.5);
  pantryCabinet.castShadow = true;
  pantryCabinet.receiveShadow = true;
  lounge.add(pantryCabinet);

  // Lampu lantai moden di sudut belakang kiri sofa L
  const floorLamp = new THREE.Group();
  floorLamp.position.set(-3.08, 0, 1.95);
  const lampMetal = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.4,
    metalness: 0.45,
  });
  const lampBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.26, 0.055, 12),
    lampMetal
  );
  lampBase.position.y = 0.028;
  const lampPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 2.05, 8),
    lampMetal
  );
  lampPole.position.y = 1.05;
  lampPole.castShadow = true;
  const lampShade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.3, 0.38, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.55,
      roughness: 0.6,
    })
  );
  lampShade.position.y = 2.02;
  lampShade.castShadow = true;
  floorLamp.add(lampBase, lampPole, lampShade);
  lounge.add(floorLamp);

  return lounge;
}

/**
 * Membina kesemua perabot Ibu Pejabat AI 5-Bilik + Zon Rehat Tengah.
 */
export function buildFurniture() {
  const furnitureGroup = new THREE.Group();
  furnitureGroup.name = 'FurnitureHQ';

  const desksById = new Map();

  CHARACTER_CONFIGS.forEach((cfg) => {
    const deskUnit = createDeskUnit(cfg);
    furnitureGroup.add(deskUnit.group);
    desksById.set(cfg.id, deskUnit);
  });

  // Perabot bertema khusus bagi kesemua 5 bilik
  furnitureGroup.add(createSrmFileCabinets());
  furnitureGroup.add(createSjkProjectSideTable());
  furnitureGroup.add(createPersonalBookshelf());
  furnitureGroup.add(createStudioEquipment());

  const archiveEquip = createArchiveRoomEquipment();
  furnitureGroup.add(archiveEquip.group);

  // Zon Rehat Tengah (Sofa L, karpet, meja kopi, dispenser air)
  furnitureGroup.add(createCentralLoungeArea());

  return {
    group: furnitureGroup,
    setDeskActive(characterId, isActive) {
      const desk = desksById.get(characterId);
      if (desk) desk.setActive(isActive);
      if (characterId === 'mira') {
        archiveEquip.setActive(isActive);
      }
    },
  };
}
