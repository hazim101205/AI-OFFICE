/**
 * Penyimpanan tempatan (localStorage) untuk AI-OFFICE Command Hub:
 * - Sejarah perbualan bagi saluran "Semua AI" dan setiap 5 staf
 * - Log kerja terdahulu ("Kerja Sebelum Ini") berserta status susulan
 * - Rekod log masuk & taklimat terkini
 */

const STORAGE_KEY = 'ai_office_hub_state_v2';
const MAX_MESSAGES_PER_CHANNEL = 40;
const MAX_TASK_LOGS = 40;

function safeNowIso() {
  return new Date().toISOString();
}

function createDefaultState() {
  return {
    version: 2,
    meta: {
      loginCount: 0,
      lastLoginAt: null,
      previousLoginAt: null,
      lastBriefingAt: null,
      lastBriefingNarrative: '',
    },
    preferences: {
      lightingTheme: 'auto', // 'auto' | 'day' | 'sunset' | 'night'
      soundEnabled: true,
      hubSize: 'normal', // 'normal' | 'wide' | 'focus'
      researchWebSearch: true,
      currentProgram: 'SJK 2.0',
    },
    channels: {
      all: [],
    },
    taskLogs: [],
  };
}

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createDefaultState();
    const defaults = createDefaultState();
    return {
      version: 2,
      meta: {
        ...defaults.meta,
        ...(parsed.meta && typeof parsed.meta === 'object' ? parsed.meta : {}),
      },
      preferences: {
        ...defaults.preferences,
        ...(parsed.preferences && typeof parsed.preferences === 'object'
          ? parsed.preferences
          : {}),
      },
      channels:
        parsed.channels && typeof parsed.channels === 'object'
          ? parsed.channels
          : { all: [] },
      taskLogs: Array.isArray(parsed.taskLogs) ? parsed.taskLogs : [],
    };
  } catch {
    return createDefaultState();
  }
}

function persistState(state) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Jika kuota localStorage penuh, buang mesej lama dan cuba sekali lagi
    try {
      const trimmed = {
        ...state,
        channels: Object.fromEntries(
          Object.entries(state.channels).map(([k, list]) => [
            k,
            Array.isArray(list) ? list.slice(-15) : [],
          ])
        ),
        taskLogs: Array.isArray(state.taskLogs) ? state.taskLogs.slice(0, 20) : [],
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Abaikan jika pelayar menyekat localStorage
    }
  }
}

class OfficeStore {
  constructor() {
    this.state = loadState();
  }

  recordLogin() {
    const prev = this.state.meta.lastLoginAt;
    this.state.meta.previousLoginAt = prev || null;
    this.state.meta.lastLoginAt = safeNowIso();
    this.state.meta.loginCount = (Number(this.state.meta.loginCount) || 0) + 1;
    persistState(this.state);
    return { ...this.state.meta };
  }

  getMeta() {
    return { ...this.state.meta };
  }

  getPreferences() {
    return { ...this.state.preferences };
  }

  updatePreferences(patch) {
    if (!patch || typeof patch !== 'object') return this.getPreferences();
    this.state.preferences = {
      ...this.state.preferences,
      ...patch,
    };
    persistState(this.state);
    return this.getPreferences();
  }

  saveBriefingNarrative(narrative) {
    this.state.meta.lastBriefingAt = safeNowIso();
    this.state.meta.lastBriefingNarrative =
      typeof narrative === 'string' ? narrative.trim() : '';
    persistState(this.state);
  }

  getMessages(channelId) {
    const list = this.state.channels[channelId];
    return Array.isArray(list) ? list : [];
  }

  addMessage(channelId, message) {
    if (!channelId || !message) return null;
    const entry = {
      id:
        message.id ||
        `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: message.createdAt || safeNowIso(),
      ...message,
    };
    const list = Array.isArray(this.state.channels[channelId])
      ? this.state.channels[channelId]
      : [];
    list.push(entry);
    if (list.length > MAX_MESSAGES_PER_CHANNEL) {
      list.splice(0, list.length - MAX_MESSAGES_PER_CHANNEL);
    }
    this.state.channels[channelId] = list;
    persistState(this.state);
    return entry;
  }

  clearChannel(channelId) {
    this.state.channels[channelId] = [];
    persistState(this.state);
  }

  /**
   * Mengembalikan sejarah perbualan dalam format API Gemini [{ role: 'user'|'model', text }]
   * dengan jaminan berselang-seli user/model dan berakhir pada 'model' sebelum prompt baharu.
   */
  getConversationHistoryForApi(channelId, maxMessages = 8) {
    const list = this.getMessages(channelId);
    const relevant = list
      .filter(
        (m) =>
          !m.isError &&
          !m.cancelled &&
          (m.senderType === 'user' || m.senderType === 'ai') &&
          typeof m.text === 'string' &&
          m.text.trim()
      )
      .slice(-maxMessages);

    const out = [];
    for (const m of relevant) {
      const role = m.senderType === 'user' ? 'user' : 'model';
      const text =
        m.senderType === 'ai' && m.staffName
          ? `[${m.staffName}]: ${m.text.slice(0, 2200)}`
          : m.text.slice(0, 2200);
      if (out.length === 0 && role !== 'user') continue;
      const prev = out[out.length - 1];
      if (prev && prev.role === role) {
        prev.text = `${prev.text}\n\n${text}`.slice(0, 2600);
        continue;
      }
      out.push({ role, text });
    }
    while (out.length > 0 && out[out.length - 1].role === 'user') {
      out.pop();
    }
    return out;
  }

  getTaskLogs(limit = 20) {
    return this.state.taskLogs.slice(0, limit);
  }

  addTaskLog({
    prompt,
    mode = 'single',
    staffIds = [],
    staffNames = [],
    channelId = 'all',
    status = 'done',
    summary = '',
    actionsExecuted = [],
  }) {
    const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
    const cleanSummary = typeof summary === 'string' ? summary.trim() : '';
    const entry = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title:
        cleanPrompt.length > 78
          ? `${cleanPrompt.slice(0, 75)}...`
          : cleanPrompt || 'Tugasan AI',
      prompt: cleanPrompt,
      mode,
      staffIds: Array.isArray(staffIds) ? staffIds : [],
      staffNames: Array.isArray(staffNames) ? staffNames : [],
      channelId,
      status, // 'done' | 'followup' | 'error'
      summary:
        cleanSummary.length > 260
          ? `${cleanSummary.slice(0, 257)}...`
          : cleanSummary,
      actionsCount: Array.isArray(actionsExecuted)
        ? actionsExecuted.filter((a) => a?.ok).length
        : 0,
      createdAt: safeNowIso(),
    };
    this.state.taskLogs.unshift(entry);
    if (this.state.taskLogs.length > MAX_TASK_LOGS) {
      this.state.taskLogs.length = MAX_TASK_LOGS;
    }
    persistState(this.state);
    return entry;
  }

  toggleTaskFollowup(taskId) {
    const item = this.state.taskLogs.find((t) => t.id === taskId);
    if (!item) return null;
    item.status = item.status === 'followup' ? 'done' : 'followup';
    persistState(this.state);
    return item;
  }

  removeTaskLog(taskId) {
    this.state.taskLogs = this.state.taskLogs.filter((t) => t.id !== taskId);
    persistState(this.state);
  }

  getAnalytics() {
    const logs = Array.isArray(this.state.taskLogs) ? this.state.taskLogs : [];
    const byStaff = {};
    let collabCount = 0;
    let researchCount = 0;
    let singleCount = 0;
    let workspaceActions = 0;
    let followupCount = 0;

    for (const log of logs) {
      if (log.mode === 'research') researchCount += 1;
      else if (log.mode === 'collab') collabCount += 1;
      else singleCount += 1;
      if (log.status === 'followup') followupCount += 1;
      workspaceActions += Number(log.actionsCount) || 0;
      if (Array.isArray(log.staffIds)) {
        for (const sid of log.staffIds) {
          byStaff[sid] = (byStaff[sid] || 0) + 1;
        }
      }
    }

    const totalMessages = Object.values(this.state.channels || {}).reduce(
      (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
      0
    );

    return {
      totalTasks: logs.length,
      singleCount,
      collabCount,
      researchCount,
      workspaceActions,
      followupCount,
      totalMessages,
      loginCount: Number(this.state.meta?.loginCount) || 1,
      byStaff,
    };
  }

  exportBackupJson() {
    return JSON.stringify(
      {
        exportedAt: safeNowIso(),
        app: 'AI-OFFICE',
        ...this.state,
      },
      null,
      2
    );
  }

  buildPreviousWorkContext(limit = 6) {
    const logs = this.getTaskLogs(limit);
    if (logs.length === 0) {
      return 'Tiada rekod kerja sebelum ini dalam sesi tempatan.';
    }
    return logs
      .map((item, idx) => {
        const modeLabel =
          item.mode === 'research'
            ? 'Deep Research'
            : item.mode === 'collab'
              ? 'Kolaborasi'
              : 'Tugas Staf';
        const statusLabel =
          item.status === 'followup'
            ? 'PERLU SUSULAN'
            : item.status === 'error'
              ? 'Ralat'
              : 'Selesai';
        const who =
          item.staffNames && item.staffNames.length > 0
            ? item.staffNames.join(', ')
            : 'Pasukan AI';
        const dateStr = new Date(item.createdAt).toLocaleString('ms-MY', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        });
        return `${idx + 1}. [${modeLabel} · ${statusLabel} · ${dateStr}] (${who}): "${item.title}" — ${item.summary || 'Selesai diproses.'}`;
      })
      .join('\n');
  }
}

export const officeStore = new OfficeStore();
