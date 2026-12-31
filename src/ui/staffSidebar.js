import {
  renderMarkdownToHtml,
  markdownToCleanText,
} from './markdownRenderer.js';

/**
 * Menguruskan Panel Sisi (Sidebar) tugas staf untuk Fasa 6.
 * Memaparkan Nama Staf, Peranan, Status semasa (Kerja/Rehat),
 * kotak input arahan, cadangan arahan pantas Google Workspace,
 * butang 'Hantar Tugas', penunjuk panggilan AI, lencana tindakan Workspace,
 * dan senarai jawapan penuh AI bersama butang 'Salin Jawapan'.
 */
const WORKSPACE_ACTION_LABELS = {
  list_drive_files: {
    ok: 'Fail Drive Disemak',
    fail: 'Gagal Semak Fail Drive',
    linkText: 'Buka Drive',
  },
  search_drive_files: {
    ok: 'Carian Drive Selesai',
    fail: 'Gagal Cari Fail Drive',
    linkText: 'Buka Drive',
  },
  read_drive_file: {
    ok: 'Fail Drive Dibaca',
    fail: 'Gagal Baca Fail Drive',
    linkText: 'Buka Fail',
  },
  create_drive_doc: {
    ok: 'Dokumen Drive Dicipta',
    fail: 'Gagal Cipta Dokumen',
    linkText: 'Buka Dokumen',
  },
  list_calendar_events: {
    ok: 'Jadual Kalendar Disemak',
    fail: 'Gagal Semak Kalendar',
    linkText: 'Buka Kalendar',
  },
  create_calendar_event: {
    ok: 'Acara Kalendar Ditambah',
    fail: 'Gagal Tambah Acara',
    linkText: 'Buka Acara',
  },
  list_tasks: {
    ok: 'Tugasan Disemak',
    fail: 'Gagal Semak Tugasan',
    linkText: 'Buka Tugasan',
  },
  create_task: {
    ok: 'Tugasan Ditambah',
    fail: 'Gagal Tambah Tugasan',
    linkText: 'Buka Tugasan',
  },
};

function isSafeHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

function buildWorkspaceActionsElement(actionsExecuted) {
  const container = document.createElement('div');
  container.className = 'reply-workspace-actions';

  actionsExecuted.forEach((act) => {
    const actionName = typeof act?.action === 'string' ? act.action : '';
    const isOk = Boolean(act?.ok);
    const meta = WORKSPACE_ACTION_LABELS[actionName] || {
      ok: actionName || 'Tindakan Workspace Selesai',
      fail: actionName ? `Gagal: ${actionName}` : 'Tindakan Workspace Gagal',
      linkText: 'Buka Pautan',
    };

    const row = document.createElement('div');
    row.className = `workspace-action-chip ${isOk ? 'is-ok' : 'is-failed'}`;

    const info = document.createElement('div');
    info.className = 'workspace-action-info';

    const statusLine = document.createElement('span');
    statusLine.className = 'workspace-action-status';
    statusLine.textContent = `${isOk ? '✓' : '✕'} ${isOk ? meta.ok : meta.fail}`;
    info.appendChild(statusLine);

    const subText =
      (typeof act?.title === 'string' && act.title.trim()) ||
      (typeof act?.detail === 'string' && act.detail.trim()) ||
      '';
    if (subText) {
      const detailSpan = document.createElement('span');
      detailSpan.className = 'workspace-action-detail';
      detailSpan.textContent = subText;
      detailSpan.title = subText;
      info.appendChild(detailSpan);
    }

    row.appendChild(info);

    const safeUrl = isSafeHttpUrl(act?.url) ? act.url.trim() : '';
    if (safeUrl) {
      const linkBtn = document.createElement('a');
      linkBtn.className = 'workspace-action-link';
      linkBtn.href = safeUrl;
      linkBtn.target = '_blank';
      linkBtn.rel = 'noopener noreferrer';
      linkBtn.textContent = `↗ ${meta.linkText}`;
      linkBtn.title = `Buka pautan di tab baharu: ${safeUrl}`;
      row.appendChild(linkBtn);
    }

    container.appendChild(row);
  });

  return container;
}
async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const helper = document.createElement('textarea');
  helper.value = text;
  helper.setAttribute('readonly', '');
  helper.style.position = 'fixed';
  helper.style.top = '-9999px';
  helper.style.opacity = '0';
  document.body.appendChild(helper);
  helper.select();
  const ok = document.execCommand('copy');
  helper.remove();
  if (!ok) {
    throw new Error('Gagal menyalin teks ke papan keratan.');
  }
}

const MODEL_TIER_SHORT_LABELS = {
  pro: 'Pro',
  flash: 'Flash',
  lite: 'Lite',
};

const MODEL_TIER_FULL_LABELS = {
  pro: 'Bijak (Pro)',
  flash: 'Seimbang (Flash)',
  lite: 'Pantas (Lite)',
};

export class StaffSidebar {
  constructor({ onSubmitTask, onClose }) {
    this.onSubmitTask = onSubmitTask;
    this.onClose = onClose;

    this.appEl = document.getElementById('app');
    this.sidebarEl = document.getElementById('staff-sidebar');
    this.avatarEl = document.getElementById('sidebar-avatar');
    this.nameEl = document.getElementById('sidebar-staff-name');
    this.roleEl = document.getElementById('sidebar-staff-role');
    this.closeBtn = document.getElementById('btn-close-sidebar');

    this.statusBadgeEl = document.getElementById('sidebar-status-badge');
    this.statusTextEl = document.getElementById('sidebar-status-text');
    this.activityDetailEl = document.getElementById('sidebar-activity-detail');

    this.roomBadgeEl = document.getElementById('sidebar-room-badge');
    this.driveFolderEl = document.getElementById('sidebar-drive-folder');
    this.driveLinkEl = document.getElementById('sidebar-drive-link');
    this.driveLinkTextEl = document.getElementById('sidebar-drive-link-text');

    this.formEl = document.getElementById('sidebar-task-form');
    this.quickPromptsEl = document.getElementById('sidebar-quick-prompts');
    this.inputEl = document.getElementById('sidebar-task-input');
    this.errorEl = document.getElementById('sidebar-form-error');
    this.sendBtn = document.getElementById('btn-send-task');
    this.sendBtnTextEl = this.sendBtn.querySelector('.send-btn-text');

    this.progressCardEl = document.getElementById('sidebar-progress-card');
    this.progressLabelEl = document.getElementById('sidebar-progress-label');
    this.progressBarEl = document.getElementById('sidebar-progress-bar');

    this.replyCountEl = document.getElementById('sidebar-reply-count');
    this.replyListEl = document.getElementById('sidebar-reply-list');

    this.currentCharacter = null;
    this.draftById = new Map();
    this.historyById = new Map();
    this.taskStateById = new Map();
    this.modelOverrideById = new Map();
    this.modelDropdownEl = null;
    this.modelTriggerEl = null;
    this.modelTriggerTextEl = null;
    this.modelMenuEl = null;
    this.modelOptionButtons = new Map();
    this.autoOptionTextEl = null;

    this._initModelTierSelector();
    this._bindEvents();
  }

  _initModelTierSelector() {
    if (!this.formEl) return;

    const existingLabel = this.formEl.querySelector(
      'label[for="sidebar-task-input"]'
    );
    const headerRow = document.createElement('div');
    headerRow.className = 'task-form-header';

    if (existingLabel) {
      this.formEl.insertBefore(headerRow, existingLabel);
      headerRow.appendChild(existingLabel);
    } else {
      this.formEl.prepend(headerRow);
    }

    const dropdown = document.createElement('div');
    dropdown.className = 'model-tier-dropdown';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.id = 'sidebar-model-tier-trigger';
    trigger.className = 'model-tier-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', 'Pilih tahap model Gemini AI');

    const triggerDot = document.createElement('span');
    triggerDot.className = 'model-tier-dot';
    triggerDot.setAttribute('aria-hidden', 'true');

    const triggerText = document.createElement('span');
    triggerText.className = 'model-tier-trigger-text';
    triggerText.textContent = 'Auto (Ikut Staf)';

    const triggerChevron = document.createElement('span');
    triggerChevron.className = 'model-tier-chevron';
    triggerChevron.setAttribute('aria-hidden', 'true');
    triggerChevron.textContent = '▾';

    trigger.append(triggerDot, triggerText, triggerChevron);

    const menu = document.createElement('div');
    menu.className = 'model-tier-menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;

    const options = [
      { value: 'auto', text: 'Auto (Ikut Staf)', dotTier: 'auto' },
      { value: 'pro', text: 'Bijak (Pro)', dotTier: 'pro' },
      { value: 'flash', text: 'Seimbang (Flash)', dotTier: 'flash' },
      { value: 'lite', text: 'Pantas (Lite)', dotTier: 'lite' },
    ];

    options.forEach((opt) => {
      const optBtn = document.createElement('button');
      optBtn.type = 'button';
      optBtn.className = 'model-tier-option';
      optBtn.setAttribute('role', 'option');
      optBtn.dataset.value = opt.value;
      optBtn.dataset.tier = opt.dotTier;

      const dot = document.createElement('span');
      dot.className = 'model-tier-dot';
      dot.setAttribute('aria-hidden', 'true');

      const labelSpan = document.createElement('span');
      labelSpan.className = 'model-tier-option-text';
      labelSpan.textContent = opt.text;

      const checkSpan = document.createElement('span');
      checkSpan.className = 'model-tier-option-check';
      checkSpan.setAttribute('aria-hidden', 'true');
      checkSpan.textContent = '✓';

      optBtn.append(dot, labelSpan, checkSpan);
      optBtn.addEventListener('click', () => {
        if (this.currentCharacter) {
          this.modelOverrideById.set(this.currentCharacter.id, opt.value);
          this._syncModelTierUI(this.currentCharacter);
        }
        this._setModelMenuOpen(false);
      });

      menu.appendChild(optBtn);
      this.modelOptionButtons.set(opt.value, optBtn);
      if (opt.value === 'auto') {
        this.autoOptionTextEl = labelSpan;
      }
    });

    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      this._setModelMenuOpen(menu.hidden);
    });

    document.addEventListener('click', (event) => {
      if (!menu.hidden && !dropdown.contains(event.target)) {
        this._setModelMenuOpen(false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !menu.hidden) {
        this._setModelMenuOpen(false);
      }
    });

    dropdown.append(trigger, menu);
    headerRow.appendChild(dropdown);

    this.modelDropdownEl = dropdown;
    this.modelTriggerEl = trigger;
    this.modelTriggerTextEl = triggerText;
    this.modelMenuEl = menu;
  }

  _setModelMenuOpen(isOpen) {
    if (!this.modelMenuEl || !this.modelTriggerEl || !this.modelDropdownEl) return;
    this.modelMenuEl.hidden = !isOpen;
    this.modelTriggerEl.setAttribute('aria-expanded', String(isOpen));
    this.modelDropdownEl.classList.toggle('is-open', isOpen);
  }

  _getEffectiveTierForCharacter(character) {
    const defaultTier = character?.config?.defaultModelTier || 'flash';
    const override = character
      ? this.modelOverrideById.get(character.id) || 'auto'
      : 'auto';
    if (override === 'pro' || override === 'flash' || override === 'lite') {
      return {
        selection: override,
        effectiveTier: override,
        defaultTier,
      };
    }
    return {
      selection: 'auto',
      effectiveTier: defaultTier,
      defaultTier,
    };
  }

  _syncModelTierUI(character) {
    if (!this.modelTriggerEl || !this.modelTriggerTextEl) return;
    const { selection, effectiveTier, defaultTier } =
      this._getEffectiveTierForCharacter(character);

    const defaultShort = MODEL_TIER_SHORT_LABELS[defaultTier] || 'Flash';
    const autoLabel = `Auto (Ikut Staf · ${defaultShort})`;
    if (this.autoOptionTextEl) {
      this.autoOptionTextEl.textContent = autoLabel;
    }

    const activeText =
      selection === 'auto'
        ? autoLabel
        : MODEL_TIER_FULL_LABELS[selection] || autoLabel;
    this.modelTriggerTextEl.textContent = activeText;
    this.modelTriggerEl.dataset.tier = effectiveTier;
    this.modelTriggerEl.dataset.isOverride = String(selection !== 'auto');

    for (const [val, btn] of this.modelOptionButtons.entries()) {
      const isSelected = val === selection;
      btn.classList.toggle('is-selected', isSelected);
      btn.setAttribute('aria-selected', String(isSelected));
      if (val === 'auto') {
        btn.dataset.tier = defaultTier;
      }
    }

    const tempVal =
      typeof character?.config?.temperature === 'number'
        ? character.config.temperature
        : 0.5;
    const effectiveFull = MODEL_TIER_FULL_LABELS[effectiveTier] || effectiveTier;
    this.modelTriggerEl.title =
      selection === 'auto'
        ? `Auto mengikut profil staf: ${effectiveFull} · Temp ${tempVal}`
        : `Override manual aktif: ${effectiveFull} · Temp ${tempVal}`;
  }

  _bindEvents() {
    this.closeBtn.addEventListener('click', () => {
      this.close();
    });

    this.inputEl.addEventListener('input', () => {
      if (this.currentCharacter) {
        this.draftById.set(this.currentCharacter.id, this.inputEl.value);
      }
      if (!this.errorEl.hidden) {
        this.errorEl.hidden = true;
      }
    });

    // Sokong Ctrl+Enter untuk hantar tugas dengan pantas
    this.inputEl.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        this.formEl.requestSubmit();
      }
    });

    this.formEl.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!this.currentCharacter) return;

      const taskState = this.taskStateById.get(this.currentCharacter.id);
      if (taskState && taskState.busy) return;

      const prompt = this.inputEl.value.trim();
      if (!prompt) {
        this.showFormError('Sila taip arahan tugas terlebih dahulu.');
        this.inputEl.focus();
        return;
      }

      this.clearFormError();
      this.draftById.set(this.currentCharacter.id, '');
      this.inputEl.value = '';

      if (this.onSubmitTask) {
        const { effectiveTier } = this._getEffectiveTierForCharacter(
          this.currentCharacter
        );
        this.onSubmitTask(this.currentCharacter, prompt, {
          modelTier: effectiveTier,
          temperature: this.currentCharacter.config.temperature,
        });
      }
    });
  }

  isOpen() {
    return this.sidebarEl.classList.contains('is-open');
  }

  getSelectedId() {
    return this.currentCharacter ? this.currentCharacter.id : null;
  }

  showFormError(message) {
    this.errorEl.textContent = message;
    this.errorEl.hidden = false;
  }

  clearFormError() {
    this.errorEl.textContent = '';
    this.errorEl.hidden = true;
  }

  restoreDraftIfEmpty(characterId, prompt) {
    if (!prompt) return;
    const existingDraft = this.draftById.get(characterId) || '';
    if (!existingDraft.trim()) {
      this.draftById.set(characterId, prompt);
      if (
        this.currentCharacter &&
        this.currentCharacter.id === characterId &&
        !this.inputEl.value.trim()
      ) {
        this.inputEl.value = prompt;
      }
    }
  }

  open(character) {
    const isSwitching =
      !this.currentCharacter || this.currentCharacter.id !== character.id;
    this.currentCharacter = character;

    this.sidebarEl.classList.add('is-open');
    this.sidebarEl.setAttribute('aria-hidden', 'false');
    this.appEl.classList.add('sidebar-open');

    if (isSwitching) {
      this._renderStaticProfile(character);
      this.inputEl.value = this.draftById.get(character.id) || '';
      this.clearFormError();
    }

    this._syncModelTierUI(character);
    this.syncCharacter(character);
    this._renderHistory(character.id);
  }

  close() {
    if (!this.isOpen()) return;
    this.sidebarEl.classList.remove('is-open');
    this.sidebarEl.setAttribute('aria-hidden', 'true');
    this.appEl.classList.remove('sidebar-open');
    const prev = this.currentCharacter;
    this.currentCharacter = null;
    if (this.onClose) {
      this.onClose(prev);
    }
  }

  setTaskState(characterId, state) {
    if (!state) {
      this.taskStateById.delete(characterId);
    } else {
      this.taskStateById.set(characterId, state);
    }
    if (this.currentCharacter && this.currentCharacter.id === characterId) {
      this.syncCharacter(this.currentCharacter);
    }
  }

  addReply(characterId, entry) {
    const list = this.historyById.get(characterId) || [];
    list.unshift(entry);
    this.historyById.set(characterId, list);

    if (this.currentCharacter && this.currentCharacter.id === characterId) {
      this._renderHistory(characterId);
      this.replyListEl.scrollTop = 0;
    }
  }

  syncCharacter(character) {
    if (!this.currentCharacter || this.currentCharacter.id !== character.id) {
      return;
    }

    const taskState = this.taskStateById.get(character.id);
    const isWorking = character.targetMode === 'work';

    // Paparkan Status Semasa (Kerja / Rehat) dengan jelas
    this.statusBadgeEl.dataset.mode = isWorking ? 'work' : 'rest';
    this.statusTextEl.textContent = isWorking ? 'Kerja' : 'Rehat';

    if (taskState && taskState.phase === 'walking_to_desk') {
      this.activityDetailEl.textContent =
        'Menerima arahan — sedang berjalan ke meja kerja...';
    } else if (taskState && taskState.phase === 'working') {
      this.activityDetailEl.textContent =
        'Sedang memproses arahan bersama Gemini AI di meja kerja...';
    } else if (typeof character.getActivityDescription === 'function') {
      this.activityDetailEl.textContent = character.getActivityDescription();
    } else if (character.activity === 'walking') {
      this.activityDetailEl.textContent =
        character.targetMode === 'work'
          ? 'Sedang berjalan menuju ke meja kerja...'
          : 'Tugas selesai — sedang berjalan pulang ke sofa...';
    } else if (character.activity === 'work') {
      this.activityDetailEl.textContent = 'Sedang bekerja di meja komputer.';
    } else {
      this.activityDetailEl.textContent = 'Sedang berehat santai di sofa.';
    }

    // Kemas kini keadaan butang 'Hantar Tugas' & penunjuk kemajuan AI
    if (taskState && taskState.busy) {
      this.sendBtn.disabled = true;
      this.sendBtn.classList.add('is-busy');
      this.sendBtnTextEl.textContent =
        taskState.phase === 'working'
          ? 'Menjana Jawapan AI...'
          : 'Menuju ke Meja...';

      this.progressCardEl.hidden = false;
      if (taskState.phase === 'working') {
        const elapsedText =
          typeof taskState.elapsedSeconds === 'number' && taskState.elapsedSeconds > 0
            ? ` (${taskState.elapsedSeconds}s)`
            : '';
        this.progressLabelEl.textContent = `Menunggu jawapan Gemini AI...${elapsedText}`;
      } else {
        this.progressLabelEl.textContent = `${character.config.name} sedang berjalan ke meja...`;
      }

      this.progressBarEl.classList.add('is-indeterminate');
      this.progressBarEl.style.width = '38%';
    } else {
      this.sendBtn.disabled = false;
      this.sendBtn.classList.remove('is-busy');
      this.sendBtnTextEl.textContent = 'Hantar Tugas';
      this.progressCardEl.hidden = true;
      this.progressBarEl.classList.remove('is-indeterminate');
      this.progressBarEl.style.width = '0%';
    }
  }

  _renderStaticProfile(character) {
    const {
      name,
      role,
      accentColor,
      taskPlaceholder,
      quickPrompts,
      roomName,
      driveFolderName,
      driveUrl,
    } = character.config;

    this.avatarEl.textContent = name.charAt(0).toUpperCase();
    this.avatarEl.style.background = accentColor;
    this.sidebarEl.style.setProperty('--staff-accent', accentColor);

    this.nameEl.textContent = name;
    this.roleEl.textContent = role;
    this.inputEl.placeholder =
      taskPlaceholder || 'Taip arahan tugas untuk staf ini...';

    // Paparkan lencana bilik & pautan Google Drive yang selamat
    if (this.roomBadgeEl) {
      this.roomBadgeEl.textContent = roomName || 'Ibu Pejabat AI';
    }
    if (this.driveFolderEl) {
      this.driveFolderEl.textContent = driveFolderName || 'Folder Kerja';
      this.driveFolderEl.title = driveFolderName || '';
    }
    if (this.driveLinkEl) {
      const cleanUrl = typeof driveUrl === 'string' ? driveUrl.trim() : '';
      const isValidHttpUrl = /^https?:\/\//i.test(cleanUrl);
      if (isValidHttpUrl) {
        this.driveLinkEl.href = cleanUrl;
        this.driveLinkEl.classList.remove('is-disabled');
        this.driveLinkEl.removeAttribute('aria-disabled');
        this.driveLinkEl.title = `Buka ${driveFolderName || 'Google Drive'} di tab baharu`;
        if (this.driveLinkTextEl) {
          this.driveLinkTextEl.textContent = 'Buka Google Drive';
        }
      } else {
        this.driveLinkEl.removeAttribute('href');
        this.driveLinkEl.classList.add('is-disabled');
        this.driveLinkEl.setAttribute('aria-disabled', 'true');
        this.driveLinkEl.title =
          'Isi medan driveUrl dalam src/scene/config.js untuk mengaktifkan pautan terus';
        if (this.driveLinkTextEl) {
          this.driveLinkTextEl.textContent = 'Pautan Drive Belum Diisi';
        }
      }
    }

    // Paparkan cip cadangan arahan pantas mengikut peranan staf
    this.quickPromptsEl.innerHTML = '';
    (quickPrompts || []).forEach((sample) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'quick-prompt-chip';
      chip.textContent = sample;
      chip.addEventListener('click', () => {
        this.inputEl.value = sample;
        this.draftById.set(character.id, sample);
        this.clearFormError();
        this.inputEl.focus();
      });
      this.quickPromptsEl.appendChild(chip);
    });
  }

  _renderHistory(characterId) {
    const list = this.historyById.get(characterId) || [];
    this.replyCountEl.textContent = String(list.length);

    if (list.length === 0) {
      this.replyListEl.innerHTML = `
        <div class="reply-empty">
          Belum ada tugas dihantar. Taip arahan di atas dan tekan
          <strong>Hantar Tugas</strong> untuk mendapatkan jawapan Gemini AI.
        </div>
      `;
      return;
    }

    this.replyListEl.innerHTML = '';
    list.forEach((item, index) => {
      const card = document.createElement('article');
      const cardClasses = ['reply-card'];
      if (index === 0) cardClasses.push('is-latest');
      if (item.isError) cardClasses.push('is-error');
      if (item.cancelled) cardClasses.push('is-cancelled');
      card.className = cardClasses.join(' ');

      const meta = document.createElement('div');
      meta.className = 'reply-meta';

      const metaLeft = document.createElement('div');
      metaLeft.className = 'reply-meta-left';

      const badge = document.createElement('span');
      badge.className = 'reply-badge';
      if (item.isError) {
        badge.classList.add('is-error');
        badge.textContent = 'Ralat AI';
      } else if (item.cancelled) {
        badge.classList.add('is-cancelled');
        badge.textContent = 'Dibatalkan';
      } else {
        badge.textContent = 'Selesai';
      }
      metaLeft.appendChild(badge);

      if (!item.isError && !item.cancelled) {
        const actualModel =
          (typeof item.modelUsed === 'string' && item.modelUsed.trim()) ||
          (typeof item.model === 'string' && item.model.trim()) ||
          'Gemini AI';
        const usedTier =
          item.modelTierUsed === 'pro' ||
          item.modelTierUsed === 'flash' ||
          item.modelTierUsed === 'lite'
            ? item.modelTierUsed
            : '';
        const modelBadge = document.createElement('span');
        modelBadge.className = 'reply-model-badge';
        if (usedTier) {
          modelBadge.dataset.tier = usedTier;
        }
        modelBadge.textContent = actualModel;
        if (item.fallbackUsed) {
          modelBadge.classList.add('is-fallback');
          modelBadge.title = `Mod sandaran automatik aktif — model digunakan: ${actualModel}`;
        } else {
          modelBadge.title = `Model sebenar yang digunakan: ${actualModel}`;
        }
        metaLeft.appendChild(modelBadge);
      }

      const time = document.createElement('span');
      time.className = 'reply-time';
      time.textContent = item.time;
      meta.append(metaLeft, time);

      const promptBox = document.createElement('div');
      promptBox.className = 'reply-prompt';
      promptBox.textContent = `Arahan: "${item.prompt}"`;

      card.append(meta, promptBox);

      // Paparkan nota kecil yang jelas jika mod sandaran (fallback) automatik diaktifkan
      if (!item.isError && !item.cancelled && item.fallbackUsed) {
        const actualModel =
          (typeof item.modelUsed === 'string' && item.modelUsed.trim()) ||
          (typeof item.model === 'string' && item.model.trim()) ||
          'model sandaran';
        const tierLabel = MODEL_TIER_SHORT_LABELS[item.modelTierUsed] || '';
        const tierSuffix = tierLabel ? ` (${tierLabel})` : '';
        const fallbackNote = document.createElement('div');
        fallbackNote.className = 'reply-fallback-notice';
        fallbackNote.textContent = `↻ Mod sandaran automatik diaktifkan — beralih ke ${actualModel}${tierSuffix} kerana model utama sibuk/terhad.`;
        card.appendChild(fallbackNote);
      }

      // Paparkan lencana tindakan Google Workspace di atas teks jawapan jika wujud
      if (Array.isArray(item.actionsExecuted) && item.actionsExecuted.length > 0) {
        card.appendChild(buildWorkspaceActionsElement(item.actionsExecuted));
      }

      // Paparkan nota kecil yang jelas jika berjalan dalam mod DEV tanpa Netlify Function
      if (item.devWorkspaceNotice) {
        const noticeEl = document.createElement('div');
        noticeEl.className = 'reply-dev-notice';
        noticeEl.textContent = `ℹ ${item.devWorkspaceNotice}`;
        card.appendChild(noticeEl);
      }

      const messageBox = document.createElement('div');
      messageBox.className = 'reply-message';
      if (item.isError || item.cancelled) {
        messageBox.classList.add('is-plain');
        messageBox.textContent = item.reply;
      } else {
        messageBox.innerHTML = renderMarkdownToHtml(item.reply);
      }

      card.appendChild(messageBox);

      // Tambah butang 'Salin Jawapan' bagi jawapan AI yang berjaya
      if (!item.isError && !item.cancelled && item.reply) {
        const actions = document.createElement('div');
        actions.className = 'reply-actions';

        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'copy-reply-btn';
        copyBtn.textContent = 'Salin Jawapan';

        let resetTimer = null;
        copyBtn.addEventListener('click', async () => {
          try {
            await copyTextToClipboard(markdownToCleanText(item.reply));
            copyBtn.textContent = 'Disalin!';
            copyBtn.classList.add('is-copied');
            copyBtn.classList.remove('is-copy-failed');
          } catch {
            copyBtn.textContent = 'Gagal Salin';
            copyBtn.classList.add('is-copy-failed');
          }

          if (resetTimer) window.clearTimeout(resetTimer);
          resetTimer = window.setTimeout(() => {
            copyBtn.textContent = 'Salin Jawapan';
            copyBtn.classList.remove('is-copied', 'is-copy-failed');
          }, 2000);
        });

        actions.appendChild(copyBtn);
        card.appendChild(actions);
      }

      this.replyListEl.appendChild(card);
    });
  }
}
