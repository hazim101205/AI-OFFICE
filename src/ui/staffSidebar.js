/**
 * Menguruskan Panel Sisi (Sidebar) tugas staf untuk Fasa 2.
 * Memaparkan Nama Staf, Peranan, Status semasa (Kerja/Rehat),
 * kotak input arahan, butang 'Hantar Tugas', penunjuk simulasi 3 saat,
 * dan senarai mesej jawapan olok-olok bagi setiap staf.
 */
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

    this._bindEvents();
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
        this.errorEl.textContent = 'Sila taip arahan tugas terlebih dahulu.';
        this.errorEl.hidden = false;
        this.inputEl.focus();
        return;
      }

      this.errorEl.hidden = true;
      this.draftById.set(this.currentCharacter.id, '');
      this.inputEl.value = '';

      if (this.onSubmitTask) {
        this.onSubmitTask(this.currentCharacter, prompt);
      }
    });
  }

  isOpen() {
    return this.sidebarEl.classList.contains('is-open');
  }

  getSelectedId() {
    return this.currentCharacter ? this.currentCharacter.id : null;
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
      this.errorEl.hidden = true;
    }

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
        'Sedang menaip & menyiapkan arahan di meja (3 saat)...';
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

    // Kemas kini keadaan butang 'Hantar Tugas' & penunjuk kemajuan
    if (taskState && taskState.busy) {
      this.sendBtn.disabled = true;
      this.sendBtn.classList.add('is-busy');
      this.sendBtnTextEl.textContent =
        taskState.phase === 'working'
          ? 'Menyiapkan Tugas...'
          : 'Menuju ke Meja...';

      this.progressCardEl.hidden = false;
      this.progressLabelEl.textContent =
        taskState.phase === 'working'
          ? 'Memproses arahan di meja (3 saat)...'
          : `${character.config.name} sedang berjalan ke meja...`;

      if (taskState.phase === 'working') {
        const pct = Math.min(100, Math.max(4, Math.round((taskState.progress || 0) * 100)));
        this.progressBarEl.classList.remove('is-indeterminate');
        this.progressBarEl.style.width = `${pct}%`;
      } else {
        this.progressBarEl.classList.add('is-indeterminate');
        this.progressBarEl.style.width = '38%';
      }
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
    const { name, role, accentColor, taskPlaceholder, quickPrompts } =
      character.config;

    this.avatarEl.textContent = name.charAt(0).toUpperCase();
    this.avatarEl.style.background = accentColor;
    this.sidebarEl.style.setProperty('--staff-accent', accentColor);

    this.nameEl.textContent = name;
    this.roleEl.textContent = role;
    this.inputEl.placeholder =
      taskPlaceholder || 'Taip arahan tugas untuk staf ini...';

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
        this.errorEl.hidden = true;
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
          <strong>Hantar Tugas</strong> untuk mula simulasi.
        </div>
      `;
      return;
    }

    this.replyListEl.innerHTML = '';
    list.forEach((item, index) => {
      const card = document.createElement('article');
      card.className = index === 0 ? 'reply-card is-latest' : 'reply-card';

      const meta = document.createElement('div');
      meta.className = 'reply-meta';

      const badge = document.createElement('span');
      badge.className = 'reply-badge';
      badge.textContent = item.cancelled ? 'Dibatalkan' : 'Selesai · Simulasi';

      const time = document.createElement('span');
      time.className = 'reply-time';
      time.textContent = item.time;
      meta.append(badge, time);

      const promptBox = document.createElement('div');
      promptBox.className = 'reply-prompt';
      promptBox.textContent = `Arahan: "${item.prompt}"`;

      const messageBox = document.createElement('p');
      messageBox.className = 'reply-message';
      messageBox.textContent = item.reply;

      card.append(meta, promptBox, messageBox);
      this.replyListEl.appendChild(card);
    });
  }
}
