import { generateStaffReply } from './aiService.js';

/**
 * Enjin Kolaborasi Berbilang-Ejen (Multi-Agent Collaboration) &
 * Enjin Deep Research Jangka Panjang (Iterative Multi-Agent Research Relay).
 *
 * Direka khas supaya:
 * 1. Prompt yang melibatkan lebih daripada satu kepakaran mencetuskan kolaborasi sebenar
 *    antara staf AI (masing-masing menggunakan systemPrompt & alat Workspace sendiri,
 *    kemudian saling bertukar pandangan dan merumus keputusan bersama).
 * 2. Mod Deep Research menjalankan pertukaran maklumat berperingkat (4–8 pusingan)
 *    dengan peranan epistemik berbeza (Pemeta Sudut, Peneroka Fakta, Pencari Sudut Unik,
 *    Pengkritik/Devil's Advocate, Sintesis Kajian Kes) supaya walaupun menggunakan model
 *    rendah (Lite/Flash), hasil kajian tetap mendalam, tajam, dan penuh penemuan menarik.
 */

const STAFF_KEYWORDS = {
  boss: [
    'boss',
    'ketua',
    'taklimat',
    'briefing',
    'agih',
    'agihan',
    'selaras',
    'delegasi',
    'strategi keseluruhan',
    'keutamaan hari ini',
    'semua jabatan',
    'mesyuarat',
    'panggil mesyuarat',
    'executive',
  ],
  aiman: [
    'srm',
    'rakan muda',
    'logistik',
    'inventori',
    'peralatan',
    'aset',
    'pinjaman',
    'dewan',
    'pengangkutan',
    'exco',
    'mt',
    'minit mesyuarat',
    'surat rasmi',
    'memo',
    'kelab',
    'persatuan',
    'dokumentasi',
    'jadual kelab',
  ],
  haziq: [
    'sjk',
    'sentuhan jiwa',
    'komuniti',
    'fasa projek',
    'perancangan fasa',
    'kemajuan',
    'progress',
    'milestone',
    'laporan projek',
    'laporan kemajuan',
    'gantt',
    'kanban',
    'ajk',
    'penajaan',
    'tentatif',
    'protokol',
    'projek',
    'program',
    'kertas kerja',
    'pengarah',
    'bidder',
  ],
  aina: [
    'kuliah',
    'tugasan kuliah',
    'nota',
    'utm',
    'akademik',
    'kuiz',
    'exam',
    'peperiksaan',
    'gim',
    'gym',
    'workout',
    'senaman',
    'larian',
    'running',
    'jogging',
    'kalori',
    'protein',
    'diet',
    'makro',
    'tidur',
    'sleep',
    'kesihatan',
    'jadual',
    'kalendar',
    'calendar',
    'tasks',
    'personal',
  ],
  lina: [
    'kod',
    'code',
    'coding',
    'debug',
    'debugging',
    'bug',
    'ralat',
    'error',
    'javascript',
    'python',
    'html',
    'css',
    'react',
    'vite',
    'three.js',
    'api',
    'rangkaian',
    'network',
    'dns',
    'cors',
    'server',
    'linux',
    'docker',
    'sistem',
    'system',
    'deploy',
    'netlify',
    'git',
    'skrip',
    'script',
  ],
  mira: [
    'kajian pantas',
    'banding',
    'perbandingan',
    'kewangan',
    'bajet',
    'budget',
    'belanjawan',
    'kos',
    'perbelanjaan',
    'simpanan',
    'roi',
    'tunai',
    'duit',
    'harga',
    'mcp',
    'integrasi',
    'webhook',
    'automasi',
    'alat',
    'tools',
    'plugin',
  ],
};

const WORKSPACE_TOPIC_REGEX =
  /\b(drive|folder|fail|file|dokumen|doc|kertas kerja|proposal|pengarah|sjk|srm|personal|kalendar|calendar|jadual saya|google tasks|tugasan saya|semak fail|review .* (fail|dokumen|kertas kerja|folder))\b/i;

const COLLAB_TRIGGER_REGEX =
  /\b(bekerjasama|kolaborasi|bincang|berbincang|gabung|bersama|pasukan|semua staf|semua ai|semua orang|team|mesyuarat|huddle|agih|agihan|rancang lengkap|pelan menyeluruh|end[- ]to[- ]end|dari awal sampai akhir)\b/i;

function sleepAbortable(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Operasi dibatalkan.'));
      return;
    }
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Operasi dibatalkan.'));
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

function isAbortError(err, signal) {
  return (
    Boolean(signal?.aborted) ||
    err?.code === 'ABORTED' ||
    err?.name === 'AbortError' ||
    /dibatalkan/i.test(err?.message || '')
  );
}

/**
 * Menjalankan panggilan AI yang tahan ralat 429/sementara:
 * jika gagal, tunggu seketika & cuba semula dengan tier 'lite' (dan tanpa carian web jika perlu).
 */
async function resilientStaffCall(params, { signal, onRetry } = {}) {
  try {
    return await generateStaffReply({ ...params, signal });
  } catch (err) {
    if (isAbortError(err, signal)) throw err;
    const isRateLimit = err?.status === 429 || /429|had kadar|quota/i.test(err?.message || '');
    if (typeof onRetry === 'function') {
      onRetry({ err, isRateLimit });
    }
    await sleepAbortable(isRateLimit ? 2800 : 1400, signal);
    return generateStaffReply({
      ...params,
      modelTier: 'lite',
      enableWebSearch: false,
      signal,
    });
  }
}

function buildLocalFallbackReport(topic, boardNotes, uniqueSources, reasonNote = '') {
  const sections = [
    `## Ringkasan Dapatan Deep Research: ${topic}`,
    reasonNote
      ? `> **Nota Sistem:** ${reasonNote} Laporan di bawah disusun terus daripada semua ${boardNotes.length} pusingan penemuan pasukan AI yang berjaya dikumpul.`
      : `> Laporan ini menghimpunkan hasil daripada **${boardNotes.length} pusingan** pertukaran maklumat pasukan AI-OFFICE.`,
  ];

  boardNotes.forEach((n) => {
    sections.push(`### Pusingan ${n.round} · ${n.staffName} (${n.roleTitle})\n\n${n.text}`);
  });

  if (uniqueSources.length > 0) {
    sections.push(
      `## Rujukan & Sumber Web\n\n${uniqueSources
        .map((s, idx) => `${idx + 1}. [${s.title}](${s.url})`)
        .join('\n')}`
    );
  }

  return sections.join('\n\n---\n\n');
}

function extractBubbleSnippet(text, maxLen = 78) {
  if (!text) return 'Sedang berkongsi dapatan...';
  const cleaned = String(text)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`[\]()]/g, ' ')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Berkongsi dapatan kepada pasukan...';
  const firstSentence = cleaned.split(/(?<=[.!?])\s+/)[0] || cleaned;
  const candidate = firstSentence.length >= 22 ? firstSentence : cleaned;
  return candidate.length > maxLen
    ? `${candidate.slice(0, maxLen - 1).trim()}…`
    : candidate;
}

function tryParseJsonBlock(rawText) {
  if (!rawText) return null;
  const fenceMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : rawText.trim();
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) return null;
  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  } catch {
    return null;
  }
}

export function detectExplicitMentions(prompt, staffConfigs) {
  const lower = String(prompt || '').toLowerCase();
  if (/@(semua|all|team|pasukan)\b/i.test(lower)) {
    return staffConfigs.map((c) => c.id);
  }
  const mentioned = [];
  for (const cfg of staffConfigs) {
    const pattern = new RegExp(`@${cfg.id}\\b|@${cfg.name.toLowerCase()}\\b`, 'i');
    if (pattern.test(lower)) {
      mentioned.push(cfg.id);
    }
  }
  return mentioned;
}

function heuristicRoute(prompt, staffConfigs, forceCollab = false) {
  const lower = String(prompt || '').toLowerCase();
  const scores = staffConfigs.map((cfg) => {
    const kws = STAFF_KEYWORDS[cfg.id] || [];
    let score = 0;
    for (const kw of kws) {
      if (lower.includes(kw)) score += 2;
    }
    if (lower.includes(cfg.name.toLowerCase())) score += 4;
    return { id: cfg.id, score };
  });

  scores.sort((a, b) => b.score - a.score);
  const matched = scores.filter((s) => s.score > 0).map((s) => s.id);
  const explicitCollabCue = COLLAB_TRIGGER_REGEX.test(lower);

  if (forceCollab || explicitCollabCue) {
    let picked = matched.slice(0, 4);
    if (!picked.includes('boss') && staffConfigs.some((c) => c.id === 'boss')) {
      picked = ['boss', ...picked.slice(0, 3)];
    }
    if (picked.length < 3) {
      // Pilih pasukan teras pelbagai disiplin diketuai Boss Besar
      const defaults = ['boss', 'haziq', 'aiman', 'mira', 'lina', 'aina'];
      for (const id of defaults) {
        if (!picked.includes(id) && staffConfigs.some((c) => c.id === id)) {
          picked.push(id);
        }
        if (picked.length >= 3) break;
      }
    }
    return {
      needsCollaboration: true,
      participants: picked,
      leadId: picked.includes('boss') ? 'boss' : picked[0],
      reason: 'Boss Besar memanggil mesyuarat pasukan bagi menggabungkan kepakaran beberapa staf AI.',
      subtasks: Object.fromEntries(
        picked.map((id) => {
          const cfg = staffConfigs.find((c) => c.id === id);
          return [
            id,
            id === 'boss'
              ? 'Selaraskan objektif utama, semak keutamaan, dan agihkan fokus tugasan kepada pasukan.'
              : `Sumbangkan kepakaran anda sebagai ${cfg?.role || id} untuk arahan pengguna ini.`,
          ];
        })
      ),
    };
  }

  if (matched.length >= 2) {
    let picked = matched.slice(0, 3);
    if (!picked.includes('boss') && staffConfigs.some((c) => c.id === 'boss')) {
      picked = ['boss', ...picked.slice(0, 3)];
    }
    return {
      needsCollaboration: true,
      participants: picked,
      leadId: picked.includes('boss') ? 'boss' : picked[0],
      reason: 'Prompt merentasi beberapa bidang kepakaran — Boss Besar menyelaras perbincangan di Bilik Mesyuarat.',
      subtasks: Object.fromEntries(
        picked.map((id) => {
          const cfg = staffConfigs.find((c) => c.id === id);
          return [
            id,
            id === 'boss'
              ? 'Buka perbincangan, selaraskan peranan, dan pastikan hasil pasukan tersusun.'
              : `Fokus pada bahagian ${cfg?.role || id} bagi tugasan ini.`,
          ];
        })
      ),
    };
  }

  const singleId = matched[0] || 'boss';
  return {
    needsCollaboration: false,
    participants: [singleId],
    leadId: singleId,
    reason: 'Tugas paling sesuai dikendalikan oleh pakar bidang ini.',
    subtasks: {
      [singleId]: prompt,
    },
  };
}

/**
 * Menentukan staf AI mana yang patut menjawab atau bekerjasama untuk prompt dalam saluran "Semua AI".
 */
export async function planTeamApproach({
  prompt,
  staffConfigs,
  selectedIds = [],
  forceCollab = false,
  modelTier = 'lite',
  signal,
}) {
  const validIds = new Set(staffConfigs.map((c) => c.id));
  const explicitMentions = detectExplicitMentions(prompt, staffConfigs);
  const manualIds =
    selectedIds.length > 0
      ? selectedIds.filter((id) => validIds.has(id))
      : explicitMentions;

  // Jika pengguna pilih tepat 1 staf dan tidak paksa kolaborasi
  // (Kecuali jika @Boss diminta mengagih tugas / memanggil mesyuarat pasukan!)
  const bossDelegating =
    manualIds.length === 1 &&
    manualIds[0] === 'boss' &&
    COLLAB_TRIGGER_REGEX.test(prompt);

  if (manualIds.length === 1 && !forceCollab && !bossDelegating) {
    const id = manualIds[0];
    return {
      needsCollaboration: false,
      participants: [id],
      leadId: id,
      reason: 'Staf dipilih secara langsung oleh pengguna.',
      subtasks: { [id]: prompt },
    };
  }

  // Cuba rancang dengan LLM pantas (lite) untuk pembahagian tugas yang bijak
  const rosterSummary = staffConfigs
    .map((c) => `- ${c.id} (${c.name} — ${c.role}; Drive: ${c.driveFolderName})`)
    .join('\n');

  const forcedConstraint =
    manualIds.length >= 2
      ? `Pengguna secara khusus memilih peserta berikut: ${manualIds.join(', ')}. Wajib gunakan peserta ini dan tetapkan needsCollaboration = true.`
      : forceCollab
        ? `Pengguna mengaktifkan MOD KOLABORASI. Wajib pilih antara 2 hingga 4 staf paling relevan dan tetapkan needsCollaboration = true.`
        : `Tentukan sama ada arahan ini cukup dijawab oleh 1 staf sahaja (needsCollaboration: false) ATAU benar-benar lebih baik jika 2 hingga 4 staf bekerjasama (needsCollaboration: true — contohnya merancang program + promosi + jadual, semak pelbagai fail, atau strategi menyeluruh).`;

  const plannerPrompt = `Analisis arahan pengguna berikut dan pulangkan HANYA JSON sah tanpa teks tambahan:
Arahan pengguna: "${prompt}"

Senarai staf AI yang ada:
${rosterSummary}

Peraturan:
${forcedConstraint}

Format JSON wajib:
{
  "needsCollaboration": true/false,
  "leadId": "id_staf_ketua",
  "participants": ["id1", "id2"],
  "reason": "Sebab ringkas 1 ayat dalam Bahasa Melayu",
  "subtasks": {
    "id1": "Arahan khusus dan konkrit untuk staf ini",
    "id2": "Arahan khusus dan konkrit untuk staf ini"
  }
}`;

  try {
    const planRes = await generateStaffReply({
      prompt: plannerPrompt,
      systemPrompt:
        'Anda ialah Penyelaras Tugas Ibu Pejabat AI-OFFICE. Pulangkan JSON tulen sahaja untuk memilih staf dan membahagi subtugas dengan tepat.',
      staffName: 'Penyelaras AI-OFFICE',
      modelTier: modelTier === 'pro' ? 'flash' : 'lite',
      temperature: 0.2,
      disableWorkspaceTools: true,
      signal,
    });

    const parsed = tryParseJsonBlock(planRes.text);
    if (parsed && Array.isArray(parsed.participants)) {
      let participants = parsed.participants
        .map((id) => String(id || '').toLowerCase().trim())
        .filter((id) => validIds.has(id));
      participants = [...new Set(participants)];

      if (manualIds.length >= 2) {
        participants = manualIds;
      }

      if (participants.length === 0) {
        return heuristicRoute(prompt, staffConfigs, forceCollab);
      }

      const needsCollaboration =
        Boolean(forceCollab) ||
        manualIds.length >= 2 ||
        (Boolean(parsed.needsCollaboration) && participants.length >= 2);

      if (needsCollaboration && participants.length < 2) {
        return heuristicRoute(prompt, staffConfigs, true);
      }

      const finalParticipants = needsCollaboration
        ? participants.slice(0, 6)
        : [participants[0]];

      const leadId =
        parsed.leadId && finalParticipants.includes(parsed.leadId)
          ? parsed.leadId
          : finalParticipants.includes('boss')
            ? 'boss'
            : finalParticipants[0];

      const subtasks = {};
      for (const pid of finalParticipants) {
        const cfg = staffConfigs.find((c) => c.id === pid);
        const rawSub =
          parsed.subtasks && typeof parsed.subtasks[pid] === 'string'
            ? parsed.subtasks[pid].trim()
            : '';
        subtasks[pid] =
          rawSub ||
          `Sumbangkan kepakaran anda sebagai ${cfg?.role || pid} bagi arahan pengguna ini.`;
      }

      return {
        needsCollaboration,
        participants: finalParticipants,
        leadId,
        reason:
          typeof parsed.reason === 'string' && parsed.reason.trim()
            ? parsed.reason.trim()
            : 'Pembahagian tugas pasukan selesai.',
        subtasks,
      };
    }
  } catch (err) {
    if (err?.code === 'ABORTED') throw err;
  }

  // Fallback heuristik jika planner JSON gagal
  const fallback = heuristicRoute(prompt, staffConfigs, forceCollab);
  if (manualIds.length >= 2) {
    fallback.needsCollaboration = true;
    fallback.participants = manualIds;
    fallback.leadId = manualIds[0];
    fallback.subtasks = Object.fromEntries(
      manualIds.map((id) => {
        const cfg = staffConfigs.find((c) => c.id === id);
        return [
          id,
          `Sumbangkan kepakaran anda sebagai ${cfg?.role || id} untuk arahan ini.`,
        ];
      })
    );
  }
  return fallback;
}

/**
 * Menjalankan kolaborasi sebenar berbilang staf AI:
 * Pusingan 1: Setiap staf menyumbang mengikut kepakaran & alat Google Workspace bilik masing-masing
 *             (sambil membaca sumbangan rakan sebelumnya).
 * Pusingan 2: Perbincangan silang (Peer Review & Penyelarasan) antara staf AI.
 * Pusingan 3: Ketua pasukan merumuskan pelan/jawapan akhir yang padu.
 */
export async function runCollaborativeTask({
  prompt,
  plan,
  staffConfigs,
  modelTierOverride = 'auto',
  signal,
  onEvent,
}) {
  const configById = new Map(staffConfigs.map((c) => [c.id, c]));
  const participants = plan.participants
    .map((id) => configById.get(id))
    .filter(Boolean);

  if (participants.length === 0) {
    throw new Error('Tiada peserta staf AI ditemui untuk kolaborasi.');
  }

  const leadCfg = configById.get(plan.leadId) || participants[0];
  const teamRosterLine = participants
    .map((p) => `${p.name} (${p.role})`)
    .join(', ');

  const exchanges = [];
  const allActionsExecuted = [];
  const allSources = [];
  let lastModelUsed = '';
  let lastTierUsed = 'flash';
  let anyFallback = false;

  const emit = (payload) => {
    if (typeof onEvent === 'function') onEvent(payload);
  };

  const resolveTierFor = (cfg) => {
    if (
      modelTierOverride === 'pro' ||
      modelTierOverride === 'flash' ||
      modelTierOverride === 'lite'
    ) {
      return modelTierOverride;
    }
    return cfg.defaultModelTier || 'flash';
  };

  const delegationItems = participants.map((p) => ({
    staffId: p.id,
    name: p.name,
    role: p.role,
    accentColor: p.accentColor,
    task: plan.subtasks?.[p.id] || `Sumbangan kepakaran ${p.role}`,
    status: 'pending',
  }));

  emit({
    type: 'collab_plan',
    participants: participants.map((p) => p.id),
    leadId: leadCfg.id,
    reason: plan.reason,
    delegations: delegationItems,
    totalSteps: participants.length + Math.min(participants.length, 3) + 1,
  });

  // --- PUSINGAN 1: Sumbangan Kepakaran & Semakan Workspace ---
  const round1Notes = [];
  for (let i = 0; i < participants.length; i += 1) {
    if (signal?.aborted) throw new Error('Kolaborasi dibatalkan.');
    const staff = participants[i];
    const nextStaff = participants[(i + 1) % participants.length];
    const subtask = plan.subtasks?.[staff.id] || prompt;

    emit({
      type: 'step_start',
      stage: 'Pusingan 1 · Sumbangan Pakar',
      stepIndex: i + 1,
      speakerId: staff.id,
      targetId: nextStaff.id,
      statusText: `${staff.name} sedang menganalisis bahagian ${staff.role}...`,
    });

    const priorContext =
      round1Notes.length > 0
        ? `\n\n[Dapatan Rakan Pasukan Setakat Ini]\n${round1Notes
            .map((n) => `• ${n.name} (${n.role}):\n${n.text.slice(0, 1200)}`)
            .join('\n\n')}`
        : '';

    const turnPrompt = `[SESI KOLABORASI PASUKAN AI-OFFICE — PUSINGAN 1]
Ahli pasukan terlibat: ${teamRosterLine}
Ketua penyelaras: ${leadCfg.name}

Arahan asal pengguna:
"${prompt}"

Fokus tugasan anda (${staff.name} — ${staff.role}):
${subtask}${priorContext}

Arahan tindak balas:
1. Jika perlu menyemak fail Google Drive bilik anda, kalendar, atau tugasan, gunakan alat Google Workspace anda sekarang.
2. Berikan input yang konkrit, spesifik, dan membina daripada sudut kepakaran anda.
3. Jika ada rakan yang sudah berkongsi di atas, sahut atau sambung idea mereka secara langsung (sebut nama mereka).
4. Kekalkan jawapan padat dan berstruktur (maksimum ~220 patah perkataan) supaya mudah dibincangkan pada pusingan seterusnya.`;

    if (i > 0) {
      await sleepAbortable(850, signal);
    }

    let res;
    try {
      res = await resilientStaffCall(
        {
          prompt: turnPrompt,
          systemPrompt: staff.systemPrompt,
          roomKey: staff.roomKey,
          staffName: staff.name,
          modelTier: resolveTierFor(staff),
          temperature: staff.temperature,
        },
        {
          signal,
          onRetry: () => {
            emit({
              type: 'step_start',
              stage: 'Pusingan 1 · Cuba Semula (Lite)',
              stepIndex: i + 1,
              speakerId: staff.id,
              targetId: nextStaff.id,
              statusText: `Had kadar sementara dikesan — ${staff.name} menyambung dengan mod Pantas (Lite)...`,
            });
          },
        }
      );
    } catch (err) {
      if (isAbortError(err, signal)) throw err;
      if (round1Notes.length === 0 && i === participants.length - 1) throw err;
      res = {
        text: `*(Nota: ${staff.name} menghadapi had kadar API sementara pada pusingan ini dan menyerahkan kesinambungan kepada rakan pasukan.)*`,
        modelUsed: lastModelUsed || 'fallback',
        modelTierUsed: 'lite',
        fallbackUsed: true,
        actionsExecuted: [],
        groundingSources: [],
      };
    }

    lastModelUsed = res.modelUsed || res.model || lastModelUsed;
    lastTierUsed = res.modelTierUsed || lastTierUsed;
    if (res.fallbackUsed) anyFallback = true;
    if (Array.isArray(res.actionsExecuted)) {
      allActionsExecuted.push(...res.actionsExecuted);
    }
    if (Array.isArray(res.groundingSources)) {
      allSources.push(...res.groundingSources);
    }

    const entry = {
      round: 1,
      stageLabel: 'Pusingan 1 · Sumbangan Pakar',
      fromId: staff.id,
      fromName: staff.name,
      fromRole: staff.role,
      fromColor: staff.accentColor,
      toId: nextStaff.id,
      toName: nextStaff.name,
      text: res.text,
      bubbleSnippet: extractBubbleSnippet(res.text),
      modelUsed: res.modelUsed || res.model,
      actionsExecuted: res.actionsExecuted || [],
    };
    round1Notes.push({ name: staff.name, role: staff.role, text: res.text });
    exchanges.push(entry);

    emit({
      type: 'exchange',
      exchange: entry,
    });
  }

  // --- PUSINGAN 2: Perbincangan Silang & Semakan Rakan (Peer Cross-Talk) ---
  const discussants = participants.slice(0, Math.min(participants.length, 3));
  const round2Notes = [];

  for (let i = 0; i < discussants.length; i += 1) {
    if (signal?.aborted) throw new Error('Kolaborasi dibatalkan.');
    const staff = discussants[i];
    const target =
      discussants[(i + 1) % discussants.length] || leadCfg;

    emit({
      type: 'step_start',
      stage: 'Pusingan 2 · Perbincangan & Penyelarasan',
      stepIndex: participants.length + i + 1,
      speakerId: staff.id,
      targetId: target.id,
      statusText: `${staff.name} sedang berbincang & menyemak cadangan ${target.name}...`,
    });

    const teamBoard = round1Notes
      .map((n) => `• ${n.name} (${n.role}):\n${n.text.slice(0, 950)}`)
      .join('\n\n');
    const priorCrossTalk =
      round2Notes.length > 0
        ? `\n\n[Respons Perbincangan Pusingan 2]\n${round2Notes
            .map((n) => `• ${n.name}: ${n.text.slice(0, 600)}`)
            .join('\n')}`
        : '';

    const reviewPrompt = `[SESI KOLABORASI PASUKAN — PUSINGAN 2: PERBINCANGAN SILANG]
Arahan asal pengguna: "${prompt}"

Dapatan Pusingan 1 daripada semua ahli pasukan:
${teamBoard}${priorCrossTalk}

Tugas anda sekarang sebagai ${staff.name} (${staff.role}):
1. Balas secara langsung kepada rakan pasukan anda (terutamanya ${target.name} dan ahli lain) — sebut nama mereka!
2. Kenal pasti sebarang konflik jadual, jurang maklumat, atau peluang sinergi antara bahagian anda dan bahagian mereka.
3. Berikan penambahbaikan atau keputusan penyelarasan yang tajam dan praktikal (maksimum ~160 patah perkataan).`;

    await sleepAbortable(850, signal);

    let res;
    try {
      res = await resilientStaffCall(
        {
          prompt: reviewPrompt,
          systemPrompt: staff.systemPrompt,
          roomKey: staff.roomKey,
          staffName: staff.name,
          modelTier: resolveTierFor(staff),
          temperature: Math.min(0.65, (staff.temperature || 0.5) + 0.1),
          disableWorkspaceTools: true,
        },
        { signal }
      );
    } catch (err) {
      if (isAbortError(err, signal)) throw err;
      continue;
    }

    lastModelUsed = res.modelUsed || res.model || lastModelUsed;
    lastTierUsed = res.modelTierUsed || lastTierUsed;
    if (res.fallbackUsed) anyFallback = true;

    const entry = {
      round: 2,
      stageLabel: 'Pusingan 2 · Perbincangan Pasukan',
      fromId: staff.id,
      fromName: staff.name,
      fromRole: staff.role,
      fromColor: staff.accentColor,
      toId: target.id,
      toName: target.name,
      text: res.text,
      bubbleSnippet: extractBubbleSnippet(res.text),
      modelUsed: res.modelUsed || res.model,
      actionsExecuted: [],
    };
    round2Notes.push({ name: staff.name, text: res.text });
    exchanges.push(entry);

    emit({
      type: 'exchange',
      exchange: entry,
    });
  }

  // --- PUSINGAN 3: Rumusan & Keputusan Akhir Pasukan ---
  if (signal?.aborted) throw new Error('Kolaborasi dibatalkan.');

  emit({
    type: 'step_start',
    stage: 'Rumusan Akhir Pasukan',
    stepIndex: participants.length + discussants.length + 1,
    speakerId: leadCfg.id,
    targetId: participants[participants.length - 1].id,
    statusText: `${leadCfg.name} sedang menyatukan keputusan kolaborasi pasukan...`,
  });

  const fullTranscript = exchanges
    .map(
      (ex) =>
        `[${ex.stageLabel}] ${ex.fromName} (${ex.fromRole}) → ${ex.toName}:\n${ex.text.slice(0, 1100)}`
    )
    .join('\n\n---\n\n');

  const synthesisPrompt = `[RUMUSAN AKHIR KOLABORASI PASUKAN AI-OFFICE]
Anda ialah ${leadCfg.name} (${leadCfg.role}), bertindak sebagai Ketua Penyelaras bagi hasil kolaborasi pasukan (${teamRosterLine}).

Arahan asal pengguna:
"${prompt}"

Transkrip penuh perbincangan sebenar pasukan:
${fullTranscript}

Arahan rumusan akhir:
1. Gabungkan SEMUA dapatan, keputusan, dan penyelarasan pasukan menjadi satu jawapan akhir yang sangat kemas, lengkap, dan sedia dilaksanakan oleh pengguna.
2. Nyatakan dengan jelas pembahagian peranan/tindakan setiap staf terlibat (guna jadual atau senarai tersusun).
3. Jika pengguna meminta dokumen/acara/tugasan dicipta di Google Drive/Calendar/Tasks dan belum dicipta lagi, laksanakan sekarang menggunakan alat Workspace anda dan wajib sertakan pautan URL jika berjaya.
4. Kekalkan semua pautan URL sah yang telah ditemui/dicipta pada pusingan awal.
5. Balas dalam Bahasa Melayu yang profesional, mesra, dan berimpak tinggi.`;

  await sleepAbortable(850, signal);

  let finalRes;
  try {
    finalRes = await resilientStaffCall(
      {
        prompt: synthesisPrompt,
        systemPrompt: leadCfg.systemPrompt,
        roomKey: leadCfg.roomKey,
        staffName: leadCfg.name,
        modelTier: resolveTierFor(leadCfg),
        temperature: 0.4,
      },
      { signal }
    );
  } catch (err) {
    if (isAbortError(err, signal)) throw err;
    finalRes = {
      text: [
        `## Rumusan Kolaborasi Pasukan (${teamRosterLine})`,
        `> **Nota:** Had kadar API dicapai semasa rumusan akhir. Berikut ialah himpunan lengkap dapatan pasukan:`,
        ...exchanges.map(
          (ex) => `### ${ex.fromName} (${ex.stageLabel})\n\n${ex.text}`
        ),
      ].join('\n\n'),
      modelUsed: lastModelUsed || 'lite',
      modelTierUsed: lastTierUsed || 'lite',
      fallbackUsed: true,
      actionsExecuted: [],
      groundingSources: [],
    };
  }

  if (Array.isArray(finalRes.actionsExecuted)) {
    allActionsExecuted.push(...finalRes.actionsExecuted);
  }
  if (Array.isArray(finalRes.groundingSources)) {
    allSources.push(...finalRes.groundingSources);
  }

  return {
    text: finalRes.text,
    leadId: leadCfg.id,
    leadName: leadCfg.name,
    participants: participants.map((p) => ({
      id: p.id,
      name: p.name,
      role: p.role,
      accentColor: p.accentColor,
    })),
    exchanges,
    actionsExecuted: allActionsExecuted,
    groundingSources: deduplicateSources(allSources),
    modelUsed: finalRes.modelUsed || finalRes.model || lastModelUsed,
    modelTierUsed: finalRes.modelTierUsed || lastTierUsed,
    fallbackUsed: anyFallback || Boolean(finalRes.fallbackUsed),
    devWorkspaceNotice: finalRes.devWorkspaceNotice || '',
  };
}

function deduplicateSources(sources) {
  const out = [];
  const seen = new Set();
  for (const s of sources) {
    if (!s?.url || seen.has(s.url)) continue;
    seen.add(s.url);
    out.push({ title: s.title || s.url, url: s.url });
  }
  return out;
}

/**
 * Pelan pusingan epistemik Deep Research (4, 6, atau 8 pusingan).
 * Direka supaya model rendah (Lite/Flash) tetap menghasilkan penyelidikan luar biasa
 * melalui kitaran Pemetaan -> Penerokaan -> Sudut Luar Jangka -> Kritikan Tajam ->
 * Kajian Kes -> Ujian Balas -> Sintesis Laporan Penuh.
 */
const RESEARCH_RELAY_BLUEPRINT = [
  {
    staffId: 'boss',
    roleTitle: 'Pengerusi Kajian & Pengumpul Fakta Utama',
    phaseLabel: 'Taklimat Skop, Semakan Sumber & Hipotesis',
    useWebSearch: true,
    allowWorkspaceOnTopic: true,
    temp: 0.35,
    instruction:
      'Buka sesi Deep Research di Bilik Mesyuarat: jika topik melibatkan fail Google Drive / kalendar / tugasan pengguna, gunakan alat Workspace anda SEKARANG untuk mencari dan membaca fail sebenar tersebut (boleh guna targetRoom: "sjk", "srm", "personal", "studio", atau "media")! Kemudian pecahkan topik kepada 4–5 dimensi kritikal dan agihkan soalan tajam untuk disiasat pasukan.',
  },
  {
    staffId: 'haziq',
    roleTitle: 'Penganalisis Projek, Fasa & Bukti Teras',
    phaseLabel: 'Siasatan Struktur, Mekanisme & Pelaksanaan',
    useWebSearch: true,
    allowWorkspaceOnTopic: true,
    temp: 0.35,
    instruction:
      'Siasat 2–3 dimensi teras daripada taklimat Boss Besar (semak fail SJK 2.0 jika berkaitan). Berikan fakta konkrit, punca sebenar (root cause), fasa pelaksanaan, dan bukti dunia sebenar tanpa mengulang perkara asas.',
  },
  {
    staffId: 'mira',
    roleTitle: 'Penganalisis Kajian Pantas, Kewangan & Alat/MCP',
    phaseLabel: 'Analisis Kos/ROI, Perbandingan & Integrasi Alat',
    useWebSearch: true,
    temp: 0.45,
    instruction:
      'Bawa sudut data kewangan/bajet, analisis kos-faedah (ROI), perbandingan pantas pilihan terbaik, serta peluang automasi atau integrasi alat/MCP yang ramai terlepas pandang.',
  },
  {
    staffId: 'lina',
    roleTitle: 'Jurutera Sistem, Teknikal & Pengesan Titik Lemah',
    phaseLabel: 'Audit Teknikal, Rangkaian & Cabaran Kritikal',
    useWebSearch: true,
    temp: 0.32,
    instruction:
      'Jalankan audit teknikal & pemikiran kritikal (Devil’s Advocate) terhadap semua dapatan setakat ini! Kenal pasti kelemahan sistem, risiko teknikal/operasi, bahagian yang masih terlalu umum, serta 3 jurang maklumat yang WAJIB diselesaikan.',
  },
  {
    staffId: 'aiman',
    roleTitle: 'Pakar Logistik, Inventori & Realiti Lapangan',
    phaseLabel: 'Ujian Logistik, Peralatan & Kebolehlaksanaan',
    useWebSearch: false,
    temp: 0.35,
    instruction:
      'Jawab jurang pelaksanaan di lapangan: apakah keperluan logistik, inventori peralatan, jadual, dokumentasi, dan perangkap operasi sebenar (common pitfalls) yang perlu dielakkan?',
  },
  {
    staffId: 'aina',
    roleTitle: 'Penganalisis Faktor Manusia, Akademik & Prestasi',
    phaseLabel: 'Impak Masa, Tenaga, Tabiat & Keseimbangan',
    useWebSearch: true,
    temp: 0.45,
    instruction:
      'Nilai kesan topik ini daripada sudut manusia, pengurusan masa pelajar/pengguna, fokus kognitif, rutin harian/kesihatan, dan bagaimana memastikan pelan ini benar-benar mampan untuk diamalkan.',
  },
  {
    staffId: 'mira',
    roleTitle: 'Pencari Sudut Luar Jangka & Trend Masa Depan',
    phaseLabel: 'Penemuan Counter-Intuitive & Anjakan Baharu',
    useWebSearch: true,
    temp: 0.65,
    instruction:
      'Cari 2–3 dapatan paling mengejutkan / counter-intuitive dan senario masa depan yang menaikkan nilai kajian ini daripada tahap biasa kepada tahap pakar.',
  },
  {
    staffId: 'boss',
    roleTitle: 'Auditor Kualiti Eksekutif & Penapis Keputusan',
    phaseLabel: 'Semakan Konsistensi & Penapisan Permata Kajian',
    useWebSearch: false,
    temp: 0.3,
    instruction:
      'Buat semakan eksekutif terakhir keseluruhan papan penemuan: buang percanggahan, sahkan aliran logik, dan senaraikan 5 keputusan/penemuan teras paling kukuh untuk dijadikan laporan muktamad.',
  },
];

/**
 * Menjalankan Deep Research jangka panjang secara bertukar-tukar maklumat antara staf AI.
 */
export async function runDeepResearch({
  topic,
  staffConfigs,
  depth = 6, // 4 | 6 | 8
  modelTier = 'auto', // 'auto' | 'pro' | 'flash' | 'lite'
  enableWebSearch = true,
  signal,
  shouldFinishEarly = () => false,
  onEvent,
}) {
  const configById = new Map(staffConfigs.map((c) => [c.id, c]));
  const totalRounds = Math.max(3, Math.min(8, Number(depth) || 6));
  const stages = RESEARCH_RELAY_BLUEPRINT.slice(0, totalRounds);
  const participantIds = [...new Set(stages.map((s) => s.staffId))].filter((id) =>
    configById.has(id)
  );

  const emit = (payload) => {
    if (typeof onEvent === 'function') onEvent(payload);
  };

  const resolveResearchTier = (staffCfg) => {
    if (modelTier === 'pro' || modelTier === 'flash' || modelTier === 'lite') {
      return modelTier;
    }
    // Auto: gunakan flash/lite secara pintar supaya boleh bertahan banyak pusingan pada pelan percuma
    return staffCfg?.defaultModelTier === 'pro' ? 'flash' : staffCfg?.defaultModelTier || 'flash';
  };

  emit({
    type: 'research_init',
    participants: participantIds,
    totalRounds,
    topic,
  });

  const exchanges = [];
  const boardNotes = [];
  const allSources = [];
  let lastModelUsed = '';
  let lastTierUsed = 'flash';
  let anyFallback = false;
  let stoppedEarly = false;
  let webSearchAllowed = Boolean(enableWebSearch);
  const topicNeedsWorkspace = WORKSPACE_TOPIC_REGEX.test(String(topic || ''));
  const allActionsExecuted = [];
  let adaptiveTier = null; // Jika kena 429 berulang, turun automatik ke 'lite' untuk baki pusingan
  let earlyStopReason = '';

  for (let i = 0; i < stages.length; i += 1) {
    if (signal?.aborted) throw new Error('Penyelidikan dibatalkan.');
    if (i >= 2 && shouldFinishEarly()) {
      stoppedEarly = true;
      break;
    }

    // Jeda pintar antara pusingan bagi mengelakkan had RPM pelan percuma (429)
    if (i > 0) {
      await sleepAbortable(1350, signal);
    }

    const stage = stages[i];
    const staff = configById.get(stage.staffId) || staffConfigs[0];
    const nextStage = stages[i + 1];
    const nextStaff =
      (nextStage && configById.get(nextStage.staffId)) ||
      configById.get('aina') ||
      staffConfigs[0];

    emit({
      type: 'research_round_start',
      round: i + 1,
      totalRounds,
      phaseLabel: stage.phaseLabel,
      roleTitle: stage.roleTitle,
      speakerId: staff.id,
      speakerName: staff.name,
      targetId: nextStaff.id,
      targetName: nextStaff.name,
    });

    // Bina Papan Penemuan padat (terkawal saiznya agar model Lite/Flash kekal tajam!)
    const boardSummary =
      boardNotes.length > 0
        ? boardNotes
            .map(
              (n) =>
                `### Pusingan ${n.round} · ${n.staffName} (${n.roleTitle})\n${n.text.slice(0, 1050)}`
            )
            .join('\n\n')
        : '(Belum ada catatan — anda ialah penyelidik pertama yang membuka papan kajian ini.)';

    const roundPrompt = `[MOD DEEP RESEARCH JANGKA PANJANG — PUSINGAN ${i + 1}/${totalRounds}]
Topik Penyelidikan:
"${topic}"

Peranan Penyelidikan Anda Sekarang:
${staff.name} — ${stage.roleTitle} (${stage.phaseLabel})

Papan Penemuan Pasukan Setakat Ini:
${boardSummary}

Misi Khusus Anda Pada Pusingan Ini:
${stage.instruction}

Peraturan Kualiti Wajib (Sangat Penting):
- JANGAN ulang perkara asas yang sudah disebut pada pusingan terdahulu.
- Berikan isi yang benar-benar baharu, mengejutkan, spesifik (nama konsep, data/contoh, mekanisme, atau hujah balas).
- Akhiri dengan 1 bahagian ringkas "**Nota Serahan kepada ${nextStaff.name}:**" menyatakan 1–2 soalan tajam atau petunjuk untuk disiasat pada pusingan seterusnya.
- Tulis dalam Bahasa Melayu yang tajam, padat & menarik (sekitar 220–320 patah perkataan).`;

    let res;
    const useWorkspaceThisRound = Boolean(topicNeedsWorkspace && stage.allowWorkspaceOnTopic);
    try {
      res = await resilientStaffCall(
        {
          prompt: roundPrompt,
          systemPrompt: `${staff.systemPrompt}\n\n[Arahan Mod Deep Research]\nAnda kini sedang menyertai sesi penyelidikan mendalam jangka panjang secara bergilir bersama rakan AI-OFFICE di Bilik Mesyuarat Eksekutif. Fokus 100% kepada ketajaman pemikiran, fakta menarik, hujah luar jangka, dan kesinambungan pertukaran maklumat dengan pasukan.${useWorkspaceThisRound ? ' Topik ini merujuk fail/dokumen Google Workspace pengguna — gunakan alat Google Drive/Calendar/Tasks anda jika perlu untuk membaca sumber sebenar terlebih dahulu!' : ''}`,
          roomKey: staff.roomKey,
          staffName: staff.name,
          modelTier: adaptiveTier || resolveResearchTier(staff),
          temperature: stage.temp,
          enableWebSearch: !useWorkspaceThisRound && webSearchAllowed && stage.useWebSearch,
          disableWorkspaceTools: !useWorkspaceThisRound,
        },
        {
          signal,
          onRetry: ({ isRateLimit }) => {
            anyFallback = true;
            if (isRateLimit) {
              adaptiveTier = 'lite';
              webSearchAllowed = false;
            }
            emit({
              type: 'research_round_start',
              round: i + 1,
              totalRounds,
              phaseLabel: `${stage.phaseLabel} (Sandaran Lite)`,
              roleTitle: stage.roleTitle,
              speakerId: staff.id,
              speakerName: staff.name,
              targetId: nextStaff.id,
              targetName: nextStaff.name,
            });
          },
        }
      );
    } catch (err) {
      if (isAbortError(err, signal)) throw err;
      // Jika sudah ada sekurang-kurangnya 2 pusingan berjaya, teruskan ke penyusunan laporan supaya kajian tidak hilang!
      if (boardNotes.length >= 2) {
        stoppedEarly = true;
        anyFallback = true;
        earlyStopReason = `Pusingan ${i + 1} dihentikan awal kerana had kadar API (${err?.status || 'sementara'}), jadi laporan terus dirumuskan daripada ${boardNotes.length} pusingan yang telah siap.`;
        break;
      }
      throw err;
    }

    lastModelUsed = res.modelUsed || res.model || lastModelUsed;
    lastTierUsed = res.modelTierUsed || lastTierUsed;
    if (res.fallbackUsed) anyFallback = true;
    if (Array.isArray(res.groundingSources) && res.groundingSources.length > 0) {
      allSources.push(...res.groundingSources);
    }
    if (Array.isArray(res.actionsExecuted) && res.actionsExecuted.length > 0) {
      allActionsExecuted.push(...res.actionsExecuted);
    }

    const exchange = {
      round: i + 1,
      totalRounds,
      stageLabel: `Pusingan ${i + 1} · ${stage.phaseLabel}`,
      roleTitle: stage.roleTitle,
      fromId: staff.id,
      fromName: staff.name,
      fromRole: staff.role,
      fromColor: staff.accentColor,
      toId: nextStaff.id,
      toName: nextStaff.name,
      text: res.text,
      bubbleSnippet: extractBubbleSnippet(res.text),
      modelUsed: res.modelUsed || res.model,
      sourcesCount: Array.isArray(res.groundingSources)
        ? res.groundingSources.length
        : 0,
    };

    boardNotes.push({
      round: i + 1,
      staffName: staff.name,
      roleTitle: stage.roleTitle,
      text: res.text,
    });
    exchanges.push(exchange);

    emit({
      type: 'research_exchange',
      exchange,
      totalSources: deduplicateSources(allSources).length,
    });
  }

  // --- FASA AKHIR: Laporan Penyelidikan Komprehensif ---
  if (signal?.aborted) throw new Error('Penyelidikan dibatalkan.');

  await sleepAbortable(1100, signal);

  const leadResearcher = configById.get('boss') || configById.get('aina') || staffConfigs[0];
  emit({
    type: 'research_compiling',
    speakerId: leadResearcher.id,
    speakerName: leadResearcher.name,
    completedRounds: exchanges.length,
    stoppedEarly,
  });

  const fullBoard = boardNotes
    .map(
      (n) =>
        `=== PUSINGAN ${n.round}: ${n.staffName} (${n.roleTitle}) ===\n${n.text.slice(0, 1250)}`
    )
    .join('\n\n');

  const uniqueSources = deduplicateSources(allSources);
  const sourcesBlock =
    uniqueSources.length > 0
      ? `\n\n[Senarai Sumber Web Sah yang Ditemui Semasa Kajian]\n${uniqueSources
          .map((s, idx) => `${idx + 1}. [${s.title}](${s.url})`)
          .join('\n')}`
      : '';

  const compilePrompt = `[PENYUSUNAN LAPORAN MUKTAMAD DEEP RESEARCH AI-OFFICE]
Topik Penyelidikan:
"${topic}"

Pasukan AI-OFFICE baru sahaja menamatkan ${exchanges.length} pusingan pertukaran maklumat mendalam. Berikut ialah keseluruhan papan penemuan pasukan:

${fullBoard}${sourcesBlock}

Tugas anda (${leadResearcher.name}) ialah menyusun **Laporan Deep Research Muktamad** yang sangat bernilai, menarik dibaca, dan benar-benar mendalam dalam Bahasa Melayu.

Struktur wajib laporan (gunakan Markdown yang kemas; elakkan tag HTML mentah):
1. **## Ringkasan Eksekutif** — Intipati paling tajam dalam 3–4 ayat padat.
2. **## Penemuan Paling Menarik & Luar Jangka (Counter-Intuitive Insights)** — 4 hingga 5 dapatan paling mengejutkan/bernilai hasil pertukaran idea pasukan (elakkan perkara klise!).
3. **## Analisis Mendalam Mengikut Dimensi** — Huraian terperinci merangkumi mekanisme, punca, dan corak tersembunyi.
4. **## Perbandingan & Kajian Kes Konkrit** — Gunakan jadual Markdown atau contoh nyata yang ditemukan pasukan.
5. **## Perspektif Balas, Risiko & Titik Buta** — Apa yang ramai orang tersilap atau terlepas pandang.
6. **## Cadangan Tindakan Praktikal** — Langkah konkrit yang boleh terus dilaksanakan.
${uniqueSources.length > 0 ? '7. **## Rujukan & Sumber Web** — Senaraikan pautan sumber sah yang ditemui.' : ''}

Pastikan laporan ini kaya dengan isi, tajam, tersusun, dan jauh lebih mendalam daripada jawapan AI biasa.`;

  let finalRes;
  try {
    finalRes = await resilientStaffCall(
      {
        prompt: compilePrompt,
        systemPrompt: leadResearcher.systemPrompt,
        roomKey: leadResearcher.roomKey,
        staffName: leadResearcher.name,
        modelTier:
          adaptiveTier ||
          (modelTier === 'lite'
            ? 'lite'
            : modelTier === 'pro'
              ? 'pro'
              : 'flash'),
        temperature: 0.45,
        disableWorkspaceTools: true,
      },
      { signal }
    );
  } catch (err) {
    if (isAbortError(err, signal)) throw err;
    anyFallback = true;
    finalRes = {
      text: buildLocalFallbackReport(
        topic,
        boardNotes,
        uniqueSources,
        earlyStopReason ||
          'Had kadar API dicapai semasa fasa rumusan akhir.'
      ),
      modelUsed: lastModelUsed || 'lite',
      modelTierUsed: 'lite',
      fallbackUsed: true,
      devWorkspaceNotice: '',
    };
  }

  const finalText = earlyStopReason
    ? `> ℹ ${earlyStopReason}\n\n${finalRes.text}`
    : finalRes.text;

  return {
    text: finalText,
    topic,
    completedRounds: exchanges.length,
    requestedRounds: totalRounds,
    stoppedEarly,
    participants: participantIds
      .map((id) => configById.get(id))
      .filter(Boolean)
      .map((p) => ({
        id: p.id,
        name: p.name,
        role: p.role,
        accentColor: p.accentColor,
      })),
    exchanges,
    actionsExecuted: allActionsExecuted,
    groundingSources: uniqueSources,
    modelUsed: finalRes.modelUsed || finalRes.model || lastModelUsed,
    modelTierUsed: finalRes.modelTierUsed || lastTierUsed,
    fallbackUsed: anyFallback || Boolean(finalRes.fallbackUsed),
    devWorkspaceNotice: finalRes.devWorkspaceNotice || '',
  };
}

/**
 * Menjana ringkasan taklimat log masuk yang mesra & ringkas berdasarkan data sebenar
 * Google Drive, Calendar, Tasks, dan sejarah kerja terdahulu.
 */
export async function generateBriefingNarrative({
  briefingData,
  previousWorkText,
  staffConfigs,
  signal,
}) {
  const calEvents = briefingData?.calendar?.events || [];
  const tasks = briefingData?.tasks?.items || [];
  const driveRooms = briefingData?.driveRooms || {};

  const calSummary =
    calEvents.length > 0
      ? calEvents
          .slice(0, 6)
          .map((e) => `- ${e.title || e.summary || 'Acara'} (${e.start || e.startIso || e.date || ''})`)
          .join('\n')
      : briefingData?.workspaceEnabled
        ? 'Tiada acara kalendar direkodkan dalam 7 hari akan datang.'
        : '(Sambungan langsung Google Calendar tidak aktif dalam mod lokal)';

  const taskSummary =
    tasks.length > 0
      ? tasks
          .slice(0, 6)
          .map((t) => `- ${t.title || t.name || 'Tugasan'}${t.due ? ` (Tarikh akhir: ${t.due})` : ''}`)
          .join('\n')
      : briefingData?.workspaceEnabled
        ? 'Tiada tugasan Google Tasks tertunggak.'
        : '(Sambungan langsung Google Tasks tidak aktif dalam mod lokal)';

  const driveLines = staffConfigs
    .map((cfg) => {
      const info = driveRooms[cfg.roomKey];
      if (!info || !info.ok) return null;
      const files = Array.isArray(info.files) ? info.files : [];
      const names = files
        .slice(0, 3)
        .map((f) => f.name || f.title || 'Fail')
        .join(', ');
      return `- ${cfg.name} (${cfg.roomShortName}): ${files.length} item terbaru${names ? ` (${names})` : ''}`;
    })
    .filter(Boolean)
    .join('\n');

  const prompt = `Sediakan Taklimat Selamat Kembali (Login Briefing) yang sangat ringkas, mesra, dan terus kepada keutamaan untuk pengguna AI-OFFICE.

Data Jadual Google Calendar (7 hari):
${calSummary}

Data Google Tasks Belum Siap:
${taskSummary}

Data Folder Google Drive 5 Bilik:
${driveLines || '(Tiada senarai fail langsung dari Drive buat masa ini)'}

Status Kerja Sebelum Ini Dalam AI-OFFICE:
${previousWorkText}

Format jawapan (ringkas, maksimum 5–6 baris sahaja, tanpa berjela-jela):
- Ucapan selamat kembali ringkas (1 baris).
- Sorotan paling penting untuk jadual / tugasan / Drive (2–3 poin).
- Cadangan 1 tindakan pantas untuk disambung hari ini.`;

  const res = await generateStaffReply({
    prompt,
    systemPrompt:
      'Anda ialah Boss Besar, Penyelaras Utama & Ketua Taklimat Ibu Pejabat AI-OFFICE. Berikan taklimat log masuk harian yang tegas, tersusun, mesra, dan berasaskan fakta data sebenar yang diberikan sahaja, serta cadangkan staf mana (Aiman, Haziq, Aina, Lina, atau Mira) yang sesuai membantu tindakan seterusnya.',
    staffName: 'Boss Besar',
    modelTier: 'lite',
    temperature: 0.35,
    disableWorkspaceTools: true,
    signal,
  });

  return res.text;
}
