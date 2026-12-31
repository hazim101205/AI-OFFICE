const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export function getGeminiModel() {
  const raw = import.meta.env.VITE_GEMINI_MODEL;
  return typeof raw === 'string' && raw.trim() ? raw.trim() : DEFAULT_GEMINI_MODEL;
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
 * Mendapatkan kunci API Gemini daripada pemboleh ubah persekitaran Vite.
 */
export function getGeminiApiKey() {
  const raw = import.meta.env.VITE_GEMINI_API_KEY;
  return typeof raw === 'string' ? raw.trim() : '';
}

/**
 * Menyemak sama ada kunci API Gemini telah ditetapkan dengan nilai yang sah.
 */
export function isApiKeyConfigured() {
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
        .map((part) => (typeof part?.text === 'string' ? part.text : ''))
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
 * Memanggil Gemini REST API (generateContent) menggunakan fetch biasa.
 *
 * @param {object} options
 * @param {string} options.prompt - Arahan tugas daripada pengguna.
 * @param {string} [options.systemPrompt] - System instruction mengikut peranan staf.
 * @param {string} [options.model] - Nama model Gemini (lalai: VITE_GEMINI_MODEL atau gemini-3.5-flash-lite).
 * @param {AbortSignal} [options.signal] - Isyarat pembatalan fetch jika tugas dibatalkan.
 * @returns {Promise<{ text: string, model: string }>}
 */
export async function generateStaffReply({
  prompt,
  systemPrompt = '',
  model,
  signal,
}) {
  const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
  if (!cleanPrompt) {
    throw new AIServiceError('Sila taip arahan tugas terlebih dahulu.', {
      code: 'EMPTY_PROMPT',
    });
  }

  if (!isApiKeyConfigured()) {
    throw new AIServiceError(
      'Kunci API Gemini (VITE_GEMINI_API_KEY) belum ditetapkan. Sila tambah kunci API dalam fail .env dan mulakan semula pelayan Vite.',
      { code: 'MISSING_API_KEY' }
    );
  }

  const apiKey = getGeminiApiKey();
  const targetModel =
    (typeof model === 'string' && model.trim()) || getGeminiModel();
  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(targetModel)}:generateContent`;

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [{ text: cleanPrompt }],
      },
    ],
    generationConfig: {
      temperature: 0.7,
    },
  };

  if (systemPrompt && systemPrompt.trim()) {
    payload.systemInstruction = {
      parts: [{ text: systemPrompt.trim() }],
    };
  }

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new AIServiceError('Permintaan AI telah dibatalkan.', {
        code: 'ABORTED',
        cause: err,
      });
    }
    throw new AIServiceError(
      'Gagal menghubungi pelayan Gemini AI. Sila semak sambungan internet anda dan cuba lagi.',
      { code: 'NETWORK_ERROR', cause: err }
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const apiMessage = data?.error?.message || '';
    throw new AIServiceError(
      buildHttpErrorMessage(response.status, apiMessage, targetModel),
      {
        code: 'HTTP_ERROR',
        status: response.status,
      }
    );
  }

  const text = extractReplyText(data);
  return {
    text,
    model: targetModel,
  };
}
