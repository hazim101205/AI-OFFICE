const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const NETLIFY_GEMINI_ENDPOINT = '/api/gemini';
const FRONTEND_REQUEST_TIMEOUT_MS = 90000;
const DIRECT_PRIMARY_TIMEOUT_MS = 22000;
const DIRECT_FINAL_TIMEOUT_MS = 32000;
const FALLBACK_HTTP_STATUSES = new Set([400, 404, 429, 500, 503, 504]);

const DEFAULT_SAFE_MODEL = 'gemini-3.5-flash-lite';
const EXTRA_FALLBACK_MODELS = [
  { tier: 'flash', model: 'gemini-2.5-flash' },
  { tier: 'lite', model: 'gemini-2.5-flash-lite' },
];
const DEFAULT_TEMPERATURE = 0.5;
const MIN_TEMPERATURE = 0.1;
const MAX_TEMPERATURE = 1.0;

const DIRECT_MODEL_COOLDOWN = new Map();

function markDirectModelCooldown(model, status) {
  if (!model) return;
  const now = Date.now();
  if (status === 404) {
    DIRECT_MODEL_COOLDOWN.set(model, now + 120_000);
  } else if (status === 429) {
    DIRECT_MODEL_COOLDOWN.set(model, now + 25_000);
  } else if (status === 503 || status === 504) {
    DIRECT_MODEL_COOLDOWN.set(model, now + 15_000);
  }
}

function isDirectModelCooling(model) {
  const until = DIRECT_MODEL_COOLDOWN.get(model);
  if (!until) return false;
  if (Date.now() >= until) {
    DIRECT_MODEL_COOLDOWN.delete(model);
    return false;
  }
  return true;
}

function delayAbortable(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new AIServiceError('Permintaan AI telah dibatalkan.', { code: 'ABORTED' }));
      return;
    }
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new AIServiceError('Permintaan AI telah dibatalkan.', { code: 'ABORTED' }));
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

const TIER_DEFAULT_MODELS = {
  pro: 'gemini-helium',
  flash: 'gemini-3.8-flash',
  lite: DEFAULT_SAFE_MODEL,
};

const TIER_FALLBACK_ORDER = {
  pro: ['pro', 'flash', 'lite'],
  flash: ['flash', 'lite'],
  lite: ['lite'],
};

export const DEFAULT_GEMINI_MODEL = TIER_DEFAULT_MODELS.flash;

export const DEV_WORKSPACE_NOTICE =
  'Mod pembangunan lokal (tanpa Netlify Edge Function): Alat Google Workspace (Drive, Calendar & Tasks) aktif di laman Netlify atau apabila dijalankan melalui bunx netlify dev.';

let netlifyEdgeMissingInDev = false;

export function normalizeModelTier(rawTier) {
  if (typeof rawTier === 'string') {
    const clean = rawTier.trim().toLowerCase();
    if (clean === 'pro' || clean === 'smart') return 'pro';
    if (clean === 'flash' || clean === 'fast') return 'flash';
    if (clean === 'lite') return 'lite';
  }
  return 'flash';
}

export function clampTemperature(rawValue) {
  const num =
    typeof rawValue === 'number'
      ? rawValue
      : typeof rawValue === 'string' && rawValue.trim() !== ''
        ? Number(rawValue)
        : NaN;
  if (!Number.isFinite(num)) {
    return DEFAULT_TEMPERATURE;
  }
  const clamped = Math.min(MAX_TEMPERATURE, Math.max(MIN_TEMPERATURE, num));
  return Math.round(clamped * 100) / 100;
}

export function getGeminiModel() {
  const raw = import.meta.env.VITE_GEMINI_MODEL;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : DEFAULT_GEMINI_MODEL;
}

function resolveDirectTierModel(tier, { allowGeneric = false } = {}) {
  const envGeneric =
    allowGeneric && typeof import.meta.env.VITE_GEMINI_MODEL === 'string'
      ? import.meta.env.VITE_GEMINI_MODEL.trim()
      : '';
  if (tier === 'pro') {
    const envPro =
      typeof import.meta.env.VITE_GEMINI_MODEL_PRO === 'string'
        ? import.meta.env.VITE_GEMINI_MODEL_PRO.trim()
        : '';
    return envPro || envGeneric || TIER_DEFAULT_MODELS.pro;
  }
  if (tier === 'flash') {
    const envFlash =
      typeof import.meta.env.VITE_GEMINI_MODEL_FLASH === 'string'
        ? import.meta.env.VITE_GEMINI_MODEL_FLASH.trim()
        : '';
    return envFlash || envGeneric || TIER_DEFAULT_MODELS.flash;
  }
  const envLite =
    typeof import.meta.env.VITE_GEMINI_MODEL_LITE === 'string'
      ? import.meta.env.VITE_GEMINI_MODEL_LITE.trim()
      : '';
  return envLite || envGeneric || TIER_DEFAULT_MODELS.lite;
}

function resolveDirectModelCandidates({ explicitModel, modelTier }) {
  const requestedTier = normalizeModelTier(modelTier);
  const tierChain = TIER_FALLBACK_ORDER[requestedTier] || ['flash', 'lite'];

  const rawEntries = [];
  if (explicitModel) {
    rawEntries.push({ tier: requestedTier, model: explicitModel });
  }
  tierChain.forEach((tier, idx) => {
    rawEntries.push({
      tier,
      model: resolveDirectTierModel(tier, { allowGeneric: idx === 0 }),
    });
    if (idx === 0) {
      rawEntries.push({ tier, model: TIER_DEFAULT_MODELS[tier] });
    }
  });
  rawEntries.push({ tier: 'lite', model: DEFAULT_SAFE_MODEL });
  for (const extra of EXTRA_FALLBACK_MODELS) {
    rawEntries.push(extra);
  }

  const deduped = [];
  const seen = new Set();
  for (const entry of rawEntries) {
    if (entry.model && !seen.has(entry.model)) {
      seen.add(entry.model);
      deduped.push(entry);
    }
  }
  const healthy = deduped.filter((c) => !isDirectModelCooling(c.model));
  const cooling = deduped.filter((c) => isDirectModelCooling(c.model));
  return healthy.length > 0 ? [...healthy, ...cooling] : deduped;
}

/**
 * Mengembalikan tarikh/masa semasa peranti dalam format ISO 8601
 * berzon waktu Malaysia (Asia/Kuala_Lumpur, +08:00).
 */
export function getMalaysiaIsoNow(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kuala_Lumpur',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(date);

    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const hour = map.hour === '24' ? '00' : map.hour;
    return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}:${map.second}+08:00`;
  } catch {
    // Fallback manual +08:00 jika persekitaran tidak menyokong timeZone IANA
    const myDate = new Date(date.getTime() + 8 * 60 * 60 * 1000);
    const pad = (n) => String(n).padStart(2, '0');
    return `${myDate.getUTCFullYear()}-${pad(myDate.getUTCMonth() + 1)}-${pad(
      myDate.getUTCDate()
    )}T${pad(myDate.getUTCHours())}:${pad(myDate.getUTCMinutes())}:${pad(
      myDate.getUTCSeconds()
    )}+08:00`;
  }
}

const PLACEHOLDER_KEYS = new Set([
  'masukkan_kunci_api_gemini_anda',
  'your_gemini_api_key',
  'YOUR_API_KEY',
]);

/**
 * Ralat khusus untuk panggilan Gemini AI supaya UI dapat memaparkan mesej yang kemas.
 */
export class AIServiceError extends Error {
  constructor(message, { code = 'API_ERROR', status = null, cause = null } = {}) {
    super(message);
    this.name = 'AIServiceError';
    this.code = code;
    this.status = status;
    this.cause = cause;
  }
}

/**
 * Mendapatkan kunci API Gemini daripada pemboleh ubah persekitaran Vite (mod DEV sahaja).
 * Dalam mod produksi (PROD), kunci API tidak pernah dibaca atau didedahkan di pelayar web.
 */
export function getGeminiApiKey() {
  if (import.meta.env.DEV) {
    const raw = import.meta.env.VITE_GEMINI_API_KEY;
    return typeof raw === 'string' ? raw.trim() : '';
  }
  return '';
}

/**
 * Menyemak sama ada integrasi API Gemini sedia digunakan.
 * Dalam mod PROD, kunci API diurus di pelayan melalui Netlify Edge Function (/api/gemini).
 */
export function isApiKeyConfigured() {
  if (import.meta.env.PROD) {
    return true;
  }
  const key = getGeminiApiKey();
  return Boolean(key && !PLACEHOLDER_KEYS.has(key));
}

function buildHttpErrorMessage(status, apiMessage, model) {
  const detail = apiMessage ? ` (${apiMessage})` : '';

  if (status === 400) {
    if (apiMessage && /api key/i.test(apiMessage)) {
      return 'Kunci API Gemini tidak sah. Sila semak nilai VITE_GEMINI_API_KEY dalam fail .env anda.';
    }
    return `Permintaan ke Gemini API tidak sah.${detail}`;
  }
  if (status === 401 || status === 403) {
    return 'Akses ditolak oleh Gemini API. Sila pastikan kunci VITE_GEMINI_API_KEY adalah sah dan aktif.';
  }
  if (status === 404) {
    return `Model AI "${model}" tidak ditemui pada Gemini API.${detail}`;
  }
  if (status === 429) {
    return 'Had kadar (quota/rate limit) Gemini API telah dicapai. Sila tunggu sebentar dan cuba lagi.';
  }
  if (status >= 500) {
    return 'Pelayan Gemini AI sedang sibuk atau mengalami gangguan sementara. Sila cuba semula sebentar lagi.';
  }
  return `Panggilan Gemini API gagal (Kod ${status}).${detail}`;
}

function extractReplyText(data) {
  const candidate = data?.candidates?.[0];

  if (!candidate) {
    const blockReason = data?.promptFeedback?.blockReason;
    if (blockReason) {
      throw new AIServiceError(
        `Arahan tidak dapat diproses oleh penapis keselamatan AI (${blockReason}). Cuba ubah ayat arahan anda.`,
        { code: 'BLOCKED_PROMPT' }
      );
    }
    throw new AIServiceError(
      'Gemini API tidak memulangkan sebarang jawapan. Sila cuba semula.',
      { code: 'EMPTY_RESPONSE' }
    );
  }

  const parts = candidate.content?.parts;
  const text = Array.isArray(parts)
    ? parts
        .map((part) => (typeof part?.text === 'string' && !part?.thought ? part.text : ''))
        .join('')
        .trim()
    : '';

  if (!text) {
    if (candidate.finishReason === 'SAFETY' || candidate.finishReason === 'RECITATION') {
      throw new AIServiceError(
        `Jawapan disekat oleh polisi AI (${candidate.finishReason}). Cuba berikan arahan yang lebih spesifik.`,
        { code: 'BLOCKED_RESPONSE' }
      );
    }
    throw new AIServiceError(
      'Jawapan daripada Gemini API adalah kosong. Sila cuba hantar arahan sekali lagi.',
      { code: 'EMPTY_RESPONSE' }
    );
  }

  return text;
}

/**
 * Mod Produksi (Netlify) & `bunx netlify dev`: hantar permintaan ke Netlify Edge Function (/api/gemini)
 * berserta konteks roomKey, staffName, dan nowIso (+08:00) tanpa kunci API di pelayar web.
 */
function extractGroundingSources(data) {
  const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const sources = [];
  const seen = new Set();
  for (const chunk of chunks) {
    const uri =
      typeof chunk?.web?.uri === 'string' && /^https?:\/\//i.test(chunk.web.uri.trim())
        ? chunk.web.uri.trim()
        : '';
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    const title =
      typeof chunk?.web?.title === 'string' && chunk.web.title.trim()
        ? chunk.web.title.trim()
        : uri;
    sources.push({ title, url: uri });
    if (sources.length >= 10) break;
  }
  return sources;
}

function sanitizeHistoryForApi(rawHistory) {
  if (!Array.isArray(rawHistory) || rawHistory.length === 0) return [];
  const out = [];
  for (const m of rawHistory.slice(-10)) {
    const role = m?.role === 'user' || m?.role === 'model' ? m.role : '';
    const text = typeof m?.text === 'string' ? m.text.trim() : '';
    if (!role || !text) continue;
    const clipped = text.slice(0, 3500);
    if (out.length === 0 && role !== 'user') continue;
    const prev = out[out.length - 1];
    if (prev && prev.role === role) {
      prev.text = `${prev.text}\n\n${clipped}`.slice(0, 3500);
      continue;
    }
    out.push({ role, text: clipped });
  }
  while (out.length > 0 && out[out.length - 1].role === 'user') {
    out.pop();
  }
  return out;
}

async function callNetlifyGeminiFunction({
  prompt,
  systemPrompt,
  roomKey,
  staffName,
  nowIso,
  model,
  modelTier,
  temperature,
  conversationHistory,
  enableWebSearch,
  disableWorkspaceTools,
  signal,
}) {
  const normalizedTier = normalizeModelTier(modelTier);
  const safeTemperature = clampTemperature(temperature);
  const requestBody = {
    prompt,
    systemPrompt,
    roomKey,
    staffName,
    nowIso,
    modelTier: normalizedTier,
    temperature: safeTemperature,
  };
  if (model) {
    requestBody.model = model;
  }
  const safeHistory = sanitizeHistoryForApi(conversationHistory);
  if (safeHistory.length > 0) {
    requestBody.conversationHistory = safeHistory;
  }
  if (enableWebSearch) {
    requestBody.enableWebSearch = true;
  }
  if (disableWorkspaceTools) {
    requestBody.disableWorkspaceTools = true;
  }

  const timeoutController = new AbortController();
  let timedOut = false;
  const timeoutTimer = setTimeout(() => {
    timedOut = true;
    timeoutController.abort();
  }, FRONTEND_REQUEST_TIMEOUT_MS);

  const handleExternalAbort = () => timeoutController.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutTimer);
      throw new AIServiceError('Permintaan AI telah dibatalkan.', {
        code: 'ABORTED',
      });
    }
    signal.addEventListener('abort', handleExternalAbort, { once: true });
  }

  let response;
  try {
    response = await fetch(NETLIFY_GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
      signal: timeoutController.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      if (timedOut) {
        throw new AIServiceError(
          'Permintaan ke pelayan AI melebihi had masa menunggu (90 saat). Sila cuba semula.',
          { code: 'TIMEOUT', cause: err }
        );
      }
      throw new AIServiceError('Permintaan AI telah dibatalkan.', {
        code: 'ABORTED',
        cause: err,
      });
    }
    throw new AIServiceError(
      'Gagal menghubungi pelayan AI. Sila semak sambungan internet anda dan cuba lagi.',
      { code: 'NETWORK_ERROR', cause: err }
    );
  } finally {
    clearTimeout(timeoutTimer);
    if (signal) {
      signal.removeEventListener('abort', handleExternalAbort);
    }
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const serverMessage =
      typeof data?.error === 'string' && data.error.trim()
        ? data.error.trim()
        : response.status === 404
          ? 'Endpoint Netlify Edge Function /api/gemini tidak ditemui. Pastikan projek dihoskan di Netlify.'
          : `Permintaan pelayan AI gagal (Kod ${response.status}). Sila cuba semula sebentar lagi.`;

    throw new AIServiceError(serverMessage, {
      code: data?.code || 'HTTP_ERROR',
      status: response.status,
    });
  }

  const text = typeof data?.text === 'string' ? data.text.trim() : '';
  if (!text) {
    throw new AIServiceError(
      'Jawapan daripada pelayan AI adalah kosong. Sila cuba hantar arahan sekali lagi.',
      { code: 'EMPTY_RESPONSE' }
    );
  }

  const resolvedModelUsed =
    (typeof data?.modelUsed === 'string' && data.modelUsed.trim()) ||
    (typeof data?.model === 'string' && data.model.trim()) ||
    model ||
    DEFAULT_SAFE_MODEL;
  const resolvedTierUsed = normalizeModelTier(
    data?.modelTierUsed || data?.modelTier || normalizedTier
  );

  return {
    text,
    model: resolvedModelUsed,
    modelUsed: resolvedModelUsed,
    modelTierUsed: resolvedTierUsed,
    fallbackUsed: Boolean(data?.fallbackUsed),
    actionsExecuted: Array.isArray(data?.actionsExecuted)
      ? data.actionsExecuted
      : [],
    groundingSources: Array.isArray(data?.groundingSources)
      ? data.groundingSources
      : [],
    workspaceEnabled: Boolean(data?.workspaceEnabled),
    devWorkspaceNotice: '',
  };
}

/**
 * Mod Pembangunan Lokal (localhost Vite sahaja): panggilan terus ke Gemini REST API
 * menggunakan VITE_GEMINI_API_KEY daripada fail .env (tanpa alat Google Workspace).
 */
async function callDirectGeminiApi({
  prompt,
  systemPrompt,
  roomKey,
  staffName,
  nowIso,
  model,
  modelTier,
  temperature,
  conversationHistory,
  enableWebSearch,
  signal,
}) {
  if (!isApiKeyConfigured()) {
    throw new AIServiceError(
      'Kunci API Gemini (VITE_GEMINI_API_KEY) belum ditetapkan. Sila tambah kunci API dalam fail .env dan mulakan semula pelayan Vite (atau jalankan melalui bunx netlify dev).',
      { code: 'MISSING_API_KEY' }
    );
  }

  const apiKey = getGeminiApiKey();
  const normalizedTier = normalizeModelTier(modelTier);
  const safeTemperature = clampTemperature(temperature);
  const candidates = resolveDirectModelCandidates({
    explicitModel: model,
    modelTier: normalizedTier,
  });

  const devContext = [
    '[Konteks Mod Pembangunan Lokal]',
    `- Tarikh & masa semasa pengguna: ${nowIso} (Asia/Kuala_Lumpur, +08:00).`,
    staffName ? `- Staf aktif: ${staffName}` : '',
    roomKey ? `- Kunci bilik: ${roomKey}` : '',
    '- Alat Google Workspace (Drive, Calendar & Tasks) tidak tersedia dalam mod Vite terus tanpa Netlify Function. Jangan dakwa anda telah membaca/mencipta fail Drive, acara kalendar, atau tugasan secara langsung; sebaliknya berikan draf atau cadangan yang sedia digunakan.',
  ]
    .filter(Boolean)
    .join('\n');

  const fullSystemPrompt = systemPrompt
    ? `${systemPrompt}\n\n${devContext}`
    : devContext;

  const historyContents = sanitizeHistoryForApi(conversationHistory).map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));

  const basePayload = {
    contents: [
      ...historyContents,
      {
        role: 'user',
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      temperature: safeTemperature,
    },
    systemInstruction: {
      parts: [{ text: fullSystemPrompt }],
    },
  };

  const payload = enableWebSearch
    ? { ...basePayload, tools: [{ google_search: {} }] }
    : basePayload;

  const attemptedModels = [];

  for (let idx = 0; idx < candidates.length; idx += 1) {
    const candidate = candidates[idx];
    const isLast = idx === candidates.length - 1;
    const timeoutMs = isLast ? DIRECT_FINAL_TIMEOUT_MS : DIRECT_PRIMARY_TIMEOUT_MS;
    const targetModel = candidate.model;
    const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(targetModel)}:generateContent`;

    let activePayload = payload;
    let response = null;
    let data = null;

    const executeFetch = async (bodyPayload) => {
      const reqCtrl = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        reqCtrl.abort();
      }, timeoutMs);
      const onExtAbort = () => reqCtrl.abort();
      if (signal) {
        if (signal.aborted) {
          clearTimeout(timer);
          throw new AIServiceError('Permintaan AI telah dibatalkan.', { code: 'ABORTED' });
        }
        signal.addEventListener('abort', onExtAbort, { once: true });
      }

      let resp;
      try {
        resp = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify(bodyPayload),
          signal: reqCtrl.signal,
        });
      } catch (err) {
        if (err?.name === 'AbortError') {
          if (timedOut) {
            return { resp: null, parsed: null, timedOut: true };
          }
          throw new AIServiceError('Permintaan AI telah dibatalkan.', {
            code: 'ABORTED',
            cause: err,
          });
        }
        throw new AIServiceError(
          'Gagal menghubungi pelayan Gemini AI. Sila semak sambungan internet anda dan cuba lagi.',
          { code: 'NETWORK_ERROR', cause: err }
        );
      } finally {
        clearTimeout(timer);
        if (signal) signal.removeEventListener('abort', onExtAbort);
      }

      let parsed = null;
      try {
        parsed = await resp.json();
      } catch {
        parsed = null;
      }
      return { resp, parsed, timedOut: false };
    };

    let timedOut = false;
    ({ resp: response, parsed: data, timedOut } = await executeFetch(activePayload));

    if (timedOut) {
      markDirectModelCooldown(targetModel, 504);
      attemptedModels.push(targetModel);
      if (!isLast) continue;
      throw new AIServiceError(
        `Model AI "${targetModel}" mengambil masa terlalu lama untuk membalas. Sila cuba semula atau pilih mod Pantas (Lite).`,
        { code: 'TIMEOUT', status: 504 }
      );
    }

    if (
      !response.ok &&
      response.status === 400 &&
      enableWebSearch &&
      !/api key/i.test(data?.error?.message || '')
    ) {
      activePayload = basePayload;
      ({ resp: response, parsed: data, timedOut } = await executeFetch(activePayload));
      if (timedOut) {
        markDirectModelCooldown(targetModel, 504);
        attemptedModels.push(targetModel);
        if (!isLast) continue;
        throw new AIServiceError(
          `Model AI "${targetModel}" mengambil masa terlalu lama untuk membalas.`,
          { code: 'TIMEOUT', status: 504 }
        );
      }
    }

    if (isLast && !response.ok && response.status === 429) {
      await delayAbortable(2200, signal);
      ({ resp: response, parsed: data, timedOut } = await executeFetch(activePayload));
      if (timedOut) {
        throw new AIServiceError(
          `Model AI "${targetModel}" mengambil masa terlalu lama selepas cubaan semula.`,
          { code: 'TIMEOUT', status: 504 }
        );
      }
    }

    if (!response.ok) {
      const apiMessage = data?.error?.message || '';
      const isApiKeyErr = response.status === 400 && /api key/i.test(apiMessage);
      if (!isApiKeyErr) {
        markDirectModelCooldown(targetModel, response.status);
      }
      attemptedModels.push(targetModel);
      if (
        !isApiKeyErr &&
        FALLBACK_HTTP_STATUSES.has(response.status) &&
        idx < candidates.length - 1
      ) {
        continue;
      }

      const triedSummary =
        attemptedModels.length > 1
          ? ` (Model dicuba: ${attemptedModels.join(' → ')})`
          : '';
      throw new AIServiceError(
        `${buildHttpErrorMessage(response.status, apiMessage, targetModel)}${triedSummary}`,
        {
          code: 'HTTP_ERROR',
          status: response.status,
        }
      );
    }

    DIRECT_MODEL_COOLDOWN.delete(targetModel);
    const text = extractReplyText(data);
    return {
      text,
      model: targetModel,
      modelUsed: targetModel,
      modelTierUsed: candidate.tier,
      fallbackUsed: idx > 0,
      actionsExecuted: [],
      groundingSources: extractGroundingSources(data),
      workspaceEnabled: false,
      devWorkspaceNotice: DEV_WORKSPACE_NOTICE,
    };
  }

  throw new AIServiceError(
    'Tiada model Gemini yang tersedia untuk memproses arahan ini.',
    { code: 'NO_MODEL_AVAILABLE' }
  );
}

/**
 * Menghantar arahan tugas kepada Gemini AI berserta konteks bilik & masa Malaysia (+08:00).
 * - Mod produksi (import.meta.env.PROD): melalui Netlify Edge Function /api/gemini (menyokong Google Workspace Function Calling).
 * - Mod pembangunan (import.meta.env.DEV): cuba /api/gemini dahulu (untuk bunx netlify dev);
 *   jika tiada (404 pada Vite biasa), jatuh ke panggilan terus VITE_GEMINI_API_KEY bersama nota kecil Workspace.
 *
 * @param {object} options
 * @param {string} options.prompt - Arahan tugas daripada pengguna.
 * @param {string} [options.systemPrompt] - System instruction mengikut peranan staf.
 * @param {string} [options.roomKey] - Kunci folder bilik Apps Script (srm, sjk, personal, studio, media).
 * @param {string} [options.staffName] - Nama staf AI yang bertugas.
 * @param {string} [options.model] - Nama model Gemini pilihan khusus (pilihan).
 * @param {'pro'|'flash'|'lite'} [options.modelTier='flash'] - Tahap model mengikut profil staf atau override pengguna.
 * @param {number} [options.temperature=0.5] - Nilai kreativiti model (0.1 hingga 1.0).
 * @param {AbortSignal} [options.signal] - Isyarat pembatalan fetch jika tugas dibatalkan.
 * @returns {Promise<{ text: string, model: string, modelUsed: string, modelTierUsed: string, fallbackUsed: boolean, actionsExecuted: Array, workspaceEnabled: boolean, devWorkspaceNotice: string }>}
 */
export async function generateStaffReply({
  prompt,
  systemPrompt = '',
  roomKey = '',
  staffName = '',
  model,
  modelTier = 'flash',
  temperature,
  conversationHistory = [],
  enableWebSearch = false,
  disableWorkspaceTools = false,
  signal,
}) {
  const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
  if (!cleanPrompt) {
    throw new AIServiceError('Sila taip arahan tugas terlebih dahulu.', {
      code: 'EMPTY_PROMPT',
    });
  }

  const cleanSystemPrompt =
    typeof systemPrompt === 'string' ? systemPrompt.trim() : '';
  const cleanRoomKey = typeof roomKey === 'string' ? roomKey.trim() : '';
  const cleanStaffName = typeof staffName === 'string' ? staffName.trim() : '';
  const explicitModel = typeof model === 'string' && model.trim() ? model.trim() : '';
  const normalizedTier = normalizeModelTier(modelTier);
  const safeTemperature = clampTemperature(temperature);
  const nowIso = getMalaysiaIsoNow();

  const requestArgs = {
    prompt: cleanPrompt,
    systemPrompt: cleanSystemPrompt,
    roomKey: cleanRoomKey,
    staffName: cleanStaffName,
    nowIso,
    model: explicitModel,
    modelTier: normalizedTier,
    temperature: safeTemperature,
    conversationHistory,
    enableWebSearch: Boolean(enableWebSearch),
    disableWorkspaceTools: Boolean(disableWorkspaceTools),
    signal,
  };

  if (import.meta.env.PROD) {
    return callNetlifyGeminiFunction(requestArgs);
  }

  if (import.meta.env.DEV) {
    if (!netlifyEdgeMissingInDev) {
      try {
        return await callNetlifyGeminiFunction(requestArgs);
      } catch (err) {
        if (err?.code === 'ABORTED') {
          throw err;
        }
        // Pada Vite biasa tanpa `bunx netlify dev`, endpoint /api/gemini memulangkan 404
        if (err?.status === 404) {
          netlifyEdgeMissingInDev = true;
        } else {
          throw err;
        }
      }
    }

    return callDirectGeminiApi(requestArgs);
  }

  return callNetlifyGeminiFunction(requestArgs);
}

/**
 * Mengambil taklimat langsung Google Workspace (Calendar 7 hari, Tasks belum siap, & fail terkini 5 folder Drive)
 * melalui Netlify Edge Function (/api/gemini dengan mode: 'briefing').
 */
export async function fetchWorkspaceBriefing({ signal } = {}) {
  const nowIso = getMalaysiaIsoNow();
  const fallbackResult = {
    ok: true,
    workspaceEnabled: false,
    isLocalDevFallback: Boolean(import.meta.env.DEV),
    generatedAt: nowIso,
    calendar: { ok: false, events: [], error: '' },
    tasks: { ok: false, items: [], error: '' },
    driveRooms: {},
  };

  if (import.meta.env.DEV && netlifyEdgeMissingInDev) {
    return fallbackResult;
  }

  const timeoutController = new AbortController();
  const timer = setTimeout(() => timeoutController.abort(), 22000);
  const handleAbort = () => timeoutController.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      return fallbackResult;
    }
    signal.addEventListener('abort', handleAbort, { once: true });
  }

  try {
    const resp = await fetch(NETLIFY_GEMINI_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'briefing',
        nowIso,
      }),
      signal: timeoutController.signal,
    });

    if (resp.status === 404 && import.meta.env.DEV) {
      netlifyEdgeMissingInDev = true;
      return fallbackResult;
    }

    if (!resp.ok) {
      return {
        ...fallbackResult,
        error: `Pelayan taklimat memulangkan Kod ${resp.status}.`,
      };
    }

    const data = await resp.json();
    return {
      ok: Boolean(data?.ok ?? true),
      workspaceEnabled: Boolean(data?.workspaceEnabled),
      isLocalDevFallback: false,
      generatedAt: data?.generatedAt || nowIso,
      window: data?.window || null,
      calendar: data?.calendar || { ok: false, events: [], error: '' },
      tasks: data?.tasks || { ok: false, items: [], error: '' },
      driveRooms: data?.driveRooms || {},
    };
  } catch {
    return fallbackResult;
  } finally {
    clearTimeout(timer);
    if (signal) {
      signal.removeEventListener('abort', handleAbort);
    }
  }
}

/**
 * Menyemak status kesihatan pelayan AI, tahap model aktif, dan sambungan Workspace Bridge.
 */
export async function fetchSystemHealth() {
  const localFallback = {
    ok: true,
    mode: import.meta.env.DEV ? 'local-direct' : 'edge',
    apiKeyConfigured: isApiKeyConfigured(),
    workspaceEnabled: false,
    models: {
      pro: resolveDirectTierModel('pro', { allowGeneric: true }),
      flash: resolveDirectTierModel('flash'),
      lite: resolveDirectTierModel('lite'),
    },
    coolingModels: [],
  };

  if (import.meta.env.DEV && netlifyEdgeMissingInDev) {
    return localFallback;
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const resp = await fetch(NETLIFY_GEMINI_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'health' }),
      signal: ctrl.signal,
    });
    if (!resp.ok) return localFallback;
    const data = await resp.json();
    return {
      ...localFallback,
      ...data,
      mode: 'edge',
    };
  } catch {
    return localFallback;
  } finally {
    clearTimeout(timer);
  }
}
