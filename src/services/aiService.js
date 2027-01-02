/**
 * Perkhidmatan AI v2.0 — semua permintaan melalui OpenBot Bridge lokal (/api/bridge/*).
 * Tiada kunci API atau nama model dalam kod klien.
 */
import { bridgeClient, ROOM_TO_AGENT } from './bridgeClient.js';

export class AIServiceError extends Error {
  constructor(message, { code = 'AI_ERROR', status = 0 } = {}) {
    super(message);
    this.name = 'AIServiceError';
    this.code = code;
    this.status = status;
  }
}

export function normalizeModelTier(rawTier) {
  return ['pro', 'flash', 'lite'].includes(rawTier) ? rawTier : 'flash';
}

export function clampTemperature(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1, Math.max(0.1, n)) : 0.5;
}

export function getMalaysiaIsoNow(date = new Date()) {
  const ms = date.getTime() + 8 * 3600 * 1000;
  return `${new Date(ms).toISOString().slice(0, 19)}+08:00`;
}

/** Tiada lagi jana AI di klien; ringkasan taklimat datang daripada bridge. */
export function isApiKeyConfigured() {
  return false;
}

function resolveAgentKey(roomKey, staffName) {
  const rk = String(roomKey || '').trim().toLowerCase();
  if (ROOM_TO_AGENT[rk]) return ROOM_TO_AGENT[rk];
  const sn = String(staffName || '').trim().toLowerCase().split(/\s+/)[0];
  return ['boss', 'aiman', 'haziq', 'aina', 'lina', 'mira'].includes(sn) ? sn : 'boss';
}

/**
 * Hantar mesej kepada ejen melalui bridge. Balasan segera (bridge-context) dipulangkan
 * serta-merta; balasan sebenar ejen OpenBot akan muncul kemudian melalui outbox/SSE.
 */
export async function generateStaffReply({
  prompt,
  roomKey = '',
  staffName = '',
  signal,
}) {
  const text = typeof prompt === 'string' ? prompt.trim() : '';
  if (!text) {
    throw new AIServiceError('Sila taip arahan tugas terlebih dahulu.', { code: 'EMPTY_PROMPT' });
  }
  if (signal?.aborted) {
    throw new AIServiceError('Permintaan AI telah dibatalkan.', { code: 'ABORTED' });
  }
  const targetAgentKey = resolveAgentKey(roomKey, staffName);
  let data;
  try {
    data = await bridgeClient.post(
      'message',
      {
        targetAgentKey,
        text,
        mode: 'chat',
        // Prompt panjang = panggilan dalaman kolaborasi / research: jangan banjiri inbox ejen
        internal: text.length > 1200,
      },
      { signal }
    );
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new AIServiceError('Permintaan AI telah dibatalkan.', { code: 'ABORTED' });
    }
    throw new AIServiceError(
      `Bridge OpenBot tidak dapat dihubungi. Jalankan \`bun run office\` (atau \`bun run bridge\`). ${err?.message || ''}`.trim(),
      { code: 'BRIDGE_OFFLINE', status: err?.status || 0 }
    );
  }
  return {
    text: data.reply?.text || 'Permintaan direkodkan.',
    model: 'OpenBot Bridge',
    modelUsed: 'OpenBot Bridge',
    modelTierUsed: 'flash',
    fallbackUsed: false,
    actionsExecuted: [],
    workspaceEnabled: true,
    devWorkspaceNotice: '',
    requestId: data.requestId,
    chatUrl: data.chatUrl,
  };
}

/** Bentuk taklimat serasi dengan CommandHub, dipetakan daripada briefing.json + kanban.json. */
export async function fetchWorkspaceBriefing() {
  const nowIso = getMalaysiaIsoNow();
  try {
    const state = await bridgeClient.ensureState();
    return bridgeClient.toHubBriefing(state) || { ok: true, workspaceEnabled: false, generatedAt: nowIso, calendar: { ok: false, events: [] }, tasks: { ok: false, items: [] }, driveRooms: {} };
  } catch {
    return {
      ok: true,
      workspaceEnabled: false,
      generatedAt: nowIso,
      calendar: { ok: false, events: [], error: '' },
      tasks: { ok: false, items: [], error: '' },
      driveRooms: {},
      error: 'Bridge tidak dapat dihubungi.',
    };
  }
}

export async function fetchSystemHealth() {
  try {
    const ping = await bridgeClient.get('ping');
    const state = await bridgeClient.ensureState();
    return {
      ok: true,
      mode: 'bridge',
      bridgeOnline: Boolean(ping?.ok),
      bridgeDir: ping?.dir || '',
      webhookConfigured: Boolean(state?.webhookConfigured),
      agents: (state?.agents || []).length,
      apiKeyConfigured: false,
      workspaceEnabled: true,
      models: {},
      coolingModels: [],
    };
  } catch {
    return {
      ok: false,
      mode: 'bridge',
      bridgeOnline: false,
      webhookConfigured: false,
      agents: 0,
      apiKeyConfigured: false,
      workspaceEnabled: false,
      models: {},
      coolingModels: [],
    };
  }
}
