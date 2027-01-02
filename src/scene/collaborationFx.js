import * as THREE from 'three';
import { MEETING_ROOM_CONFIG } from './config.js';

/**
 * Kesan Visual 3D untuk Bilik Mesyuarat Eksekutif (Kolaborasi & Deep Research):
 * - Projektor Hologram di tengah meja persidangan Bilik Mesyuarat
 * - Garisan sambungan bercahaya antara staf AI di kerusi mesyuarat & kristal hologram
 * - Bebola data bercahaya (Knowledge Orbs) yang terbang melengkung merentasi meja mesyuarat!
 */
export function buildCollaborationFx() {
  const group = new THREE.Group();
  group.name = 'CollaborationFX';

  const HUB_CENTER = new THREE.Vector3(
    MEETING_ROOM_CONFIG.centerX,
    0.83,
    MEETING_ROOM_CONFIG.centerZ
  );

  // 1. Gelang hologram di atas meja persidangan Bilik Mesyuarat
  const hubGroup = new THREE.Group();
  hubGroup.position.copy(HUB_CENTER);

  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.66, 0.74, 48),
    outerRingMat
  );
  outerRing.rotation.x = -Math.PI / 2;
  hubGroup.add(outerRing);

  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0x818cf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.38, 32),
    innerRingMat
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.004;
  hubGroup.add(innerRing);

  const discMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const floorDisc = new THREE.Mesh(new THREE.CircleGeometry(0.66, 40), discMat);
  floorDisc.rotation.x = -Math.PI / 2;
  floorDisc.position.y = -0.002;
  hubGroup.add(floorDisc);

  // Nod hologram terapung di tengah meja persidangan semasa mesyuarat aktif
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.25,
    transparent: true,
    opacity: 0,
    roughness: 0.2,
  });
  const coreCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), coreMat);
  coreCrystal.position.set(0, 0.65, 0);
  hubGroup.add(coreCrystal);

  const orbitHaloMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const orbitHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.33, 28),
    orbitHaloMat
  );
  orbitHalo.position.set(0, 0.65, 0);
  hubGroup.add(orbitHalo);

  group.add(hubGroup);

  // 2. Garisan sambungan dinamik antara peserta & pusat hologram
  const linesGroup = new THREE.Group();
  group.add(linesGroup);

  const maxLines = 8;
  const linkLines = [];
  for (let i = 0; i < maxLines; i += 1) {
    const geom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.9, 0),
      new THREE.Vector3(0, 0.9, 0),
    ]);
    const mat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
    });
    const line = new THREE.Line(geom, mat);
    line.visible = false;
    linesGroup.add(line);
    linkLines.push({ line, geom, mat });
  }

  // 3. Bebola maklumat (Knowledge Orbs) yang terbang antara staf AI
  const orbPool = [];
  const orbGeo = new THREE.SphereGeometry(0.11, 14, 14);
  const trailGeo = new THREE.SphereGeometry(0.06, 10, 10);

  let activeMode = null; // null | 'collab' | 'research'
  let activeCharacters = [];
  let activeCharColors = new Map();
  let activeSpeakerId = null;

  function getThemeHex() {
    return activeMode === 'research' ? 0xa855f7 : 0x38bdf8;
  }

  function getSecondaryHex() {
    return activeMode === 'research' ? 0x34d399 : 0x818cf8;
  }

  function setSession(mode, characterList = []) {
    activeMode = mode || null;
    activeCharacters = Array.isArray(characterList) ? characterList : [];
    activeCharColors.clear();
    for (const ch of activeCharacters) {
      if (ch?.id) {
        activeCharColors.set(
          ch.id,
          new THREE.Color(ch.config?.accentColor || '#38bdf8').getHex()
        );
      }
    }
    const primary = getThemeHex();
    const secondary = getSecondaryHex();
    outerRingMat.color.setHex(primary);
    discMat.color.setHex(primary);
    coreMat.color.setHex(primary);
    coreMat.emissive.setHex(primary);
    innerRingMat.color.setHex(secondary);
  }

  function setActiveSpeaker(charId) {
    activeSpeakerId = charId || null;
  }

  function triggerExchangePulse(fromPos, toPos, colorHex = null) {
    if (!fromPos || !toPos) return;
    const hex = colorHex || getThemeHex();
    const mat = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 0.96,
    });
    const orb = new THREE.Mesh(orbGeo, mat);

    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.6,
    });
    const trail = new THREE.Mesh(trailGeo, trailMat);

    const start = new THREE.Vector3(fromPos.x, 1.18, fromPos.z);
    const end = new THREE.Vector3(toPos.x, 1.18, toPos.z);
    const mid = start.clone().lerp(end, 0.5);
    mid.y = 1.95;

    orb.position.copy(start);
    trail.position.copy(start);
    group.add(orb, trail);

    orbPool.push({
      orb,
      trail,
      mat,
      trailMat,
      start,
      mid,
      end,
      progress: 0,
      duration: 1.05,
    });
  }

  function update(delta, elapsedTime) {
    const dt = Math.min(delta, 0.05);
    const isActive = Boolean(activeMode && activeCharacters.length > 0);

    // Lerp kelegapan gelang hologram
    const targetOuter = isActive ? 0.62 + Math.sin(elapsedTime * 3.5) * 0.14 : 0;
    const targetInner = isActive ? 0.55 + Math.cos(elapsedTime * 4.2) * 0.15 : 0;
    const targetDisc = isActive ? 0.11 + Math.sin(elapsedTime * 2.4) * 0.03 : 0;
    const targetCore = isActive ? 0.88 : 0;

    outerRingMat.opacity = THREE.MathUtils.lerp(outerRingMat.opacity, targetOuter, dt * 6);
    innerRingMat.opacity = THREE.MathUtils.lerp(innerRingMat.opacity, targetInner, dt * 6);
    discMat.opacity = THREE.MathUtils.lerp(discMat.opacity, targetDisc, dt * 6);
    coreMat.opacity = THREE.MathUtils.lerp(coreMat.opacity, targetCore, dt * 6);
    orbitHaloMat.opacity = THREE.MathUtils.lerp(
      orbitHaloMat.opacity,
      isActive ? 0.55 : 0,
      dt * 6
    );

    hubGroup.visible = outerRingMat.opacity > 0.01;
    if (hubGroup.visible) {
      outerRing.rotation.z = elapsedTime * 0.42;
      innerRing.rotation.z = -elapsedTime * 0.72;
      coreCrystal.position.y = 0.65 + Math.sin(elapsedTime * 3.2) * 0.11;
      coreCrystal.rotation.y = elapsedTime * 1.5;
      coreCrystal.rotation.x = Math.sin(elapsedTime * 1.1) * 0.35;
      orbitHalo.position.y = coreCrystal.position.y;
      orbitHalo.rotation.x = Math.PI / 2.4 + Math.sin(elapsedTime * 2.2) * 0.28;
      orbitHalo.rotation.y = elapsedTime * 1.9;
    }

    // Kemas kini garisan sambungan daripada setiap karakter peserta ke pusat kristal meja mesyuarat
    for (let i = 0; i < linkLines.length; i += 1) {
      const slot = linkLines[i];
      if (isActive && i < activeCharacters.length) {
        const ch = activeCharacters[i];
        const pos = ch.group.position;
        const posAttr = slot.geom.attributes.position;
        posAttr.setXYZ(0, pos.x, 1.08, pos.z);
        posAttr.setXYZ(
          1,
          HUB_CENTER.x,
          HUB_CENTER.y + coreCrystal.position.y,
          HUB_CENTER.z
        );
        posAttr.needsUpdate = true;

        const isSpeaker = activeSpeakerId && ch.id === activeSpeakerId;
        slot.mat.color.setHex(
          isSpeaker ? 0xffffff : activeCharColors.get(ch.id) ?? 0x38bdf8
        );
        slot.mat.opacity = isSpeaker
          ? 0.85
          : 0.38 + Math.sin(elapsedTime * 4 + i) * 0.12;
        slot.line.visible = true;
      } else {
        slot.line.visible = false;
      }
    }

    // Animasi bebola maklumat (Knowledge Orbs) yang sedang terbang
    for (let i = orbPool.length - 1; i >= 0; i -= 1) {
      const item = orbPool[i];
      item.progress += dt / item.duration;
      if (item.progress >= 1) {
        group.remove(item.orb, item.trail);
        item.mat.dispose();
        item.trailMat.dispose();
        orbPool.splice(i, 1);
        continue;
      }

      const t = item.progress;
      const inv = 1 - t;
      // Lengkung Bezier kuadratik lancar
      const x = inv * inv * item.start.x + 2 * inv * t * item.mid.x + t * t * item.end.x;
      const y = inv * inv * item.start.y + 2 * inv * t * item.mid.y + t * t * item.end.y;
      const z = inv * inv * item.start.z + 2 * inv * t * item.mid.z + t * t * item.end.z;
      item.orb.position.set(x, y, z);
      item.orb.scale.setScalar(0.85 + Math.sin(t * Math.PI) * 0.55);

      const tTrail = Math.max(0, t - 0.08);
      const invT = 1 - tTrail;
      item.trail.position.set(
        invT * invT * item.start.x + 2 * invT * tTrail * item.mid.x + tTrail * tTrail * item.end.x,
        invT * invT * item.start.y + 2 * invT * tTrail * item.mid.y + tTrail * tTrail * item.end.y,
        invT * invT * item.start.z + 2 * invT * tTrail * item.mid.z + tTrail * tTrail * item.end.z
      );

      if (t > 0.8) {
        const fade = (1 - t) / 0.2;
        item.mat.opacity = fade;
        item.trailMat.opacity = fade * 0.6;
      }
    }
  }

  function dispose() {
    outerRing.geometry.dispose();
    outerRingMat.dispose();
    innerRing.geometry.dispose();
    innerRingMat.dispose();
    floorDisc.geometry.dispose();
    discMat.dispose();
    coreCrystal.geometry.dispose();
    coreMat.dispose();
    orbitHalo.geometry.dispose();
    orbitHaloMat.dispose();
    for (const slot of linkLines) {
      slot.geom.dispose();
      slot.mat.dispose();
    }
    orbGeo.dispose();
    trailGeo.dispose();
    for (const item of orbPool) {
      group.remove(item.orb, item.trail);
      item.mat.dispose();
      item.trailMat.dispose();
    }
    orbPool.length = 0;
    activeCharColors.clear();
  }

  return {
    group,
    setSession,
    setActiveSpeaker,
    triggerExchangePulse,
    update,
    dispose,
  };
}
