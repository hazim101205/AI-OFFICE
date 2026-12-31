import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';

/**
 * Interpolasi sudut terpendek dalam radian untuk pusingan karakter yang licin.
 */
function lerpAngle(current, target, alpha) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/**
 * Membina geometri kepala + rambut + aksesori chibi unik bagi setiap karakter.
 */
function buildChibiHead(config) {
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.07;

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

  // Pipi merah jambu lembut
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
    // Rambut bob kiri, kanan & belakang + bangs depan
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
    // Jambul rambut pendek bergaya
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
    // Rambut sanggul comel di atas/belakang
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
    // Gaya rambut belah tepi kemas (Aiman — Penyelaras SRM)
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
    // Gaya rambut ikat ekor kuda belakang (Mira — Penyelaras Suntingan Media)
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
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.3,
      metalness: 0.5,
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
    // Cekak rambut / headband studio ungu lembut untuk Mira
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
  }

  return headGroup;
}

/**
 * Kelas ChibiCharacter menguruskan mesh 3D, label nama CSS2D,
 * pergerakan ikut waypoints, dan animasi Kerja/Berjalan/Rehat.
 */
export class ChibiCharacter {
  constructor(config, onStateChange, onSelect) {
    this.config = config;
    this.id = config.id;
    this.onStateChange = onStateChange;
    this.onSelect = onSelect;

    this.targetMode = config.initialState; // 'work' | 'rest'
    this.activity = config.initialState; // 'work' | 'rest' | 'walking'
    this.waypoints = [];
    this.walkSpeed = 4.25;
    this.phaseOffset = Math.random() * Math.PI * 2;
    this.walkCycle = 0;

    this.isSelected = false;
    this.isHovered = false;
    this.taskBadgeText = null;
    this._bubbleTimer = null;

    this.group = new THREE.Group();
    this.group.name = `Character_${config.id}`;

    this.bodyRoot = new THREE.Group();
    this.group.add(this.bodyRoot);

    this._buildMesh();
    this._buildHitBox();
    this._buildSelectionRing();
    this._buildNameLabel();

    // Tag semua anak mesh dengan characterId untuk Raycaster Fasa 2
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

    // Badan (torso chibi sedikit meruncing ke atas)
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.21, 0.44, 12),
      shirtMat
    );
    torso.position.y = 0.58;
    torso.castShadow = true;
    torso.receiveShadow = true;
    this.bodyRoot.add(torso);

    // Kolar putih kecil
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.14, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 })
    );
    collar.position.y = 0.81;
    this.bodyRoot.add(collar);

    // Tali leher rasmi kecil untuk Aiman (Penyelaras SRM)
    if (this.config.accessory === 'tie') {
      const tie = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.24, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
      );
      tie.position.set(0, 0.66, 0.185);
      this.bodyRoot.add(tie);
    }

    // Kepala chibi
    this.headGroup = buildChibiHead(this.config);
    this.bodyRoot.add(this.headGroup);

    // Tangan kiri & kanan (pivot di bahu)
    const createArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.225, 0.75, 0);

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
    this.bodyRoot.add(this.leftArm, this.rightArm);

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
    // Silinder halimunan yang sedikit lebih besar supaya klik Raycaster mudah & tepat
    const hitGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.48, 12);
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });
    this.hitMesh = new THREE.Mesh(hitGeo, hitMat);
    this.hitMesh.position.y = 0.76;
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
    this.selectionRing.position.y = 0.03;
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
    this.selectionOuterRing.position.y = 0.028;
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

  _updateLabelUI() {
    if (!this.labelStatusEl) return;

    this.labelEl.dataset.state = this.taskBadgeText ? 'task' : this.activity;
    if (this.taskBadgeText) {
      this.labelStatusEl.textContent = this.taskBadgeText;
    } else if (this.activity === 'work') {
      this.labelStatusEl.textContent = 'Kerja';
    } else if (this.activity === 'rest') {
      this.labelStatusEl.textContent = 'Rehat';
    } else {
      this.labelStatusEl.textContent =
        this.targetMode === 'work' ? 'Ke Meja' : 'Ke Sofa';
    }
  }

  /**
   * Menetapkan mod sasaran ('work' atau 'rest') dan menjana laluan waypoints lancar.
   */
  setMode(newMode) {
    if (newMode !== 'work' && newMode !== 'rest') return;
    if (this.targetMode === newMode && this.activity === newMode) return;

    const wasAtDesk = this.activity === 'work';
    const wasAtSofa = this.activity === 'rest';
    this.targetMode = newMode;

    const baseRoute = this.config.workToRestWaypoints.map(
      (p) => new THREE.Vector3(p.x, 0, p.z)
    );
    const workTarget = new THREE.Vector3(
      this.config.workSeat.x,
      0,
      this.config.workSeat.z
    );
    const restTarget = new THREE.Vector3(
      this.config.restSeat.x,
      0,
      this.config.restSeat.z
    );

    if (newMode === 'rest') {
      const fullWorkToRest = [workTarget, ...baseRoute, restTarget];
      if (wasAtDesk) {
        this.waypoints = [...baseRoute, restTarget];
      } else {
        this.waypoints = this._buildMidwayRoute(fullWorkToRest);
      }
    } else {
      const reversed = [...baseRoute].reverse();
      const fullRestToWork = [restTarget, ...reversed, workTarget];
      if (wasAtSofa) {
        this.waypoints = [...reversed, workTarget];
      } else {
        this.waypoints = this._buildMidwayRoute(fullRestToWork);
      }
    }

    this.activity = 'walking';
    this._updateLabelUI();
    if (this.onStateChange) this.onStateChange(this);
  }

  /**
   * Memilih baki laluan mengikut segmen laluan terdekat supaya karakter kekal
   * di lorong & pintu masuk (tidak memotong dinding kaca) bila ditukar arah di tengah jalan.
   */
  _buildMidwayRoute(fullRoute) {
    if (fullRoute.length <= 1) return fullRoute;
    const px = this.group.position.x;
    const pz = this.group.position.z;

    let bestSegIdx = 0;
    let bestDistSq = Infinity;

    for (let i = 0; i < fullRoute.length - 1; i++) {
      const a = fullRoute[i];
      const b = fullRoute[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      let t = 0;
      if (lenSq > 0.0001) {
        t = ((px - a.x) * abx + (pz - a.z) * abz) / lenSq;
        t = Math.max(0, Math.min(1, t));
      }
      const projX = a.x + t * abx;
      const projZ = a.z + t * abz;
      const dSq = (px - projX) ** 2 + (pz - projZ) ** 2;

      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestSegIdx = i;
      }
    }

    // Mula dari hujung segmen tersebut supaya sentiasa bergerak ke hadapan mengikut koridor
    let startIdx = bestSegIdx + 1;
    if (
      startIdx < fullRoute.length - 1 &&
      Math.hypot(
        fullRoute[startIdx].x - px,
        fullRoute[startIdx].z - pz
      ) < 0.28
    ) {
      startIdx += 1;
    }

    return fullRoute.slice(startIdx);
  }

  update(delta, elapsedTime) {
    const dt = Math.min(delta, 0.05);
    const t = elapsedTime + this.phaseOffset;

    // Animasi gelang pilihan / hover di lantai bawah karakter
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
      const pulse = this.isSelected ? 1 + Math.sin(elapsedTime * 4.5) * 0.06 : 1;
      this.selectionRing.scale.setScalar(pulse);
      this.selectionOuterRing.scale.setScalar(pulse * 1.04);
    }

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
          this.activity = this.targetMode;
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
          Math.min(1, dt * 11)
        );
      }

      // Animasi berjalan (hayunan kaki, tangan & lantunan comel)
      this.walkCycle += dt * 11;
      const swing = Math.sin(this.walkCycle);
      const bounce = Math.abs(Math.cos(this.walkCycle)) * 0.065;

      this.bodyRoot.position.y = THREE.MathUtils.lerp(
        this.bodyRoot.position.y,
        bounce,
        dt * 14
      );
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(
        this.leftLeg.rotation.x,
        swing * 0.65,
        dt * 16
      );
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(
        this.rightLeg.rotation.x,
        -swing * 0.65,
        dt * 16
      );
      this.leftArm.rotation.x = THREE.MathUtils.lerp(
        this.leftArm.rotation.x,
        -swing * 0.55,
        dt * 16
      );
      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        swing * 0.55,
        dt * 16
      );
      this.leftArm.rotation.z = THREE.MathUtils.lerp(
        this.leftArm.rotation.z,
        0.1,
        dt * 10
      );
      this.rightArm.rotation.z = THREE.MathUtils.lerp(
        this.rightArm.rotation.z,
        -0.1,
        dt * 10
      );
      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        0,
        dt * 10
      );
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        0,
        dt * 10
      );
      return;
    }

    if (this.activity === 'work') {
      // Duduk di kerusi pejabat menghadap +Z dan menaip
      this.group.rotation.y = lerpAngle(
        this.group.rotation.y,
        this.config.workSeat.rotY,
        dt * 9
      );
      this.bodyRoot.position.y = THREE.MathUtils.lerp(
        this.bodyRoot.position.y,
        0.15 + Math.sin(t * 2.8) * 0.012,
        dt * 10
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

      // Tangan menaip laju secara bergilir
      const typeLeft = -0.95 + Math.sin(t * 13) * 0.14;
      const typeRight = -0.95 + Math.cos(t * 13) * 0.14;
      this.leftArm.rotation.x = THREE.MathUtils.lerp(
        this.leftArm.rotation.x,
        typeLeft,
        dt * 16
      );
      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        typeRight,
        dt * 16
      );
      this.leftArm.rotation.z = THREE.MathUtils.lerp(
        this.leftArm.rotation.z,
        -0.18,
        dt * 10
      );
      this.rightArm.rotation.z = THREE.MathUtils.lerp(
        this.rightArm.rotation.z,
        0.18,
        dt * 10
      );

      // Kepala fokus ke skrin dengan anggukan halus
      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        0.08 + Math.sin(t * 2.2) * 0.04,
        dt * 8
      );
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        Math.sin(t * 0.9) * 0.1,
        dt * 6
      );
    } else if (this.activity === 'rest') {
      // Duduk santai di sofa menghadap +X
      this.group.rotation.y = lerpAngle(
        this.group.rotation.y,
        this.config.restSeat.rotY,
        dt * 9
      );
      this.bodyRoot.position.y = THREE.MathUtils.lerp(
        this.bodyRoot.position.y,
        0.19 + Math.sin(t * 1.5) * 0.015,
        dt * 10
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

      // Tangan berehat
      this.leftArm.rotation.x = THREE.MathUtils.lerp(
        this.leftArm.rotation.x,
        -0.25,
        dt * 8
      );
      this.rightArm.rotation.x = THREE.MathUtils.lerp(
        this.rightArm.rotation.x,
        -0.25,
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

      // Kepala menoleh santai & sedikit bersandar
      this.headGroup.rotation.x = THREE.MathUtils.lerp(
        this.headGroup.rotation.x,
        -0.06 + Math.sin(t * 1.2) * 0.04,
        dt * 6
      );
      this.headGroup.rotation.y = THREE.MathUtils.lerp(
        this.headGroup.rotation.y,
        Math.sin(t * 0.65) * 0.24,
        dt * 5
      );
    }
  }
}
