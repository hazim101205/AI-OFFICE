const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const MAX_TOOL_TURNS = 4;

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
      'Senaraikan fail dan subfolder yang berada dalam folder Google Drive bilik staf ini.',
    parameters: {
      type: 'OBJECT',
      properties: {
        limit: {
          type: 'INTEGER',
          description:
            'Bilangan maksimum fail atau subfolder untuk disenaraikan (pilihan, contoh: 20).',
        },
      },
    },
  },
  {
    name: 'read_drive_file',
    description:
      'Baca kandungan teks Google Docs atau Google Sheets yang berada dalam folder Google Drive bilik staf ini.',
    parameters: {
      type: 'OBJECT',
      properties: {
        fileName: {
          type: 'STRING',
          description:
            'Nama tepat atau sebahagian nama fail Google Docs atau Google Sheets dalam folder bilik ini.',
        },
      },
      required: ['fileName'],
    },
  },
  {
    name: 'create_drive_doc',
    description:
      'Cipta fail Google Docs baharu dalam folder Google Drive bilik staf ini dan pulangkan pautan URL dokumen tersebut.',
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

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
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

function getWorkspaceBridgeConfig() {
  const url =
    typeof process.env.WORKSPACE_BRIDGE_URL === 'string'
      ? process.env.WORKSPACE_BRIDGE_URL.trim()
      : '';
  const secret =
    typeof process.env.WORKSPACE_BRIDGE_SECRET === 'string'
      ? process.env.WORKSPACE_BRIDGE_SECRET.trim()
      : '';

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
  if (roomKey) {
    contextLines.push(`- Kunci bilik Google Drive (roomKey): "${roomKey}".`);
  }

  if (workspaceEnabled) {
    contextLines.push(
      `- Status alat Google Workspace: AKTIF. Anda boleh memanggil alat Drive, Calendar, dan Tasks secara terus apabila diminta pengguna.`
    );
    contextLines.push(
      `- Jika mencipta dokumen Google Docs baharu (create_drive_doc), wajib sertakan pautan URL penuh dokumen tersebut dalam jawapan akhir anda (contoh: [Tajuk Dokumen](https://...)).`
    );
  } else {
    contextLines.push(
      `- Status alat Google Workspace: TIDAK DIAKTIFKAN pada pelayan ini (WORKSPACE_BRIDGE_URL / WORKSPACE_BRIDGE_SECRET belum ditetapkan). Jangan dakwa anda telah mengubah Drive, Calendar, atau Tasks secara langsung; bantu pengguna dengan draf teks yang sedia disalin dan maklumkan secara ringkas jika perlu.`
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
    sanitizeHttpUrl(data.htmlLink) ||
    sanitizeHttpUrl(data.eventUrl) ||
    sanitizeHttpUrl(data.link) ||
    sanitizeHttpUrl(nested.url) ||
    sanitizeHttpUrl(nested.docUrl) ||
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
    if (items) {
      detail = `${items.length} item ditemui`;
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

async function executeWorkspaceBridgeTool(bridgeConfig, { action, roomKey, args }) {
  if (!ALLOWED_TOOL_NAMES.has(action)) {
    const errorObj = {
      ok: false,
      error: `Alat "${action}" tidak dibenarkan.`,
    };
    return {
      ok: false,
      responsePayload: errorObj,
      summary: summarizeActionExecution(action, args, errorObj, false),
    };
  }

  const cleanArgs = args && typeof args === 'object' ? args : {};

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
        roomKey,
        args: cleanArgs,
      }),
      redirect: 'follow',
    });
  } catch (err) {
    const errorObj = {
      ok: false,
      error: `Gagal menghubungi Google Workspace Bridge: ${err?.message || 'Ralat rangkaian.'}`,
    };
    return {
      ok: false,
      responsePayload: errorObj,
      summary: summarizeActionExecution(action, cleanArgs, errorObj, false),
    };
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
    lines.push(`- **${act.action}** [${statusText}]${titlePart}${detailPart}${urlPart}`);
  }
  return lines.join('\n');
}

async function callGeminiGenerateContent({ endpoint, apiKey, payload }) {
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
    return {
      errorResponse: jsonResponse(
        {
          error:
            'Pelayan gagal menghubungi Gemini AI buat sementara waktu. Sila cuba lagi.',
          code: 'NETWORK_ERROR',
        },
        502
      ),
    };
  }

  let data = null;
  try {
    data = await upstreamResponse.json();
  } catch {
    data = null;
  }

  return { upstreamResponse, data };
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
  const cleanRoomKey =
    typeof body?.roomKey === 'string' ? body.roomKey.trim() : '';
  const cleanStaffName =
    typeof body?.staffName === 'string' ? body.staffName.trim() : '';
  const cleanNowIso =
    typeof body?.nowIso === 'string' && body.nowIso.trim()
      ? body.nowIso.trim()
      : getMalaysiaIsoNow();

  const targetModel = resolveModel(body?.model);
  const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(targetModel)}:generateContent`;

  const bridgeConfig = getWorkspaceBridgeConfig();
  const workspaceEnabled = Boolean(bridgeConfig);

  const effectiveSystemPrompt = buildEffectiveSystemPrompt({
    systemPrompt: cleanSystemPrompt,
    roomKey: cleanRoomKey,
    staffName: cleanStaffName,
    nowIso: cleanNowIso,
    workspaceEnabled,
  });

  const contents = [
    {
      role: 'user',
      parts: [{ text: cleanPrompt }],
    },
  ];

  const actionsExecuted = [];

  for (let turn = 0; turn <= MAX_TOOL_TURNS; turn += 1) {
    const canOfferTools = workspaceEnabled && turn < MAX_TOOL_TURNS;
    const payload = {
      contents,
      generationConfig: {
        temperature: 0.7,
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
    }

    const { errorResponse, upstreamResponse, data } =
      await callGeminiGenerateContent({
        endpoint,
        apiKey,
        payload,
      });

    if (errorResponse) {
      return errorResponse;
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
          actionsExecuted,
        },
        upstreamResponse.status
      );
    }

    const extracted = extractPartsInfo(data);
    if (extracted.error) {
      if (actionsExecuted.length > 0) {
        return jsonResponse(
          {
            text: buildFallbackSummaryFromActions(actionsExecuted),
            model: targetModel,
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
        },
        extracted.status
      );
    }

    // Jika Gemini memulangkan functionCall dan masih dalam had pusingan alat
    if (extracted.functionCalls.length > 0 && canOfferTools) {
      // Kekalkan content asal model (termasuk sebarang thoughtSignature jika ada)
      contents.push(
        extracted.content || {
          role: 'model',
          parts: extracted.functionCalls.map((fc) => ({ functionCall: fc })),
        }
      );

      const functionResponseParts = [];

      for (const fnCall of extracted.functionCalls) {
        const result = await executeWorkspaceBridgeTool(bridgeConfig, {
          action: fnCall.name,
          roomKey: cleanRoomKey,
          args: fnCall.args,
        });

        actionsExecuted.push(result.summary);
        functionResponseParts.push({
          functionResponse: {
            name: fnCall.name,
            response: result.responsePayload,
          },
        });
      }

      contents.push({
        role: 'user',
        parts: functionResponseParts,
      });

      continue;
    }

    // Jawapan teks akhir diterima
    const finalText =
      extracted.text || buildFallbackSummaryFromActions(actionsExecuted);

    return jsonResponse(
      {
        text: finalText,
        model: targetModel,
        actionsExecuted,
        workspaceEnabled,
      },
      200
    );
  }

  return jsonResponse(
    {
      text: buildFallbackSummaryFromActions(actionsExecuted),
      model: targetModel,
      actionsExecuted,
      workspaceEnabled,
    },
    200
  );
}
