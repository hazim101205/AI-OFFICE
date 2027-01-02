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
    return {
      version: 2,
      meta: {
        ...createDefaultState().meta,
        ...(parsed.meta && typeof parsed.meta === 'object' ? parsed.meta : {}),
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
   * Mengembalikan sejarah perbualan dalam format API Gemini [{ role: 'user'|'model', text }].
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

    return relevant.map((m) => ({
      role: m.senderType === 'user' ? 'user' : 'model',
      text:
        m.senderType === 'ai' && m.staffName
          ? `[${m.staffName}]: ${m.text.slice(0, 2200)}`
          : m.text.slice(0, 2200),
    }));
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
