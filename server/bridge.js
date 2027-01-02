/**
 * MARKAS-AI 3D Office — OpenBot Bridge Server (Bun, port 3100)
 *
 * Membaca & menulis fail kongsi di folder bridge (lalai:
 * C:\Users\ASUS\OpenBot\Shared\markas-3d-bridge, boleh diubah dengan MARKAS_BRIDGE_DIR).
 * Tiada kunci API dalam klien: rahsia webhook hanya dibaca di sini (server-only).
 *
 * Endpoint:
 *   GET  /api/bridge/state    -> snapshot penuh
 *   GET  /api/bridge/stream   -> SSE (event: state) + heartbeat
 *   POST /api/bridge/message  -> sembang / mesyuarat / refresh taklimat
 *   POST /api/bridge/status   -> status ejen, aksi pukal, tracker Aina
 *   POST /api/bridge/kanban   -> add / move / assign / delete
 *   POST /api/bridge/meetings -> cipta / kemas kini minit mesyuarat
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DEFAULT_DIR = 'C:\\Users\\ASUS\\OpenBot\\Shared\\markas-3d-bridge';
const BRIDGE_DIR = path.resolve(process.env.MARKAS_BRIDGE_DIR || DEFAULT_DIR);
const PORT = Number(process.env.BRIDGE_PORT) || 3100;
const WEBHOOK_URL = (process.env.OPENBOT_WEBHOOK_URL || '').trim();
const WEBHOOK_SECRET = (process.env.OPENBOT_WEBHOOK_SECRET || '').trim();
const MAX_BODY = 256 * 1024;
const VALID_STATES = ['working', 'idle', 'meeting', 'focus'];
const VALID_COLUMNS = ['todo', 'in_progress', 'done'];

const F = {
  agents: path.join(BRIDGE_DIR, 'agents.json'),
  status: path.join(BRIDGE_DIR, 'status.json'),
  briefing: path.join(BRIDGE_DIR, 'briefing.json'),
  kanban: path.join(BRIDGE_DIR, 'kanban.json'),
  inbox: path.join(BRIDGE_DIR, 'inbox.jsonl'),
  outbox: path.join(BRIDGE_DIR, 'outbox.jsonl'),
  activity: path.join(BRIDGE_DIR, 'activity.jsonl'),
  meetings: path.join(BRIDGE_DIR, 'meetings'),
};

fs.mkdirSync(F.meetings, { recursive: true });

// ---------------------------------------------------------------- utils
function nowIso() {
  const d = new Date();
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const pad = (n) => String(Math.abs(n)).padStart(2, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${sign}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`
  );
}

function readJson(file, fallback) {
  try {
    const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
    return raw.trim() ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

function readJsonl(file, limit = 50) {
  try {
    const raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
    const out = [];
    for (const line of raw.split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        out.push(JSON.parse(line));
      } catch {
        /* abai baris rosak */
      }
    }
    return limit > 0 ? out.slice(-limit) : out;
  } catch {
    return [];
  }
}

function appendJsonl(file, obj) {
  fs.appendFileSync(file, `${JSON.stringify(obj)}\n`, 'utf8');
}

function mtimeOf(file) {
  try {
    return fs.statSync(file).mtimeMs;
  } catch {
    return 0;
  }
}

function cleanStr(v, max = 2000) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

async function readBody(req) {
  const text = await req.text();
  if (text.length > MAX_BODY) throw Object.assign(new Error('Badan permintaan terlalu besar'), { status: 413 });
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    throw Object.assign(new Error('JSON tidak sah'), { status: 400 });
  }
}

function logActivity(agent, type, text) {
  appendJsonl(F.activity, { at: nowIso(), agent, type, text: cleanStr(text, 400) });
}

function loadAgents() {
  return readJson(F.agents, { agents: [] });
}

function findAgent(key) {
  const k = cleanStr(key, 40).toLowerCase();
  const { agents = [] } = loadAgents();
  return (
    agents.find((a) => a.key === k) ||
    agents.find((a) => a.roomKey === k || (a.altRoomKeys || []).includes(k)) ||
    null
  );
}

// ---------------------------------------------------------------- state
function meetingsList() {
  try {
    return fs
      .readdirSync(F.meetings)
      .filter((f) => f.endsWith('.json'))
      .map((f) => readJson(path.join(F.meetings, f), null))
      .filter(Boolean)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      .slice(0, 20);
  } catch {
    return [];
  }
}

function buildState() {
  const agents = loadAgents();
  return {
    agents: agents.agents || [],
    agentsMeta: { openbotChatBase: agents.openbotChatBase || '', version: agents.version || '' },
    status: readJson(F.status, { agents: {}, handoffs: [] }),
    briefing: readJson(F.briefing, {}),
    kanban: readJson(F.kanban, { tasks: [] }),
    outbox: readJsonl(F.outbox, 50),
    activity: readJsonl(F.activity, 40),
    meetings: meetingsList(),
    webhookConfigured: Boolean(WEBHOOK_URL && WEBHOOK_SECRET),
    serverTime: nowIso(),
  };
}

function stateSignature() {
  let sig = '';
  for (const key of ['agents', 'status', 'briefing', 'kanban', 'inbox', 'outbox', 'activity']) {
    sig += `${mtimeOf(F[key])}|`;
  }
  sig += mtimeOf(F.meetings);
  try {
    for (const f of fs.readdirSync(F.meetings)) sig += `${f}:${mtimeOf(path.join(F.meetings, f))}|`;
  } catch {
    /* tiada */
  }
  return sig;
}

// ---------------------------------------------------------------- reply konteks
function toneIcon(t) {
  return t === 'red' || t === 'bad' ? '🔴' : t === 'amber' || t === 'warn' ? '🟡' : '🟢';
}

function summarizeBoard(board) {
  if (!board || typeof board !== 'object') return '';
  const lines = [];
  if (Array.isArray(board.metrics)) {
    board.metrics.forEach((m) => lines.push(`- ${toneIcon(m.tone)} ${m.label}: **${m.value}**`));
  }
  if (Array.isArray(board.scenarios)) {
    board.scenarios.forEach((s) =>
      lines.push(`- ${toneIcon(s.status)} ${s.name}: **${s.cost}** (${s.impact}) — ${s.note}`)
    );
  }
  if (Array.isArray(board.deadlines)) {
    board.deadlines.forEach((d) => {
      const ms = new Date(d.date).getTime() - Date.now();
      const days = Math.ceil(ms / 86400000);
      lines.push(
        `- ⏳ ${d.label}: **${new Date(d.date).toLocaleDateString('ms-MY')}** (${days >= 0 ? `${days} hari lagi` : 'telah lepas'})`
      );
    });
  }
  if (Array.isArray(board.streams)) {
    board.streams.forEach((s) => lines.push(`- ${toneIcon(s.status)} ${s.name}: ${s.detail}`));
  }
  if (Array.isArray(board.risks)) {
    board.risks.forEach((r) => lines.push(`- ${toneIcon(r.level)} Risiko: ${r.text}`));
  }
  if (Array.isArray(board.inventory)) {
    board.inventory.forEach((i) => lines.push(`- ${toneIcon(i.status)} ${i.item}: ${i.label}`));
  }
  if (Array.isArray(board.permits)) {
    board.permits.forEach((p) => lines.push(`- ${toneIcon(p.status)} Permit ${p.program}: ${p.note}`));
  }
  if (board.caloriesTarget) {
    lines.push(`- 🍽 Kalori: **${board.caloriesCurrent}/${board.caloriesTarget} kcal**`);
    lines.push(`- 💪 Protein: **${board.proteinCurrentG}/${board.proteinTargetG} g**${board.caffeineFree ? ' · Tanpa kafein' : ''}`);
  }
  if (Array.isArray(board.workoutPlan)) board.workoutPlan.forEach((w) => lines.push(`- 🏋 ${w}`));
  if (Array.isArray(board.utmDates)) board.utmDates.forEach((u) => lines.push(`- 🎓 ${u.label}: ${u.date}`));
  return lines.join('\n');
}

function buildContextReply(agent, text, requestId, mode) {
  const status = readJson(F.status, { agents: {} });
  const briefing = readJson(F.briefing, {});
  const kanban = readJson(F.kanban, { tasks: [] });
  const st = status.agents?.[agent.key] || {};
  const q = text.toLowerCase();
  const parts = [`**${agent.name}** (${agent.title}) — status: **${st.state || 'idle'}** · beban kerja ${st.workload ?? 0}%`];

  if (mode === 'briefing_refresh') {
    parts.push('Permintaan **muat semula taklimat** telah direkodkan. Ejen OpenBot sebenar akan mengemas kini `briefing.json`; paparan 3D akan auto-segar.');
    if (briefing.summary) parts.push(`Taklimat semasa: ${briefing.summary}`);
  } else if (mode === 'meeting') {
    parts.push(`Permintaan **mesyuarat** direkodkan. ${status.meetingTopic ? `Topik: _${status.meetingTopic}_.` : ''}`);
  } else {
    const wantTasks = /tugas|task|kanban|senarai kerja/.test(q);
    const wantCal = /jadual|kalendar|calendar|acara|taklimat|briefing|hari ini|esok/.test(q);
    const wantAlert = /amaran|alert|notifikasi|email|emel|gmail/.test(q);
    if (wantTasks) {
      const mine = (kanban.tasks || []).filter((t) => t.assignee === agent.key && t.column !== 'done');
      parts.push(
        mine.length
          ? `**Tugasan aktif:**\n${mine.map((t) => `- [${t.column}] ${t.title}${t.due ? ` (due ${t.due})` : ''}`).join('\n')}`
          : 'Tiada tugasan aktif pada Kanban untuk saya.'
      );
    } else if (wantCal) {
      const cal = (briefing.calendar || []).slice(0, 5);
      parts.push(`${briefing.summary || ''}\n${cal.map((c) => `- 📅 ${c.date}: ${c.title}`).join('\n')}`.trim());
    } else if (wantAlert) {
      parts.push((briefing.alerts || []).map((a) => `- ${toneIcon(a.tone)} [${a.source}] ${a.text}`).join('\n') || 'Tiada amaran aktif.');
    } else {
      if (st.currentTask) parts.push(`Tugasan semasa: ${st.currentTask}`);
      const board = summarizeBoard(st.roomBoard);
      if (board) parts.push(`**${st.roomBoard?.title || 'Papan Bilik'}**\n${board}`);
    }
  }
  parts.push(
    `_Permintaan direkodkan (ID \`${requestId}\`). Ejen OpenBot sebenar akan menjawab secara terperinci — lihat balasan di sini atau [Buka Chat OpenBot](${agent.chatUrl})._`
  );
  return parts.filter(Boolean).join('\n\n');
}

// ---------------------------------------------------------------- webhook
async function sendWebhook(payload) {
  if (!WEBHOOK_URL || !WEBHOOK_SECRET) return false;
  try {
    const body = JSON.stringify(payload);
    const sig = crypto.createHmac('sha256', WEBHOOK_SECRET).update(body).digest('hex');
    const res = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Markas-Signature': `sha256=${sig}` },
      body,
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) logActivity('lina', 'warning', `Webhook OpenBot memulangkan HTTP ${res.status}.`);
    return res.ok;
  } catch (err) {
    logActivity('lina', 'warning', `Webhook OpenBot gagal: ${err?.message || 'ralat rangkaian'}`);
    return false;
  }
}

// ---------------------------------------------------------------- handlers
function touchStatus(mutator) {
  const status = readJson(F.status, { version: '2.0', agents: {}, handoffs: [] });
  status.agents = status.agents || {};
  status.handoffs = Array.isArray(status.handoffs) ? status.handoffs : [];
  mutator(status);
  status.updatedAt = nowIso();
  writeJson(F.status, status);
  return status;
}

function addHandoff(status, from, to, label) {
  status.handoffs.push({ from, to, label: cleanStr(label, 120), at: nowIso(), active: true });
  // kekalkan maksimum 12 (buang yang tidak aktif dahulu)
  while (status.handoffs.length > 12) {
    const idx = status.handoffs.findIndex((h) => !h.active);
    status.handoffs.splice(idx >= 0 ? idx : 0, 1);
  }
}

async function handleMessage(req) {
  const body = await readBody(req);
  const text = cleanStr(body.text, 6000);
  if (!text && body.mode !== 'briefing_refresh') return json({ ok: false, error: 'Teks mesej diperlukan.' }, 400);
  const mode = ['chat', 'meeting', 'briefing_refresh'].includes(body.mode) ? body.mode : 'chat';
  const target = findAgent(body.targetAgentKey || (mode === 'briefing_refresh' ? 'boss' : ''));
  if (!target) return json({ ok: false, error: 'targetAgentKey tidak dikenali.' }, 400);

  const requestId = uid('req');
  const createdAt = nowIso();
  const internal = body.internal === true; // panggilan dalaman kolaborasi: tiada inbox/webhook
  const participants = Array.isArray(body.participants)
    ? body.participants.map((p) => cleanStr(p, 30)).filter(Boolean).slice(0, 8)
    : [];
  const topic = cleanStr(body.topic, 200);
  const label = text || 'Muat semula taklimat';

  if (!internal) {
    const record = {
      requestId,
      createdAt,
      source: '3d-office',
      mode,
      targetAgentKey: target.key,
      agentId: target.agentId,
      text: label,
      participants,
      topic,
    };
    appendJsonl(F.inbox, record);
    logActivity('boss', 'message', `${mode === 'chat' ? 'Mesej' : mode === 'meeting' ? 'Mesyuarat' : 'Refresh taklimat'} → ${target.name}: ${label.slice(0, 90)}`);
    touchStatus((s) => {
      const a = (s.agents[target.key] = s.agents[target.key] || {});
      a.state = 'working';
      a.lastActivityAt = createdAt;
      addHandoff(s, 'boss', target.key, label.slice(0, 60));
      if (mode === 'meeting') {
        s.meetingActive = true;
        s.meetingTopic = topic || label.slice(0, 100);
      }
    });
    if (WEBHOOK_URL && WEBHOOK_SECRET) {
      void sendWebhook({ ...record, chatUrl: target.chatUrl });
    }
  }

  const replyText = buildContextReply(target, label, requestId, mode);
  const reply = {
    id: uid('out'),
    requestId,
    at: nowIso(),
    agent: target.key,
    source: 'bridge-context',
    text: replyText,
    chatUrl: target.chatUrl,
  };
  if (!internal) appendJsonl(F.outbox, reply);

  return json({
    ok: true,
    requestId,
    reply,
    chatUrl: target.chatUrl,
    webhookQueued: !internal && Boolean(WEBHOOK_URL && WEBHOOK_SECRET),
  });
}

async function handleStatus(req) {
  const b = await readBody(req);
  const changes = [];

  const status = touchStatus((s) => {
    if (b.action) {
      const action = cleanStr(b.action, 30);
      const keys = Object.keys(s.agents);
      const setAll = (state) => keys.forEach((k) => (s.agents[k].state = state));
      if (action === 'all_work') setAll('working');
      else if (action === 'all_rest') {
        setAll('idle');
        s.meetingActive = false;
      } else if (action === 'meeting_start') {
        setAll('meeting');
        s.meetingActive = true;
        s.meetingTopic = cleanStr(b.topic, 200) || s.meetingTopic || 'Mesyuarat Eksekutif';
      } else if (action === 'meeting_end') {
        setAll('working');
        s.meetingActive = false;
      } else throw Object.assign(new Error('action tidak dikenali'), { status: 400 });
      changes.push({ agent: 'boss', type: 'status', text: `Aksi pukal: ${action}` });
    }

    const agentKey = b.agentKey ? findAgent(b.agentKey)?.key : null;
    if (b.agentKey && !agentKey) throw Object.assign(new Error('agentKey tidak dikenali'), { status: 400 });
    if (agentKey && b.state !== undefined) {
      if (!VALID_STATES.includes(b.state)) throw Object.assign(new Error('state tidak sah'), { status: 400 });
      const a = (s.agents[agentKey] = s.agents[agentKey] || {});
      a.state = b.state;
      a.lastActivityAt = nowIso();
      if (typeof b.currentTask === 'string') a.currentTask = cleanStr(b.currentTask, 300);
      if (typeof b.speechBubble === 'string') a.speechBubble = cleanStr(b.speechBubble, 300);
      if (Number.isFinite(Number(b.workload))) a.workload = Math.max(0, Math.min(100, Math.round(Number(b.workload))));
      changes.push({ agent: agentKey, type: 'status', text: `Status ${agentKey} → ${b.state}` });
    }

    const tracker = b.tracker && typeof b.tracker === 'object' ? b.tracker : b;
    const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.max(0, Math.round(Number(v))) : null);
    const cal = num(tracker.caloriesCurrent);
    const pro = num(tracker.proteinCurrentG);
    const hasPomo = typeof tracker.pomodoroActive === 'boolean';
    if (cal !== null || pro !== null || hasPomo) {
      const aina = (s.agents.aina = s.agents.aina || {});
      const board = (aina.roomBoard = aina.roomBoard || {});
      if (cal !== null) board.caloriesCurrent = cal;
      if (pro !== null) board.proteinCurrentG = pro;
      if (hasPomo) {
        board.pomodoroActive = tracker.pomodoroActive;
        board.pomodoroStartedAt = tracker.pomodoroActive ? nowIso() : null;
        aina.state = tracker.pomodoroActive ? 'focus' : 'working';
      }
      aina.lastActivityAt = nowIso();
      changes.push({
        agent: 'aina',
        type: 'wellness',
        text: `Tracker Aina: ${board.caloriesCurrent ?? '-'} kcal, ${board.proteinCurrentG ?? '-'} g protein${hasPomo ? `, Pomodoro ${tracker.pomodoroActive ? 'ON' : 'OFF'}` : ''}`,
      });
    }
  });

  if (!changes.length) return json({ ok: false, error: 'Tiada perubahan sah dalam permintaan.' }, 400);
  changes.forEach((c) => logActivity(c.agent, c.type, c.text));
  return json({ ok: true, changes: changes.length, status });
}

async function handleKanban(req) {
  const b = await readBody(req);
  const board = readJson(F.kanban, { version: '2.0', tasks: [] });
  board.tasks = Array.isArray(board.tasks) ? board.tasks : [];
  const action = cleanStr(b.action, 20) || (b.title ? 'add' : b.column ? 'move' : b.assignee ? 'assign' : '');
  let task = null;
  let log = '';

  if (action === 'add') {
    const title = cleanStr(b.title, 200);
    if (!title) return json({ ok: false, error: 'title diperlukan' }, 400);
    const assignee = findAgent(b.assignee || 'boss')?.key;
    if (!assignee) return json({ ok: false, error: 'assignee tidak dikenali' }, 400);
    const column = VALID_COLUMNS.includes(b.column) ? b.column : 'todo';
    const maxId = board.tasks.reduce((m, t) => Math.max(m, Number(String(t.id).replace(/\D/g, '')) || 0), 0);
    task = {
      id: `k${maxId + 1}`,
      title,
      assignee,
      column,
      priority: ['low', 'medium', 'high', 'critical'].includes(b.priority) ? b.priority : 'medium',
      due: cleanStr(b.due, 20),
      tag: cleanStr(b.tag, 30) || 'Umum',
    };
    board.tasks.push(task);
    log = `Tugasan baharu "${title}" → ${assignee} (${column})`;
  } else {
    task = board.tasks.find((t) => t.id === cleanStr(b.id, 30));
    if (!task) return json({ ok: false, error: 'id tugasan tidak ditemui' }, 404);
    if (action === 'move') {
      if (!VALID_COLUMNS.includes(b.column)) return json({ ok: false, error: 'column tidak sah' }, 400);
      task.column = b.column;
      log = `Tugasan "${task.title}" dipindah ke ${b.column}`;
    } else if (action === 'assign') {
      const assignee = findAgent(b.assignee)?.key;
      if (!assignee) return json({ ok: false, error: 'assignee tidak dikenali' }, 400);
      task.assignee = assignee;
      log = `Tugasan "${task.title}" diserahkan kepada ${assignee}`;
    } else if (action === 'delete') {
      board.tasks = board.tasks.filter((t) => t.id !== task.id);
      log = `Tugasan "${task.title}" dipadam`;
    } else {
      return json({ ok: false, error: 'action tidak dikenali (add|move|assign|delete)' }, 400);
    }
  }
  board.updatedAt = nowIso();
  writeJson(F.kanban, board);
  logActivity(task.assignee || 'boss', 'kanban', log);
  return json({ ok: true, task, total: board.tasks.length });
}

async function handleMeetings(req) {
  const b = await readBody(req);
  const id = cleanStr(b.id, 60).replace(/[^a-zA-Z0-9_-]/g, '') || uid('m');
  const file = path.join(F.meetings, `${id}.json`);
  const existing = readJson(file, null);
  const topic = cleanStr(b.topic, 200) || existing?.topic;
  if (!topic) return json({ ok: false, error: 'topic diperlukan' }, 400);

  const normDecisions = (list) =>
    (Array.isArray(list) ? list : []).slice(0, 50).map((d, i) => ({
      id: cleanStr(d.id, 30) || `d${i + 1}_${crypto.randomBytes(2).toString('hex')}`,
      text: cleanStr(d.text, 400),
      owner: findAgent(d.owner)?.key || cleanStr(d.owner, 30),
      due: cleanStr(d.due, 20),
      done: Boolean(d.done),
    }));

  const meeting = {
    id,
    topic,
    agenda: Array.isArray(b.agenda)
      ? b.agenda.map((a) => cleanStr(String(a), 200)).filter(Boolean).slice(0, 20)
      : existing?.agenda || [],
    participants: Array.isArray(b.participants)
      ? b.participants.map((p) => findAgent(p)?.key || cleanStr(p, 30)).filter(Boolean).slice(0, 8)
      : existing?.participants || [],
    decisions: b.decisions !== undefined ? normDecisions(b.decisions) : existing?.decisions || [],
    transcript: Array.isArray(b.transcript)
      ? b.transcript.slice(-200).map((t) => ({
          at: cleanStr(t.at, 40) || nowIso(),
          agent: cleanStr(t.agent, 30),
          text: cleanStr(t.text, 1500),
        }))
      : existing?.transcript || [],
    createdAt: existing?.createdAt || nowIso(),
    updatedAt: nowIso(),
  };
  writeJson(file, meeting);
  logActivity('boss', 'meeting', `Minit mesyuarat ${existing ? 'dikemas kini' : 'dicipta'}: ${topic}`);
  return json({ ok: true, meeting });
}

// ---------------------------------------------------------------- SSE
function handleStream(req) {
  const enc = new TextEncoder();
  let timer = null;
  let beat = null;
  const stream = new ReadableStream({
    start(controller) {
      let lastSig = '';
      const send = (chunk) => {
        try {
          controller.enqueue(enc.encode(chunk));
        } catch {
          cleanup();
        }
      };
      const push = (force) => {
        const sig = stateSignature();
        if (force || sig !== lastSig) {
          lastSig = sig;
          send(`event: state\ndata: ${JSON.stringify(buildState())}\n\n`);
        }
      };
      const cleanup = () => {
        clearInterval(timer);
        clearInterval(beat);
      };
      req.signal.addEventListener('abort', cleanup);
      send('retry: 3000\n\n');
      push(true);
      timer = setInterval(() => push(false), 1500);
      beat = setInterval(() => send(`: heartbeat ${Date.now()}\n\n`), 15000);
    },
    cancel() {
      clearInterval(timer);
      clearInterval(beat);
    },
  });
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}

// ---------------------------------------------------------------- server
const routes = {
  'POST /api/bridge/message': handleMessage,
  'POST /api/bridge/status': handleStatus,
  'POST /api/bridge/kanban': handleKanban,
  'POST /api/bridge/meetings': handleMeetings,
};

const server = Bun.serve({
  hostname: '127.0.0.1',
  port: PORT,
  idleTimeout: 0,
  async fetch(req) {
    const url = new URL(req.url);
    const key = `${req.method} ${url.pathname}`;
    try {
      if (key === 'GET /api/bridge/state') return json(buildState());
      if (key === 'GET /api/bridge/stream') return handleStream(req);
      if (key === 'GET /api/bridge/ping') return json({ ok: true, dir: BRIDGE_DIR, serverTime: nowIso() });
      const handler = routes[key];
      if (handler) return await handler(req);
      return json({ ok: false, error: 'Endpoint tidak ditemui' }, 404);
    } catch (err) {
      return json({ ok: false, error: err?.message || 'Ralat pelayan' }, err?.status || 500);
    }
  },
});

console.log(`[bridge] MARKAS-AI bridge aktif di http://127.0.0.1:${server.port}`);
console.log(`[bridge] Folder kongsi: ${BRIDGE_DIR}`);
console.log(`[bridge] Webhook OpenBot: ${WEBHOOK_URL && WEBHOOK_SECRET ? 'dikonfigurasi' : 'tidak dikonfigurasi (mod fail sahaja)'}`);
