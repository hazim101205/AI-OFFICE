const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const PLACEHOLDER_KEYS = new Set([
  'masukkan_kunci_api_gemini_anda',
  'your_gemini_api_key',
  'YOUR_API_KEY',
]);

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: JSON_HEADERS,
  });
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

function extractReplyText(data) {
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

  const parts = candidate.content?.parts;
  const text = Array.isArray(parts)
    ? parts
        .map((part) => (typeof part?.text === 'string' ? part.text : ''))
        .join('')
        .trim()
    : '';

  if (!text) {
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

  return { text };
}

function resolveModel(requestedModel) {
  if (
    typeof requestedModel === 'string' &&
    /^[a-zA-Z0-9._-]+$/.test(requestedModel.trim())
  ) {
    return requestedModel.trim();
  }
  const envModel = process.env.GEMINI_MODEL;
  if (typeof envModel === 'string' && envModel.trim()) {
    return envModel.trim();
  }
  return DEFAULT_GEMINI_MODEL;
}

export default async function handler(request) {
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

  const apiKey =
    typeof process.env.GEMINI_API_KEY === 'string'
      ? process.env.GEMINI_API_KEY.trim()
      : '';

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
  const targetModel = resolveModel(body?.model);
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

  if (cleanSystemPrompt) {
    payload.systemInstruction = {
      parts: [{ text: cleanSystemPrompt }],
    };
  }

  let upstreamResponse;
  try {
    upstreamResponse = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    return jsonResponse(
      {
        error:
          'Pelayan gagal menghubungi Gemini AI buat sementara waktu. Sila cuba lagi.',
        code: 'NETWORK_ERROR',
      },
      502
    );
  }

  let data = null;
  try {
    data = await upstreamResponse.json();
  } catch {
    data = null;
  }

  if (!upstreamResponse.ok) {
    const apiMessage = data?.error?.message || '';
    return jsonResponse(
      {
        error: buildHttpErrorMessage(
          upstreamResponse.status,
          apiMessage,
          targetModel
        ),
        code: 'HTTP_ERROR',
        status: upstreamResponse.status,
      },
      upstreamResponse.status
    );
  }

  const extracted = extractReplyText(data);
  if (extracted.error) {
    return jsonResponse(
      {
        error: extracted.error,
        code: extracted.code,
      },
      extracted.status
    );
  }

  return jsonResponse(
    {
      text: extracted.text,
      model: targetModel,
    },
    200
  );
}
