const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const MAX_TOOL_TURNS = 6;
const FALLBACK_HTTP_STATUSES = new Set([400, 404, 429, 500, 503, 504]);

// Had keselamatan pintar mengikut tahap (elak 1 model lambat membazir masa model sandaran)
const GEMINI_PRIMARY_TIMEOUT_MS = 22000;
const GEMINI_FINAL_TIMEOUT_MS = 32000;
const BRIDGE_SAFETY_TIMEOUT_MS = 35000;

const DEFAULT_SAFE_MODEL = 'gemini-3.5-flash-lite';
const EXTRA_FALLBACK_MODELS = [
  { tier: 'flash', model: 'gemini-2.5-flash' },
  { tier: 'lite', model: 'gemini-2.5-flash-lite' },
];
const DEFAULT_TEMPERATURE = 0.5;
const MIN_TEMPERATURE = 0.1;
const MAX_TEMPERATURE = 1.0;

// Cache kesihatan model peringkat modul (kekal merentasi pusingan Deep Research / Kolaborasi)
const PERSISTENT_THINKING_UNSUPPORTED = new Set();
const PERSISTENT_SEARCH_UNSUPPORTED = new Set();
const MODEL_COOLDOWN_UNTIL = new Map(); // model -> { until: number, reason: string }

function markModelCooldown(model, status) {
  if (!model) return;
  const now = Date.now();
  if (status === 404) {
    MODEL_COOLDOWN_UNTIL.set(model, { until: now + 120_000, reason: 'HTTP 404' });
  } else if (status === 429) {
    MODEL_COOLDOWN_UNTIL.set(model, { until: now + 25_000, reason: 'HTTP 429' });
  } else if (status === 503 || status === 504) {
    MODEL_COOLDOWN_UNTIL.set(model, { until: now + 15_000, reason: `HTTP ${status}` });
  }
}

function isModelCoolingDown(model) {
  const entry = MODEL_COOLDOWN_UNTIL.get(model);
  if (!entry) return false;
  if (Date.now() >= entry.until) {
    MODEL_COOLDOWN_UNTIL.delete(model);
    return false;
  }
  return true;
}

function sleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

const STAFF_DEFAULT_PROFILES = {
  boss: { defaultModelTier: 'pro', temperature: 0.35 },
  sjk: { defaultModelTier: 'pro', temperature: 0.35 },
  personal: { defaultModelTier: 'pro', temperature: 0.4 },
  srm: { defaultModelTier: 'flash', temperature: 0.35 },
  studio: { defaultModelTier: 'flash', temperature: 0.3 },
  media: { defaultModelTier: 'flash', temperature: 0.45 },
};

const VALID_DRIVE_ROOM_KEYS = new Set(['srm', 'sjk', 'personal', 'studio', 'media']);

const DRIVE_TOOL_NAMES = new Set([
  'list_drive_files',
  'search_drive_files',
  'read_drive_file',
  'create_drive_doc',
]);

const PLACEHOLDER_KEYS = new Set([
  'masukkan_kunci_api_gemini_anda',
  'your_gemini_api_key',
  'YOUR_API_KEY',
]);

const PLACEHOLDER_BRIDGE_VALUES = new Set([
  'masukkan_url_apps_script_web_app_anda',
  'masukkan_rahsia_bridge_anda',
  'your_workspace_bridge_url',
  'your_workspace_bridge_secret',
]);

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

const WORKSPACE_TOOL_DECLARATIONS = [
  {
    name: 'list_drive_files',
    description:
      'Senaraikan fail dan subfolder yang berada dalam folder Google Drive bilik staf ini. Boleh isi folderId atau subfolderName untuk membuka subfolder tertentu (contohnya subfolder EXCO atau Rakan Mahir). Jika kedua-duanya dibiarkan kosong, senaraikan isi folder utama bilik staf ini.',
    parameters: {
      type: 'OBJECT',
      properties: {
        folderId: {
          type: 'STRING',
          description:
            'ID folder atau subfolder Google Drive yang hendak dibuka (pilihan; gunakan ID daripada hasil list_drive_files atau search_drive_files).',
        },
        subfolderName: {
          type: 'STRING',
          description:
            'Nama subfolder tertentu dalam folder bilik staf untuk dibuka (pilihan, contoh: "EXCO" atau "Rakan Mahir").',
        },
        limit: {
          type: 'INTEGER',
          description:
            'Bilangan maksimum fail atau subfolder untuk disenaraikan (pilihan, contoh: 20).',
        },
        targetRoom: {
          type: 'STRING',
          description:
            'Pilihan khas untuk Boss Besar sahaja: pilih folder bilik sasaran ("srm", "sjk", "personal", "studio", atau "media"). Abaikan untuk staf biasa.',
        },
      },
    },
  },
  {
    name: 'search_drive_files',
    description:
      'Cari fail atau subfolder secara mendalam (sehingga 4 lapisan subfolder ke dalam) di dalam folder Google Drive bilik staf ini berdasarkan kata kunci.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: {
          type: 'STRING',
          description:
            'Kata kunci nama fail atau subfolder yang hendak dicari secara mendalam dalam folder bilik ini.',
        },
        limit: {
          type: 'INTEGER',
          description:
            'Bilangan maksimum hasil carian untuk dipulangkan (pilihan, contoh: 20).',
        },
        targetRoom: {
          type: 'STRING',
          description:
            'Pilihan khas untuk Boss Besar sahaja: pilih folder bilik sasaran ("srm", "sjk", "personal", "studio", atau "media").',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'read_drive_file',
    description:
      'Baca kandungan Google Docs, Google Sheets, atau fail teks (gunakan fileId daripada hasil list_drive_files/search_drive_files, atau fileName). PENTING: JANGAN panggil read_drive_file pada item berjenis Folder — sebaliknya panggil list_drive_files dengan folderId atau subfolderName folder tersebut dahulu untuk melihat isi dalamnya.',
    parameters: {
      type: 'OBJECT',
      properties: {
        fileName: {
          type: 'STRING',
          description:
            'Nama tepat atau sebahagian nama fail Google Docs, Google Sheets, atau fail teks (pilihan jika fileId diberikan).',
        },
        fileId: {
          type: 'STRING',
          description:
            'ID fail Google Docs, Google Sheets, atau fail teks daripada hasil list_drive_files atau search_drive_files (pilihan, sangat digalakkan untuk ketepatan).',
        },
        targetRoom: {
          type: 'STRING',
          description:
            'Pilihan khas untuk Boss Besar sahaja: pilih folder bilik sasaran ("srm", "sjk", "personal", "studio", atau "media").',
        },
      },
    },
  },
  {
    name: 'create_drive_doc',
    description:
      'Cipta fail Google Docs baharu dalam folder utama bilik staf atau subfolder pilihan (melalui folderId atau subfolderName) dan pulangkan pautan URL dokumen tersebut.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: {
          type: 'STRING',
          description: 'Tajuk dokumen Google Docs baharu yang hendak dicipta.',
        },
        content: {
          type: 'STRING',
          description:
            'Kandungan penuh dokumen yang kemas dan terstruktur untuk ditulis ke dalam Google Docs.',
        },
        folderId: {
          type: 'STRING',
          description:
            'ID subfolder sasaran dalam Google Drive untuk menyimpan dokumen baharu (pilihan).',
        },
        subfolderName: {
          type: 'STRING',
          description:
            'Nama subfolder sasaran dalam folder bilik staf untuk menyimpan dokumen baharu (pilihan, contoh: "EXCO" atau "Rakan Mahir"). Jika tiada, dokumen disimpan dalam folder utama bilik.',
        },
        targetRoom: {
          type: 'STRING',
          description:
            'Pilihan khas untuk Boss Besar sahaja: pilih folder bilik sasaran ("srm", "sjk", "personal", "studio", atau "media").',
        },
      },
      required: ['title', 'content'],
    },
  },
  {
    name: 'list_calendar_events',
    description:
      'Semak senarai acara dalam Google Calendar pengguna bagi julat tarikh dan masa tertentu (zon waktu Malaysia Asia/Kuala_Lumpur, +08:00).',
    parameters: {
      type: 'OBJECT',
      properties: {
        startIso: {
          type: 'STRING',
          description:
            'Tarikh/masa mula dalam format ISO 8601 berzon waktu Malaysia (+08:00), contoh: 2027-01-01T00:00:00+08:00.',
        },
        endIso: {
          type: 'STRING',
          description:
            'Tarikh/masa tamat dalam format ISO 8601 berzon waktu Malaysia (+08:00), contoh: 2027-01-07T23:59:59+08:00.',
        },
      },
    },
  },
  {
    name: 'create_calendar_event',
    description:
      'Cipta acara baharu dalam Google Calendar pengguna menggunakan zon waktu Malaysia (Asia/Kuala_Lumpur, +08:00).',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: {
          type: 'STRING',
          description: 'Tajuk acara Google Calendar.',
        },
        startIso: {
          type: 'STRING',
          description:
            'Masa mula acara dalam format ISO 8601 berzon waktu +08:00, contoh: 2027-01-02T10:00:00+08:00.',
        },
        endIso: {
          type: 'STRING',
          description:
            'Masa tamat acara dalam format ISO 8601 berzon waktu +08:00 (pilihan; jika tiada, Apps Script boleh tetapkan tempoh lalai).',
        },
        description: {
          type: 'STRING',
          description: 'Keterangan atau agenda acara (pilihan).',
        },
        location: {
          type: 'STRING',
          description: 'Lokasi acara atau pautan mesyuarat (pilihan).',
        },
      },
      required: ['title', 'startIso'],
    },
  },
  {
    name: 'list_tasks',
    description:
      'Senaraikan tugasan yang belum siap dalam Google Tasks pengguna.',
    parameters: {
      type: 'OBJECT',
      properties: {
        limit: {
          type: 'INTEGER',
          description:
            'Bilangan maksimum tugasan belum siap untuk dipulangkan (pilihan, contoh: 20).',
        },
      },
    },
  },
  {
    name: 'create_task',
    description:
      'Tambah tugasan baharu dalam Google Tasks pengguna.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: {
          type: 'STRING',
          description: 'Tajuk tugasan yang hendak ditambah.',
        },
        notes: {
          type: 'STRING',
          description: 'Nota atau perincian tambahan bagi tugasan (pilihan).',
        },
        dueIso: {
          type: 'STRING',
          description:
            'Tarikh akhir tugasan dalam format ISO 8601 berzon waktu +08:00 (pilihan), contoh: 2027-01-05T17:00:00+08:00.',
        },
      },
      required: ['title'],
    },
  },
];

const ALLOWED_TOOL_NAMES = new Set(
  WORKSPACE_TOOL_DECLARATIONS.map((decl) => decl.name)
);

function getEnv(name) {
  try {
    if (
      typeof Netlify !== 'undefined' &&
      Netlify?.env &&
      typeof Netlify.env.get === 'function'
    ) {
      const value = Netlify.env.get(name);
      if (typeof value === 'string') return value.trim();
    }
  } catch {
    // Abaikan jika Netlify.env tidak tersedia
  }

  try {
    if (
      typeof Deno !== 'undefined' &&
      Deno?.env &&
      typeof Deno.env.get === 'function'
    ) {
      const value = Deno.env.get(name);
      if (typeof value === 'string') return value.trim();
    }
  } catch {
    // Abaikan jika Deno.env tidak tersedia
  }

  if (
    typeof process !== 'undefined' &&
    process?.env &&
    typeof process.env[name] === 'string'
  ) {
    return process.env[name].trim();
  }

  return '';
}

function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: JSON_HEADERS,
  });
}

function getMalaysiaIsoNow() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date());

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}:${map.second}+08:00`;
}

function buildHttpErrorMessage(status, apiMessage, model) {
  const detail = apiMessage ? ` (${apiMessage})` : '';

  if (status === 400) {
    if (apiMessage && /api key/i.test(apiMessage)) {
      return 'Kunci API Gemini pada pelayan tidak sah. Sila semak GEMINI_API_KEY dalam tetapan Netlify.';
    }
    return `Permintaan ke Gemini API tidak sah.${detail}`;
  }
  if (status === 401 || status === 403) {
    return 'Akses ditolak oleh Gemini API. Sila pastikan GEMINI_API_KEY pada Netlify adalah sah dan aktif.';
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

function extractGroundingSources(data) {
  const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const sources = [];
  const seen = new Set();
  for (const chunk of chunks) {
    const uri = sanitizeHttpUrl(chunk?.web?.uri);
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

function sanitizeConversationHistory(rawHistory) {
  if (!Array.isArray(rawHistory) || rawHistory.length === 0) return [];
  const sliced = rawHistory.slice(-10);
  const formatted = [];
  for (const msg of sliced) {
    const role = msg?.role === 'model' ? 'model' : msg?.role === 'user' ? 'user' : '';
    const text = typeof msg?.text === 'string' ? msg.text.trim() : '';
    if (!role || !text) continue;
    const clipped = text.slice(0, 3500);
    // Gemini API mewajibkan sejarah bermula dengan 'user' dan berselang-seli user/model
    if (formatted.length === 0 && role !== 'user') continue;
    const prev = formatted[formatted.length - 1];
    if (prev && prev.role === role) {
      prev.parts[0].text = `${prev.parts[0].text}\n\n${clipped}`.slice(0, 3500);
      continue;
    }
    formatted.push({
      role,
      parts: [{ text: clipped }],
    });
  }
  // Pastikan giliran terakhir sejarah ialah 'model' sebelum mesej 'user' baharu ditambah
  while (formatted.length > 0 && formatted[formatted.length - 1].role === 'user') {
    formatted.pop();
  }
  return formatted;
}

function extractPartsInfo(data) {
  const candidate = data?.candidates?.[0];

  if (!candidate) {
    const blockReason = data?.promptFeedback?.blockReason;
    if (blockReason) {
      return {
        error: `Arahan tidak dapat diproses oleh penapis keselamatan AI (${blockReason}). Cuba ubah ayat arahan anda.`,
        code: 'BLOCKED_PROMPT',
        status: 422,
      };
    }
    return {
      error: 'Gemini API tidak memulangkan sebarang jawapan. Sila cuba semula.',
      code: 'EMPTY_RESPONSE',
      status: 502,
    };
  }

  const content = candidate.content || null;
  const parts = Array.isArray(content?.parts) ? content.parts : [];
  const functionCalls = [];
  const textChunks = [];

  for (const part of parts) {
    if (part?.functionCall && typeof part.functionCall.name === 'string') {
      functionCalls.push(part.functionCall);
    }
    if (typeof part?.text === 'string' && !part?.thought) {
      textChunks.push(part.text);
    }
  }

  const text = textChunks.join('').trim();

  if (functionCalls.length === 0 && !text) {
    if (
      candidate.finishReason === 'SAFETY' ||
      candidate.finishReason === 'RECITATION'
    ) {
      return {
        error: `Jawapan disekat oleh polisi AI (${candidate.finishReason}). Cuba berikan arahan yang lebih spesifik.`,
        code: 'BLOCKED_RESPONSE',
        status: 422,
      };
    }
    return {
      error:
        'Jawapan daripada Gemini API adalah kosong. Sila cuba hantar arahan sekali lagi.',
      code: 'EMPTY_RESPONSE',
      status: 502,
    };
  }

  return {
    content,
    functionCalls,
    text,
    finishReason: candidate.finishReason || '',
  };
}

function sanitizeModelName(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return /^[a-zA-Z0-9._-]+$/.test(trimmed) ? trimmed : '';
}

function normalizeModelTier(rawTier, fallbackTier = 'flash') {
  if (typeof rawTier === 'string') {
    const clean = rawTier.trim().toLowerCase();
    if (clean === 'pro' || clean === 'smart') return 'pro';
    if (clean === 'flash' || clean === 'fast') return 'flash';
    if (clean === 'lite') return 'lite';
  }
  return fallbackTier;
}

function resolveTemperature(rawValue, fallbackTemperature = DEFAULT_TEMPERATURE) {
  const num =
    typeof rawValue === 'number'
      ? rawValue
      : typeof rawValue === 'string' && rawValue.trim() !== ''
        ? Number(rawValue)
        : NaN;
  const base = Number.isFinite(num) ? num : fallbackTemperature;
  const clamped = Math.min(MAX_TEMPERATURE, Math.max(MIN_TEMPERATURE, base));
  return Math.round(clamped * 100) / 100;
}

function resolveModelForTier(tier, { allowGeneric = false } = {}) {
  const envGeneric = allowGeneric ? sanitizeModelName(getEnv('GEMINI_MODEL')) : '';
  if (tier === 'pro') {
    return (
      sanitizeModelName(getEnv('GEMINI_MODEL_PRO')) ||
      envGeneric ||
      TIER_DEFAULT_MODELS.pro
    );
  }
  if (tier === 'flash') {
    return (
      sanitizeModelName(getEnv('GEMINI_MODEL_FLASH')) ||
      envGeneric ||
      TIER_DEFAULT_MODELS.flash
    );
  }
  return (
    sanitizeModelName(getEnv('GEMINI_MODEL_LITE')) ||
    envGeneric ||
    TIER_DEFAULT_MODELS.lite
  );
}

function resolveModelCandidates({ requestedModel, modelTier, roomKey }) {
  const staffProfile = STAFF_DEFAULT_PROFILES[roomKey] || null;
  const requestedTier = normalizeModelTier(
    modelTier,
    staffProfile?.defaultModelTier || 'flash'
  );
  const explicitModel = sanitizeModelName(requestedModel);
  const tierChain = TIER_FALLBACK_ORDER[requestedTier] || ['flash', 'lite'];

  const rawEntries = [];
  if (explicitModel) {
    rawEntries.push({ tier: requestedTier, model: explicitModel });
  }

  // Hanya benarkan GEMINI_MODEL umum pada tahap utama supaya ia tidak menimpa rantaian sandaran flash/lite
  tierChain.forEach((tier, idx) => {
    rawEntries.push({
      tier,
      model: resolveModelForTier(tier, { allowGeneric: idx === 0 }),
    });
    if (idx === 0) {
      // Sentiasa sertakan model lalai tahap itu juga jika env generic berbeza
      rawEntries.push({ tier, model: TIER_DEFAULT_MODELS[tier] });
    }
  });

  // Pastikan sentiasa ada model sandaran selamat lintas-generasi (stabil pada pelan percuma)
  rawEntries.push({ tier: 'lite', model: DEFAULT_SAFE_MODEL });
  for (const extra of EXTRA_FALLBACK_MODELS) {
    rawEntries.push(extra);
  }

  const deduped = [];
  const seenModels = new Set();
  for (const entry of rawEntries) {
    if (entry.model && !seenModels.has(entry.model)) {
      seenModels.add(entry.model);
      deduped.push(entry);
    }
  }

  // Susun model yang sedang sihat dahulu; model dalam cooldown diletakkan di hujung sebagai sandaran terakhir
  const healthy = deduped.filter((c) => !isModelCoolingDown(c.model));
  const cooling = deduped.filter((c) => isModelCoolingDown(c.model));
  const candidates = healthy.length > 0 ? [...healthy, ...cooling] : deduped;

  return {
    requestedTier,
    staffProfile,
    candidates,
  };
}

function buildThinkingConfigForCandidate(candidate) {
  if (!candidate || candidate.tier === 'lite') return null;
  if (/lite/i.test(candidate.model)) return null;

  // Siri Gemini 2.5 menggunakan thinkingBudget; siri Gemini 3+ / helium menggunakan thinkingLevel
  if (/^gemini-2\.5-/i.test(candidate.model)) {
    return { thinkingBudget: 512 };
  }
  return { thinkingLevel: 'LOW' };
}

function attachThinkingConfig(payload, thinkingConfig) {
  if (!thinkingConfig) return payload;
  return {
    ...payload,
    generationConfig: {
      ...(payload.generationConfig || {}),
      thinkingConfig,
    },
  };
}

function hasThoughtMetadataInContents(contents) {
  if (!Array.isArray(contents)) return false;
  for (const item of contents) {
    if (!Array.isArray(item?.parts)) continue;
    for (const part of item.parts) {
      if (part?.thought || part?.thoughtSignature) {
        return true;
      }
    }
  }
  return false;
}

function stripCrossModelThoughtMetadata(payload) {
  if (!Array.isArray(payload?.contents)) return payload;
  const sanitizedContents = payload.contents.map((item) => {
    if (item?.role !== 'model' || !Array.isArray(item.parts)) {
      return item;
    }
    const cleanedParts = item.parts
      .filter((part) => !part?.thought)
      .map((part) => {
        if (!part || typeof part !== 'object' || !('thoughtSignature' in part)) {
          return part;
        }
        const clone = { ...part };
        delete clone.thoughtSignature;
        return clone;
      });
    return {
      ...item,
      parts: cleanedParts.length > 0 ? cleanedParts : item.parts,
    };
  });
  return {
    ...payload,
    contents: sanitizedContents,
  };
}

function stripThinkingConfig(payload) {
  if (!payload?.generationConfig?.thinkingConfig) return payload;
  const nextGen = { ...payload.generationConfig };
  delete nextGen.thinkingConfig;
  return {
    ...payload,
    generationConfig: nextGen,
  };
}

function stripGoogleSearchTool(payload) {
  if (!Array.isArray(payload?.tools)) return payload;
  const remaining = payload.tools.filter((t) => !(t && 'google_search' in t));
  const next = { ...payload };
  if (remaining.length > 0) {
    next.tools = remaining;
  } else {
    delete next.tools;
  }
  return next;
}

async function callGeminiGenerateContent({
  endpoint,
  apiKey,
  payload,
  timeoutMs = GEMINI_PRIMARY_TIMEOUT_MS,
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let upstreamResponse;
  try {
    upstreamResponse = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (err) {
    const timedOut = controller.signal.aborted || err?.name === 'AbortError';
    return {
      timedOut,
      networkError: !timedOut,
      errorMessage: timedOut
        ? `Had keselamatan ${Math.round(timeoutMs / 1000)}s dicapai sebelum respons diterima.`
        : err?.message || 'Ralat rangkaian semasa menghubungi Gemini API.',
    };
  } finally {
    clearTimeout(timer);
  }

  let data = null;
  try {
    data = await upstreamResponse.json();
  } catch {
    data = null;
  }

  return { upstreamResponse, data };
}

async function callGeminiWithFallback({
  candidates,
  startIndex = 0,
  apiKey,
  payload,
  thinkingConfigUnsupportedModels,
  lastSuccessfulModel = '',
}) {
  const attemptedModels = [];
  let lastResult = null;

  for (let idx = startIndex; idx < candidates.length; idx += 1) {
    const candidate = candidates[idx];
    const isLastCandidate = idx === candidates.length - 1;
    const timeoutMs = isLastCandidate
      ? GEMINI_FINAL_TIMEOUT_MS
      : GEMINI_PRIMARY_TIMEOUT_MS;
    const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(candidate.model)}:generateContent`;
    const thinkingConfig =
      thinkingConfigUnsupportedModels.has(candidate.model) ||
      PERSISTENT_THINKING_UNSUPPORTED.has(candidate.model)
        ? null
        : buildThinkingConfigForCandidate(candidate);

    let usedThinkingConfig = Boolean(thinkingConfig);
    let baseForCandidate = PERSISTENT_SEARCH_UNSUPPORTED.has(candidate.model)
      ? stripGoogleSearchTool(payload)
      : payload;
    let activePayload = attachThinkingConfig(baseForCandidate, thinkingConfig);

    let result = await callGeminiGenerateContent({
      endpoint,
      apiKey,
      payload: activePayload,
      timeoutMs,
    });

    // Jika Gemini API menolak google_search tool dengan status 400, ulang model sama tanpa google_search
    if (
      !result.timedOut &&
      !result.networkError &&
      result.upstreamResponse &&
      result.upstreamResponse.status === 400 &&
      Array.isArray(activePayload.tools) &&
      activePayload.tools.some((t) => t && 'google_search' in t)
    ) {
      const apiMsg = result.data?.error?.message || '';
      if (!/api key/i.test(apiMsg)) {
        PERSISTENT_SEARCH_UNSUPPORTED.add(candidate.model);
        console.error(
          `[gemini-edge] Model "${candidate.model}" menolak google_search (HTTP 400: ${apiMsg || 'tiada mesej'}). Mengulang tanpa carian web.`
        );
        activePayload = stripGoogleSearchTool(activePayload);
        result = await callGeminiGenerateContent({
          endpoint,
          apiKey,
          payload: activePayload,
          timeoutMs,
        });
      }
    }

    // Jika Gemini API menolak parameter thinkingConfig dengan status 400, ulang model sama tanpa thinkingConfig
    // PENTING: buang thinkingConfig daripada activePayload (bukan reset ke payload asal yang mungkin masih ada google_search!)
    if (
      !result.timedOut &&
      !result.networkError &&
      result.upstreamResponse &&
      result.upstreamResponse.status === 400 &&
      usedThinkingConfig
    ) {
      const apiMsg = result.data?.error?.message || '';
      const isApiKeyErr = /api key/i.test(apiMsg);
      if (!isApiKeyErr) {
        thinkingConfigUnsupportedModels.add(candidate.model);
        PERSISTENT_THINKING_UNSUPPORTED.add(candidate.model);
        console.error(
          `[gemini-edge] Model "${candidate.model}" menolak thinkingConfig (HTTP 400: ${apiMsg || 'tiada mesej'}). Mengulang panggilan yang sama tanpa thinkingConfig.`
        );
        usedThinkingConfig = false;
        activePayload = stripThinkingConfig(activePayload);
        result = await callGeminiGenerateContent({
          endpoint,
          apiKey,
          payload: activePayload,
          timeoutMs,
        });
      }
    }

    // Jika beralih ke model sandaran yang berbeza di tengah gelung alat & model baharu menolak thoughtSignature silang-model (400)
    if (
      !result.timedOut &&
      !result.networkError &&
      result.upstreamResponse &&
      result.upstreamResponse.status === 400 &&
      lastSuccessfulModel &&
      candidate.model !== lastSuccessfulModel &&
      hasThoughtMetadataInContents(activePayload.contents)
    ) {
      const apiMsg = result.data?.error?.message || '';
      if (!/api key/i.test(apiMsg)) {
        console.error(
          `[gemini-edge] Model sandaran "${candidate.model}" memulangkan HTTP 400 pada sejarah silang-model (${apiMsg || 'tiada mesej'}). Mengulang tanpa metadata thought silang-model.`
        );
        activePayload = stripCrossModelThoughtMetadata(activePayload);
        result = await callGeminiGenerateContent({
          endpoint,
          apiKey,
          payload: activePayload,
          timeoutMs,
        });
      }
    }

    // Pada model sandaran terakhir jika kena 429 sementara (rate limit RPM percuma), tunggu seketika & cuba 1 kali lagi
    if (
      isLastCandidate &&
      !result.timedOut &&
      !result.networkError &&
      result.upstreamResponse &&
      result.upstreamResponse.status === 429
    ) {
      await sleepMs(2200);
      result = await callGeminiGenerateContent({
        endpoint,
        apiKey,
        payload: activePayload,
        timeoutMs,
      });
    }

    if (result.timedOut || result.networkError) {
      const reason = result.timedOut ? 'TIMEOUT' : 'NETWORK_ERROR';
      if (result.timedOut) {
        markModelCooldown(candidate.model, 504);
      }
      console.error(
        `[gemini-edge] Model "${candidate.model}" (tier=${candidate.tier}) gagal [${reason}]: ${result.errorMessage}`
      );
      attemptedModels.push({
        model: candidate.model,
        tier: candidate.tier,
        status: result.timedOut ? 504 : 502,
        reason,
      });
      lastResult = {
        timedOut: Boolean(result.timedOut),
        networkError: Boolean(result.networkError),
        errorMessage: result.errorMessage,
        candidate,
        candidateIndex: idx,
        attemptedModels,
      };

      if (idx < candidates.length - 1) {
        console.error(
          `[gemini-edge] Fallback automatik daripada "${candidate.model}" ke "${candidates[idx + 1].model}" (tier=${candidates[idx + 1].tier}).`
        );
        continue;
      }
      return lastResult;
    }

    if (result.upstreamResponse.ok) {
      MODEL_COOLDOWN_UNTIL.delete(candidate.model);
      return {
        upstreamResponse: result.upstreamResponse,
        data: result.data,
        candidate,
        candidateIndex: idx,
        attemptedModels,
      };
    }

    const status = result.upstreamResponse.status;
    const apiMessage = result.data?.error?.message || '';
    const isInvalidApiKey = status === 400 && /api key/i.test(apiMessage);

    if (!isInvalidApiKey) {
      markModelCooldown(candidate.model, status);
    }

    console.error(
      `[gemini-edge] Model "${candidate.model}" (tier=${candidate.tier}) gagal [HTTP ${status}]: ${apiMessage || 'tiada mesej API'}`
    );

    attemptedModels.push({
      model: candidate.model,
      tier: candidate.tier,
      status,
    });

    lastResult = {
      upstreamResponse: result.upstreamResponse,
      data: result.data,
      candidate,
      candidateIndex: idx,
      attemptedModels,
    };

    if (
      !isInvalidApiKey &&
      FALLBACK_HTTP_STATUSES.has(status) &&
      idx < candidates.length - 1
    ) {
      console.error(
        `[gemini-edge] Fallback automatik daripada "${candidate.model}" ke "${candidates[idx + 1].model}" (tier=${candidates[idx + 1].tier}).`
      );
      continue;
    }

    return lastResult;
  }

  return lastResult;
}

function getWorkspaceBridgeConfig() {
  const url = getEnv('WORKSPACE_BRIDGE_URL');
  const secret = getEnv('WORKSPACE_BRIDGE_SECRET');

  const isValidUrl =
    Boolean(url) &&
    /^https?:\/\//i.test(url) &&
    !PLACEHOLDER_BRIDGE_VALUES.has(url);
  const isValidSecret =
    Boolean(secret) && !PLACEHOLDER_BRIDGE_VALUES.has(secret);

  if (!isValidUrl || !isValidSecret) {
    return null;
  }

  return { url, secret };
}

function buildEffectiveSystemPrompt({
  systemPrompt,
  roomKey,
  staffName,
  nowIso,
  workspaceEnabled,
}) {
  const contextLines = [
    `[Konteks Sistem Pelayan]`,
    `- Tarikh & masa semasa pengguna: ${nowIso} (Zon waktu: Asia/Kuala_Lumpur, +08:00).`,
    `- Sentiasa gunakan zon waktu Malaysia (Asia/Kuala_Lumpur, +08:00) bagi semua tafsiran tarikh, hari, dan format ISO 8601.`,
  ];

  if (staffName) {
    contextLines.push(`- Nama staf aktif: ${staffName}.`);
  }
  if (roomKey === 'boss') {
    contextLines.push(
      `- Akses Eksekutif Boss Besar: Anda boleh menyemak mana-mana 5 folder Google Drive dengan mengisi parameter targetRoom ("srm" = Logistik SRM, "sjk" = Projek SJK 2.0, "personal" = Akademik & Personal, "studio" = Folder Lina, "media" = Folder Mira). Jika targetRoom tidak diisi, lalai ialah "personal".`
    );
  } else if (roomKey) {
    contextLines.push(`- Kunci bilik Google Drive (roomKey): "${roomKey}".`);
  }

  if (workspaceEnabled) {
    contextLines.push(
      `- Status alat Google Workspace: AKTIF. Anda boleh memanggil alat Drive, Calendar, dan Tasks secara terus apabila diminta pengguna.`
    );
    contextLines.push(
      `- Navigasi & carian Google Drive: Gunakan list_drive_files(folderId/subfolderName) untuk membuka subfolder tertentu, atau search_drive_files(query) untuk mencari fail/subfolder secara mendalam (sehingga 4 lapisan ke dalam).`
    );
    contextLines.push(
      `- Jimat pusingan alat (Akses Pantas Fail): Apabila pengguna sudah menyebut nama fail secara khusus (contohnya "kertas kerja"), cuba panggil read_drive_file terus menggunakan fileName terlebih dahulu (atau search_drive_files) sebelum memanggil list_drive_files, supaya menjimatkan pusingan alat dan jawapan lebih cepat.`
    );
    contextLines.push(
      `- PENTING (Peraturan Folder Drive): JANGAN sesekali memanggil read_drive_file pada item berjenis Folder (mimeType folder). Sebaliknya, panggil list_drive_files dengan folderId atau subfolderName folder tersebut dahulu untuk melihat isi dalamnya, kemudian baru panggil read_drive_file menggunakan fileId atau fileName pada fail sebenar.`
    );
    contextLines.push(
      `- Jika mencipta dokumen Google Docs baharu (create_drive_doc), wajib sertakan pautan URL penuh dokumen tersebut dalam jawapan akhir anda (contoh: [Tajuk Dokumen](https://...)).`
    );
  } else {
    contextLines.push(
      `- Status alat Google Workspace: TIDAK DIAKTIFKAN pada pelayan ini (WORKSPACE_BRIDGE_URL / WORKSPACE_BRIDGE_SECRET belum ditetapkan dalam .env / Netlify). Jika pengguna meminta anda mencari, menyemak, atau membaca fail sebenar dalam Google Drive, acara kalendar, atau tugasan, JANGAN reka atau teka kandungan fail tersebut; maklumkan dengan jujur dan ringkas bahawa sambungan Google Workspace Bridge belum diaktifkan dalam persekitaran ini, kemudian tawarkan bantuan draf teks jika perlu.`
    );
  }

  return systemPrompt
    ? `${systemPrompt}\n\n${contextLines.join('\n')}`
    : contextLines.join('\n');
}

function sanitizeHttpUrl(candidate) {
  if (typeof candidate !== 'string') return '';
  const trimmed = candidate.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : '';
}

function summarizeActionExecution(action, args, bridgeResult, ok) {
  const safeArgs = args && typeof args === 'object' ? args : {};
  const data =
    bridgeResult && typeof bridgeResult === 'object' ? bridgeResult : {};
  const nested =
    data.data && typeof data.data === 'object' && !Array.isArray(data.data)
      ? data.data
      : data.result &&
          typeof data.result === 'object' &&
          !Array.isArray(data.result)
        ? data.result
        : {};

  const url =
    sanitizeHttpUrl(data.url) ||
    sanitizeHttpUrl(data.docUrl) ||
    sanitizeHttpUrl(data.documentUrl) ||
    sanitizeHttpUrl(data.fileUrl) ||
    sanitizeHttpUrl(data.folderUrl) ||
    sanitizeHttpUrl(data.htmlLink) ||
    sanitizeHttpUrl(data.eventUrl) ||
    sanitizeHttpUrl(data.link) ||
    sanitizeHttpUrl(nested.url) ||
    sanitizeHttpUrl(nested.docUrl) ||
    sanitizeHttpUrl(nested.folderUrl) ||
    sanitizeHttpUrl(nested.htmlLink) ||
    sanitizeHttpUrl(nested.link);

  const titleCandidates = [
    data.title,
    data.fileName,
    data.name,
    data.summary,
    nested.title,
    nested.fileName,
    nested.name,
    nested.summary,
    safeArgs.title,
    safeArgs.fileName,
  ];
  const title =
    titleCandidates.find((v) => typeof v === 'string' && v.trim())?.trim() ||
    '';

  let detail = '';
  if (!ok) {
    detail =
      (typeof data.error === 'string' && data.error.trim()) ||
      (typeof data.message === 'string' && data.message.trim()) ||
      'Tindakan gagal dilaksanakan.';
  } else if (action === 'list_drive_files') {
    const items = Array.isArray(data.files)
      ? data.files
      : Array.isArray(data.items)
        ? data.items
        : Array.isArray(nested.files)
          ? nested.files
          : null;
    const folderLabel =
      (typeof data.folderName === 'string' && data.folderName.trim()) ||
      (typeof nested.folderName === 'string' && nested.folderName.trim()) ||
      (typeof safeArgs.subfolderName === 'string' &&
        safeArgs.subfolderName.trim()) ||
      '';
    if (items && folderLabel) {
      detail = `${folderLabel} · ${items.length} item ditemui`;
    } else if (items) {
      detail = `${items.length} item ditemui`;
    } else if (folderLabel) {
      detail = folderLabel;
    }
  } else if (action === 'search_drive_files') {
    const items = Array.isArray(data.results)
      ? data.results
      : Array.isArray(data.files)
        ? data.files
        : Array.isArray(data.items)
          ? data.items
          : Array.isArray(nested.results)
            ? nested.results
            : Array.isArray(nested.files)
              ? nested.files
              : Array.isArray(nested.items)
                ? nested.items
                : null;
    const queryLabel =
      (typeof safeArgs.query === 'string' && safeArgs.query.trim()) ||
      (typeof data.query === 'string' && data.query.trim()) ||
      (typeof nested.query === 'string' && nested.query.trim()) ||
      '';
    if (items && queryLabel) {
      detail = `"${queryLabel}" · ${items.length} item ditemui`;
    } else if (items) {
      detail = `${items.length} item ditemui`;
    } else if (queryLabel) {
      detail = `"${queryLabel}"`;
    }
  } else if (action === 'list_calendar_events') {
    const events = Array.isArray(data.events)
      ? data.events
      : Array.isArray(data.items)
        ? data.items
        : Array.isArray(nested.events)
          ? nested.events
          : null;
    if (events) {
      detail = `${events.length} acara ditemui`;
    }
  } else if (action === 'list_tasks') {
    const tasks = Array.isArray(data.tasks)
      ? data.tasks
      : Array.isArray(data.items)
        ? data.items
        : Array.isArray(nested.tasks)
          ? nested.tasks
          : null;
    if (tasks) {
      detail = `${tasks.length} tugasan ditemui`;
    }
  }

  return {
    action,
    ok: Boolean(ok),
    title,
    url,
    detail,
  };
}

async function executeWorkspaceBridgeTool(
  bridgeConfig,
  { action, roomKey, args, timeoutMs = BRIDGE_SAFETY_TIMEOUT_MS }
) {
  const isDriveAction = DRIVE_TOOL_NAMES.has(action);

  if (!ALLOWED_TOOL_NAMES.has(action)) {
    const errorObj = {
      ok: false,
      error: `Alat "${action}" tidak dibenarkan.`,
    };
    return {
      ok: false,
      timedOut: false,
      isDriveAction,
      responsePayload: errorObj,
      summary: summarizeActionExecution(action, args, errorObj, false),
    };
  }

  const cleanArgs = args && typeof args === 'object' ? { ...args } : {};
  let effectiveRoomKey = roomKey;
  if (roomKey === 'boss') {
    const requestedTarget =
      typeof cleanArgs.targetRoom === 'string'
        ? cleanArgs.targetRoom.trim().toLowerCase()
        : '';
    effectiveRoomKey = VALID_DRIVE_ROOM_KEYS.has(requestedTarget)
      ? requestedTarget
      : 'personal';
  }
  delete cleanArgs.targetRoom;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let bridgeResponse;
  try {
    bridgeResponse = await fetch(bridgeConfig.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        secret: bridgeConfig.secret,
        action,
        roomKey: effectiveRoomKey,
        args: cleanArgs,
      }),
      redirect: 'follow',
      signal: controller.signal,
    });
  } catch (err) {
    const isTimeout = controller.signal.aborted || err?.name === 'AbortError';
    const sourceLabel = isDriveAction ? 'Google Drive' : 'Google Workspace';
    console.error(
      `[gemini-edge] Alat ${sourceLabel} "${action}" gagal (${isTimeout ? `timeout ${Math.round(timeoutMs / 1000)}s` : err?.message || 'ralat rangkaian'}).`
    );
    const errorObj = {
      ok: false,
      timedOut: isTimeout,
      source: isDriveAction ? 'google_drive' : 'google_workspace',
      error: isTimeout
        ? `Panggilan ${sourceLabel} (${action}) melebihi had masa keselamatan (${Math.round(timeoutMs / 1000)}s).`
        : `Gagal menghubungi ${sourceLabel} Bridge: ${err?.message || 'Ralat rangkaian.'}`,
    };
    return {
      ok: false,
      timedOut: isTimeout,
      isDriveAction,
      responsePayload: errorObj,
      summary: summarizeActionExecution(action, cleanArgs, errorObj, false),
    };
  } finally {
    clearTimeout(timer);
  }

  let rawText = '';
  try {
    rawText = await bridgeResponse.text();
  } catch {
    rawText = '';
  }

  let parsed = null;
  try {
    parsed = rawText ? JSON.parse(rawText) : null;
  } catch {
    parsed = null;
  }

  if (!bridgeResponse.ok) {
    const errorObj = {
      ok: false,
      status: bridgeResponse.status,
      error:
        (parsed && typeof parsed.error === 'string' && parsed.error) ||
        `Workspace Bridge memulangkan ralat HTTP ${bridgeResponse.status}.`,
    };
    return {
      ok: false,
      timedOut: false,
      isDriveAction,
      responsePayload: errorObj,
      summary: summarizeActionExecution(action, cleanArgs, errorObj, false),
    };
  }

  if (parsed === null || typeof parsed !== 'object') {
    const errorObj = {
      ok: false,
      error:
        'Workspace Bridge tidak memulangkan respons JSON yang sah. Pastikan Apps Script Web App diset kepada "Anyone" dan URL deployment adalah terkini.',
    };
    return {
      ok: false,
      timedOut: false,
      isDriveAction,
      responsePayload: errorObj,
      summary: summarizeActionExecution(action, cleanArgs, errorObj, false),
    };
  }

  // Gemini functionResponse.response mesti objek JSON (bukan array)
  const responseObject = Array.isArray(parsed)
    ? { ok: true, items: parsed }
    : parsed;

  const isOk =
    responseObject.ok === false ||
    responseObject.success === false ||
    (typeof responseObject.error === 'string' &&
      responseObject.error.trim().length > 0 &&
      responseObject.ok !== true)
      ? false
      : true;

  return {
    ok: isOk,
    timedOut: false,
    isDriveAction,
    responsePayload: responseObject,
    summary: summarizeActionExecution(action, cleanArgs, responseObject, isOk),
  };
}

function buildFallbackSummaryFromActions(actionsExecuted) {
  if (!Array.isArray(actionsExecuted) || actionsExecuted.length === 0) {
    return 'Permintaan telah diproses, namun tiada teks jawapan tambahan dipulangkan oleh AI.';
  }

  const lines = ['Tindakan Google Workspace berikut telah dijalankan:'];
  for (const act of actionsExecuted) {
    const statusText = act.ok ? 'Berjaya' : 'Gagal';
    const titlePart = act.title ? ` — ${act.title}` : '';
    const detailPart = act.detail ? ` (${act.detail})` : '';
    const urlPart = act.url ? ` — ${act.url}` : '';
    lines.push(
      `- **${act.action}** [${statusText}]${titlePart}${detailPart}${urlPart}`
    );
  }
  return lines.join('\n');
}

function extractArrayFromBridge(payload, keys) {
  if (!payload || typeof payload !== 'object') return [];
  const nested =
    payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)
      ? payload.data
      : payload.result &&
          typeof payload.result === 'object' &&
          !Array.isArray(payload.result)
        ? payload.result
        : null;

  for (const key of keys) {
    if (Array.isArray(payload[key])) return payload[key];
    if (nested && Array.isArray(nested[key])) return nested[key];
  }
  return [];
}

function buildMalaysiaBriefingWindow(nowIso) {
  const baseDate = new Date(nowIso);
  const validBase = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;
  const formatMyDate = (d) => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kuala_Lumpur',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(d);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${map.year}-${map.month}-${map.day}`;
  };
  const endDate = new Date(validBase.getTime() + 7 * 24 * 60 * 60 * 1000);
  return {
    startIso: `${formatMyDate(validBase)}T00:00:00+08:00`,
    endIso: `${formatMyDate(endDate)}T23:59:59+08:00`,
  };
}

async function handleBriefingRequest(body) {
  const cleanNowIso =
    typeof body?.nowIso === 'string' && body.nowIso.trim()
      ? body.nowIso.trim()
      : getMalaysiaIsoNow();
  const bridgeConfig = getWorkspaceBridgeConfig();

  if (!bridgeConfig) {
    return jsonResponse(
      {
        ok: true,
        workspaceEnabled: false,
        generatedAt: cleanNowIso,
        calendar: { ok: false, events: [], error: 'Workspace Bridge belum diaktifkan.' },
        tasks: { ok: false, items: [], error: 'Workspace Bridge belum diaktifkan.' },
        driveRooms: {},
      },
      200
    );
  }

  const { startIso, endIso } = buildMalaysiaBriefingWindow(cleanNowIso);
  const roomKeys = ['srm', 'sjk', 'personal', 'studio', 'media'];
  const BRIEFING_TIMEOUT_MS = 16000;

  const [calRes, tasksRes, ...driveResults] = await Promise.all([
    executeWorkspaceBridgeTool(bridgeConfig, {
      action: 'list_calendar_events',
      roomKey: 'personal',
      args: { startIso, endIso },
      timeoutMs: BRIEFING_TIMEOUT_MS,
    }),
    executeWorkspaceBridgeTool(bridgeConfig, {
      action: 'list_tasks',
      roomKey: 'personal',
      args: { limit: 15 },
      timeoutMs: BRIEFING_TIMEOUT_MS,
    }),
    ...roomKeys.map((rk) =>
      executeWorkspaceBridgeTool(bridgeConfig, {
        action: 'list_drive_files',
        roomKey: rk,
        args: { limit: 6 },
        timeoutMs: BRIEFING_TIMEOUT_MS,
      })
    ),
  ]);

  const calendarEvents = calRes.ok
    ? extractArrayFromBridge(calRes.responsePayload, ['events', 'items']).slice(0, 12)
    : [];
  const taskItems = tasksRes.ok
    ? extractArrayFromBridge(tasksRes.responsePayload, ['tasks', 'items']).slice(0, 15)
    : [];

  const driveRooms = {};
  roomKeys.forEach((rk, idx) => {
    const res = driveResults[idx];
    const files = res?.ok
      ? extractArrayFromBridge(res.responsePayload, ['files', 'items']).slice(0, 6)
      : [];
    const payload = res?.responsePayload || {};
    driveRooms[rk] = {
      ok: Boolean(res?.ok),
      folderName:
        (typeof payload.folderName === 'string' && payload.folderName.trim()) ||
        (typeof payload.data?.folderName === 'string' && payload.data.folderName.trim()) ||
        '',
      files,
      error: res?.ok ? '' : res?.summary?.detail || 'Gagal menyemak folder Drive.',
    };
  });

  return jsonResponse(
    {
      ok: true,
      workspaceEnabled: true,
      generatedAt: cleanNowIso,
      window: { startIso, endIso },
      calendar: {
        ok: Boolean(calRes.ok),
        events: calendarEvents,
        error: calRes.ok ? '' : calRes.summary?.detail || '',
      },
      tasks: {
        ok: Boolean(tasksRes.ok),
        items: taskItems,
        error: tasksRes.ok ? '' : tasksRes.summary?.detail || '',
      },
      driveRooms,
    },
    200
  );
}

async function handleGeminiRequest(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        Allow: 'POST, OPTIONS',
      },
    });
  }

  if (request.method !== 'POST') {
    return jsonResponse(
      {
        error: 'Kaedah permintaan tidak disokong. Gunakan POST sahaja.',
        code: 'METHOD_NOT_ALLOWED',
      },
      405
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      {
        error: 'Format badan permintaan JSON tidak sah.',
        code: 'INVALID_JSON',
      },
      400
    );
  }

  if (body?.mode === 'briefing') {
    return handleBriefingRequest(body);
  }

  if (body?.mode === 'health') {
    const apiKeyPresent = Boolean(
      getEnv('GEMINI_API_KEY') && !PLACEHOLDER_KEYS.has(getEnv('GEMINI_API_KEY'))
    );
    const bridgeActive = Boolean(getWorkspaceBridgeConfig());
    const coolingModels = [];
    for (const [model, info] of MODEL_COOLDOWN_UNTIL.entries()) {
      if (Date.now() < info.until) {
        coolingModels.push({
          model,
          reason: info.reason,
          remainingSec: Math.ceil((info.until - Date.now()) / 1000),
        });
      }
    }
    return jsonResponse(
      {
        ok: true,
        apiKeyConfigured: apiKeyPresent,
        workspaceEnabled: bridgeActive,
        models: {
          pro: resolveModelForTier('pro', { allowGeneric: true }),
          flash: resolveModelForTier('flash'),
          lite: resolveModelForTier('lite'),
        },
        coolingModels,
        serverTimeMy: getMalaysiaIsoNow(),
      },
      200
    );
  }

  const apiKey = getEnv('GEMINI_API_KEY');
  if (!apiKey || PLACEHOLDER_KEYS.has(apiKey)) {
    return jsonResponse(
      {
        error:
          'Kunci API Gemini (GEMINI_API_KEY) belum ditetapkan pada pelayan Netlify. Sila tambah dalam Site configuration > Environment variables.',
        code: 'MISSING_API_KEY',
      },
      500
    );
  }

  const cleanPrompt = typeof body?.prompt === 'string' ? body.prompt.trim() : '';
  if (!cleanPrompt) {
    return jsonResponse(
      {
        error: 'Sila taip arahan tugas terlebih dahulu.',
        code: 'EMPTY_PROMPT',
      },
      400
    );
  }

  const cleanSystemPrompt =
    typeof body?.systemPrompt === 'string' ? body.systemPrompt.trim() : '';
  const cleanRoomKey =
    typeof body?.roomKey === 'string' ? body.roomKey.trim() : '';
  const cleanStaffName =
    typeof body?.staffName === 'string' ? body.staffName.trim() : '';
  const cleanNowIso =
    typeof body?.nowIso === 'string' && body.nowIso.trim()
      ? body.nowIso.trim()
      : getMalaysiaIsoNow();

  const { requestedTier, staffProfile, candidates } = resolveModelCandidates({
    requestedModel: body?.model,
    modelTier: body?.modelTier,
    roomKey: cleanRoomKey,
  });
  const safeTemperature = resolveTemperature(
    body?.temperature,
    staffProfile?.temperature ?? DEFAULT_TEMPERATURE
  );
  const primaryCandidate = candidates[0];
  let activeCandidateIndex = 0;
  let activeCandidate = primaryCandidate;
  let lastSuccessfulModel = '';
  const thinkingConfigUnsupportedModels = new Set();

  const bridgeConfig = getWorkspaceBridgeConfig();
  const disableWorkspaceTools = Boolean(body?.disableWorkspaceTools);
  const enableWebSearch = Boolean(body?.enableWebSearch);
  const workspaceEnabled = Boolean(bridgeConfig) && !disableWorkspaceTools;

  const effectiveSystemPrompt = buildEffectiveSystemPrompt({
    systemPrompt: cleanSystemPrompt,
    roomKey: cleanRoomKey,
    staffName: cleanStaffName,
    nowIso: cleanNowIso,
    workspaceEnabled,
  });

  const historyContents = sanitizeConversationHistory(body?.conversationHistory);
  const contents = [
    ...historyContents,
    {
      role: 'user',
      parts: [{ text: cleanPrompt }],
    },
  ];

  const actionsExecuted = [];
  let groundingSources = [];

  for (let turn = 0; turn <= MAX_TOOL_TURNS; turn += 1) {
    const canOfferTools = workspaceEnabled && turn < MAX_TOOL_TURNS;
    const payload = {
      contents,
      generationConfig: {
        temperature: safeTemperature,
      },
      systemInstruction: {
        parts: [{ text: effectiveSystemPrompt }],
      },
    };

    if (canOfferTools) {
      payload.tools = [
        {
          functionDeclarations: WORKSPACE_TOOL_DECLARATIONS,
        },
      ];
    } else if (enableWebSearch) {
      payload.tools = [{ google_search: {} }];
    }

    const callResult = await callGeminiWithFallback({
      candidates,
      startIndex: activeCandidateIndex,
      apiKey,
      payload,
      thinkingConfigUnsupportedModels,
      lastSuccessfulModel,
    });

    if (callResult?.candidate) {
      activeCandidate = callResult.candidate;
      activeCandidateIndex = callResult.candidateIndex;
    }

    const fallbackUsed = activeCandidate.model !== primaryCandidate.model;

    if (!callResult || callResult.timedOut || callResult.networkError) {
      if (actionsExecuted.some((act) => act?.ok)) {
        return jsonResponse(
          {
            text: buildFallbackSummaryFromActions(actionsExecuted),
            model: activeCandidate.model,
            modelUsed: activeCandidate.model,
            modelTierUsed: activeCandidate.tier,
            modelTierRequested: requestedTier,
            fallbackUsed,
            actionsExecuted,
            workspaceEnabled,
          },
          200
        );
      }

      const triedSummary =
        Array.isArray(callResult?.attemptedModels) &&
        callResult.attemptedModels.length > 1
          ? ` (Model dicuba: ${callResult.attemptedModels.map((item) => item.model).join(' → ')})`
          : '';
      const isTimeout = Boolean(callResult?.timedOut);
      return jsonResponse(
        {
          error: isTimeout
            ? `Model AI "${activeCandidate.model}" mengambil masa terlalu lama untuk membalas.${triedSummary} Sila cuba semula atau pilih mod Seimbang (Flash) / Pantas (Lite).`
            : `Pelayan gagal menghubungi Gemini AI buat sementara waktu.${triedSummary} Sila cuba lagi.`,
          code: isTimeout ? 'AI_TIMEOUT' : 'NETWORK_ERROR',
          model: activeCandidate.model,
          modelUsed: activeCandidate.model,
          modelTierUsed: activeCandidate.tier,
          fallbackUsed,
          actionsExecuted,
        },
        isTimeout ? 504 : 502
      );
    }

    const { upstreamResponse, data, attemptedModels } = callResult;

    if (!upstreamResponse.ok) {
      if (actionsExecuted.some((act) => act?.ok)) {
        return jsonResponse(
          {
            text: buildFallbackSummaryFromActions(actionsExecuted),
            model: activeCandidate.model,
            modelUsed: activeCandidate.model,
            modelTierUsed: activeCandidate.tier,
            modelTierRequested: requestedTier,
            fallbackUsed,
            actionsExecuted,
            workspaceEnabled,
          },
          200
        );
      }

      const apiMessage = data?.error?.message || '';
      const baseError = buildHttpErrorMessage(
        upstreamResponse.status,
        apiMessage,
        activeCandidate.model
      );
      const triedSummary =
        Array.isArray(attemptedModels) && attemptedModels.length > 1
          ? ` (Model dicuba: ${attemptedModels.map((item) => item.model).join(' → ')})`
          : '';
      return jsonResponse(
        {
          error: `${baseError}${triedSummary}`,
          code: 'HTTP_ERROR',
          status: upstreamResponse.status,
          model: activeCandidate.model,
          modelUsed: activeCandidate.model,
          modelTierUsed: activeCandidate.tier,
          fallbackUsed,
          actionsExecuted,
        },
        upstreamResponse.status
      );
    }

    lastSuccessfulModel = activeCandidate.model;

    const extracted = extractPartsInfo(data);
    if (extracted.error) {
      if (actionsExecuted.length > 0) {
        return jsonResponse(
          {
            text: buildFallbackSummaryFromActions(actionsExecuted),
            model: activeCandidate.model,
            modelUsed: activeCandidate.model,
            modelTierUsed: activeCandidate.tier,
            modelTierRequested: requestedTier,
            fallbackUsed,
            actionsExecuted,
            workspaceEnabled,
          },
          200
        );
      }
      return jsonResponse(
        {
          error: extracted.error,
          code: extracted.code,
          model: activeCandidate.model,
          modelUsed: activeCandidate.model,
          modelTierUsed: activeCandidate.tier,
          fallbackUsed,
        },
        extracted.status
      );
    }

    // Jika Gemini memulangkan functionCall dan masih dalam had pusingan alat
    if (extracted.functionCalls.length > 0 && canOfferTools) {
      // Kekalkan objek candidate.content asal sepenuhnya (termasuk semua parts, thought, dan thoughtSignature)
      if (extracted.content && typeof extracted.content === 'object') {
        const preservedContent = extracted.content.role
          ? extracted.content
          : { ...extracted.content, role: 'model' };
        contents.push(preservedContent);
      } else {
        contents.push({
          role: 'model',
          parts: extracted.functionCalls.map((fc) => ({ functionCall: fc })),
        });
      }

      // Jalankan semua panggilan alat Workspace secara serentak menggunakan Promise.all
      const toolResults = await Promise.all(
        extracted.functionCalls.map((fnCall) =>
          executeWorkspaceBridgeTool(bridgeConfig, {
            action: fnCall.name,
            roomKey: cleanRoomKey,
            args: fnCall.args,
            timeoutMs: BRIDGE_SAFETY_TIMEOUT_MS,
          })
        )
      );

      const functionResponseParts = toolResults.map((result, idx) => {
        const fnCall = extracted.functionCalls[idx];
        actionsExecuted.push(result.summary);
        const fnResponse = {
          name: fnCall.name,
          response: result.responsePayload,
        };
        if (fnCall.id) {
          fnResponse.id = fnCall.id;
        }
        return { functionResponse: fnResponse };
      });

      contents.push({
        role: 'user',
        parts: functionResponseParts,
      });

      continue;
    }

    // Jawapan teks akhir diterima
    groundingSources = extractGroundingSources(data);
    const finalText =
      extracted.text || buildFallbackSummaryFromActions(actionsExecuted);

    return jsonResponse(
      {
        text: finalText,
        model: activeCandidate.model,
        modelUsed: activeCandidate.model,
        modelTierUsed: activeCandidate.tier,
        modelTierRequested: requestedTier,
        fallbackUsed,
        actionsExecuted,
        groundingSources,
        workspaceEnabled,
      },
      200
    );
  }

  return jsonResponse(
    {
      text: buildFallbackSummaryFromActions(actionsExecuted),
      model: activeCandidate.model,
      modelUsed: activeCandidate.model,
      modelTierUsed: activeCandidate.tier,
      modelTierRequested: requestedTier,
      fallbackUsed: activeCandidate.model !== primaryCandidate.model,
      actionsExecuted,
      workspaceEnabled,
    },
    200
  );
}

export default async (request, _context) => {
  try {
    return await handleGeminiRequest(request);
  } catch (err) {
    console.error('[gemini-edge] Ralat dalaman tidak dijangka:', err);
    return jsonResponse(
      {
        error: `Ralat dalaman pelayan AI: ${err?.message || 'Tidak diketahui.'}`,
        code: 'EDGE_INTERNAL_ERROR',
      },
      500
    );
  }
};

export const config = {
  path: '/api/gemini',
};
