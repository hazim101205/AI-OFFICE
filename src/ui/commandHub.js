import {
  renderMarkdownToHtml,
  markdownToCleanText,
  escapeHtml,
} from './markdownRenderer.js';
import { officeStore } from '../services/officeStore.js';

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

const TEAM_QUICK_PROMPTS = {
  auto: [
    '@Boss berikan taklimat harian & agihkan tugas minggu ini kepada semua staf AI',
    'Rancang fasa projek SJK 2.0 bersama logistik peralatan SRM & bajet program',
    '@Lina bantu debug kod & semak seni bina sistem, @Mira cadangkan integrasi MCP terbaik',
    '@Aina susun jadual kuliah, rutin gim/larian, kalori & waktu tidur saya minggu ini',
  ],
  collab: [
    'Panggil mesyuarat penuh: selaraskan fasa projek SJK 2.0 (Haziq), logistik & inventori (Aiman), serta bajet (Mira) diketuai Boss Besar',
    'Bekerjasama membina pelan automasi sistem & integrasi MCP (Lina + Mira) dengan taklimat tindakan Boss Besar',
    'Gabungkan semua jabatan untuk merancang minggu produktif: akademik & gim (Aina), projek SJK 2.0 (Haziq), dan bajet (Mira)',
  ],
  research: [
    'Review & analisis mendalam dokumen kertas kerja projek saya dalam folder Google Drive SJK 2.0',
    'Lakukan deep research tentang seni bina integrasi MCP & automasi produktiviti pelajar/pembina sistem 2027',
    'Kaji strategi paling berkesan mengurus jadual akademik, rutin gim/larian, kalori & tidur optimum berasaskan sains',
  ],
};

function isSafeHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

function downloadTextFile(filename, content, mimeType = 'text/markdown;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugifyFilename(text, fallback = 'laporan-ai-office') {
  const clean = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const stamp = new Date().toISOString().slice(0, 10);
  return `${clean || fallback}-${stamp}`;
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
    throw new Error('Gagal menyalin teks.');
  }
}

function formatShortTime(isoOrString) {
  if (!isoOrString) return '';
  const d = new Date(isoOrString);
  if (Number.isNaN(d.getTime())) return String(isoOrString);
  return d.toLocaleTimeString('ms-MY', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateTimeMy(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('ms-MY', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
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
      row.appendChild(linkBtn);
    }

    container.appendChild(row);
  });

  return container;
}

function buildSourcesElement(sources) {
  const wrap = document.createElement('div');
  wrap.className = 'reply-sources-wrap';
  const label = document.createElement('div');
  label.className = 'reply-sources-label';
  label.textContent = `🌐 Sumber Web (${sources.length})`;
  wrap.appendChild(label);

  const list = document.createElement('div');
  list.className = 'reply-sources-list';
  sources.forEach((src) => {
    if (!isSafeHttpUrl(src?.url)) return;
    const a = document.createElement('a');
    a.className = 'source-chip';
    a.href = src.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = `↗ ${src.title || src.url}`;
    a.title = src.url;
    list.appendChild(a);
  });
  wrap.appendChild(list);
  return wrap;
}

/**
 * Hab Komando AI-OFFICE (Fasa 8):
 * Menggantikan sidebar kecil lama dengan pusat interaksi luas berbilang saluran:
 * - Saluran "Semua AI" (Auto Pintar, Kolaborasi Pasukan, & Deep Research Jangka Panjang)
 * - Tab "Taklimat" (Kemas kini Google Drive, Calendar, Tasks & Kerja Sebelum Ini)
 * - Tab 1-ke-1 bagi setiap 5 staf AI (Aiman, Haziq, Aina, Lina, Mira)
 */
export class CommandHub {
  constructor({
    characters,
    onSubmitPrompt,
    onCancelActive,
    onFinishResearchEarly,
    onRefreshBriefing,
    onSaveToDrive,
    onRetryPrompt,
    onSelectChannel,
    onClose,
  }) {
    this.characters = characters || [];
    this.charactersById = new Map(this.characters.map((ch) => [ch.id, ch]));
    this.onSubmitPrompt = onSubmitPrompt;
    this.onCancelActive = onCancelActive;
    this.onFinishResearchEarly = onFinishResearchEarly;
    this.onRefreshBriefing = onRefreshBriefing;
    this.onSaveToDrive = onSaveToDrive;
    this.onRetryPrompt = onRetryPrompt;
    this.onSelectChannel = onSelectChannel;
    this.onClose = onClose;

    this.appEl = document.getElementById('app');
    this.hubEl = document.getElementById('command-hub');
    this.avatarEl = document.getElementById('hub-active-avatar');
    this.titleEl = document.getElementById('hub-title');
    this.subtitleEl = document.getElementById('hub-subtitle');
    this.closeBtn = document.getElementById('btn-close-hub');
    this.sizeButtons = Array.from(document.querySelectorAll('.hub-size-btn'));

    this.tabsContainerEl = document.getElementById('hub-channel-tabs');
    this.contextStripEl = document.getElementById('hub-context-strip');
    this.statusPillEl = document.getElementById('hub-status-pill');
    this.statusTextEl = document.getElementById('hub-status-text');
    this.driveBtnEl = document.getElementById('hub-drive-btn');
    this.programFocusBtnEl = document.getElementById('hub-program-focus-btn');
    this.modelDropdownMountEl = document.getElementById('hub-model-dropdown');
    this.clearChatBtn = document.getElementById('btn-clear-chat');

    this.chatViewEl = document.getElementById('hub-chat-view');
    this.messageListEl = document.getElementById('hub-message-list');

    this.theaterEl = document.getElementById('hub-live-theater');
    this.theaterTitleEl = document.getElementById('theater-title');
    this.theaterTimerEl = document.getElementById('theater-timer');
    this.theaterStepPillEl = document.getElementById('theater-step-pill');
    this.theaterProgressBarEl = document.getElementById('theater-progress-bar');
    this.theaterParticipantsEl = document.getElementById('theater-participants');
    this.theaterDelegationBoardEl = document.getElementById('theater-delegation-board');
    this.theaterStatusTextEl = document.getElementById('theater-status-text');
    this.theaterExchangeFeedEl = document.getElementById('theater-exchange-feed');
    this.finishEarlyBtn = document.getElementById('btn-research-finish-early');
    this.cancelActiveBtn = document.getElementById('btn-cancel-active');

    this.formEl = document.getElementById('hub-composer-form');
    this.modePills = Array.from(document.querySelectorAll('.mode-pill'));
    this.researchDepthWrapEl = document.getElementById('research-depth-wrap');
    this.researchDepthSelectEl = document.getElementById('research-depth-select');
    this.researchWebToggleEl = document.getElementById('btn-research-web-toggle');
    this.mentionMenuEl = document.getElementById('hub-mention-menu');
    this.teamSelectorBarEl = document.getElementById('team-selector-bar');
    this.teamSelectorChipsEl = document.getElementById('team-selector-chips');
    this.quickPromptsEl = document.getElementById('hub-quick-prompts');
    this.inputEl = document.getElementById('hub-prompt-input');
    this.sendBtn = document.getElementById('btn-hub-send');
    this.sendLabelEl = document.getElementById('hub-send-label');
    this.errorEl = document.getElementById('hub-form-error');
    this.composerHintEl = document.getElementById('hub-composer-hint');

    // Elemen Paparan Taklimat
    this.briefingViewEl = document.getElementById('hub-briefing-view');
    this.briefingHeroTitleEl = document.getElementById('briefing-hero-title');
    this.briefingHeroMetaEl = document.getElementById('briefing-hero-meta');
    this.refreshBriefingBtn = document.getElementById('btn-refresh-briefing');
    this.briefingSyncBadgeEl = document.getElementById('briefing-sync-badge');
    this.briefingNarrativeBodyEl = document.getElementById('briefing-narrative-body');
    this.briefingCalCountEl = document.getElementById('briefing-cal-count');
    this.briefingCalListEl = document.getElementById('briefing-calendar-list');
    this.briefingTasksCountEl = document.getElementById('briefing-tasks-count');
    this.briefingTasksListEl = document.getElementById('briefing-tasks-list');
    this.briefingDriveStatusEl = document.getElementById('briefing-drive-status');
    this.briefingDriveGridEl = document.getElementById('briefing-drive-grid');
    this.briefingPrevCountEl = document.getElementById('briefing-prev-count');
    this.briefingPrevListEl = document.getElementById('briefing-prev-work-list');
    this.briefingAnalyticsGridEl = document.getElementById('briefing-analytics-grid');
    this.briefingStaffBarsEl = document.getElementById('briefing-staff-bars');
    this.briefingSystemHealthEl = document.getElementById('briefing-system-health');
    this.exportBackupBtn = document.getElementById('btn-export-backup');

    // Elemen Toast Taklimat & Pelancar
    this.toastEl = document.getElementById('login-briefing-toast');
    this.toastTitleEl = document.getElementById('toast-greeting-title');
    this.toastSubEl = document.getElementById('toast-greeting-sub');
    this.toastMetricsEl = document.getElementById('toast-metrics');
    this.toastPreviewEl = document.getElementById('toast-summary-preview');
    this.briefingPillBadgeEl = document.getElementById('briefing-pill-badge');

    // Keadaan dalaman
    const prefs = officeStore.getPreferences();
    this.activeChannel = 'all'; // 'all' | 'briefing' | staffId
    this.activeMode = 'auto'; // 'auto' | 'collab' | 'research'
    this.researchWebSearch = prefs.researchWebSearch !== false;
    this.selectedTeamIds = new Set(); // kosong = Auto
    this.unreadChannels = new Set();
    this.draftByChannel = new Map();
    this.modelOverrideByChannel = new Map();
    this.tabButtons = new Map();
    this.teamChips = new Map();
    this.isBusy = false;
    this.latestBriefing = null;
    this.latestBriefingNarrative = '';
    this.latestHealth = null;
    this._clearConfirmArmed = false;
    this._clearConfirmTimer = null;
    this._mentionState = null;

    this._initModelDropdown();
    this._buildChannelTabs();
    this._buildTeamSelectorChips();
    this._bindEvents();
    this._syncResearchWebToggle();
    this.setSize(prefs.hubSize || 'normal', false);
    this._syncHeaderAndControls();
  }

  _initModelDropdown() {
    if (!this.modelDropdownMountEl) return;
    this.modelDropdownMountEl.innerHTML = '';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'model-tier-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.innerHTML = `
      <span class="model-tier-dot" aria-hidden="true"></span>
      <span class="model-tier-trigger-text">Auto</span>
      <span class="model-tier-chevron" aria-hidden="true">▾</span>
    `;

    const menu = document.createElement('div');
    menu.className = 'model-tier-menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;

    const options = [
      { value: 'auto', text: 'Auto (Ikut Staf)', dotTier: 'flash' },
      { value: 'pro', text: 'Bijak (Pro)', dotTier: 'pro' },
      { value: 'flash', text: 'Seimbang (Flash)', dotTier: 'flash' },
      { value: 'lite', text: 'Pantas (Lite)', dotTier: 'lite' },
    ];

    this.modelOptionButtons = new Map();
    options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'model-tier-option';
      btn.dataset.value = opt.value;
      btn.dataset.tier = opt.dotTier;
      btn.innerHTML = `
        <span class="model-tier-dot" aria-hidden="true"></span>
        <span class="model-tier-option-text">${opt.text}</span>
        <span class="model-tier-option-check" aria-hidden="true">✓</span>
      `;
      btn.addEventListener('click', () => {
        this.modelOverrideByChannel.set(this.activeChannel, opt.value);
        this._syncModelTierUI();
        this._setModelMenuOpen(false);
      });
      menu.appendChild(btn);
      this.modelOptionButtons.set(opt.value, btn);
    });

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      this._setModelMenuOpen(menu.hidden);
    });

    document.addEventListener('click', (e) => {
      if (!menu.hidden && !this.modelDropdownMountEl.contains(e.target)) {
        this._setModelMenuOpen(false);
      }
    });

    this.modelDropdownMountEl.append(trigger, menu);
    this.modelTriggerEl = trigger;
    this.modelTriggerTextEl = trigger.querySelector('.model-tier-trigger-text');
    this.modelMenuEl = menu;
  }

  _setModelMenuOpen(open) {
    if (!this.modelMenuEl || !this.modelTriggerEl) return;
    this.modelMenuEl.hidden = !open;
    this.modelTriggerEl.setAttribute('aria-expanded', String(open));
    this.modelDropdownMountEl.classList.toggle('is-open', open);
  }

  getSelectedModelTier(channelId = this.activeChannel) {
    const override = this.modelOverrideByChannel.get(channelId) || 'auto';
    if (override === 'pro' || override === 'flash' || override === 'lite') {
      return { selection: override, effectiveTier: override };
    }
    const ch = this.charactersById.get(channelId);
    return {
      selection: 'auto',
      effectiveTier: ch?.config?.defaultModelTier || 'flash',
    };
  }

  _syncModelTierUI() {
    if (!this.modelTriggerEl || !this.modelTriggerTextEl) return;
    const { selection, effectiveTier } = this.getSelectedModelTier();
    const isStaff = this.charactersById.has(this.activeChannel);
    const shortTier = MODEL_TIER_SHORT_LABELS[effectiveTier] || 'Flash';

    const autoText = isStaff ? `Auto (${shortTier})` : 'Auto (Ikut Staf)';
    const autoBtn = this.modelOptionButtons.get('auto');
    if (autoBtn) {
      const span = autoBtn.querySelector('.model-tier-option-text');
      if (span) span.textContent = autoText;
      autoBtn.dataset.tier = effectiveTier;
    }

    this.modelTriggerTextEl.textContent =
      selection === 'auto'
        ? autoText
        : MODEL_TIER_FULL_LABELS[selection] || autoText;
    this.modelTriggerEl.dataset.tier = effectiveTier;

    for (const [val, btn] of this.modelOptionButtons.entries()) {
      btn.classList.toggle('is-selected', val === selection);
    }
  }

  _buildChannelTabs() {
    this.tabsContainerEl.innerHTML = '';
    this.tabButtons.clear();

    const makeTab = ({ id, label, dotColor, icon, isSpecial = false }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hub-tab ${isSpecial ? 'is-special' : ''}`;
      btn.dataset.channel = id;
      btn.setAttribute('role', 'tab');
      btn.innerHTML = `
        ${
          icon
            ? `<span class="hub-tab-icon" aria-hidden="true">${icon}</span>`
            : `<span class="hub-tab-dot" style="background:${dotColor}"></span>`
        }
        <span class="hub-tab-label">${escapeHtml(label)}</span>
        ${id === 'briefing' ? '<span class="hub-tab-badge" hidden>0</span>' : '<span class="hub-tab-unread" hidden></span>'}
      `;
      btn.addEventListener('click', () => {
        this.switchChannel(id);
      });
      this.tabsContainerEl.appendChild(btn);
      this.tabButtons.set(id, btn);
    };

    makeTab({ id: 'all', label: 'Semua AI', icon: '✦', isSpecial: true });
    makeTab({ id: 'briefing', label: 'Taklimat', icon: '📋', isSpecial: true });

    this.characters.forEach((ch) => {
      makeTab({
        id: ch.id,
        label: ch.config.name,
        dotColor: ch.config.accentColor,
        icon: ch.config.isBoss ? '👑' : null,
      });
    });
  }

  _buildTeamSelectorChips() {
    this.teamSelectorChipsEl.innerHTML = '';
    this.teamChips.clear();

    const autoChip = document.createElement('button');
    autoChip.type = 'button';
    autoChip.className = 'team-chip is-selected';
    autoChip.dataset.staffId = 'auto';
    autoChip.textContent = 'Auto (Semua)';
    autoChip.addEventListener('click', () => {
      this.selectedTeamIds.clear();
      this._syncTeamChips();
    });
    this.teamSelectorChipsEl.appendChild(autoChip);
    this.teamChips.set('auto', autoChip);

    this.characters.forEach((ch) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'team-chip';
      chip.dataset.staffId = ch.id;
      chip.innerHTML = `<span class="chip-dot" style="background:${ch.config.accentColor}"></span>${ch.config.name}`;
      chip.addEventListener('click', () => {
        if (this.selectedTeamIds.has(ch.id)) {
          this.selectedTeamIds.delete(ch.id);
        } else {
          this.selectedTeamIds.add(ch.id);
        }
        this._syncTeamChips();
      });
      this.teamSelectorChipsEl.appendChild(chip);
      this.teamChips.set(ch.id, chip);
    });
  }

  _syncTeamChips() {
    const isAuto = this.selectedTeamIds.size === 0;
    const autoChip = this.teamChips.get('auto');
    if (autoChip) autoChip.classList.toggle('is-selected', isAuto);

    this.characters.forEach((ch) => {
      const chip = this.teamChips.get(ch.id);
      if (chip) {
        chip.classList.toggle('is-selected', this.selectedTeamIds.has(ch.id));
      }
    });
  }

  _bindEvents() {
    this.closeBtn.addEventListener('click', () => this.close());

    this.sizeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const size = btn.dataset.size || 'normal';
        this.setSize(size);
      });
    });

    this.modePills.forEach((pill) => {
      pill.addEventListener('click', () => {
        const mode = pill.dataset.mode || 'auto';
        this.setInteractionMode(mode);
      });
    });

    this.clearChatBtn.addEventListener('click', () => {
      if (this.activeChannel === 'briefing') return;
      if (!this._clearConfirmArmed) {
        this._clearConfirmArmed = true;
        this.clearChatBtn.textContent = 'Pasti? Klik Lagi';
        this.clearChatBtn.classList.add('is-confirming');
        if (this._clearConfirmTimer) window.clearTimeout(this._clearConfirmTimer);
        this._clearConfirmTimer = window.setTimeout(() => this._resetClearConfirm(), 3200);
        return;
      }
      this._resetClearConfirm();
      officeStore.clearChannel(this.activeChannel);
      this.renderMessages();
    });

    if (this.researchWebToggleEl) {
      this.researchWebToggleEl.addEventListener('click', () => {
        this.researchWebSearch = !this.researchWebSearch;
        officeStore.updatePreferences({ researchWebSearch: this.researchWebSearch });
        this._syncResearchWebToggle();
      });
    }

    if (this.exportBackupBtn) {
      this.exportBackupBtn.addEventListener('click', () => {
        const json = officeStore.exportBackupJson();
        downloadTextFile(
          `ai-office-backup-${new Date().toISOString().slice(0, 10)}.json`,
          json,
          'application/json;charset=utf-8'
        );
      });
    }

    if (this.programFocusBtnEl) {
      this.programFocusBtnEl.addEventListener('click', () => {
        const current = officeStore.getPreferences().currentProgram || 'SJK 2.0';
        const next = window.prompt(
          'Masukkan nama program / projek fokus terkini untuk Haziq:',
          current
        );
        if (next && next.trim()) {
          officeStore.updatePreferences({ currentProgram: next.trim().slice(0, 60) });
          this._syncHeaderAndControls();
        }
      });
    }

    // Delegated Salin Kod untuk semua blok kod Markdown
    this.messageListEl.addEventListener('click', async (event) => {
      const btn = event.target?.closest?.('.md-code-copy-btn');
      if (!btn) return;
      const codeEl = btn.closest('.md-code-wrap')?.querySelector('code');
      if (!codeEl) return;
      try {
        await copyTextToClipboard(codeEl.textContent || '');
        btn.textContent = '✓ Disalin!';
        btn.classList.add('is-copied');
      } catch {
        btn.textContent = 'Gagal';
      }
      window.setTimeout(() => {
        btn.textContent = 'Salin Kod';
        btn.classList.remove('is-copied');
      }, 1800);
    });

    this.inputEl.addEventListener('input', () => {
      this.draftByChannel.set(this.activeChannel, this.inputEl.value);
      this._autoResizeInput();
      this._updateMentionAutocomplete();
      if (!this.errorEl.hidden) this.errorEl.hidden = true;
    });

    this.inputEl.addEventListener('blur', () => {
      window.setTimeout(() => this._hideMentionMenu(), 150);
    });

    this.inputEl.addEventListener('keydown', (event) => {
      if (this._mentionState && !this.mentionMenuEl?.hidden) {
        const items = this._mentionState.items;
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          this._mentionState.activeIdx = (this._mentionState.activeIdx + 1) % items.length;
          this._renderMentionMenu();
          return;
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          this._mentionState.activeIdx =
            (this._mentionState.activeIdx - 1 + items.length) % items.length;
          this._renderMentionMenu();
          return;
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          event.preventDefault();
          const chosen = items[this._mentionState.activeIdx];
          if (chosen) this._applyMentionChoice(chosen);
          return;
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          this._hideMentionMenu();
          return;
        }
      }
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        this.formEl.requestSubmit();
      }
    });

    this.formEl.addEventListener('submit', (event) => {
      event.preventDefault();
      if (this.isBusy) return;
      if (this.activeChannel === 'briefing') return;

      const prompt = this.inputEl.value.trim();
      if (!prompt) {
        this.showFormError('Sila taip arahan atau soalan terlebih dahulu.');
        this.inputEl.focus();
        return;
      }

      this._hideMentionMenu();
      this.clearFormError();
      this.draftByChannel.set(this.activeChannel, '');
      this.inputEl.value = '';
      this._autoResizeInput();

      const { selection, effectiveTier } = this.getSelectedModelTier();
      const depth = Number(this.researchDepthSelectEl?.value) || 6;

      if (this.onSubmitPrompt) {
        this.onSubmitPrompt({
          channelId: this.activeChannel,
          prompt,
          mode: this.activeMode,
          selectedTeamIds: Array.from(this.selectedTeamIds),
          researchDepth: depth,
          researchWebSearch: this.researchWebSearch,
          modelTierSelection: selection,
          modelTierEffective: effectiveTier,
        });
      }
    });

    this.cancelActiveBtn.addEventListener('click', () => {
      if (this.onCancelActive) this.onCancelActive();
    });

    this.finishEarlyBtn.addEventListener('click', () => {
      this.finishEarlyBtn.disabled = true;
      this.finishEarlyBtn.textContent = 'Menyiapkan rumusan...';
      if (this.onFinishResearchEarly) this.onFinishResearchEarly();
    });

    this.refreshBriefingBtn.addEventListener('click', () => {
      if (this.onRefreshBriefing) this.onRefreshBriefing(true);
    });

    // Butang pelancar luaran & toast
    document.getElementById('btn-open-hub')?.addEventListener('click', () => {
      this.open('all');
    });
    document.getElementById('btn-open-briefing')?.addEventListener('click', () => {
      this.open('briefing');
    });
    document.getElementById('btn-dismiss-toast')?.addEventListener('click', () => {
      this.hideBriefingToast();
    });
    document.getElementById('btn-toast-view-briefing')?.addEventListener('click', () => {
      this.hideBriefingToast();
      this.open('briefing');
    });
    document.getElementById('btn-toast-open-team')?.addEventListener('click', () => {
      this.hideBriefingToast();
      this.open('all');
    });
  }

  _resetClearConfirm() {
    this._clearConfirmArmed = false;
    if (this._clearConfirmTimer) {
      window.clearTimeout(this._clearConfirmTimer);
      this._clearConfirmTimer = null;
    }
    if (this.clearChatBtn) {
      this.clearChatBtn.textContent = 'Kosongkan';
      this.clearChatBtn.classList.remove('is-confirming');
    }
  }

  _syncResearchWebToggle() {
    if (!this.researchWebToggleEl) return;
    this.researchWebToggleEl.classList.toggle('is-active', this.researchWebSearch);
    this.researchWebToggleEl.setAttribute('aria-pressed', String(this.researchWebSearch));
    this.researchWebToggleEl.textContent = this.researchWebSearch
      ? '🌐 Web: ON'
      : '🌐 Web: OFF';
  }

  _updateMentionAutocomplete() {
    if (!this.mentionMenuEl || !this.inputEl) return;
    const val = this.inputEl.value;
    const caret = this.inputEl.selectionStart ?? val.length;
    const before = val.slice(0, caret);
    const match = before.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
    if (!match) {
      this._hideMentionMenu();
      return;
    }

    const query = match[1].toLowerCase();
    const startPos = caret - match[1].length - 1; // posisi '@'
    const allOptions = [
      {
        handle: 'Semua',
        label: 'Semua 6 Staf AI',
        sub: 'Panggil seluruh pasukan ke Bilik Mesyuarat',
        color: '#38bdf8',
      },
      ...this.characters.map((ch) => ({
        handle: ch.id === 'boss' ? 'Boss' : ch.config.name,
        label: ch.config.name,
        sub: ch.config.role,
        color: ch.config.accentColor,
      })),
    ];

    const filtered = allOptions.filter(
      (opt) =>
        opt.handle.toLowerCase().includes(query) ||
        opt.sub.toLowerCase().includes(query)
    );

    if (filtered.length === 0) {
      this._hideMentionMenu();
      return;
    }

    this._mentionState = {
      startPos,
      endPos: caret,
      items: filtered,
      activeIdx: 0,
    };
    this._renderMentionMenu();
  }

  _renderMentionMenu() {
    if (!this.mentionMenuEl || !this._mentionState) return;
    this.mentionMenuEl.innerHTML = '';
    this._mentionState.items.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mention-item ${idx === this._mentionState.activeIdx ? 'is-active' : ''}`;
      btn.innerHTML = `
        <span class="chip-dot" style="background:${opt.color}"></span>
        <span class="mention-handle">@${escapeHtml(opt.handle)}</span>
        <span class="mention-sub">${escapeHtml(opt.sub)}</span>
      `;
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        this._applyMentionChoice(opt);
      });
      this.mentionMenuEl.appendChild(btn);
    });
    this.mentionMenuEl.hidden = false;
  }

  _applyMentionChoice(opt) {
    if (!this._mentionState || !this.inputEl) return;
    const { startPos, endPos } = this._mentionState;
    const val = this.inputEl.value;
    const insert = `@${opt.handle} `;
    const nextVal = val.slice(0, startPos) + insert + val.slice(endPos);
    this.inputEl.value = nextVal;
    const nextCaret = startPos + insert.length;
    this.inputEl.setSelectionRange(nextCaret, nextCaret);
    this.draftByChannel.set(this.activeChannel, nextVal);
    this._autoResizeInput();
    this._hideMentionMenu();
    this.inputEl.focus();
  }

  _hideMentionMenu() {
    this._mentionState = null;
    if (this.mentionMenuEl) {
      this.mentionMenuEl.hidden = true;
      this.mentionMenuEl.innerHTML = '';
    }
  }

  markChannelUnread(channelId) {
    if (!channelId || channelId === 'briefing') return;
    if (this.isOpen() && this.activeChannel === channelId) return;
    this.unreadChannels.add(channelId);
    this._syncUnreadDots();
  }

  _clearChannelUnread(channelId) {
    if (this.unreadChannels.delete(channelId)) {
      this._syncUnreadDots();
    }
  }

  _syncUnreadDots() {
    for (const [id, btn] of this.tabButtons.entries()) {
      const dot = btn.querySelector('.hub-tab-unread');
      if (dot) {
        dot.hidden = !this.unreadChannels.has(id);
      }
    }
  }

  setSystemHealth(health) {
    this.latestHealth = health || null;
    if (this.activeChannel === 'briefing') {
      this.renderAnalyticsAndHealth();
    }
  }

  _autoResizeInput() {
    if (!this.inputEl) return;
    this.inputEl.style.height = 'auto';
    const nextH = Math.min(180, Math.max(66, this.inputEl.scrollHeight));
    this.inputEl.style.height = `${nextH}px`;
  }

  setSize(size, persist = true) {
    const valid = size === 'wide' || size === 'focus' ? size : 'normal';
    this.hubEl.dataset.size = valid;
    this.appEl.dataset.hubSize = valid;
    this.sizeButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.size === valid);
    });
    if (persist) {
      officeStore.updatePreferences({ hubSize: valid });
    }
  }

  setInteractionMode(mode) {
    const valid = mode === 'collab' || mode === 'research' ? mode : 'auto';
    this.activeMode = valid;
    this.modePills.forEach((pill) => {
      pill.classList.toggle('is-active', pill.dataset.mode === valid);
    });
    this.researchDepthWrapEl.hidden = valid !== 'research';
    this._syncComposerHints();
    this._renderQuickPrompts();
  }

  isOpen() {
    return this.hubEl.classList.contains('is-open');
  }

  getActiveChannel() {
    return this.activeChannel;
  }

  open(channelId = null) {
    if (channelId) {
      this.activeChannel = channelId;
    }
    this.hubEl.classList.add('is-open');
    this.hubEl.setAttribute('aria-hidden', 'false');
    this.appEl.classList.add('sidebar-open');
    this.appEl.dataset.hubSize = this.hubEl.dataset.size || 'normal';
    this.hideBriefingToast();
    this._clearChannelUnread(this.activeChannel);
    this._resetClearConfirm();

    this._syncHeaderAndControls();
    if (this.activeChannel === 'briefing') {
      this.renderBriefingPanel();
    } else {
      this.renderMessages();
      this.inputEl.value = this.draftByChannel.get(this.activeChannel) || '';
      this._autoResizeInput();
    }

    if (this.onSelectChannel) {
      this.onSelectChannel(this.activeChannel);
    }
  }

  close() {
    if (!this.isOpen()) return;
    this.hubEl.classList.remove('is-open');
    this.hubEl.setAttribute('aria-hidden', 'true');
    this.appEl.classList.remove('sidebar-open');
    if (this.onClose) this.onClose();
  }

  switchChannel(channelId) {
    this.activeChannel = channelId;
    this._clearChannelUnread(channelId);
    this._resetClearConfirm();
    this._hideMentionMenu();
    this.clearFormError();
    this._syncHeaderAndControls();

    if (channelId === 'briefing') {
      this.renderBriefingPanel();
    } else {
      this.inputEl.value = this.draftByChannel.get(channelId) || '';
      this._autoResizeInput();
      this.renderMessages();
    }

    if (this.onSelectChannel) {
      this.onSelectChannel(channelId);
    }
  }

  showFormError(msg) {
    this.errorEl.textContent = msg;
    this.errorEl.hidden = false;
  }

  clearFormError() {
    this.errorEl.textContent = '';
    this.errorEl.hidden = true;
  }

  restoreDraftIfEmpty(channelId, prompt) {
    if (!prompt) return;
    const existing = this.draftByChannel.get(channelId) || '';
    if (!existing.trim()) {
      this.draftByChannel.set(channelId, prompt);
      if (this.activeChannel === channelId && !this.inputEl.value.trim()) {
        this.inputEl.value = prompt;
        this._autoResizeInput();
      }
    }
  }

  _syncHeaderAndControls() {
    const ch = this.activeChannel;
    for (const [id, btn] of this.tabButtons.entries()) {
      const active = id === ch;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    }

    const isBriefing = ch === 'briefing';
    const isTeam = ch === 'all';
    const staff = this.charactersById.get(ch);

    this.chatViewEl.hidden = isBriefing;
    this.briefingViewEl.hidden = !isBriefing;
    this.contextStripEl.hidden = isBriefing;

    if (isBriefing) {
      this.avatarEl.textContent = '📋';
      this.avatarEl.className = 'hub-avatar is-briefing';
      this.avatarEl.style.background = '';
      this.titleEl.textContent = 'Taklimat Masuk & Status Kerja';
      this.subtitleEl.textContent =
        'Kemas kini terkini Google Drive, Calendar, Tasks & kerja sebelum ini';
      this.hubEl.style.setProperty('--staff-accent', '#38bdf8');
      return;
    }

    if (isTeam) {
      this.avatarEl.textContent = '✦';
      this.avatarEl.className = 'hub-avatar is-team';
      this.avatarEl.style.background = '';
      this.titleEl.textContent = 'Hab Pasukan AI (6 Staf + Boss Besar)';
      this.subtitleEl.textContent =
        'Boss Besar · Aiman · Haziq · Aina · Lina · Mira — Bilik Mesyuarat & Deep Research';
      this.hubEl.style.setProperty('--staff-accent', '#38bdf8');
      this.driveBtnEl.hidden = true;
      if (this.programFocusBtnEl) this.programFocusBtnEl.hidden = true;
      this.teamSelectorBarEl.hidden = this.activeMode === 'research';
      this.syncTeamStatusSummary();
    } else if (staff) {
      this.avatarEl.textContent = staff.config.isBoss
        ? '👑'
        : staff.config.name.charAt(0).toUpperCase();
      this.avatarEl.className = 'hub-avatar';
      this.avatarEl.style.background = staff.config.accentColor;
      this.titleEl.textContent = staff.config.name;
      const activeProg = officeStore.getPreferences().currentProgram || 'SJK 2.0';
      this.subtitleEl.textContent =
        staff.id === 'haziq'
          ? `Pengurus Projek & Laporan (Fokus: ${activeProg}) · ${staff.config.roomShortName}`
          : `${staff.config.role} · ${staff.config.roomShortName}`;
      this.hubEl.style.setProperty('--staff-accent', staff.config.accentColor);
      this.teamSelectorBarEl.hidden = true;

      if (this.programFocusBtnEl) {
        this.programFocusBtnEl.hidden = staff.id !== 'haziq';
        if (staff.id === 'haziq') {
          this.programFocusBtnEl.textContent = `🎯 Fokus: ${activeProg} ✎`;
        }
      }

      if (isSafeHttpUrl(staff.config.driveUrl)) {
        this.driveBtnEl.href = staff.config.driveUrl;
        this.driveBtnEl.textContent = `↗ Drive: ${staff.config.driveFolderName}`;
        this.driveBtnEl.hidden = false;
      } else {
        this.driveBtnEl.hidden = true;
      }
      this.syncCharacterStatus(staff);
    }

    this._syncModelTierUI();
    this._syncComposerHints();
    this._renderQuickPrompts();
  }

  _syncComposerHints() {
    const isTeam = this.activeChannel === 'all';
    const staff = this.charactersById.get(this.activeChannel);

    if (this.activeMode === 'research') {
      this.teamSelectorBarEl.hidden = true;
      this.inputEl.placeholder =
        'Masukkan topik kajian mendalam (atau semak fail Drive)... Pasukan 6 AI akan bersidang di Bilik Mesyuarat (4–8 pusingan)!';
      this.sendLabelEl.textContent = 'Mula Kajian';
      this.composerHintEl.textContent =
        'Mod Deep Research: Boss Besar + 5 pakar bersidang di Bilik Mesyuarat · Auto-baca Drive jika topik sebut fail/folder';
      return;
    }

    if (this.activeMode === 'collab') {
      this.teamSelectorBarEl.hidden = !isTeam;
      this.inputEl.placeholder =
        'Berikan tugasan pasukan... Boss Besar akan memanggil mesyuarat di Bilik Mesyuarat 3D & mengagihkan tugas!';
      this.sendLabelEl.textContent = 'Mula Mesyuarat';
      this.composerHintEl.textContent =
        'Mod Kolaborasi: Boss Besar mempengerusikan mesyuarat di Bilik Mesyuarat 3D, mengagih tugas & merumus keputusan';
      return;
    }

    this.teamSelectorBarEl.hidden = !isTeam;
    this.sendLabelEl.textContent = 'Hantar';
    if (isTeam) {
      this.inputEl.placeholder =
        'Taip arahan kepada pasukan AI... (Guna @Boss @Aiman @Haziq @Aina @Lina @Mira — mesyuarat tercetus automatik bila perlu)';
      this.composerHintEl.textContent =
        'Enter untuk hantar · Shift+Enter baris baharu · Auto-esan bila perlu kolaborasi pasukan';
    } else if (staff) {
      this.inputEl.placeholder =
        staff.config.taskPlaceholder ||
        `Taip arahan terus kepada ${staff.config.name}...`;
      this.composerHintEl.textContent =
        `Sembang terus bersama ${staff.config.name} · Boleh aktifkan Kolaborasi atau Deep Research bila-bila masa`;
    }
  }

  _renderQuickPrompts() {
    this.quickPromptsEl.innerHTML = '';
    const isTeam = this.activeChannel === 'all';
    const staff = this.charactersById.get(this.activeChannel);

    let prompts = [];
    if (this.activeMode === 'research') {
      prompts = TEAM_QUICK_PROMPTS.research;
    } else if (this.activeMode === 'collab') {
      prompts = TEAM_QUICK_PROMPTS.collab;
    } else if (isTeam) {
      prompts = TEAM_QUICK_PROMPTS.auto;
    } else if (staff) {
      prompts = staff.config.quickPrompts || [];
    }

    prompts.forEach((sample) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'quick-prompt-chip';
      chip.textContent = sample;
      chip.addEventListener('click', () => {
        this.inputEl.value = sample;
        this.draftByChannel.set(this.activeChannel, sample);
        this._autoResizeInput();
        this.clearFormError();
        this.inputEl.focus();
      });
      this.quickPromptsEl.appendChild(chip);
    });
  }

  syncTeamStatusSummary() {
    if (this.activeChannel !== 'all') return;
    const total = this.characters.length;
    const workingCount = this.characters.filter(
      (c) => c.activity === 'work' || c.activity === 'collaborate'
    ).length;
    const huddleCount = this.characters.filter(
      (c) => c.activity === 'collaborate'
    ).length;
    if (huddleCount > 0) {
      this.statusPillEl.dataset.mode = 'collab';
      this.statusTextEl.textContent = `${huddleCount} Staf di Bilik Mesyuarat`;
    } else if (workingCount > 0) {
      this.statusPillEl.dataset.mode = 'work';
      this.statusTextEl.textContent = `${workingCount}/${total} Staf Bekerja`;
    } else {
      this.statusPillEl.dataset.mode = 'team';
      this.statusTextEl.textContent = `${total} Staf Sedia Menerima Arahan`;
    }
  }

  syncCharacterStatus(character) {
    if (!character) return;
    if (this.activeChannel === 'all') {
      this.syncTeamStatusSummary();
      return;
    }
    if (this.activeChannel !== character.id) return;

    if (character.activity === 'collaborate') {
      this.statusPillEl.dataset.mode = 'collab';
      this.statusTextEl.textContent = 'Kolaborasi';
    } else if (character.targetMode === 'work') {
      this.statusPillEl.dataset.mode = 'work';
      this.statusTextEl.textContent = 'Kerja';
    } else {
      this.statusPillEl.dataset.mode = 'rest';
      this.statusTextEl.textContent = 'Rehat';
    }
  }

  // =========================================================
  // Suapan Mesej Perbualan & Kad Hasil Kolaborasi/Research
  // =========================================================
  renderMessages() {
    if (this.activeChannel === 'briefing') return;
    const messages = officeStore.getMessages(this.activeChannel);
    this.messageListEl.innerHTML = '';

    if (messages.length === 0) {
      const isTeam = this.activeChannel === 'all';
      const staff = this.charactersById.get(this.activeChannel);
      const empty = document.createElement('div');
      empty.className = 'hub-empty-state';
      empty.innerHTML = isTeam
        ? `
          <div class="empty-icon">👑</div>
          <h3>Hab Komando 6 Staf AI Sedia</h3>
          <p>Taip satu arahan untuk berinteraksi terus dengan <strong>Boss Besar + 5 Pakar AI</strong>. Mereka akan <strong>bersidang di Bilik Mesyuarat 3D</strong> secara automatik jika tugasan memerlukan agihan kerja atau <strong>🔬 Deep Research</strong>.</p>
          <div class="empty-roster-pills">
            ${this.characters
              .map(
                (c) =>
                  `<span class="empty-staff-pill"><span class="chip-dot" style="background:${c.config.accentColor}"></span><strong>${c.config.name}</strong> · ${c.config.role}</span>`
              )
              .join('')}
          </div>
        `
        : `
          <div class="empty-icon" style="background:${staff?.config.accentColor || '#38bdf8'}">${staff?.config.name.charAt(0) || 'A'}</div>
          <h3>Sembang Terus bersama ${staff?.config.name || 'Staf'}</h3>
          <p>${staff?.config.role || ''} · Folder Drive: <strong>${staff?.config.driveFolderName || ''}</strong>. Pilih cadangan pantas di bawah atau taip arahan anda.</p>
        `;
      this.messageListEl.appendChild(empty);
      return;
    }

    messages.forEach((msg, idx) => {
      const prevUserPrompt = this._findPrecedingUserPrompt(messages, idx);
      this.messageListEl.appendChild(this._buildMessageElement(msg, prevUserPrompt));
    });
    this._scrollChatToBottom();
  }

  _findPrecedingUserPrompt(messages, idx) {
    for (let i = idx - 1; i >= 0; i -= 1) {
      if (messages[i]?.senderType === 'user' && messages[i]?.text) {
        return {
          prompt: messages[i].text,
          mode: messages[i].mode || 'auto',
        };
      }
    }
    return null;
  }

  _scrollChatToBottom() {
    requestAnimationFrame(() => {
      this.messageListEl.scrollTop = this.messageListEl.scrollHeight;
    });
  }

  _buildMessageElement(msg, prevUserPrompt = null) {
    if (msg.senderType === 'user') {
      const row = document.createElement('div');
      row.className = 'chat-row is-user';

      const bubble = document.createElement('div');
      bubble.className = 'chat-bubble-user';

      if (msg.modeBadge) {
        const tag = document.createElement('span');
        tag.className = `user-mode-tag mode-${msg.mode || 'auto'}`;
        tag.textContent = msg.modeBadge;
        bubble.appendChild(tag);
      }

      const textEl = document.createElement('div');
      textEl.className = 'user-text';
      textEl.textContent = msg.text;
      bubble.appendChild(textEl);

      const timeEl = document.createElement('div');
      timeEl.className = 'chat-time-user';
      timeEl.textContent = formatShortTime(msg.createdAt);
      bubble.appendChild(timeEl);

      row.appendChild(bubble);
      return row;
    }

    // Mesej AI (Tunggal / Kolaborasi / Deep Research / Ralat)
    const row = document.createElement('article');
    const classes = ['chat-card-ai'];
    if (msg.isError) classes.push('is-error');
    if (msg.cancelled) classes.push('is-cancelled');
    if (msg.kind === 'collab') classes.push('is-collab');
    if (msg.kind === 'research') classes.push('is-research');
    row.className = classes.join(' ');

    // Header kad AI
    const header = document.createElement('div');
    header.className = 'ai-card-header';

    const left = document.createElement('div');
    left.className = 'ai-card-identity';

    const avatar = document.createElement('span');
    avatar.className = 'ai-card-avatar';
    if (msg.kind === 'research') {
      avatar.textContent = '🔬';
      avatar.style.background = 'linear-gradient(135deg, #a855f7, #10b981)';
    } else if (msg.kind === 'collab') {
      avatar.textContent = '🤝';
      avatar.style.background = 'linear-gradient(135deg, #38bdf8, #6366f1)';
    } else {
      avatar.textContent = (msg.staffName || 'A').charAt(0).toUpperCase();
      avatar.style.background = msg.staffColor || '#38bdf8';
    }

    const nameBlock = document.createElement('div');
    nameBlock.className = 'ai-card-name-block';

    const titleLine = document.createElement('div');
    titleLine.className = 'ai-card-title-line';
    const nameSpan = document.createElement('strong');
    nameSpan.textContent =
      msg.kind === 'research'
        ? `Laporan Deep Research (${msg.completedRounds || 0} Pusingan)`
        : msg.kind === 'collab'
          ? `Hasil Kolaborasi Pasukan · Ketua: ${msg.staffName || 'AI'}`
          : msg.staffName || 'Staf AI';
    titleLine.appendChild(nameSpan);

    if (msg.modelUsed && !msg.isError && !msg.cancelled) {
      const mBadge = document.createElement('span');
      mBadge.className = 'reply-model-badge';
      if (msg.modelTierUsed) mBadge.dataset.tier = msg.modelTierUsed;
      if (msg.fallbackUsed) mBadge.classList.add('is-fallback');
      mBadge.textContent = msg.modelUsed;
      titleLine.appendChild(mBadge);
    }

    nameBlock.appendChild(titleLine);

    if (Array.isArray(msg.participants) && msg.participants.length > 0) {
      const pRow = document.createElement('div');
      pRow.className = 'ai-participants-row';
      msg.participants.forEach((p) => {
        const chip = document.createElement('span');
        chip.className = 'mini-participant-chip';
        chip.innerHTML = `<span class="chip-dot" style="background:${p.accentColor || '#38bdf8'}"></span>${escapeHtml(p.name || '')}`;
        pRow.appendChild(chip);
      });
      nameBlock.appendChild(pRow);
    } else if (msg.staffRole) {
      const roleSpan = document.createElement('span');
      roleSpan.className = 'ai-card-role';
      roleSpan.textContent = msg.staffRole;
      nameBlock.appendChild(roleSpan);
    }

    left.append(avatar, nameBlock);

    const timeSpan = document.createElement('span');
    timeSpan.className = 'reply-time';
    timeSpan.textContent = formatShortTime(msg.createdAt);

    header.append(left, timeSpan);
    row.appendChild(header);

    if (msg.fallbackUsed && !msg.isError && !msg.cancelled) {
      const fb = document.createElement('div');
      fb.className = 'reply-fallback-notice';
      fb.textContent = `↻ Mod sandaran automatik aktif — beralih ke ${msg.modelUsed}.`;
      row.appendChild(fb);
    }

    // Accordion Transkrip Pertukaran Maklumat Pasukan (Kolaborasi / Deep Research)
    if (Array.isArray(msg.exchanges) && msg.exchanges.length > 0) {
      const details = document.createElement('details');
      details.className = 'exchange-transcript-accordion';

      const summary = document.createElement('summary');
      summary.textContent =
        msg.kind === 'research'
          ? `🔬 Lihat Log Pertukaran Penyelidikan (${msg.exchanges.length} pusingan bertukar maklumat)`
          : `💬 Lihat Perbincangan Sebenar Pasukan (${msg.exchanges.length} pertukaran)`;
      details.appendChild(summary);

      const list = document.createElement('div');
      list.className = 'exchange-transcript-list';
      msg.exchanges.forEach((ex) => {
        const item = document.createElement('div');
        item.className = 'exchange-transcript-item';
        item.innerHTML = `
          <div class="exchange-item-head">
            <span class="exchange-speaker">
              <span class="chip-dot" style="background:${ex.fromColor || '#38bdf8'}"></span>
              <strong>${escapeHtml(ex.fromName || '')}</strong>
              <span class="exchange-arrow">→ ${escapeHtml(ex.toName || '')}</span>
            </span>
            <span class="exchange-stage-tag">${escapeHtml(ex.stageLabel || '')}</span>
          </div>
          <div class="exchange-item-body reply-message">${renderMarkdownToHtml(ex.text || '')}</div>
        `;
        list.appendChild(item);
      });
      details.appendChild(list);
      row.appendChild(details);
    }

    if (Array.isArray(msg.actionsExecuted) && msg.actionsExecuted.length > 0) {
      row.appendChild(buildWorkspaceActionsElement(msg.actionsExecuted));
    }

    if (msg.devWorkspaceNotice) {
      const devNotice = document.createElement('div');
      devNotice.className = 'reply-dev-notice';
      devNotice.textContent = `ℹ ${msg.devWorkspaceNotice}`;
      row.appendChild(devNotice);
    }

    const bodyEl = document.createElement('div');
    bodyEl.className = 'reply-message';
    if (msg.isError || msg.cancelled) {
      bodyEl.classList.add('is-plain');
      bodyEl.textContent = msg.text;
    } else {
      bodyEl.innerHTML = renderMarkdownToHtml(msg.text || '');
    }
    row.appendChild(bodyEl);

    if (Array.isArray(msg.groundingSources) && msg.groundingSources.length > 0) {
      row.appendChild(buildSourcesElement(msg.groundingSources));
    }

    if (msg.isError && prevUserPrompt && this.onRetryPrompt) {
      const actions = document.createElement('div');
      actions.className = 'reply-actions';
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'copy-reply-btn retry-reply-btn';
      retryBtn.textContent = '↻ Cuba Semula (Pantas)';
      retryBtn.addEventListener('click', () => {
        this.onRetryPrompt({
          channelId: this.activeChannel,
          prompt: prevUserPrompt.prompt,
          mode: prevUserPrompt.mode,
          preferLite: true,
        });
      });
      actions.appendChild(retryBtn);
      row.appendChild(actions);
    }

    if (!msg.isError && !msg.cancelled && msg.text) {
      const actions = document.createElement('div');
      actions.className = 'reply-actions';

      if (
        (msg.kind === 'research' || msg.kind === 'collab') &&
        this.onSaveToDrive
      ) {
        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'copy-reply-btn save-drive-btn';
        saveBtn.textContent = '📂 Simpan ke Drive';
        saveBtn.addEventListener('click', () => {
          this.onSaveToDrive(msg);
        });
        actions.appendChild(saveBtn);
      }

      const downloadBtn = document.createElement('button');
      downloadBtn.type = 'button';
      downloadBtn.className = 'copy-reply-btn download-md-btn';
      downloadBtn.textContent = '⬇ .md';
      downloadBtn.title = 'Muat turun laporan penuh dalam format Markdown (.md)';
      downloadBtn.addEventListener('click', () => {
        const header = [
          `# ${msg.kind === 'research' ? 'Laporan Deep Research AI-OFFICE' : msg.kind === 'collab' ? 'Pelan Kolaborasi AI-OFFICE' : `Jawapan ${msg.staffName || 'AI-OFFICE'}`}`,
          `> Dijana pada: ${formatDateTimeMy(msg.createdAt)}${msg.modelUsed ? ` · Model: ${msg.modelUsed}` : ''}`,
          '',
          msg.text,
        ].join('\n');
        const fname = `${slugifyFilename(prevUserPrompt?.prompt || msg.staffName)}.md`;
        downloadTextFile(fname, header);
      });
      actions.appendChild(downloadBtn);

      if (prevUserPrompt && this.onRetryPrompt) {
        const regenBtn = document.createElement('button');
        regenBtn.type = 'button';
        regenBtn.className = 'copy-reply-btn';
        regenBtn.textContent = '↻ Jana Semula';
        regenBtn.addEventListener('click', () => {
          this.onRetryPrompt({
            channelId: this.activeChannel,
            prompt: prevUserPrompt.prompt,
            mode: prevUserPrompt.mode,
            preferLite: false,
          });
        });
        actions.appendChild(regenBtn);
      }

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'copy-reply-btn';
      copyBtn.textContent = 'Salin Jawapan';
      let timer = null;
      copyBtn.addEventListener('click', async () => {
        try {
          await copyTextToClipboard(markdownToCleanText(msg.text));
          copyBtn.textContent = 'Disalin!';
          copyBtn.classList.add('is-copied');
        } catch {
          copyBtn.textContent = 'Gagal Salin';
          copyBtn.classList.add('is-copy-failed');
        }
        if (timer) window.clearTimeout(timer);
        timer = window.setTimeout(() => {
          copyBtn.textContent = 'Salin Jawapan';
          copyBtn.classList.remove('is-copied', 'is-copy-failed');
        }, 2000);
      });
      actions.appendChild(copyBtn);
      row.appendChild(actions);
    }

    return row;
  }

  // =========================================================
  // Teater Kemajuan Langsung (Kolaborasi / Deep Research / Tugas)
  // =========================================================
  showLiveTheater({
    title,
    mode = 'single',
    participants = [],
    stepLabel = 'Memproses...',
    statusText = '',
  }) {
    this.isBusy = true;
    this.sendBtn.disabled = true;
    this.theaterEl.hidden = false;
    this.theaterEl.dataset.mode = mode;
    this.theaterTitleEl.textContent = title || 'Memproses arahan...';
    this.theaterTimerEl.textContent = '0s';
    this.theaterStepPillEl.textContent = stepLabel;
    this.theaterStatusTextEl.textContent = statusText;
    this.theaterExchangeFeedEl.innerHTML = '';
    if (this.theaterDelegationBoardEl) {
      this.theaterDelegationBoardEl.innerHTML = '';
      this.theaterDelegationBoardEl.hidden = true;
    }

    this.theaterProgressBarEl.classList.add('is-indeterminate');
    this.theaterProgressBarEl.style.width = '38%';

    this.finishEarlyBtn.hidden = mode !== 'research';
    this.finishEarlyBtn.disabled = false;
    this.finishEarlyBtn.textContent = '✓ Henti & Rumus Sekarang';

    this.updateTheaterParticipants(participants, null);
    this._scrollChatToBottom();
  }

  updateTheaterParticipants(participantIds = [], activeSpeakerId = null) {
    this.theaterParticipantsEl.innerHTML = '';
    participantIds.forEach((id) => {
      const ch = this.charactersById.get(id);
      if (!ch) return;
      const badge = document.createElement('span');
      badge.className = `theater-staff-badge ${activeSpeakerId === id ? 'is-speaking' : ''}`;
      badge.dataset.staffId = id;
      badge.innerHTML = `
        <span class="chip-dot" style="background:${ch.config.accentColor}"></span>
        <span>${escapeHtml(ch.config.name)}</span>
      `;
      this.theaterParticipantsEl.appendChild(badge);
    });
  }

  updateTheaterProgress({
    title,
    stepLabel,
    statusText,
    percent = null,
    activeSpeakerId = null,
    participantIds = null,
  }) {
    if (title) this.theaterTitleEl.textContent = title;
    if (stepLabel) this.theaterStepPillEl.textContent = stepLabel;
    if (statusText) this.theaterStatusTextEl.textContent = statusText;
    if (typeof percent === 'number') {
      this.theaterProgressBarEl.classList.remove('is-indeterminate');
      this.theaterProgressBarEl.style.width = `${Math.max(6, Math.min(100, percent))}%`;
    }
    if (Array.isArray(participantIds)) {
      this.updateTheaterParticipants(participantIds, activeSpeakerId);
    } else if (activeSpeakerId !== undefined) {
      // Kemas kini highlight penutur semasa berdasarkan dataset.staffId (tepat & kalis whitespace)
      Array.from(this.theaterParticipantsEl.children).forEach((el) => {
        el.classList.toggle('is-speaking', Boolean(activeSpeakerId && el.dataset.staffId === activeSpeakerId));
      });
    }
  }

  updateTheaterTimer(seconds) {
    if (!this.theaterEl.hidden) {
      this.theaterTimerEl.textContent = `${seconds}s`;
    }
  }

  appendTheaterExchange(exchange) {
    const item = document.createElement('div');
    item.className = 'theater-exchange-item';
    item.innerHTML = `
      <div class="theater-ex-head">
        <span class="chip-dot" style="background:${exchange.fromColor || '#38bdf8'}"></span>
        <strong>${escapeHtml(exchange.fromName || '')}</strong>
        <span class="exchange-arrow">→ ${escapeHtml(exchange.toName || '')}</span>
        <span class="theater-ex-stage">${escapeHtml(exchange.stageLabel || '')}</span>
      </div>
      <p class="theater-ex-snippet">${escapeHtml(exchange.bubbleSnippet || '')}</p>
    `;
    this.theaterExchangeFeedEl.appendChild(item);
    this.theaterExchangeFeedEl.scrollTop = this.theaterExchangeFeedEl.scrollHeight;
  }

  setDelegationBoard(delegations = []) {
    if (!this.theaterDelegationBoardEl) return;
    if (!Array.isArray(delegations) || delegations.length === 0) {
      this.theaterDelegationBoardEl.hidden = true;
      this.theaterDelegationBoardEl.innerHTML = '';
      return;
    }
    this.theaterDelegationBoardEl.hidden = false;
    this.theaterDelegationBoardEl.innerHTML = `
      <div class="delegation-board-head">👑 Papan Agihan Tugas Boss Besar</div>
      <div class="delegation-board-list">
        ${delegations
          .map(
            (d) => `
          <div class="delegation-row" data-staff-id="${escapeHtml(d.staffId)}" data-status="pending">
            <span class="chip-dot" style="background:${d.accentColor || '#38bdf8'}"></span>
            <strong class="delegation-name">${escapeHtml(d.name)}</strong>
            <span class="delegation-task">${escapeHtml(d.task)}</span>
            <span class="delegation-status-pill">Menunggu</span>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  updateDelegationStatus(staffId, status = 'active') {
    if (!this.theaterDelegationBoardEl || this.theaterDelegationBoardEl.hidden) return;
    const row = this.theaterDelegationBoardEl.querySelector(
      `.delegation-row[data-staff-id="${CSS.escape(staffId)}"]`
    );
    if (!row) return;
    row.dataset.status = status;
    const pill = row.querySelector('.delegation-status-pill');
    if (pill) {
      pill.textContent =
        status === 'done' ? '✓ Siap' : status === 'active' ? '⚡ Bekerja' : 'Menunggu';
    }
  }

  hideLiveTheater() {
    this.isBusy = false;
    this.sendBtn.disabled = false;
    this.theaterEl.hidden = true;
    this.theaterExchangeFeedEl.innerHTML = '';
    if (this.theaterDelegationBoardEl) {
      this.theaterDelegationBoardEl.hidden = true;
      this.theaterDelegationBoardEl.innerHTML = '';
    }
  }

  // =========================================================
  // Taklimat Log Masuk (Toast + Panel Penuh)
  // =========================================================
  setBriefingLoading() {
    this.briefingSyncBadgeEl.textContent = 'Menyemak...';
    this.briefingSyncBadgeEl.dataset.state = 'loading';
    this.briefingNarrativeBodyEl.innerHTML =
      '<span class="muted-inline">Pasukan AI sedang menyemak Google Calendar, Tasks, Google Drive 5 bilik &amp; kerja terdahulu anda...</span>';
  }

  setBriefingData(briefingData, narrative = '') {
    this.latestBriefing = briefingData;
    if (narrative) {
      this.latestBriefingNarrative = narrative;
    }

    const calCount = briefingData?.calendar?.events?.length || 0;
    const tasksCount = briefingData?.tasks?.items?.length || 0;
    const prevLogs = officeStore.getTaskLogs(20);
    const followupCount = prevLogs.filter((t) => t.status === 'followup').length;
    const totalAlerts = calCount + tasksCount + followupCount;

    if (this.briefingPillBadgeEl) {
      this.briefingPillBadgeEl.textContent = String(totalAlerts || prevLogs.length);
      this.briefingPillBadgeEl.hidden = totalAlerts === 0 && prevLogs.length === 0;
    }
    const tabBadge = this.tabButtons
      .get('briefing')
      ?.querySelector('.hub-tab-badge');
    if (tabBadge) {
      tabBadge.textContent = String(totalAlerts || prevLogs.length);
      tabBadge.hidden = totalAlerts === 0 && prevLogs.length === 0;
    }

    if (this.activeChannel === 'briefing') {
      this.renderBriefingPanel();
    }
  }

  setBriefingNarrative(narrative) {
    this.latestBriefingNarrative = narrative || '';
    if (this.activeChannel === 'briefing') {
      this.briefingNarrativeBodyEl.innerHTML = renderMarkdownToHtml(
        this.latestBriefingNarrative
      );
    }
    if (!this.toastEl.hidden && this.latestBriefingNarrative) {
      const clean = markdownToCleanText(this.latestBriefingNarrative);
      this.toastPreviewEl.textContent =
        clean.length > 185 ? `${clean.slice(0, 182)}…` : clean;
    }
  }

  showLoginBriefingToast({ meta, briefingData, narrative }) {
    if (!this.toastEl) return;
    const hour = new Date().getHours();
    const greeting =
      hour < 12
        ? 'Selamat Pagi'
        : hour < 15
          ? 'Selamat Tengah Hari'
          : hour < 19
            ? 'Selamat Petang'
            : 'Selamat Malam';
    this.toastTitleEl.textContent = `${greeting}! Taklimat Terkini AI-OFFICE`;
    this.toastSubEl.textContent = meta?.previousLoginAt
      ? `Log masuk terakhir: ${formatDateTimeMy(meta.previousLoginAt)}`
      : `Sesi #${meta?.loginCount || 1} · Pasukan AI sedia membantu`;

    const calCount = briefingData?.calendar?.events?.length || 0;
    const tasksCount = briefingData?.tasks?.items?.length || 0;
    const prevCount = officeStore.getTaskLogs(20).length;
    const driveSyncedCount = Object.values(briefingData?.driveRooms || {}).filter(
      (r) => r?.ok
    ).length;

    this.toastMetricsEl.innerHTML = `
      <span class="toast-metric">📅 <strong>${calCount}</strong> Jadual</span>
      <span class="toast-metric">✅ <strong>${tasksCount}</strong> Tasks</span>
      <span class="toast-metric">📂 <strong>${driveSyncedCount}/5</strong> Drive</span>
      <span class="toast-metric">🕒 <strong>${prevCount}</strong> Kerja Lalu</span>
    `;

    if (narrative) {
      const clean = markdownToCleanText(narrative);
      this.toastPreviewEl.textContent =
        clean.length > 185 ? `${clean.slice(0, 182)}…` : clean;
    } else if (!briefingData?.workspaceEnabled) {
      this.toastPreviewEl.textContent =
        prevCount > 0
          ? `Anda mempunyai ${prevCount} rekod kerja terdahulu yang sedia disambung. Pautan terus ke 5 folder Google Drive tersedia dalam tab Taklimat.`
          : 'Boss Besar + 5 pakar AI sedia menerima arahan, bersidang di Bilik Mesyuarat 3D, atau melakukan Deep Research.';
    } else {
      this.toastPreviewEl.textContent =
        'Data terkini Google Drive, Calendar & Tasks telah diselaraskan.';
    }

    if (!this.isOpen()) {
      this.toastEl.hidden = false;
    }
  }

  hideBriefingToast() {
    if (this.toastEl) this.toastEl.hidden = true;
  }

  renderBriefingPanel() {
    const meta = officeStore.getMeta();
    const data = this.latestBriefing;

    this.briefingHeroTitleEl.textContent = 'Taklimat Masuk Pejabat';
    this.briefingHeroMetaEl.textContent = data?.generatedAt
      ? `Dikemas kini: ${formatDateTimeMy(data.generatedAt)}${meta.previousLoginAt ? ` · Log masuk lalu: ${formatDateTimeMy(meta.previousLoginAt)}` : ''}`
      : 'Menunggu penyelarasan...';

    if (data?.workspaceEnabled) {
      this.briefingSyncBadgeEl.textContent = '● Google Workspace Aktif';
      this.briefingSyncBadgeEl.dataset.state = 'ok';
    } else if (data) {
      this.briefingSyncBadgeEl.textContent = 'ℹ Mod Lokal (Pautan Drive Sedia)';
      this.briefingSyncBadgeEl.dataset.state = 'local';
    }

    if (this.latestBriefingNarrative) {
      this.briefingNarrativeBodyEl.innerHTML = renderMarkdownToHtml(
        this.latestBriefingNarrative
      );
    } else if (data) {
      this.briefingNarrativeBodyEl.innerHTML =
        '<p class="muted-inline">Klik <strong>Muat Semula</strong> untuk menyemak semula taklimat terkini.</p>';
    }

    // 1. Kalendar
    const events = data?.calendar?.events || [];
    this.briefingCalCountEl.textContent = String(events.length);
    this.briefingCalListEl.innerHTML = '';
    if (events.length === 0) {
      this.briefingCalListEl.innerHTML = `<div class="briefing-empty">${
        data?.workspaceEnabled
          ? 'Tiada acara kalendar dalam 7 hari akan datang.'
          : 'Sambungkan Netlify / Workspace Bridge untuk menarik acara Google Calendar secara automatik.'
      }</div>`;
    } else {
      events.forEach((ev) => {
        const item = document.createElement('div');
        item.className = 'briefing-item';
        const title = ev.title || ev.summary || 'Acara Kalendar';
        const startText = formatDateTimeMy(ev.start || ev.startIso || ev.date || '');
        item.innerHTML = `
          <div class="briefing-item-title">${escapeHtml(title)}</div>
          <div class="briefing-item-sub">${escapeHtml(startText)}${ev.location ? ` · ${escapeHtml(ev.location)}` : ''}</div>
        `;
        this.briefingCalListEl.appendChild(item);
      });
    }

    // 2. Google Tasks
    const tasks = data?.tasks?.items || [];
    this.briefingTasksCountEl.textContent = String(tasks.length);
    this.briefingTasksListEl.innerHTML = '';
    if (tasks.length === 0) {
      this.briefingTasksListEl.innerHTML = `<div class="briefing-empty">${
        data?.workspaceEnabled
          ? 'Tiada tugasan Google Tasks tertunggak.'
          : 'Sambungkan Workspace Bridge untuk menyemak senarai Google Tasks terus di sini.'
      }</div>`;
    } else {
      tasks.forEach((tk) => {
        const item = document.createElement('div');
        item.className = 'briefing-item';
        const title = tk.title || tk.name || 'Tugasan';
        const due = tk.due ? `Tarikh akhir: ${formatDateTimeMy(tk.due)}` : 'Tiada tarikh akhir';
        item.innerHTML = `
          <div class="briefing-item-title">${escapeHtml(title)}</div>
          <div class="briefing-item-sub">${escapeHtml(due)}</div>
        `;
        this.briefingTasksListEl.appendChild(item);
      });
    }

    // 3. Google Drive 5 Bilik
    const driveRooms = data?.driveRooms || {};
    const okRooms = Object.values(driveRooms).filter((r) => r?.ok).length;
    this.briefingDriveStatusEl.textContent = data?.workspaceEnabled
      ? `${okRooms}/5 Diselaraskan`
      : '5 Pautan Pantas';
    this.briefingDriveGridEl.innerHTML = '';

    this.characters
      .filter((ch) => !ch.config.isBoss)
      .forEach((ch) => {
      const cfg = ch.config;
      const roomInfo = driveRooms[cfg.roomKey];
      const files = Array.isArray(roomInfo?.files) ? roomInfo.files : [];

      const card = document.createElement('div');
      card.className = 'drive-room-card';

      const head = document.createElement('div');
      head.className = 'drive-room-head';
      head.innerHTML = `
        <span class="drive-room-title">
          <span class="chip-dot" style="background:${cfg.accentColor}"></span>
          <strong>${cfg.name}</strong> · ${cfg.roomShortName}
        </span>
        ${
          isSafeHttpUrl(cfg.driveUrl)
            ? `<a class="drive-room-open" href="${cfg.driveUrl}" target="_blank" rel="noopener noreferrer">↗ Buka</a>`
            : ''
        }
      `;
      card.appendChild(head);

      const folderLabel = document.createElement('div');
      folderLabel.className = 'drive-room-folder';
      folderLabel.textContent = cfg.driveFolderName;
      card.appendChild(folderLabel);

      if (files.length > 0) {
        const ul = document.createElement('ul');
        ul.className = 'drive-file-mini-list';
        files.slice(0, 4).forEach((f) => {
          const li = document.createElement('li');
          const fname = f.name || f.title || 'Fail';
          const furl = f.url || f.webViewLink || f.link || '';
          if (isSafeHttpUrl(furl)) {
            const a = document.createElement('a');
            a.href = furl.trim();
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.textContent = `📄 ${fname}`;
            li.appendChild(a);
          } else {
            li.textContent = `📄 ${fname}`;
          }
          ul.appendChild(li);
        });
        card.appendChild(ul);
      } else {
        const note = document.createElement('div');
        note.className = 'drive-room-note';
        note.textContent = roomInfo?.ok
          ? 'Folder kosong / tiada item ditemui.'
          : 'Klik "Buka" atau minta staf ini menyemak fail.';
        card.appendChild(note);
      }

      const askBtn = document.createElement('button');
      askBtn.type = 'button';
      askBtn.className = 'drive-ask-btn';
      askBtn.textContent = `Semak Drive bersama ${cfg.name}`;
      askBtn.addEventListener('click', () => {
        this.switchChannel(cfg.id);
        this.inputEl.value = `Semak fail terkini dalam folder Google Drive ${cfg.roomShortName} dan laporkan apa yang penting.`;
        this._autoResizeInput();
        this.inputEl.focus();
      });
      card.appendChild(askBtn);

      this.briefingDriveGridEl.appendChild(card);
    });

    // 4. Kerja Sebelum Ini (localStorage)
    const prevLogs = officeStore.getTaskLogs(20);
    this.briefingPrevCountEl.textContent = String(prevLogs.length);
    this.briefingPrevListEl.innerHTML = '';

    if (prevLogs.length === 0) {
      this.briefingPrevListEl.innerHTML =
        '<div class="briefing-empty">Belum ada sejarah kerja direkodkan lagi. Sebaik sahaja anda memberi tugas kepada mana-mana AI, rekod &amp; status susulannya akan muncul di sini setiap kali anda log masuk!</div>';
    } else {
      prevLogs.forEach((task) => {
        const card = document.createElement('div');
        card.className = `prev-work-card ${task.status === 'followup' ? 'is-followup' : ''}`;

        const modeText =
          task.mode === 'research'
            ? '🔬 Deep Research'
            : task.mode === 'collab'
              ? '🤝 Kolaborasi'
              : '💬 Tugas Staf';

        card.innerHTML = `
          <div class="prev-work-head">
            <span class="prev-work-mode">${escapeHtml(modeText)} · ${escapeHtml(task.staffNames?.join(', ') || 'Pasukan AI')}</span>
            <span class="prev-work-time">${escapeHtml(formatDateTimeMy(task.createdAt))}</span>
          </div>
          <div class="prev-work-title">${escapeHtml(task.title || '')}</div>
          <p class="prev-work-summary">${escapeHtml(task.summary || '')}</p>
        `;

        const foot = document.createElement('div');
        foot.className = 'prev-work-actions';

        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'prev-btn danger';
        deleteBtn.textContent = 'Hapus';
        deleteBtn.title = 'Padam rekod kerja ini';
        deleteBtn.addEventListener('click', () => {
          officeStore.removeTaskLog(task.id);
          this.renderBriefingPanel();
          this.setBriefingData(this.latestBriefing);
        });

        const followBtn = document.createElement('button');
        followBtn.type = 'button';
        followBtn.className = `prev-btn ${task.status === 'followup' ? 'is-active' : ''}`;
        followBtn.textContent =
          task.status === 'followup' ? '★ Perlu Susulan' : '☆ Tanda Susulan';
        followBtn.addEventListener('click', () => {
          officeStore.toggleTaskFollowup(task.id);
          this.renderBriefingPanel();
          this.setBriefingData(this.latestBriefing);
        });

        const resumeBtn = document.createElement('button');
        resumeBtn.type = 'button';
        resumeBtn.className = 'prev-btn primary';
        resumeBtn.textContent = '↪ Sambung Kerja Ini';
        resumeBtn.addEventListener('click', () => {
          const targetChannel = task.channelId || 'all';
          this.switchChannel(targetChannel);
          this.inputEl.value = `Sambung kerja sebelum ini mengenai: "${task.prompt}" — berikan kemas kini & langkah seterusnya.`;
          this.draftByChannel.set(targetChannel, this.inputEl.value);
          this._autoResizeInput();
          this.inputEl.focus();
        });

        foot.append(deleteBtn, followBtn, resumeBtn);
        card.appendChild(foot);
        this.briefingPrevListEl.appendChild(card);
      });
    }

    // 5. Analitik Pasukan & Status Kesihatan Sistem AI
    this.renderAnalyticsAndHealth();
  }

  renderAnalyticsAndHealth() {
    if (!this.briefingAnalyticsGridEl || !this.briefingStaffBarsEl) return;
    const stats = officeStore.getAnalytics();

    this.briefingAnalyticsGridEl.innerHTML = `
      <div class="kpi-tile">
        <span class="kpi-value">${stats.totalTasks}</span>
        <span class="kpi-label">Jumlah Tugas</span>
      </div>
      <div class="kpi-tile">
        <span class="kpi-value">${stats.collabCount}</span>
        <span class="kpi-label">Kolaborasi</span>
      </div>
      <div class="kpi-tile">
        <span class="kpi-value">${stats.researchCount}</span>
        <span class="kpi-label">Deep Research</span>
      </div>
      <div class="kpi-tile">
        <span class="kpi-value">${stats.workspaceActions}</span>
        <span class="kpi-label">Tindakan Drive/Cal</span>
      </div>
    `;

    const maxCount = Math.max(
      1,
      ...this.characters.map((ch) => stats.byStaff[ch.id] || 0)
    );
    this.briefingStaffBarsEl.innerHTML = '';
    this.characters.forEach((ch) => {
      const count = stats.byStaff[ch.id] || 0;
      const pct = Math.round((count / maxCount) * 100);
      const row = document.createElement('div');
      row.className = 'staff-bar-row';
      row.innerHTML = `
        <span class="staff-bar-name">
          <span class="chip-dot" style="background:${ch.config.accentColor}"></span>
          ${escapeHtml(ch.config.name)}
        </span>
        <div class="staff-bar-track">
          <div class="staff-bar-fill" style="width:${count > 0 ? Math.max(8, pct) : 0}%;background:${ch.config.accentColor}"></div>
        </div>
        <span class="staff-bar-count">${count}</span>
      `;
      this.briefingStaffBarsEl.appendChild(row);
    });

    if (this.briefingSystemHealthEl) {
      const h = this.latestHealth;
      if (!h) {
        this.briefingSystemHealthEl.innerHTML =
          '<span class="health-chip">⏳ Menyemak status enjin AI...</span>';
      } else {
        const coolingCount = Array.isArray(h.coolingModels) ? h.coolingModels.length : 0;
        this.briefingSystemHealthEl.innerHTML = `
          <span class="health-chip ${h.apiKeyConfigured ? 'is-ok' : 'is-warn'}">
            ${h.apiKeyConfigured ? '● Bridge OpenBot Online' : '○ Bridge OpenBot Offline'}
          </span>
          <span class="health-chip ${h.workspaceEnabled ? 'is-ok' : 'is-muted'}">
            ${h.workspaceEnabled ? '● Google Workspace Aktif' : '○ Workspace Offline'}
          </span>
          <span class="health-chip is-info">
            Ejen: ${h.agents || 0} · Webhook: ${h.webhookConfigured ? 'aktif' : 'mod fail'}
          </span>
          ${
            coolingCount > 0
              ? `<span class="health-chip is-warn">↻ ${coolingCount} model dalam cooldown automatik</span>`
              : '<span class="health-chip is-ok">✓ Sandaran Auto Sedia</span>'
          }
        `;
      }
    }
  }
}
