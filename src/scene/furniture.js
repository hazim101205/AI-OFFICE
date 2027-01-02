import * as THREE from 'three';
import {
  CHARACTER_CONFIGS,
  LOUNGE_CONFIG,
  MEETING_ROOM_CONFIG,
  PERSONAL_PALETTE,
} from './config.js';

/**
 * Membina monitor komputer tunggal dengan sokongan status aktif,
 * pemprosesan AI berkelip lembut, dan pilihan gaya bingkai/kaki.
 */
function createMonitorMesh({
  width = 0.74,
  height = 0.44,
  activeColor = 0x38bdf8,
  standColor = 0xcbd5e1,
  bezelColor = 0x1e293b,
} = {}) {
  const group = new THREE.Group();

  const standMat = new THREE.MeshStandardMaterial({
    color: standColor,
    roughness: 0.34,
    metalness: 0.48,
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: bezelColor,
    roughness: 0.4,
  });

  const standBase = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(0.42, width * 0.42), 0.024, 0.2),
    standMat
  );
  standBase.position.y = 0.012;

  const standNeck = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.2, 0.055),
    standMat
  );
  standNeck.position.set(0, 0.11, 0.03);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, 0.042),
    bezelMat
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
    new THREE.PlaneGeometry(width - 0.07, height - 0.07),
    screenMat
  );
  screen.position.set(0, 0.34, -0.023);
  screen.rotation.y = Math.PI;

  // Bar status aktiviti nipis pada bahagian atas skrin (berkelip lembut bila bekerja/AI aktif)
  const activityBarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: activeColor,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const activityBar = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.48, 0.022, 0.008),
    activityBarMat
  );
  activityBar.position.set(0, 0.34 + height * 0.26, -0.025);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });
  const backLogo = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.038, 0.012),
    ledMat
  );
  backLogo.position.set(0, 0.34, 0.026);

  group.add(standBase, standNeck, bezel, screen, activityBar, backLogo);

  let isActiveState = false;
  let isProcessingState = false;
  const phase = Math.random() * Math.PI * 2;

  function applyBaseState() {
    if (isActiveState) {
      screenMat.color.setHex(activeColor);
      screenMat.emissive.setHex(activeColor);
      screenMat.emissiveIntensity = isProcessingState ? 0.98 : 0.78;
      activityBar.visible = true;
      ledMat.color.setHex(isProcessingState ? 0x38bdf8 : 0x22c55e);
      ledMat.emissive.setHex(isProcessingState ? 0x38bdf8 : 0x22c55e);
      ledMat.emissiveIntensity = isProcessingState ? 1.3 : 1.0;
    } else {
      screenMat.color.setHex(0x1e293b);
      screenMat.emissive.setHex(0x0f172a);
      screenMat.emissiveIntensity = 0.12;
      activityBar.visible = false;
      ledMat.color.setHex(0xf59e0b);
      ledMat.emissive.setHex(0xf59e0b);
      ledMat.emissiveIntensity = 0.42;
    }
  }

  return {
    group,
    setActive(isActive) {
      isActiveState = Boolean(isActive);
      if (!isActiveState) isProcessingState = false;
      applyBaseState();
    },
    setProcessing(isProcessing) {
      isProcessingState = Boolean(isProcessing);
      applyBaseState();
    },
    update(elapsedTime) {
      if (!isActiveState) return;
      const t = elapsedTime + phase;
      if (isProcessingState) {
        // Berkelip & berdenyut lembut semasa AI aktif memproses arahan
        const pulse =
          0.5 + 0.35 * Math.sin(t * 7.2) + 0.15 * Math.sin(t * 15.5);
        screenMat.emissiveIntensity = 0.72 + pulse * 0.58;
        activityBarMat.emissiveIntensity = 0.65 + pulse * 1.1;
        activityBar.scale.x = 0.65 + Math.abs(Math.sin(t * 4.2)) * 0.45;
        ledMat.emissiveIntensity = 0.85 + Math.abs(Math.sin(t * 8.5)) * 0.9;
      } else {
        // Kerlipan hidup halus semasa staf sedang bekerja/menaip di meja
        const shimmer =
          0.5 + 0.35 * Math.sin(t * 3.1) + 0.15 * Math.cos(t * 6.8);
        screenMat.emissiveIntensity = 0.68 + shimmer * 0.24;
        activityBarMat.emissiveIntensity = 0.6 + shimmer * 0.45;
        activityBar.scale.x = 0.82 + Math.sin(t * 2.1) * 0.16;
        ledMat.emissiveIntensity = 0.85 + shimmer * 0.3;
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

  const isBoss = config.deskStyle === 'boss';
  const isPersonal = config.deskStyle === 'personal';
  const isStudio = config.deskStyle === 'studio';
  const isArchive = config.deskStyle === 'archive';
  const isSjk = config.deskStyle === 'sjk';

  const deskWidth = isBoss
    ? 2.45
    : isSjk || isStudio || isArchive
      ? 2.3
      : isPersonal
        ? 2.2
        : 2.05;
  const deskDepth = isBoss ? 1.12 : isSjk ? 1.06 : 1.0;

  const topColor = isBoss
    ? 0x3b2a22
    : isPersonal
      ? PERSONAL_PALETTE.oak
      : isStudio
        ? 0x1e293b
        : isArchive
          ? 0xede9fe
          : 0xe6caa4;
  const legColor = isBoss ? 0x1e293b : isPersonal ? PERSONAL_PALETTE.oak : 0x334155;

  const topMat = new THREE.MeshStandardMaterial({
    color: topColor,
    roughness: isBoss ? 0.38 : isPersonal ? 0.52 : 0.6,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: legColor,
    roughness: isPersonal ? 0.52 : 0.42,
    metalness: isPersonal ? 0.05 : 0.38,
  });
  const goldMat =
    isPersonal || isBoss
      ? new THREE.MeshStandardMaterial({
          color: PERSONAL_PALETTE.gold,
          roughness: 0.26,
          metalness: 0.72,
        })
      : null;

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

    // Hujung kaki emas lembut untuk meja minimalis Bilik Personal
    if (isPersonal && goldMat) {
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.074, 0.08, 0.074),
        goldMat
      );
      cap.position.set(lx, 0.04, lz);
      deskGroup.add(cap);
    }
  });

  // Laci kecil bawah meja
  const drawerColor = isPersonal ? PERSONAL_PALETTE.cream : 0xf1f5f9;
  const drawerBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.5, 0.76),
    new THREE.MeshStandardMaterial({ color: drawerColor, roughness: 0.62 })
  );
  drawerBox.position.set(-deskWidth / 2 + 0.36, 0.33, 0.02);
  drawerBox.castShadow = true;
  drawerBox.receiveShadow = true;
  deskGroup.add(drawerBox);

  [0.43, 0.22].forEach((hy) => {
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.022, 0.03),
      isPersonal && goldMat ? goldMat : legMat
    );
    handle.position.set(-deskWidth / 2 + 0.36, hy, 0.41);
    deskGroup.add(handle);
  });

  const activeControllables = [];

  if (isBoss) {
    // SUITE BOSS BESAR: Dwi-Monitor Komando Eksekutif + Papan Nama Emas
    const leftCmd = createMonitorMesh({
      width: 0.84,
      height: 0.45,
      activeColor: 0xfacc15,
      standColor: PERSONAL_PALETTE.gold,
      bezelColor: 0x0f172a,
    });
    leftCmd.group.position.set(-0.34, 0.8, 0.2);
    leftCmd.group.rotation.y = 0.14;
    deskGroup.add(leftCmd.group);
    activeControllables.push(leftCmd);

    const rightCmd = createMonitorMesh({
      width: 0.84,
      height: 0.45,
      activeColor: 0x38bdf8,
      standColor: PERSONAL_PALETTE.gold,
      bezelColor: 0x0f172a,
    });
    rightCmd.group.position.set(0.52, 0.8, 0.18);
    rightCmd.group.rotation.y = -0.14;
    deskGroup.add(rightCmd.group);
    activeControllables.push(rightCmd);

    // Papan nama "BOSS BESAR" berbingkai emas di depan meja
    const nameplate = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.11, 0.07),
      goldMat
    );
    nameplate.position.set(0.08, 0.85, 0.44);
    nameplate.castShadow = true;
    deskGroup.add(nameplate);

    // Glob mini eksekutif di penjuru kiri meja
    const globeStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.07, 0.06, 10),
      goldMat
    );
    globeStand.position.set(-0.96, 0.83, 0.24);
    const globeBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 })
    );
    globeBall.position.set(-0.96, 0.96, 0.24);
    deskGroup.add(globeStand, globeBall);
  } else if (isStudio) {
    // BILIK 4 (Makmal Kod & Sistem — Lina): Stesen Kerja 3-Monitor Kod!
    const centerMon = createMonitorMesh({
      width: 0.72,
      height: 0.44,
      activeColor: 0x10b981,
    });
    centerMon.group.position.set(0.12, 0.8, 0.2);
    deskGroup.add(centerMon.group);
    activeControllables.push(centerMon);

    const leftMon = createMonitorMesh({
      width: 0.56,
      height: 0.42,
      activeColor: 0x38bdf8,
    });
    leftMon.group.position.set(-0.56, 0.8, 0.11);
    leftMon.group.rotation.y = 0.28;
    deskGroup.add(leftMon.group);
    activeControllables.push(leftMon);

    const rightMon = createMonitorMesh({
      width: 0.56,
      height: 0.42,
      activeColor: 0x34d399,
    });
    rightMon.group.position.set(0.8, 0.8, 0.11);
    rightMon.group.rotation.y = -0.28;
    deskGroup.add(rightMon.group);
    activeControllables.push(rightMon);
  } else if (isArchive) {
    // BILIK 5 (Kewangan, Kajian & MCP — Mira): Dwi-Monitor Analitik Kewangan & MCP!
    const leftFin = createMonitorMesh({
      width: 0.74,
      height: 0.44,
      activeColor: 0x8b5cf6,
    });
    leftFin.group.position.set(-0.22, 0.8, 0.18);
    leftFin.group.rotation.y = 0.15;
    deskGroup.add(leftFin.group);
    activeControllables.push(leftFin);

    const rightFin = createMonitorMesh({
      width: 0.74,
      height: 0.44,
      activeColor: 0x10b981,
    });
    rightFin.group.position.set(0.54, 0.8, 0.16);
    rightFin.group.rotation.y = -0.15;
    deskGroup.add(rightFin.group);
    activeControllables.push(rightFin);
  } else if (isPersonal) {
    // BILIK 3 (Personal): Monitor Skrin Lebar (Ultrawide) minimalis + kaki bingkai emas lembut
    const ultrawideMon = createMonitorMesh({
      width: 1.08,
      height: 0.42,
      activeColor: 0x86c2a2,
      standColor: PERSONAL_PALETTE.gold,
      bezelColor: 0x263238,
    });
    ultrawideMon.group.position.set(0.14, 0.8, 0.19);
    deskGroup.add(ultrawideMon.group);
    activeControllables.push(ultrawideMon);

    // Jalur Warm LED di belakang meja kayu oak (jelas kelihatan dari sudut isometrik)
    const ledHousing = new THREE.Mesh(
      new THREE.BoxGeometry(deskWidth - 0.16, 0.026, 0.024),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 })
    );
    ledHousing.position.set(0, 0.745, deskDepth / 2 + 0.008);
    deskGroup.add(ledHousing);

    const warmLedStrip = new THREE.Mesh(
      new THREE.BoxGeometry(deskWidth - 0.2, 0.018, 0.016),
      new THREE.MeshStandardMaterial({
        color: 0xffe4b5,
        emissive: 0xffb84d,
        emissiveIntensity: 1.35,
        roughness: 0.18,
      })
    );
    warmLedStrip.position.set(0, 0.745, deskDepth / 2 + 0.02);
    deskGroup.add(warmLedStrip);

    // Halo cahaya warm LED lembut di bahagian belakang meja
    const warmLedGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(deskWidth - 0.14, 0.16),
      new THREE.MeshBasicMaterial({
        color: 0xffd28a,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    warmLedGlow.position.set(0, 0.72, deskDepth / 2 + 0.032);
    deskGroup.add(warmLedGlow);
  } else {
    // Monitor tunggal moden
    const screenColor = isSjk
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

  // Papan kekunci, desk mat / mouse pad & tetikus
  if (isPersonal) {
    // Desk mat lebar berwarna Hijau Sage Gelap minimalis
    const deskMat = new THREE.Mesh(
      new THREE.BoxGeometry(1.18, 0.008, 0.42),
      new THREE.MeshStandardMaterial({
        color: PERSONAL_PALETTE.sageDark,
        roughness: 0.88,
      })
    );
    deskMat.position.set(0.18, 0.802, -0.2);
    deskMat.receiveShadow = true;
    deskGroup.add(deskMat);

    // Papan kekunci minimalis krim dengan aksen kekunci hijau sage
    const keyboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.024, 0.18),
      new THREE.MeshStandardMaterial({
        color: PERSONAL_PALETTE.cream,
        roughness: 0.45,
      })
    );
    keyboard.position.set(0.06, 0.816, -0.22);
    keyboard.castShadow = true;
    deskGroup.add(keyboard);

    const keycapStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.01, 0.11),
      new THREE.MeshStandardMaterial({
        color: PERSONAL_PALETTE.sage,
        roughness: 0.55,
      })
    );
    keycapStrip.position.set(0.06, 0.83, -0.22);
    deskGroup.add(keycapStrip);

    const mouse = new THREE.Mesh(
      new THREE.BoxGeometry(0.072, 0.026, 0.105),
      new THREE.MeshStandardMaterial({
        color: PERSONAL_PALETTE.cream,
        roughness: 0.38,
      })
    );
    mouse.position.set(0.52, 0.822, -0.21);
    deskGroup.add(mouse);
  } else {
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
        color: 0x475569,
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
  }

  // Cawan kopi mengikut warna tema staf
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.048, 0.105, 10),
    new THREE.MeshStandardMaterial({
      color: isPersonal ? PERSONAL_PALETTE.cream : config.shirtColor,
      roughness: 0.45,
    })
  );
  mug.position.set(-0.68, 0.85, -0.18);
  mug.castShadow = true;
  deskGroup.add(mug);

  // Prop meja khusus per bilik
  if (isPersonal) {
    // BILIK 3 (Peribadi & Pengajian): Lampu Meja Bingkai Emas Lembut + Buku Nota Krim/Sage
    const lampGroup = new THREE.Group();
    lampGroup.position.set(-0.82, 0.8, 0.18);

    const lampBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.125, 0.028, 14),
      goldMat
    );
    lampBase.position.y = 0.014;
    lampBase.castShadow = true;

    const lampLowerArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.016, 0.34, 8),
      goldMat
    );
    lampLowerArm.position.set(-0.04, 0.18, 0);
    lampLowerArm.rotation.z = 0.24;

    const lampJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 10, 10),
      goldMat
    );
    lampJoint.position.set(-0.08, 0.34, 0);

    const lampUpperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.014, 0.24, 8),
      goldMat
    );
    lampUpperArm.position.set(0.01, 0.42, 0);
    lampUpperArm.rotation.z = -0.85;

    const lampShadeRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.125, 0.14, 14),
      goldMat
    );
    lampShadeRim.position.set(0.12, 0.41, 0);
    lampShadeRim.rotation.z = -0.35;
    lampShadeRim.castShadow = true;

    const lampBulbGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfff8e7,
        emissive: 0xffcf77,
        emissiveIntensity: 0.95,
        roughness: 0.2,
      })
    );
    lampBulbGlow.position.set(0.13, 0.35, 0);

    lampGroup.add(
      lampBase,
      lampLowerArm,
      lampJoint,
      lampUpperArm,
      lampShadeRim,
      lampBulbGlow
    );
    deskGroup.add(lampGroup);

    // Tindanan buku nota minimalis krim & hijau sage dengan tulang emas
    const book1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.036, 0.34),
      new THREE.MeshStandardMaterial({
        color: PERSONAL_PALETTE.sage,
        roughness: 0.68,
      })
    );
    book1.position.set(0.84, 0.818, 0.1);
    book1.rotation.y = -0.1;
    const book2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.032, 0.3),
      new THREE.MeshStandardMaterial({
        color: PERSONAL_PALETTE.cream,
        roughness: 0.68,
      })
    );
    book2.position.set(0.83, 0.852, 0.09);
    book2.rotation.y = 0.06;
    const bookmark = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.008, 0.31),
      goldMat
    );
    bookmark.position.set(0.83, 0.87, 0.09);
    bookmark.rotation.y = 0.06;
    deskGroup.add(book1, book2, bookmark);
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
    color: isBoss ? 0x1e293b : isPersonal ? PERSONAL_PALETTE.sage : 0x475569,
    roughness: isBoss ? 0.48 : 0.8,
  });

  const chairBaseMat = (isPersonal || isBoss) && goldMat ? goldMat : legMat;

  const chairStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.044, 0.35, 8),
    chairBaseMat
  );
  chairStem.position.y = 0.21;
  chairGroup.add(chairStem);

  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.038, 0.048),
      chairBaseMat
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
    setProcessing(isProcessing) {
      activeControllables.forEach((ctrl) => ctrl.setProcessing(isProcessing));
    },
    update(elapsedTime) {
      activeControllables.forEach((ctrl) => ctrl.update(elapsedTime));
    },
  };
}

/**
 * SUITE EKSEKUTIF BOSS BESAR: Karpet Eksekutif + Kabinet Credenza + Trofi Emas.
 */
function createBossSuiteFurnishings() {
  const group = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.28,
    metalness: 0.72,
  });

  // Karpet eksekutif berbingkai emas di bawah meja Boss Besar
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(3.9, 0.016, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 })
  );
  rug.position.set(-9.75, 0.024, -4.9);
  rug.receiveShadow = true;
  group.add(rug);

  const rugBorder = new THREE.Mesh(
    new THREE.BoxGeometry(3.62, 0.018, 2.92),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92 })
  );
  rugBorder.position.set(-9.75, 0.026, -4.9);
  rugBorder.receiveShadow = true;
  group.add(rugBorder);

  // Kabinet buku & pameran eksekutif di sisi kiri dinding (x = -12.35, z = -4.8)
  const credenza = new THREE.Group();
  credenza.position.set(-12.35, 0, -4.8);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.45 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.12, 2.35), woodMat);
  body.position.y = 0.56;
  body.castShadow = true;
  body.receiveShadow = true;
  credenza.add(body);

  // Trofi emas kepimpinan di atas kabinet
  const trophyBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.08, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 })
  );
  trophyBase.position.set(0, 1.16, -0.58);
  const trophyCup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.045, 0.24, 12), goldMat);
  trophyCup.position.set(0, 1.32, -0.58);
  trophyCup.castShadow = true;
  credenza.add(trophyBase, trophyCup);

  // Fail strategik tersusun di atas credenza
  [0x2563eb, 0xf59e0b, 0x10b981, 0x8b5cf6, 0xeab308].forEach((c, idx) => {
    const binder = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.3, 0.1),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })
    );
    binder.position.set(0, 1.27, 0.15 + idx * 0.15);
    binder.castShadow = true;
    credenza.add(binder);
  });

  group.add(credenza);
  return group;
}

/**
 * BILIK MESYUARAT EKSEKUTIF (Dedicated 3D Boardroom):
 * - Meja Persidangan Besar dengan pad Hologram & jalur LED dinamik
 * - 6 Kerusi Eksekutif tersusun luas mengelilingi meja
 * - Skrin Pembentangan Pintar yang bercahaya hidup apabila mesyuarat bermula!
 */
function createExecutiveMeetingRoom() {
  const group = new THREE.Group();
  group.name = 'ExecutiveMeetingRoom';

  const { centerX, centerZ, tableWidth, tableDepth, seats } = MEETING_ROOM_CONFIG;

  // 1. Karpet Bilik Mesyuarat
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(6.3, 0.02, 5.1),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.94 })
  );
  rug.position.set(centerX, 0.014, centerZ);
  rug.receiveShadow = true;
  group.add(rug);

  const rugInner = new THREE.Mesh(
    new THREE.BoxGeometry(5.85, 0.022, 4.65),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.95 })
  );
  rugInner.position.set(centerX, 0.016, centerZ);
  rugInner.receiveShadow = true;
  group.add(rugInner);

  // 2. Meja Persidangan Eksekutif
  const table = new THREE.Group();
  table.position.set(centerX, 0, centerZ);

  const tableTopMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.18,
  });
  const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(tableWidth, 0.09, tableDepth),
    tableTopMat
  );
  tableTop.position.y = 0.76;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  table.add(tableTop);

  // Jalur LED sekeliling meja mesyuarat (bercahaya lebih terang bila mesyuarat aktif)
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  const trimRing = new THREE.Mesh(
    new THREE.BoxGeometry(tableWidth + 0.04, 0.032, tableDepth + 0.04),
    trimMat
  );
  trimRing.position.y = 0.755;
  table.add(trimRing);

  // Tapak kaki tengah kembar moden
  const pedestalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.4,
    metalness: 0.5,
  });
  [-1.05, 1.05].forEach((px) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 0.88), pedestalMat);
    leg.position.set(px, 0.36, 0);
    leg.castShadow = true;
    leg.receiveShadow = true;
    table.add(leg);
  });

  // Pad Projektor Hologram Tengah Meja
  const holoPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.52, 0.03, 28),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.28,
      metalness: 0.6,
    })
  );
  holoPad.position.y = 0.815;
  table.add(holoPad);

  const holoCoreMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.6,
    roughness: 0.2,
  });
  const holoLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.034, 24),
    holoCoreMat
  );
  holoLens.position.y = 0.82;
  table.add(holoLens);

  // Teko kopi & cawan mesyuarat + komputer riba kecil di atas meja persidangan
  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.02, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4 })
  );
  tray.position.set(1.28, 0.815, 0);
  const carafe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.08, 0.22, 12),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.55, roughness: 0.25 })
  );
  carafe.position.set(1.28, 0.93, -0.06);
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.036, 0.08, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
  );
  cup.position.set(1.38, 0.86, 0.09);
  table.add(tray, carafe, cup);

  // Buku nota & pen untuk Boss di kepala meja kiri
  const bossFolder = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.022, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 })
  );
  bossFolder.position.set(-1.38, 0.816, 0);
  table.add(bossFolder);

  group.add(table);

  // 3. 6 Kerusi Persidangan Ergonomik (mengikut koordinat tepat MEETING_ROOM_CONFIG.seats)
  const chairBaseMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.5,
    roughness: 0.35,
  });
  seats.forEach((s, idx) => {
    const isBossChair = idx === 0;
    const seatMat = new THREE.MeshStandardMaterial({
      color: isBossChair ? 0x1e293b : 0x334155,
      roughness: 0.72,
    });
    const chair = new THREE.Group();
    chair.position.set(s.x, 0, s.z);
    chair.rotation.y = s.rotY;

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 8), chairBaseMat);
    stem.position.y = 0.2;
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 12), chairBaseMat);
    baseRing.position.y = 0.04;
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.52), seatMat);
    cushion.position.y = 0.4;
    cushion.castShadow = true;
    const back = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, isBossChair ? 0.58 : 0.46, 0.08),
      seatMat
    );
    back.position.set(0, isBossChair ? 0.72 : 0.66, -0.23);
    back.castShadow = true;
    chair.add(stem, baseRing, cushion, back);

    if (isBossChair) {
      const goldBand = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.04, 0.09),
        new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.7, roughness: 0.3 })
      );
      goldBand.position.set(0, 0.94, -0.23);
      chair.add(goldBand);
    }

    group.add(chair);
  });

  // 4. Skrin Pembentangan Pintar Bilik Mesyuarat di dinding kaca kiri (x = -6.78, z = 4.75, menghadap +X)
  const screenGroup = new THREE.Group();
  screenGroup.position.set(-6.78, 0, centerZ);

  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.95, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.4 })
  );
  stand.position.y = 0.475;
  stand.castShadow = true;
  screenGroup.add(stand);

  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 1.5, 2.75),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.32 })
  );
  bezel.position.set(0.02, 1.68, 0);
  bezel.castShadow = true;
  screenGroup.add(bezel);

  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  const screenFace = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 1.32), screenMat);
  screenFace.rotation.y = Math.PI / 2;
  screenFace.position.set(0.076, 1.68, 0);
  screenGroup.add(screenFace);

  // Bar carta slaid animasi di atas skrin pembentangan
  const chartBars = [];
  const barColors = [0x38bdf8, 0xfacc15, 0x34d399, 0xa78bfa, 0xfb923c];
  barColors.forEach((col, i) => {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.015, 0.55, 0.28),
      new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.55,
      })
    );
    bar.position.set(0.09, 1.52, -0.82 + i * 0.41);
    screenGroup.add(bar);
    chartBars.push(bar);
  });

  group.add(screenGroup);

  let activeMode = null;

  return {
    group,
    setMeetingActive(mode) {
      activeMode = mode || null;
      const color = activeMode === 'research' ? 0xa855f7 : 0x38bdf8;
      trimMat.color.setHex(color);
      trimMat.emissive.setHex(color);
      holoCoreMat.color.setHex(color);
      holoCoreMat.emissive.setHex(color);
      screenMat.emissive.setHex(activeMode ? color : 0x0284c7);
      screenMat.emissiveIntensity = activeMode ? 0.78 : 0.32;
    },
    update(elapsedTime) {
      const pulse = activeMode ? 0.85 + Math.sin(elapsedTime * 4.5) * 0.3 : 0.35;
      trimMat.emissiveIntensity = pulse;
      holoCoreMat.emissiveIntensity = activeMode ? 1.15 + Math.sin(elapsedTime * 5) * 0.35 : 0.45;
      chartBars.forEach((bar, i) => {
        const speed = activeMode ? 3.2 : 0.7;
        const scaleY = 0.55 + Math.abs(Math.sin(elapsedTime * speed + i * 1.1)) * (activeMode ? 0.85 : 0.35);
        bar.scale.y = scaleY;
      });
    },
  };
}

/**
 * BILIK 1 (Aiman — Logistik, Inventori & Dokumentasi SRM):
 * Kabinet fail rasmi + Rak Inventori Peralatan Kelab berlabel.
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

  // Kabinet fail rasmi SRM (x = -5.85, z = -6.0)
  const cab = new THREE.Group();
  cab.position.set(-5.85, 0, -6.0);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.38, 0.9), bodyMat);
  body.position.y = 0.69;
  body.castShadow = true;
  body.receiveShadow = true;
  cab.add(body);

  [0.24, 0.68, 1.12].forEach((dy) => {
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.78), drawerFrontMat);
    face.position.set(0.37, dy, 0);
    cab.add(face);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.24), handleMat);
    handle.position.set(0.4, dy + 0.06, 0);
    cab.add(handle);
  });
  group.add(cab);

  // Rak Inventori Peralatan Kelab (x = -5.85, z = -4.35) dengan kotak gear & walkie-talkie
  const invRack = new THREE.Group();
  invRack.position.set(-5.85, 0, -4.35);

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.4 });
  [[-0.3, -0.72], [0.3, -0.72], [-0.3, 0.72], [0.3, 0.72]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.85, 0.05), metalMat);
    post.position.set(px, 0.925, pz);
    post.castShadow = true;
    invRack.add(post);
  });

  [0.14, 0.72, 1.3, 1.82].forEach((sy, level) => {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.045, 1.48), bodyMat);
    plank.position.y = sy;
    plank.receiveShadow = true;
    invRack.add(plank);

    if (level < 3) {
      const crateColors = [0x2563eb, 0x0ea5e9, 0xf59e0b];
      [-0.38, 0.36].forEach((cz, idx) => {
        const crate = new THREE.Mesh(
          new THREE.BoxGeometry(0.44, 0.32, 0.56),
          new THREE.MeshStandardMaterial({
            color: crateColors[(level + idx) % crateColors.length],
            roughness: 0.65,
          })
        );
        crate.position.set(0, sy + 0.18, cz);
        crate.castShadow = true;
        invRack.add(crate);

        const label = new THREE.Mesh(
          new THREE.BoxGeometry(0.02, 0.09, 0.24),
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
        );
        label.position.set(0.225, sy + 0.2, cz);
        invRack.add(label);
      });
    }
  });
  group.add(invRack);

  return group;
}

/**
 * BILIK 2 (Haziq — Pengurus Projek SJK 2.0): Meja laporan kemajuan & menara fasa SJK 2.0.
 */
function createSjkProjectSideTable() {
  const group = new THREE.Group();
  group.position.set(0.76, 0, -5.05);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xe6caa4,
    roughness: 0.62,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 1.45), woodMat);
  base.position.y = 0.34;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const boxColors = [0xf59e0b, 0x3b82f6, 0x10b981];
  boxColors.forEach((col, idx) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.26, 0.32),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.68 })
    );
    box.position.set(0, 0.81, -0.44 + idx * 0.42);
    box.castShadow = true;
    group.add(box);
  });

  // Penanda Fasa Projek (3 tiang kemajuan bercahaya)
  [0.2, 0.36, 0.52].forEach((h, i) => {
    const col = i === 0 ? 0x22c55e : i === 1 ? 0xf59e0b : 0x38bdf8;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, h, 10),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.4 })
    );
    pillar.position.set(0.24, 0.68 + h / 2, -0.35 + i * 0.35);
    group.add(pillar);
  });

  return group;
}

/**
 * BILIK 3 (Peribadi & Pengajian):
 * - Karpet Krim & Hijau Sage minimalis di bawah ruang meja
 * - Rak Pameran Tinggi (Kayu Oak + Krim + Aksen Emas) berisi:
 *   susunan buku/manga, model kereta LEGO mini, dan 3 figurine kecil.
 */
function createPersonalRoomFurnishings() {
  const container = new THREE.Group();

  // 1. Karpet Krim/Sage Minimalis di ruang kerja Personal
  const rugGroup = new THREE.Group();
  rugGroup.position.set(9.75, 0, -5.0);

  const rugOuter = new THREE.Mesh(
    new THREE.BoxGeometry(3.85, 0.016, 3.15),
    new THREE.MeshStandardMaterial({
      color: PERSONAL_PALETTE.sage,
      roughness: 0.94,
    })
  );
  rugOuter.position.y = 0.025;
  rugOuter.receiveShadow = true;
  rugGroup.add(rugOuter);

  const rugInner = new THREE.Mesh(
    new THREE.BoxGeometry(3.48, 0.018, 2.78),
    new THREE.MeshStandardMaterial({
      color: PERSONAL_PALETTE.cream,
      roughness: 0.95,
    })
  );
  rugInner.position.y = 0.027;
  rugInner.receiveShadow = true;
  rugGroup.add(rugInner);

  // Jalur tenunan sage lembut pada hujung karpet
  [-1.08, 1.08].forEach((rz) => {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(3.32, 0.019, 0.14),
      new THREE.MeshStandardMaterial({
        color: PERSONAL_PALETTE.sageSoft,
        roughness: 0.94,
      })
    );
    stripe.position.set(0, 0.028, rz);
    stripe.receiveShadow = true;
    rugGroup.add(stripe);
  });

  container.add(rugGroup);

  // 2. Rak Pameran Tinggi Minimalis (menghadap -X ke dalam Bilik 3)
  const shelf = new THREE.Group();
  shelf.position.set(12.35, 0, -5.25);

  const oakMat = new THREE.MeshStandardMaterial({
    color: PERSONAL_PALETTE.oak,
    roughness: 0.56,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: PERSONAL_PALETTE.cream,
    roughness: 0.65,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: PERSONAL_PALETTE.gold,
    roughness: 0.28,
    metalness: 0.68,
  });
  const sageMat = new THREE.MeshStandardMaterial({
    color: PERSONAL_PALETTE.sage,
    roughness: 0.65,
  });

  const shelfHeight = 2.48;
  const shelfSpanZ = 1.84;
  const shelfDepthX = 0.56;

  // Panel belakang krim lembut
  const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, shelfHeight, shelfSpanZ),
    creamMat
  );
  backPanel.position.set(shelfDepthX / 2 - 0.025, shelfHeight / 2, 0);
  backPanel.castShadow = true;
  backPanel.receiveShadow = true;
  shelf.add(backPanel);

  // Panel sisi kayu oak cerah + tiang aksen emas nipis di hadapan
  [-shelfSpanZ / 2 + 0.03, shelfSpanZ / 2 - 0.03].forEach((sz) => {
    const side = new THREE.Mesh(
      new THREE.BoxGeometry(shelfDepthX, shelfHeight, 0.055),
      oakMat
    );
    side.position.set(0, shelfHeight / 2, sz);
    side.castShadow = true;
    shelf.add(side);

    const goldPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, shelfHeight, 8),
      goldMat
    );
    goldPost.position.set(-shelfDepthX / 2 + 0.02, shelfHeight / 2, sz);
    shelf.add(goldPost);
  });

  // 6 papan tingkat kayu oak
  const shelfLevels = [0.08, 0.56, 1.04, 1.54, 2.02, 2.45];
  shelfLevels.forEach((sy) => {
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(shelfDepthX, 0.048, shelfSpanZ),
      oakMat
    );
    plank.position.set(0, sy, 0);
    plank.castShadow = true;
    plank.receiveShadow = true;
    shelf.add(plank);
  });

  // Lampu jalur LED hangat halus di bawah papan pameran LEGO & figurine
  [1.51, 1.99].forEach((ly) => {
    const ledBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.014, shelfSpanZ - 0.16),
      new THREE.MeshStandardMaterial({
        color: 0xffe8c2,
        emissive: 0xffc66d,
        emissiveIntensity: 0.95,
      })
    );
    ledBar.position.set(-0.18, ly, 0);
    shelf.add(ledBar);
  });

  // TINGKAT 1 (y = 0.08): Kotak simpanan minimalis Krim & Sage berlabel emas
  [
    { z: -0.45, mat: sageMat },
    { z: 0.45, mat: creamMat },
  ].forEach((boxCfg) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 0.3, 0.68),
      boxCfg.mat
    );
    box.position.set(-0.02, 0.08 + 0.024 + 0.15, boxCfg.z);
    box.castShadow = true;
    shelf.add(box);

    const tag = new THREE.Mesh(
      new THREE.BoxGeometry(0.016, 0.06, 0.18),
      goldMat
    );
    tag.position.set(-0.225, 0.08 + 0.024 + 0.16, boxCfg.z);
    shelf.add(tag);
  });

  // TINGKAT 2 (y = 0.56): Susunan Buku & Manga kemas (jilid seragam + satu buku condong)
  const mangaColors = [
    0xf8fafc,
    0xf5efe6,
    0x6e9c82,
    0x2d3a3a,
    0xf8fafc,
    0xd8b892,
    0xf5efe6,
    0x4b6e5b,
    0xd4af37,
    0xf8fafc,
  ];
  const baseMangaY = 0.56 + 0.024;
  for (let i = 0; i < 10; i++) {
    const bh = i < 6 ? 0.29 : 0.33 + (i % 2) * 0.03;
    const bt = i < 6 ? 0.095 : 0.11;
    const zPos = -0.72 + i * 0.135;
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, bh, bt),
      new THREE.MeshStandardMaterial({
        color: mangaColors[i % mangaColors.length],
        roughness: 0.68,
      })
    );
    book.position.set(-0.03, baseMangaY + bh / 2, zPos);
    book.castShadow = true;
    shelf.add(book);

    // Jalur tulang manga kecil pada sisi hadapan (-X)
    const spineBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.01, 0.045, bt - 0.01),
      i % 2 === 0 ? sageMat : goldMat
    );
    spineBand.position.set(-0.192, baseMangaY + bh * 0.72, zPos);
    shelf.add(spineBand);
  }
  // Satu jilid condong santai di hujung kanan
  const leaningBook = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.31, 0.095),
    new THREE.MeshStandardMaterial({ color: 0x3f5d4d, roughness: 0.68 })
  );
  leaningBook.position.set(-0.03, baseMangaY + 0.15, 0.69);
  leaningBook.rotation.x = -0.24;
  leaningBook.castShadow = true;
  shelf.add(leaningBook);

  // TINGKAT 3 (y = 1.04): Model Kereta LEGO Mini + Tindanan Buku Seni
  const baseCarY = 1.04 + 0.024;
  // Tapak pameran kereta LEGO
  const carPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.028, 0.88),
    new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.4 })
  );
  carPlinth.position.set(-0.04, baseCarY + 0.014, -0.26);
  shelf.add(carPlinth);

  const legoCar = new THREE.Group();
  legoCar.position.set(-0.05, baseCarY + 0.028, -0.26);
  legoCar.rotation.y = 0.22; // Serong sedikit supaya profil kereta jelas dari isometrik!

  const carBodyMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626, // Merah klasik kereta sport LEGO
    roughness: 0.32,
  });
  const carStripeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
  });
  const carGlassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.18,
    metalness: 0.45,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.85,
  });
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.6,
    roughness: 0.3,
  });

  // Casis LEGO
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.075, 0.56),
    carBodyMat
  );
  chassis.position.y = 0.085;
  chassis.castShadow = true;
  legoCar.add(chassis);

  // Jalur lumba putih tengah LEGO
  const racingStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.08, 0.565),
    carStripeMat
  );
  racingStripe.position.y = 0.086;
  legoCar.add(racingStripe);

  // Kabin / cermin hadapan LEGO
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.085, 0.24),
    carGlassMat
  );
  cabin.position.set(0, 0.155, -0.02);
  cabin.castShadow = true;
  legoCar.add(cabin);

  // Bumbung LEGO + 4 bintik stud LEGO ikonik!
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.022, 0.18),
    carBodyMat
  );
  roof.position.set(0, 0.205, -0.02);
  legoCar.add(roof);

  [
    [-0.045, -0.06],
    [0.045, -0.06],
    [-0.045, 0.02],
    [0.045, 0.02],
  ].forEach(([sx, sz]) => {
    const stud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.016, 8),
      carBodyMat
    );
    stud.position.set(sx, 0.222, sz);
    legoCar.add(stud);
  });

  // Spoiler belakang LEGO
  const spoiler = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 0.02, 0.065),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
  );
  spoiler.position.set(0, 0.175, -0.24);
  legoCar.add(spoiler);
  [-0.08, 0.08].forEach((px) => {
    const strut = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.055, 0.03),
      new THREE.MeshStandardMaterial({ color: 0x0f172a })
    );
    strut.position.set(px, 0.145, -0.24);
    legoCar.add(strut);
  });

  // 4 tayar + rim LEGO
  [
    [-0.125, 0.17],
    [0.125, 0.17],
    [-0.125, -0.17],
    [0.125, -0.17],
  ].forEach(([wx, wz]) => {
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.042, 12),
      wheelMat
    );
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.055, wz);
    legoCar.add(wheel);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.046, 8),
      hubMat
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx, 0.055, wz);
    legoCar.add(hub);
  });

  // Lampu depan kuning emas kecil
  [-0.075, 0.075].forEach((hx) => {
    const headlight = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.026, 0.014),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfde047,
        emissiveIntensity: 0.7,
      })
    );
    headlight.position.set(hx, 0.095, 0.285);
    legoCar.add(headlight);
  });

  shelf.add(legoCar);

  // Tindanan 2 buku seni mendatar di sebelah kereta LEGO
  const artBook1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.045, 0.44),
    sageMat
  );
  artBook1.position.set(-0.02, baseCarY + 0.0225, 0.52);
  const artBook2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.038, 0.38),
    creamMat
  );
  artBook2.position.set(-0.03, baseCarY + 0.064, 0.52);
  artBook2.rotation.y = 0.08;
  shelf.add(artBook1, artBook2);

  // TINGKAT 4 (y = 1.54): 3 Figurine Koleksi Kecil di atas tapak pameran
  const baseFigY = 1.54 + 0.024;
  const figurines = [
    {
      z: -0.52,
      bodyColor: PERSONAL_PALETTE.sage,
      accentColor: PERSONAL_PALETTE.gold,
      headColor: 0xffe0c2,
      hatStyle: 'ears',
    },
    {
      z: 0.0,
      bodyColor: 0x334155,
      accentColor: 0x38bdf8,
      headColor: 0xf8fafc,
      hatStyle: 'mecha',
    },
    {
      z: 0.52,
      bodyColor: PERSONAL_PALETTE.oak,
      accentColor: PERSONAL_PALETTE.cream,
      headColor: 0xffd7ba,
      hatStyle: 'halo',
    },
  ];

  figurines.forEach((fig) => {
    const fg = new THREE.Group();
    fg.position.set(-0.06, baseFigY, fig.z);
    fg.rotation.y = -Math.PI / 2; // Menghadap -X ke dalam bilik

    const stand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.026, 14),
      new THREE.MeshStandardMaterial({
        color: 0x263238,
        roughness: 0.35,
      })
    );
    stand.position.y = 0.013;
    fg.add(stand);

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.075, 0.13, 10),
      new THREE.MeshStandardMaterial({ color: fig.bodyColor, roughness: 0.55 })
    );
    body.position.y = 0.095;
    body.castShadow = true;
    fg.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.072, 12, 12),
      new THREE.MeshStandardMaterial({ color: fig.headColor, roughness: 0.55 })
    );
    head.position.y = 0.21;
    head.castShadow = true;
    fg.add(head);

    const accMat = new THREE.MeshStandardMaterial({
      color: fig.accentColor,
      roughness: 0.38,
      metalness: fig.accentColor === PERSONAL_PALETTE.gold ? 0.55 : 0.15,
    });

    if (fig.hatStyle === 'ears') {
      [-0.042, 0.042].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 6), accMat);
        ear.position.set(ex, 0.285, 0);
        fg.add(ear);
      });
    } else if (fig.hatStyle === 'mecha') {
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.028, 0.04),
        new THREE.MeshStandardMaterial({
          color: fig.accentColor,
          emissive: fig.accentColor,
          emissiveIntensity: 0.5,
        })
      );
      visor.position.set(0, 0.215, 0.062);
      fg.add(visor);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.08), accMat);
      crest.position.set(0, 0.285, 0);
      fg.add(crest);
    } else {
      const cape = new THREE.Mesh(
        new THREE.ConeGeometry(0.085, 0.12, 10),
        accMat
      );
      cape.position.set(0, 0.11, -0.025);
      fg.add(cape);
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(0.042, 0.01, 8, 14),
        goldMat
      );
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 0.295;
      fg.add(crown);
    }

    shelf.add(fg);
  });

  // TINGKAT 5 (y = 2.02): Koleksi buku kulit keras + pasu sukulen mini berbingkai emas
  const baseTopY = 2.02 + 0.024;
  [0x6e9c82, 0xd8b892, 0xf5efe6, 0x3f5d4d, 0xc4d8cb].forEach((c, idx) => {
    const bh = 0.25 + (idx % 2) * 0.04;
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, bh, 0.11),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.68 })
    );
    b.position.set(-0.02, baseTopY + bh / 2, -0.62 + idx * 0.13);
    b.castShadow = true;
    shelf.add(b);
  });

  // Pasu sukulen mini di hujung kanan tingkat atas
  const miniPot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.085, 0.14, 12),
    creamMat
  );
  miniPot.position.set(-0.04, baseTopY + 0.07, 0.56);
  const miniPotRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.118, 0.118, 0.022, 12),
    goldMat
  );
  miniPotRim.position.set(-0.04, baseTopY + 0.135, 0.56);
  const succulent = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.11, 0),
    new THREE.MeshStandardMaterial({
      color: 0x5f9476,
      roughness: 0.65,
      flatShading: true,
    })
  );
  succulent.position.set(-0.04, baseTopY + 0.21, 0.56);
  shelf.add(miniPot, miniPotRim, succulent);

  container.add(shelf);

  // 3. Sudut Gim & Kesihatan Mini (Tikar Yoga + Rak Dumbbell + Botol Shaker) di (x = 11.45, z = -2.45)
  const gymCorner = new THREE.Group();
  gymCorner.position.set(11.45, 0, -2.45);

  const yogaMat = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.024, 0.72),
    new THREE.MeshStandardMaterial({ color: PERSONAL_PALETTE.sage, roughness: 0.88 })
  );
  yogaMat.position.set(-0.3, 0.024, 0.15);
  yogaMat.receiveShadow = true;
  gymCorner.add(yogaMat);

  // Rak Dumbbell Mini di tepi dinding kanan
  const rackMetal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 });
  const weightMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55 });

  const dbStand = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.76), rackMetal);
  dbStand.position.set(0.76, 0.26, -0.05);
  dbStand.castShadow = true;
  gymCorner.add(dbStand);

  [0.32, 0.58].forEach((dy) => {
    [-0.22, 0.12].forEach((dz) => {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8), chromeMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0.74, dy, dz);
      const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 10), weightMat);
      w1.rotation.z = Math.PI / 2;
      w1.position.set(0.64, dy, dz);
      const w2 = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 10), weightMat);
      w2.rotation.z = Math.PI / 2;
      w2.position.set(0.84, dy, dz);
      gymCorner.add(bar, w1, w2);
    });
  });

  // Botol shaker protein di atas rak
  const shaker = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.044, 0.18, 10),
    new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.35 })
  );
  shaker.position.set(0.72, 0.62, 0.28);
  gymCorner.add(shaker);

  container.add(gymCorner);
  return container;
}

/**
 * BILIK 4 (Lina — Makmal Kod, Debugging, Rangkaian & Sistem):
 * Rak Pelayan (Server Rack) dengan LED berkelip animasi + Konsol Router & Switch Rangkaian.
 */
function createStudioEquipment() {
  const group = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.36,
    metalness: 0.52,
  });

  // 1. Menara Rak Server (Server Rack Tower) di (-12.3, 0, 6.45)
  const serverRack = new THREE.Group();
  serverRack.position.set(-12.3, 0, 6.45);

  const rackBody = new THREE.Mesh(new THREE.BoxGeometry(0.78, 2.05, 0.92), darkMetal);
  rackBody.position.y = 1.025;
  rackBody.castShadow = true;
  rackBody.receiveShadow = true;
  serverRack.add(rackBody);

  const serverLeds = [];
  for (let u = 0; u < 6; u += 1) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.2, 0.78),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 })
    );
    blade.position.set(0.39, 0.28 + u * 0.29, 0);
    serverRack.add(blade);

    [-0.24, -0.06, 0.14].forEach((lz, j) => {
      const col = j === 0 ? 0x22c55e : j === 1 ? 0x38bdf8 : 0xf59e0b;
      const ledMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.9,
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.055), ledMat);
      led.position.set(0.41, 0.28 + u * 0.29, lz);
      serverRack.add(led);
      serverLeds.push({ mat: ledMat, phase: u * 1.3 + j * 2.1 });
    });
  }
  group.add(serverRack);

  // 2. Konsol Switch & Router Rangkaian dwi-antena di (-12.3, 0, 2.95)
  const netConsole = new THREE.Group();
  netConsole.position.set(-12.3, 0, 2.95);

  const table = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.72, 1.15),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
  );
  table.position.y = 0.36;
  table.castShadow = true;
  netConsole.add(table);

  const router = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.52), darkMetal);
  router.position.set(0, 0.765, 0);
  netConsole.add(router);

  [-0.2, 0.2].forEach((az) => {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.34, 8), darkMetal);
    ant.position.set(-0.1, 0.96, az);
    ant.rotation.z = 0.14;
    netConsole.add(ant);
  });

  const netLedMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.0,
  });
  const netBar = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.38), netLedMat);
  netBar.position.set(0.165, 0.765, 0);
  netConsole.add(netBar);
  serverLeds.push({ mat: netLedMat, phase: 0.5 });

  group.add(netConsole);

  return {
    group,
    update(elapsedTime) {
      serverLeds.forEach((item) => {
        item.mat.emissiveIntensity =
          0.35 + (Math.sin(elapsedTime * 5.2 + item.phase) > 0.1 ? 0.95 : 0.1);
      });
    },
  };
}

/**
 * BILIK 5 (Mira — Kajian Pantas, Kewangan, Bajet & Integrasi MCP):
 * Papan Pemuka Kewangan & Carta Langsung + Menara Hab Integrasi MCP/API.
 */
function createArchiveRoomEquipment() {
  const group = new THREE.Group();

  // 1. Konsol & Skrin Papan Pemuka Kewangan/KPI (x = 11.1, z = 2.02)
  const screenStation = new THREE.Group();
  screenStation.position.set(11.1, 0, 2.02);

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
    color: 0x1e1b4b,
    emissive: 0x4c1d95,
    emissiveIntensity: 0.48,
    roughness: 0.22,
  });
  const previewScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.28, 1.2),
    previewScreenMat
  );
  previewScreen.position.set(0, 1.48, 0.025);
  screenStation.add(previewScreen);

  // Bar carta kewangan & pertumbuhan bajet di skrin Mira
  const finBars = [
    { x: -0.78, h: 0.34, color: 0x34d399 },
    { x: -0.42, h: 0.52, color: 0x10b981 },
    { x: -0.06, h: 0.44, color: 0x38bdf8 },
    { x: 0.3, h: 0.68, color: 0xa78bfa },
    { x: 0.66, h: 0.82, color: 0xfacc15 },
  ];
  finBars.forEach((b) => {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, b.h, 0.015),
      new THREE.MeshStandardMaterial({
        color: b.color,
        emissive: b.color,
        emissiveIntensity: 0.6,
      })
    );
    bar.position.set(b.x, 1.02 + b.h / 2, 0.032);
    screenStation.add(bar);
  });

  group.add(screenStation);

  // 2. Menara Hab Integrasi MCP / API & Rak Fail Kewangan di (x = 12.35, z = 5.45)
  const rack = new THREE.Group();
  rack.position.set(12.35, 0, 5.45);

  const rackMetal = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.4,
    metalness: 0.5,
  });
  const shelfWood = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.65,
  });

  [[-0.28, -0.9], [0.28, -0.9], [-0.28, 0.9], [0.28, 0.9]].forEach(([px, pz]) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 2.0, 0.055), rackMetal);
    post.position.set(px, 1.0, pz);
    post.castShadow = true;
    rack.add(post);
  });

  const mcpLeds = [];
  [0.14, 0.72, 1.3, 1.88].forEach((sy, idx) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 1.86), shelfWood);
    shelf.position.y = sy;
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    rack.add(shelf);

    if (idx < 3) {
      const colors = [0x8b5cf6, 0x10b981, 0x38bdf8, 0xf59e0b];
      for (let b = 0; b < 3; b++) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(0.44, 0.34, 0.46),
          new THREE.MeshStandardMaterial({
            color: idx === 2 ? 0x1e293b : colors[(b + idx) % colors.length],
            roughness: idx === 2 ? 0.35 : 0.65,
          })
        );
        box.position.set(0, sy + 0.195, -0.56 + b * 0.56);
        box.castShadow = true;
        rack.add(box);

        // Nod lampu MCP bercahaya pada tingkat atas
        const ledCol = idx === 2 ? 0xa78bfa : 0xffffff;
        const ledMat = new THREE.MeshStandardMaterial({
          color: ledCol,
          emissive: idx === 2 ? 0x8b5cf6 : 0x000000,
          emissiveIntensity: idx === 2 ? 0.9 : 0,
          roughness: 0.4,
        });
        const lbl = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.22), ledMat);
        lbl.position.set(-0.225, sy + 0.21, -0.56 + b * 0.56);
        rack.add(lbl);
        if (idx === 2) mcpLeds.push({ mat: ledMat, phase: b * 1.8 });
      }
    }
  });

  group.add(rack);

  return {
    group,
    setActive(isActive) {
      previewScreenMat.emissiveIntensity = isActive ? 0.85 : 0.35;
    },
    update(elapsedTime) {
      mcpLeds.forEach((item) => {
        item.mat.emissiveIntensity = 0.55 + Math.sin(elapsedTime * 3.8 + item.phase) * 0.45;
      });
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

  // 2. Sofa Besar Bentuk L (digerakkan ke Zon Rehat Tengah x = +3.8)
  const sofa = new THREE.Group();
  sofa.position.set(3.7, 0, 0.08);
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

  // Sayap Belakang Sofa (3 tempat duduk: Aiman 2.1, Haziq 3.25, Aina 4.4)
  const backWingBase = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.24, 1.1),
    sofaFabric
  );
  backWingBase.position.set(-0.55, 0.24, 2.68);
  backWingBase.castShadow = true;
  backWingBase.receiveShadow = true;
  sofa.add(backWingBase);

  const backWingRest = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.78, 0.26),
    sofaFabric
  );
  backWingRest.position.set(-0.55, 0.72, 2.24);
  backWingRest.castShadow = true;
  backWingRest.receiveShadow = true;
  sofa.add(backWingRest);

  const rightArm = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.56, 1.1),
    sofaFabric
  );
  rightArm.position.set(1.42, 0.56, 2.68);
  rightArm.castShadow = true;
  sofa.add(rightArm);

  [-1.6, -0.45, 0.7].forEach((cx) => {
    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.16, 0.86),
      sofaCushionMat
    );
    cushion.position.set(cx, 0.43, 2.75);
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    sofa.add(cushion);
  });

  // Sayap Sisi Kiri Sofa (2 tempat duduk: Lina 4.2, Mira 5.4)
  const sideWingBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.08, 0.24, 2.94),
    sofaFabric
  );
  sideWingBase.position.set(-2.22, 0.24, 4.71);
  sideWingBase.castShadow = true;
  sideWingBase.receiveShadow = true;
  sofa.add(sideWingBase);

  const sideWingRest = new THREE.Mesh(
    new THREE.BoxGeometry(0.26, 0.78, 4.02),
    sofaFabric
  );
  sideWingRest.position.set(-2.64, 0.72, 4.17);
  sideWingRest.castShadow = true;
  sideWingRest.receiveShadow = true;
  sofa.add(sideWingRest);

  const frontArm = new THREE.Mesh(
    new THREE.BoxGeometry(1.08, 0.56, 0.26),
    sofaFabric
  );
  frontArm.position.set(-2.22, 0.56, 6.08);
  frontArm.castShadow = true;
  sofa.add(frontArm);

  [4.12, 5.32].forEach((cz) => {
    const cushion = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.16, 1.12),
      sofaCushionMat
    );
    cushion.position.set(-2.14, 0.43, cz);
    cushion.castShadow = true;
    cushion.receiveShadow = true;
    sofa.add(cushion);
  });

  // Kerusi Lengan Eksekutif Boss Besar di sudut kanan Lounge (x = 5.55, z = 2.85)
  const bossChair = new THREE.Group();
  bossChair.position.set(5.55, 0, 2.85);
  bossChair.rotation.y = -Math.PI / 4;
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 });
  const bcBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.92), leatherMat);
  bcBase.position.y = 0.26;
  bcBase.castShadow = true;
  const bcBack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.22), leatherMat);
  bcBack.position.set(0, 0.68, -0.35);
  bcBack.castShadow = true;
  bossChair.add(bcBase, bcBack);
  lounge.add(bossChair);

  lounge.add(sofa);

  // 3. Meja Kopi Moden di tengah ruang L (x = 3.85, z = 5.05)
  const coffeeTable = new THREE.Group();
  coffeeTable.position.set(3.85, 0, 5.05);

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

  // 4. Dispenser Air + Mesin Espresso di sisi kanan Lounge (x = 6.32, z = 5.8)
  const coolerGroup = new THREE.Group();
  coolerGroup.position.set(6.32, 0, 5.8);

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

  // Kabinet pantri & mesin espresso bersebelahan dispenser air
  const pantryCabinet = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.85, 0.85),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.62 })
  );
  pantryCabinet.position.set(6.32, 0.425, 4.82);
  pantryCabinet.castShadow = true;
  pantryCabinet.receiveShadow = true;
  lounge.add(pantryCabinet);

  const espressoMachine = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.32, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.45 })
  );
  espressoMachine.position.set(6.32, 1.01, 4.82);
  espressoMachine.castShadow = true;
  lounge.add(espressoMachine);

  // Lampu lantai moden di sudut belakang kiri Lounge (x = 1.05, z = 2.0)
  const floorLamp = new THREE.Group();
  floorLamp.position.set(1.05, 0, 2.0);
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
 * Membina kesemua perabot Ibu Pejabat AI 6-Staf + Bilik Mesyuarat Eksekutif + Zon Rehat Tengah.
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

  // Perabot bertema khusus bagi Suite Boss, Bilik Mesyuarat Eksekutif & kesemua 5 bilik pakar
  furnitureGroup.add(createBossSuiteFurnishings());
  const meetingRoom = createExecutiveMeetingRoom();
  furnitureGroup.add(meetingRoom.group);

  furnitureGroup.add(createSrmFileCabinets());
  furnitureGroup.add(createSjkProjectSideTable());
  furnitureGroup.add(createPersonalRoomFurnishings());

  const devLabEquip = createStudioEquipment();
  furnitureGroup.add(devLabEquip.group);

  const archiveEquip = createArchiveRoomEquipment();
  furnitureGroup.add(archiveEquip.group);

  // Zon Rehat Tengah (Sofa L, kerusi eksekutif Boss, meja kopi, dispenser & mesin espresso)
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
    setDeskProcessing(characterId, isProcessing) {
      const desk = desksById.get(characterId);
      if (desk) desk.setProcessing(isProcessing);
    },
    setMeetingActive(mode) {
      meetingRoom.setMeetingActive(mode);
    },
    update(elapsedTime) {
      desksById.forEach((desk) => desk.update(elapsedTime));
      meetingRoom.update(elapsedTime);
      devLabEquip.update(elapsedTime);
      archiveEquip.update(elapsedTime);
    },
  };
}
