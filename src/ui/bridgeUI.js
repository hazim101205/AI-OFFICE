/**
 * MARKAS-AI 3D Office v2.0 — lapisan UI OpenBot Bridge.
 * Menyambung UI 3D sedia ada kepada bridge (/api/bridge/*): status langsung, handoff pulse,
 * inspector bilik pintar, Kanban, Mesyuarat Pintar, Taklimat Pagi + Papan Hologram,
 * amaran tidur & Pomodoro Aina.
 */
import './bridgeUI.css';
import * as THREE from 'three';
import { bridgeClient } from '../services/bridgeClient.js';
import { officeStore } from '../services/officeStore.js';
import { escapeHtml, renderMarkdownToHtml } from './markdownRenderer.js';

const ROOM_VIEW_TO_AGENT = {
  boss: 'boss',
  srm: 'aiman',
  sjk: 'haziq',
  personal: 'aina',
  studio: 'lina',
  archive: 'mira',
};
const AGENT_KEYS = ['boss', 'aiman', 'haziq', 'aina', 'lina', 'mira'];
const COLUMNS = [
  ['todo', 'Belum Mula'],
  ['in_progress', 'Sedang Jalan'],
  ['done', 'Selesai'],
];
const E = escapeHtml;

function el(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html;
  return n;
}

function hhmm(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function fmtDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? String(iso || '')
    : d.toLocaleDateString('ms-MY', { weekday: 'short', day: 'numeric', month: 'short' });
}

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function initBridgeOffice(ctx) {
  const { scene, charactersById, collabFx, commandHub, focusRoomView, summonHuddle, releaseHuddle, syncChar, onBriefingUpdated } = ctx;

  let S = null;
  let online = false;
  let firstState = true;
  let inspectedKey = null;
  let meetingOn = false;
  let lastLocalMeetingChange = 0;
  let previewSleep = false;
  let sleepNotified = '';
  const prevAgentState = {};
  const prevBubble = {};
  const seenOutbox = new Set();
  const mtg = { id: null, topic: '', agenda: '', participants: new Set(AGENT_KEYS), decisions: [], transcript: [] };

  const agentName = (k) => S?.agents?.find((a) => a.key === k)?.name || k;
  const agentColor = (k) => S?.agents?.find((a) => a.key === k)?.color || '#64748b';
  const stOf = (k) => S?.status?.agents?.[k] || {};

  // ------------------------------------------------------------ toast
  const toasts = el('div', 'bx-toasts');
  document.body.appendChild(toasts);
  function toast(html, color = '#38bdf8', ms = 6000) {
    const t = el('div', 'bx-toast', html);
    t.style.setProperty('--c', color);
    toasts.appendChild(t);
    setTimeout(() => t.remove(), ms);
  }

  // ------------------------------------------------------------ chip status bridge
  const chip = el('div', 'bx-chip', '<span class="bx-dot"></span><span class="bx-chip-text">Bridge…</span>');
  chip.title = 'Status Bridge OpenBot (:3100) — klik untuk menyegarkan';
  chip.addEventListener('click', () => bridgeClient.refresh());
  document.body.appendChild(chip);

  // ------------------------------------------------------------ butang bar atas
  const quick = document.querySelector('.top-quick-actions');
  function addTopBtn(id, icon, label, title, onClick) {
    const b = el('button', 'hub-launcher-btn', `<span aria-hidden="true">${icon}</span><span>${label}</span>`);
    b.id = id;
    b.type = 'button';
    b.title = title;
    b.addEventListener('click', onClick);
    quick?.insertBefore(b, quick.querySelector('#btn-cycle-lighting') || null);
    return b;
  }
  addTopBtn('btn-bx-kanban', '🗂', 'Kanban', 'Papan Kanban Tugasan (Lina)', () => openKanban());
  addTopBtn('btn-bx-briefing', '🌅', 'Taklimat 8PG', 'Taklimat Pagi & Papan Hologram', () => openBriefing());
  addTopBtn('btn-bx-minutes', '📝', 'Minit', 'Bilik Mesyuarat Pintar: agenda, keputusan & minit', () => openMeeting());

  // ------------------------------------------------------------ roster langsung (panel kawalan)
  const panelBody = document.getElementById('control-panel-body');
  const roster = el('div', 'bx-roster');
  panelBody?.appendChild(roster);

  function renderRoster() {
    if (!S) return;
    roster.innerHTML = '<h4>EJEN OPENBOT LANGSUNG</h4>';
    for (const k of AGENT_KEYS) {
      const a = S.agents.find((x) => x.key === k);
      if (!a) continue;
      const s = stOf(k);
      const row = el('div', 'bx-row');
      row.style.setProperty('--c', a.color);
      row.innerHTML = `
        <div class="bx-row-head">${E(a.name)} <span class="bx-pill" data-s="${E(s.state || 'idle')}">${E(s.state || 'idle')}</span></div>
        <div class="bx-bar"><i style="width:${Math.min(100, s.workload || 0)}%"></i></div>
        <div class="bx-task">Beban ${s.workload ?? 0}% · ${E((s.currentTask || '').slice(0, 110))}</div>
        <div class="bx-row-actions"></div>`;
      const acts = row.querySelector('.bx-row-actions');
      const chat = el('a', 'bx-btn sm primary', '💬 Buka Chat OpenBot');
      chat.href = a.chatUrl;
      chat.target = '_blank';
      chat.rel = 'noopener noreferrer';
      const insp = el('button', 'bx-btn sm', '🔍 Bilik');
      insp.type = 'button';
      insp.addEventListener('click', () => inspect(k));
      acts.append(chat, insp);
      roster.appendChild(row);
    }
  }

  // ------------------------------------------------------------ butang chat dalam Command Hub
  const hubStrip = document.getElementById('hub-context-strip');
  const hubChatBtn = el('a', 'bx-btn sm primary', '💬 Buka Chat OpenBot');
  hubChatBtn.target = '_blank';
  hubChatBtn.rel = 'noopener noreferrer';
  hubChatBtn.style.cssText = 'display:inline-block;margin:6px 0;text-decoration:none';
  hubChatBtn.addEventListener('click', () => {
    const ch = commandHub.getActiveChannel?.();
    const key = AGENT_KEYS.includes(ch) ? ch : 'boss';
    hubChatBtn.href = bridgeClient.chatUrl(key) || '#';
  });
  hubChatBtn.addEventListener('mouseenter', () => {
    const ch = commandHub.getActiveChannel?.();
    hubChatBtn.href = bridgeClient.chatUrl(AGENT_KEYS.includes(ch) ? ch : 'boss') || '#';
  });
  hubStrip?.parentElement?.insertBefore(hubChatBtn, hubStrip);

  // ------------------------------------------------------------ inspector
  const insp = el('div', 'bx-inspector');
  insp.innerHTML = `
    <div class="bx-insp-head"></div>
    <div class="bx-insp-body"></div>
    <div class="bx-insp-foot">
      <div class="bx-ask"><input type="text" placeholder="Tanya ejen ini…" maxlength="500" /><button class="bx-btn primary" type="button">Hantar</button></div>
      <div class="bx-ask-reply"></div>
    </div>`;
  document.body.appendChild(insp);
  const inspHead = insp.querySelector('.bx-insp-head');
  const inspBody = insp.querySelector('.bx-insp-body');
  const askInput = insp.querySelector('.bx-ask input');
  const askReply = insp.querySelector('.bx-ask-reply');

  async function sendAsk() {
    const text = askInput.value.trim();
    if (!text || !inspectedKey) return;
    askInput.value = '';
    askReply.innerHTML = '<em>Menghantar…</em>';
    try {
      const data = await bridgeClient.post('message', { targetAgentKey: inspectedKey, text, mode: 'chat' });
      askReply.innerHTML = renderMarkdownToHtml(data.reply?.text || 'Direkodkan.');
      bridgeClient.refresh();
    } catch (err) {
      askReply.textContent = `Gagal: ${err.message}`;
    }
  }
  insp.querySelector('.bx-ask button').addEventListener('click', sendAsk);
  askInput.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') sendAsk();
  });

  function tiles(list) {
    return `<div class="bx-tiles">${list
      .map((m) => `<div class="bx-tile" data-t="${E(m.tone || 'good')}"><small>${E(m.label)}</small><b>${E(m.value)}</b></div>`)
      .join('')}</div>`;
  }
  const files = (arr) =>
    arr?.length ? `<div class="bx-sec"><h5>Fail Kajian / Rujukan</h5><div class="bx-files">${arr.map((f) => `📄 ${E(f)}`).join('')}</div></div>` : '';

  function timelineHtml(limit = 12) {
    const items = [...(S?.activity || [])].reverse().slice(0, limit);
    if (!items.length) return '<div class="bx-files">Tiada aktiviti.</div>';
    return `<div class="bx-tl">${items
      .map((a) => `<div><span class="bx-time">${hhmm(a.at)}</span><b style="color:${agentColor(a.agent)}">${E(agentName(a.agent))}</b> ${E(a.text)}</div>`)
      .join('')}</div>`;
  }

  function countdownHtml(d) {
    return `<div class="bx-card" data-t="red"><b>${E(d.label)}</b><div class="bx-count" data-countdown="${E(d.date)}">--</div><small>${E(fmtDate(d.date))} · ${E(d.note || '')}</small></div>`;
  }

  function roomBody(key) {
    const s = stOf(key);
    const b = s.roomBoard || {};
    const out = [];
    if (key === 'boss') {
      out.push(`<div class="bx-sec"><h5>KPI Command Briefing</h5>${tiles(b.metrics || [])}</div>`);
      const alerts = S?.briefing?.alerts || [];
      out.push(
        `<div class="bx-sec"><h5>Amaran</h5>${alerts.map((a) => `<div class="bx-card" data-t="${a.tone === 'bad' ? 'red' : 'amber'}"><b>${E(a.source)}</b>${E(a.text)}</div>`).join('') || '<div class="bx-files">Tiada.</div>'}</div>`
      );
      const ho = (S?.status?.handoffs || []).filter((h) => h.active);
      out.push(
        `<div class="bx-sec"><h5>Handoff Aktif</h5>${ho.map((h) => `<div class="bx-card"><b>${E(agentName(h.from))} → ${E(agentName(h.to))}</b><small>${E(h.label)}</small></div>`).join('') || '<div class="bx-files">Tiada.</div>'}</div>`
      );
      out.push(
        '<div class="bx-row-actions"><button class="bx-btn primary" data-act="refresh-brief" type="button">🔄 Refresh Taklimat</button><button class="bx-btn" data-act="open-brief" type="button">🌅 Buka Taklimat</button></div>'
      );
    } else if (key === 'lina') {
      const bridgeTile = { label: 'Bridge Server', value: online ? `Online :${location.port || 3100} → 3100` : 'OFFLINE', tone: online ? 'good' : 'bad' };
      const rest = (b.metrics || []).filter((m) => m.label !== 'Bridge Server');
      out.push(`<div class="bx-sec"><h5>Status Sistem</h5>${tiles([bridgeTile, ...rest, { label: 'Webhook OpenBot', value: S?.webhookConfigured ? 'Dikonfigurasi' : 'Mod fail sahaja', tone: S?.webhookConfigured ? 'good' : 'warn' }])}</div>`);
      out.push(`<div class="bx-sec"><h5>Live Activity Timeline</h5>${timelineHtml(14)}</div>`);
    } else if (key === 'mira') {
      out.push(
        `<div class="bx-sec"><h5>Decision Trigger — Bajet</h5>${(b.scenarios || [])
          .map((c) => `<div class="bx-card" data-t="${E(c.status)}"><b><span class="bx-light" data-t="${E(c.status)}"></span>${E(c.name)} — ${E(c.cost)}</b>Kesan: ${E(c.impact)}<br><small>${E(c.note)}</small></div>`)
          .join('')}</div>`
      );
      out.push(files(b.files));
    } else if (key === 'haziq') {
      out.push(`<div class="bx-sec"><h5>Countdown Deadline</h5>${(b.deadlines || []).map(countdownHtml).join('')}</div>`);
      out.push(
        `<div class="bx-sec"><h5>3 Aliran Keputusan</h5>${(b.streams || []).map((c) => `<div class="bx-card" data-t="${E(c.status)}"><b><span class="bx-light" data-t="${E(c.status)}"></span>${E(c.name)}</b><small>${E(c.detail)}</small></div>`).join('')}</div>`
      );
      out.push(
        `<div class="bx-sec"><h5>Panel Risiko</h5>${(b.risks || []).map((r) => `<div class="bx-card" data-t="${E(r.level)}"><span class="bx-light" data-t="${E(r.level)}"></span>${E(r.text)}</div>`).join('')}</div>`
      );
      if (b.phase) out.push(`<div class="bx-files">Fasa: ${E(b.phase)}</div>`);
    } else if (key === 'aiman') {
      out.push(
        `<div class="bx-sec"><h5>Inventori Stor</h5>${(b.inventory || []).map((i) => `<div><span class="bx-light" data-t="${E(i.status)}"></span>${E(i.item)} — <small>${E(i.label)}</small></div>`).join('')}</div>`
      );
      out.push(
        `<div class="bx-sec"><h5>Permit Program Aktif</h5>${(b.permits || []).map((p) => `<div class="bx-card" data-t="${E(p.status)}"><b><span class="bx-light" data-t="${E(p.status)}"></span>${E(p.program)}</b><small>${E(p.note)}</small></div>`).join('')}</div>`
      );
      out.push(files(b.files));
    } else if (key === 'aina') {
      const calPct = Math.min(100, Math.round(((b.caloriesCurrent || 0) / (b.caloriesTarget || 1)) * 100));
      const proPct = Math.min(100, Math.round(((b.proteinCurrentG || 0) / (b.proteinTargetG || 1)) * 100));
      out.push(`<div class="bx-sec"><h5>Meter Harian</h5>
        <div class="bx-meter"><div>🍽 Kalori <b>${b.caloriesCurrent}/${b.caloriesTarget}</b> kcal (${calPct}%)</div><div class="bx-bar"><i style="width:${calPct}%;--c:#f59e0b"></i></div>
        <div class="bx-row-actions"><button class="bx-btn sm" data-act="cal" type="button">+100 kcal</button></div></div>
        <div class="bx-meter"><div>💪 Protein <b>${b.proteinCurrentG}/${b.proteinTargetG}</b> g (${proPct}%)</div><div class="bx-bar"><i style="width:${proPct}%;--c:#22c55e"></i></div>
        <div class="bx-row-actions"><button class="bx-btn sm" data-act="pro" type="button">+20 g</button></div></div>
        ${b.caffeineFree ? '<span class="bx-badge green">☕ Tanpa Kafein</span>' : ''}</div>`);
      out.push(`<div class="bx-sec"><h5>Mod Fokus Pomodoro</h5><div class="bx-pomo" data-pomo>--:--</div>
        <div class="bx-row-actions"><button class="bx-btn ok" data-act="pomo-start" type="button">▶ Mula 25 min</button><button class="bx-btn" data-act="pomo-stop" type="button">■ Henti</button><button class="bx-btn warn" data-act="sleep-preview" type="button">${previewSleep ? 'Matikan' : 'Pratonton'} Amaran Tidur</button></div></div>`);
      out.push(`<div class="bx-sec"><h5>Jadual Latihan</h5>${(b.workoutPlan || []).map((w) => `<div>🏋 ${E(w)}</div>`).join('')}</div>`);
      out.push(`<div class="bx-sec"><h5>Takwim UTM 2027</h5>${(b.utmDates || []).map((u) => `<div>🎓 <b>${E(u.label)}</b> — <small>${E(u.date)}</small></div>`).join('')}</div>`);
    }
    return out.join('');
  }

  function renderInspector() {
    if (!inspectedKey || !S) return;
    const a = S.agents.find((x) => x.key === inspectedKey);
    if (!a) return;
    const s = stOf(inspectedKey);
    insp.style.setProperty('--c', a.color);
    inspHead.style.setProperty('--c', a.color);
    inspHead.innerHTML = `
      <div class="bx-insp-title">${E(s.roomBoard?.title || a.name)} <span class="bx-pill" data-s="${E(s.state || 'idle')}">${E(s.state || 'idle')}</span><span class="bx-x" data-act="close">✕</span></div>
      <div class="bx-insp-sub">${E(a.name)} · ${E(a.title)} · beban ${s.workload ?? 0}%</div>
      <div class="bx-insp-sub">${E(s.currentTask || '')}</div>
      <div class="bx-row-actions" style="margin-top:6px"><a class="bx-btn sm primary" href="${E(a.chatUrl)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none">💬 Buka Chat OpenBot</a></div>`;
    inspBody.innerHTML = roomBody(inspectedKey);
    askInput.placeholder = `Tanya ${a.name}…`;
    tickCountdowns();
    tickPomodoro();
  }

  function inspect(key) {
    if (!AGENT_KEYS.includes(key)) return;
    if (inspectedKey !== key) askReply.innerHTML = '';
    inspectedKey = key;
    insp.classList.add('open');
    renderInspector();
  }
  function closeInspector() {
    inspectedKey = null;
    insp.classList.remove('open');
  }

  insp.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    try {
      if (act === 'close') closeInspector();
      else if (act === 'refresh-brief') await requestBriefingRefresh();
      else if (act === 'open-brief') openBriefing();
      else if (act === 'cal') await bridgeClient.post('status', { tracker: { caloriesCurrent: (stOf('aina').roomBoard?.caloriesCurrent || 0) + 100 } });
      else if (act === 'pro') await bridgeClient.post('status', { tracker: { proteinCurrentG: (stOf('aina').roomBoard?.proteinCurrentG || 0) + 20 } });
      else if (act === 'pomo-start') await bridgeClient.post('status', { tracker: { pomodoroActive: true } });
      else if (act === 'pomo-stop') await bridgeClient.post('status', { tracker: { pomodoroActive: false } });
      else if (act === 'sleep-preview') {
        previewSleep = !previewSleep;
        updateLight();
        renderInspector();
        return;
      }
      await bridgeClient.refresh();
    } catch (err) {
      toast(`Gagal: ${E(err.message)}`, '#ef4444');
    }
  });

  // klik bilik pada bar navigasi -> inspector
  document.getElementById('room-nav-bar')?.addEventListener('click', (e) => {
    const id = e.target.closest('[data-room-id]')?.dataset.roomId;
    if (!id) return;
    if (id === 'meeting') openMeeting();
    else if (ROOM_VIEW_TO_AGENT[id]) inspect(ROOM_VIEW_TO_AGENT[id]);
    else closeInspector();
  });

  async function requestBriefingRefresh() {
    await bridgeClient.post('message', { targetAgentKey: 'boss', mode: 'briefing_refresh', text: 'Sila muat semula taklimat harian (Calendar, Tasks, Drive, Gmail).' });
    toast('🔄 Permintaan refresh taklimat dihantar kepada Boss Besar.', '#f59e0b');
  }

  // ------------------------------------------------------------ modal umum
  function makeModal(id) {
    const ov = el('div', 'bx-overlay');
    ov.id = id;
    ov.innerHTML = '<div class="bx-modal"></div>';
    ov.addEventListener('mousedown', (e) => {
      if (e.target === ov) ov.classList.remove('open');
    });
    ov.addEventListener('keydown', (e) => e.stopPropagation());
    document.body.appendChild(ov);
    return { ov, box: ov.firstElementChild };
  }

  // ------------------------------------------------------------ taklimat
  const briefM = makeModal('bx-brief');
  function renderBriefing() {
    const b = S?.briefing || {};
    const c = b.counts || {};
    briefM.box.innerHTML = `
      <h2>🌅 ${E(b.greeting || 'Taklimat Pagi')} <span class="bx-x" data-close>✕</span></h2>
      <div class="bx-insp-sub">Taklimat 8:00 PG · dikemas kini ${E(b.updatedAt ? new Date(b.updatedAt).toLocaleString('ms-MY') : '-')}</div>
      <p>${E(b.summary || '')}</p>
      <div class="bx-tiles" style="grid-template-columns:repeat(5,1fr)">${[['Calendar', c.calendar], ['Tasks', c.tasks], ['Drive', c.drive], ['Gmail', c.gmail], ['Fail HQ', c.workspaceFiles]].map(([l, v]) => `<div class="bx-tile"><small>${l}</small><b>${v ?? '-'}</b></div>`).join('')}</div>
      <div class="bx-sec" style="margin-top:10px"><h5>Amaran</h5>${(b.alerts || []).map((a) => `<div class="bx-card" data-t="${a.tone === 'bad' ? 'red' : 'amber'}"><b>${E(a.source)}</b>${E(a.text)}</div>`).join('')}</div>
      <div class="bx-grid2">
        <div class="bx-sec"><h5>📅 Jadual 7 Hari</h5><div class="bx-list">${(b.calendar || []).map((x) => `<div class="bx-card"><b>${E(x.title)}</b><small>${E(fmtDate(x.date))} · ${E(x.note || '')}</small></div>`).join('')}</div></div>
        <div class="bx-sec"><h5>📂 Fail Drive Terkini</h5><div class="bx-list">${(b.drive || []).map((x) => `<div><a href="${E(x.url)}" target="_blank" rel="noopener noreferrer">${E(x.name)}</a></div>`).join('')}</div>
        <h5 style="margin-top:8px">✉ Gmail Penting</h5><div class="bx-list">${(b.gmail || []).map((x) => `<div><a href="${E(x.url)}" target="_blank" rel="noopener noreferrer">${E(x.subject)}</a><br><small>${E(x.sender)}</small></div>`).join('')}</div></div>
      </div>
      <div class="bx-form"><button class="bx-btn primary" data-refresh type="button">🔄 Refresh Taklimat</button></div>`;
  }
  briefM.ov.addEventListener('click', async (e) => {
    if (e.target.closest('[data-close]')) briefM.ov.classList.remove('open');
    if (e.target.closest('[data-refresh]')) {
      try {
        await requestBriefingRefresh();
      } catch (err) {
        toast(`Gagal: ${E(err.message)}`, '#ef4444');
      }
    }
  });
  function openBriefing() {
    renderBriefing();
    briefM.ov.classList.add('open');
  }

  // ------------------------------------------------------------ kanban
  const kanM = makeModal('bx-kanban');
  const kanState = { open: false };
  function renderKanban() {
    const tasks = S?.kanban?.tasks || [];
    const agentOpts = (sel) => AGENT_KEYS.map((k) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${E(agentName(k))}</option>`).join('');
    const formHtml = kanM.box.querySelector('.bx-form')?.outerHTML;
    kanM.box.innerHTML = `
      <h2>🗂 Papan Kanban Tugasan <span class="bx-x" data-close>✕</span></h2>
      <div class="bx-insp-sub">Disimpan terus ke kanban.json · ${tasks.length} tugasan</div>
      <div class="bx-cols">${COLUMNS.map(([col, label]) => `
        <div class="bx-col"><h3>${label} (${tasks.filter((t) => t.column === col).length})</h3>
        ${tasks.filter((t) => t.column === col).map((t) => `
          <div class="bx-kcard" style="--c:${agentColor(t.assignee)}" data-id="${E(t.id)}">
            <b>${E(t.title)}</b>
            <div class="meta"><span class="bx-prio" data-p="${E(t.priority)}">${E(t.priority)}</span><span>${E(t.tag || '')}</span><span>${t.due ? '⏰ ' + E(t.due) : ''}</span></div>
            <div class="acts">
              <button class="bx-btn sm" data-move="${col === 'in_progress' ? 'todo' : col === 'done' ? 'in_progress' : ''}" ${col === 'todo' ? 'disabled' : ''} type="button">◀</button>
              <button class="bx-btn sm" data-move="${col === 'todo' ? 'in_progress' : col === 'in_progress' ? 'done' : ''}" ${col === 'done' ? 'disabled' : ''} type="button">▶</button>
              <select class="bx-sel" data-assign>${agentOpts(t.assignee)}</select>
              <button class="bx-btn sm" data-del type="button" title="Padam">✕</button>
            </div>
          </div>`).join('')}
        </div>`).join('')}
      </div>
      <div class="bx-form" data-kform>
        <input name="title" placeholder="Tugasan baharu…" maxlength="200" style="flex:3" />
        <select name="assignee">${agentOpts('lina')}</select>
        <select name="column">${COLUMNS.map(([c, l]) => `<option value="${c}">${l}</option>`).join('')}</select>
        <select name="priority"><option>medium</option><option>high</option><option>critical</option><option>low</option></select>
        <input name="due" type="date" />
        <button class="bx-btn primary" data-add type="button">➕ Tambah</button>
      </div>`;
    void formHtml;
  }
  kanM.ov.addEventListener('click', async (e) => {
    try {
      if (e.target.closest('[data-close]')) {
        kanM.ov.classList.remove('open');
        kanState.open = false;
        return;
      }
      const card = e.target.closest('.bx-kcard');
      const mv = e.target.closest('[data-move]');
      if (card && mv && mv.dataset.move) {
        await bridgeClient.post('kanban', { action: 'move', id: card.dataset.id, column: mv.dataset.move });
      } else if (card && e.target.closest('[data-del]')) {
        if (!window.confirm('Padam tugasan ini?')) return;
        await bridgeClient.post('kanban', { action: 'delete', id: card.dataset.id });
      } else if (e.target.closest('[data-add]')) {
        const f = kanM.box.querySelector('[data-kform]');
        const get = (n) => f.querySelector(`[name="${n}"]`).value;
        if (!get('title').trim()) return;
        await bridgeClient.post('kanban', { action: 'add', title: get('title'), assignee: get('assignee'), column: get('column'), priority: get('priority'), due: get('due') });
      } else return;
      await bridgeClient.refresh();
    } catch (err) {
      toast(`Kanban gagal: ${E(err.message)}`, '#ef4444');
    }
  });
  kanM.ov.addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-assign]');
    const card = e.target.closest('.bx-kcard');
    if (!sel || !card) return;
    try {
      await bridgeClient.post('kanban', { action: 'assign', id: card.dataset.id, assignee: sel.value });
      await bridgeClient.refresh();
    } catch (err) {
      toast(`Kanban gagal: ${E(err.message)}`, '#ef4444');
    }
  });
  function openKanban() {
    kanState.open = true;
    renderKanban();
    kanM.ov.classList.add('open');
  }

  // ------------------------------------------------------------ mesyuarat pintar
  const mtgM = makeModal('bx-meeting');
  function renderMeeting() {
    const past = S?.meetings || [];
    const ownerOpts = (sel) => `<option value="">—</option>${AGENT_KEYS.map((k) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${E(agentName(k))}</option>`).join('')}`;
    mtgM.box.innerHTML = `
      <h2>🏛 Bilik Mesyuarat Pintar <span class="bx-pill" data-s="${meetingOn ? 'meeting' : 'idle'}">${meetingOn ? 'BERJALAN' : 'Sedia'}</span><span class="bx-x" data-close>✕</span></h2>
      <div class="bx-form"><input data-f="topic" placeholder="Topik mesyuarat…" value="${E(mtg.topic)}" style="flex:3" />
        <select class="bx-sel" data-load><option value="">📂 Muat minit lepas…</option>${past.map((m) => `<option value="${E(m.id)}">${E(m.topic)} (${E(fmtDate(m.createdAt))})</option>`).join('')}</select></div>
      <div class="bx-sec" style="margin-top:8px"><h5>Peserta</h5><div class="bx-chips">${AGENT_KEYS.map((k) => `<span class="bx-chip-sel ${mtg.participants.has(k) ? 'on' : ''}" data-p="${k}" style="--c:${agentColor(k)}">${E(agentName(k))}</span>`).join('')}</div></div>
      <div class="bx-grid2">
        <div class="bx-sec"><h5>Agenda Berjangka (satu baris satu item)</h5><textarea data-f="agenda" rows="6" class="bx-sel" style="width:100%">${E(mtg.agenda)}</textarea>
          <h5>Nota Transkrip</h5><div class="bx-tl" style="max-height:120px">${mtg.transcript.map((t) => `<div><span class="bx-time">${hhmm(t.at)}</span><b>${E(agentName(t.agent))}</b> ${E(t.text)}</div>`).join('') || '<div class="bx-files">Tiada nota.</div>'}</div>
          <div class="bx-form"><input data-f="note" placeholder="Tambah nota pantas…" /><button class="bx-btn sm" data-note type="button">+ Nota</button></div></div>
        <div class="bx-sec"><h5>Keputusan / Owner / Due Date</h5>
          ${mtg.decisions.map((d, i) => `<div class="bx-decision ${d.done ? 'done' : ''}" data-i="${i}"><input type="checkbox" data-d="done" ${d.done ? 'checked' : ''} /><input class="txt" data-d="text" value="${E(d.text)}" /><select data-d="owner" class="bx-sel">${ownerOpts(d.owner)}</select><input type="date" data-d="due" value="${E(d.due || '')}" /><button class="bx-btn sm" data-d-del type="button">✕</button></div>`).join('') || '<div class="bx-files">Belum ada keputusan.</div>'}
          <button class="bx-btn sm" data-add-dec type="button">➕ Keputusan</button></div>
      </div>
      <div class="bx-form">
        <button class="bx-btn ok" data-start type="button" ${meetingOn ? 'disabled' : ''}>▶ Mulakan Mesyuarat (kumpul ${mtg.participants.size} watak)</button>
        <button class="bx-btn warn" data-end type="button" ${meetingOn ? '' : 'disabled'}>■ Tamat & Simpan</button>
        <button class="bx-btn primary" data-save type="button">💾 Simpan Minit</button>
      </div>`;
  }
  function readMeetingForm() {
    mtg.topic = mtgM.box.querySelector('[data-f="topic"]')?.value ?? mtg.topic;
    mtg.agenda = mtgM.box.querySelector('[data-f="agenda"]')?.value ?? mtg.agenda;
    mtgM.box.querySelectorAll('.bx-decision').forEach((row) => {
      const d = mtg.decisions[Number(row.dataset.i)];
      if (!d) return;
      d.text = row.querySelector('[data-d="text"]').value;
      d.owner = row.querySelector('[data-d="owner"]').value;
      d.due = row.querySelector('[data-d="due"]').value;
      d.done = row.querySelector('[data-d="done"]').checked;
    });
  }
  async function saveMinutes() {
    readMeetingForm();
    if (!mtg.topic.trim()) {
      toast('Sila isi topik mesyuarat dahulu.', '#f59e0b');
      return false;
    }
    const data = await bridgeClient.post('meetings', {
      id: mtg.id || undefined,
      topic: mtg.topic,
      agenda: mtg.agenda.split('\n').map((l) => l.trim()).filter(Boolean),
      participants: [...mtg.participants],
      decisions: mtg.decisions,
      transcript: mtg.transcript,
    });
    mtg.id = data.meeting.id;
    await bridgeClient.refresh();
    return true;
  }
  async function startMeeting() {
    readMeetingForm();
    if (!mtg.topic.trim()) mtg.topic = 'Mesyuarat Eksekutif MARKAS-AI';
    const ids = [...mtg.participants];
    if (!ids.length) return;
    meetingOn = true;
    lastLocalMeetingChange = Date.now();
    summonHuddle(ids, 'collab');
    await bridgeClient.post('status', { action: 'meeting_start', topic: mtg.topic });
    await bridgeClient.post('message', { targetAgentKey: 'boss', mode: 'meeting', text: `Mesyuarat: ${mtg.topic}`, topic: mtg.topic, participants: ids });
    await saveMinutes();
    renderMeeting();
  }
  async function endMeeting() {
    readMeetingForm();
    lastLocalMeetingChange = Date.now();
    releaseHuddle([...mtg.participants]);
    meetingOn = false;
    await bridgeClient.post('status', { action: 'meeting_end' });
    await saveMinutes();
    renderMeeting();
    toast('📝 Minit mesyuarat disimpan ke bridge.', '#22c55e');
  }
  mtgM.ov.addEventListener('click', async (e) => {
    try {
      if (e.target.closest('[data-close]')) return mtgM.ov.classList.remove('open');
      const chipEl = e.target.closest('[data-p]');
      if (chipEl && chipEl.classList.contains('bx-chip-sel')) {
        readMeetingForm();
        const k = chipEl.dataset.p;
        if (mtg.participants.has(k)) mtg.participants.delete(k);
        else mtg.participants.add(k);
        return renderMeeting();
      }
      if (e.target.closest('[data-add-dec]')) {
        readMeetingForm();
        mtg.decisions.push({ id: `d${Date.now().toString(36)}`, text: '', owner: '', due: '', done: false });
        return renderMeeting();
      }
      if (e.target.closest('[data-d-del]')) {
        readMeetingForm();
        mtg.decisions.splice(Number(e.target.closest('.bx-decision').dataset.i), 1);
        return renderMeeting();
      }
      if (e.target.closest('[data-note]')) {
        readMeetingForm();
        const inp = mtgM.box.querySelector('[data-f="note"]');
        if (inp.value.trim()) {
          mtg.transcript.push({ at: new Date().toISOString(), agent: 'boss', text: inp.value.trim() });
          renderMeeting();
        }
        return;
      }
      if (e.target.closest('[data-start]')) return await startMeeting();
      if (e.target.closest('[data-end]')) return await endMeeting();
      if (e.target.closest('[data-save]')) {
        if (await saveMinutes()) toast('💾 Minit disimpan.', '#22c55e');
      }
    } catch (err) {
      toast(`Mesyuarat gagal: ${E(err.message)}`, '#ef4444');
    }
  });
  mtgM.ov.addEventListener('change', async (e) => {
    try {
      if (e.target.matches('[data-load]') && e.target.value) {
        const m = (S?.meetings || []).find((x) => x.id === e.target.value);
        if (m) {
          Object.assign(mtg, { id: m.id, topic: m.topic, agenda: (m.agenda || []).join('\n'), participants: new Set(m.participants?.length ? m.participants : AGENT_KEYS), decisions: m.decisions || [], transcript: m.transcript || [] });
          renderMeeting();
        }
      } else if (e.target.closest('.bx-decision')) {
        readMeetingForm();
        if (e.target.matches('[data-d="done"]') && mtg.id) await saveMinutes();
        renderMeeting();
      }
    } catch (err) {
      toast(`Mesyuarat gagal: ${E(err.message)}`, '#ef4444');
    }
  });
  function openMeeting() {
    renderMeeting();
    mtgM.ov.classList.add('open');
  }

  // ------------------------------------------------------------ hologram dinding 3D
  function makeHolo(w, h, px, py, pz) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = Math.round(1024 * (h / w));
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.96, toneMapped: false })
    );
    mesh.position.set(px, py, pz);
    scene.add(mesh);
    return { canvas, tex, ctx: canvas.getContext('2d') };
  }
  const holoBoss = makeHolo(4.8, 1.5, -9.75, 3.45, -7.8);
  const holoSjk = makeHolo(3.2, 1.0, 3.25, 3.55, -7.8);

  function wrapText(ctx, text, x, y, maxW, lh, maxLines) {
    const words = String(text).split(' ');
    let line = '';
    let lines = 0;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, y);
        y += lh;
        line = w;
        if (++lines >= maxLines) return y;
      } else line = test;
    }
    ctx.fillText(line, x, y);
    return y + lh;
  }
  function drawBossHolo() {
    const { ctx, canvas, tex } = holoBoss;
    const b = S?.briefing;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(8,47,73,0.88)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAPAN HOLOGRAM · TAKLIMAT 8:00 PG', 28, 62);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '30px system-ui, sans-serif';
    let y = 112;
    (b?.calendar || []).slice(0, 5).forEach((c) => {
      ctx.fillText(`📅 ${fmtDate(c.date)} — ${c.title}`.slice(0, 58), 28, y);
      y += 42;
    });
    ctx.fillStyle = '#fbbf24';
    (b?.alerts || []).slice(0, 2).forEach((a) => {
      ctx.fillText(`⚠ ${a.text}`.slice(0, 60), 28, y);
      y += 40;
    });
    tex.needsUpdate = true;
  }
  function drawSjkHolo() {
    const { ctx, canvas, tex } = holoSjk;
    const dl = stOf('haziq').roomBoard?.deadlines || [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(67,20,7,0.9)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
    ctx.fillStyle = '#fdba74';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText('COUNTDOWN SJK 2.0', 30, 70);
    let y = 150;
    dl.slice(0, 2).forEach((d) => {
      const ms = new Date(d.date).getTime() - Date.now();
      const days = Math.floor(ms / 86400000);
      const hrs = Math.floor((ms % 86400000) / 3600000);
      ctx.fillStyle = '#fff7ed';
      ctx.font = 'bold 54px ui-monospace, monospace';
      ctx.fillText(ms > 0 ? `${days}h ${hrs}j` : 'TAMAT', 30, y);
      ctx.font = '32px system-ui, sans-serif';
      ctx.fillStyle = '#fed7aa';
      ctx.fillText(d.label.slice(0, 34), 330, y);
      y += 100;
    });
    tex.needsUpdate = true;
  }

  // ------------------------------------------------------------ lampu Aina (tidur / fokus)
  const ainaLight = new THREE.PointLight(0xffffff, 0, 10, 1.6);
  ainaLight.position.set(9.75, 2.9, -4.4);
  scene.add(ainaLight);
  const lightNow = { i: 0, c: new THREE.Color(0xffffff) };
  const lightTarget = { i: 0, c: new THREE.Color(0xffffff) };
  const sleepBanner = el('div', 'bx-sleep-banner');
  document.body.appendChild(sleepBanner);

  function pomoRemaining() {
    const b = stOf('aina').roomBoard || {};
    if (!b.pomodoroActive || !b.pomodoroStartedAt) return null;
    const total = (b.pomodoroMinutes || 25) * 60;
    return total - Math.floor((Date.now() - new Date(b.pomodoroStartedAt).getTime()) / 1000);
  }
  function sleepActive() {
    if (previewSleep) return true;
    const g = S?.status?.sleepGuard;
    if (g && g.enabled === false) return false;
    const h = new Date().getHours();
    return h >= (g?.thresholdHour ?? 1) && h < (g?.endHour ?? 5);
  }
  function updateLight() {
    const pomo = pomoRemaining();
    const sleep = sleepActive();
    if (pomo !== null && pomo > 0) {
      lightTarget.i = 1.6;
      lightTarget.c.set(0x34d399);
    } else if (sleep) {
      lightTarget.i = 1.5;
      lightTarget.c.set(0xffd27a);
    } else {
      lightTarget.i = 0;
    }
    sleepBanner.classList.toggle('on', sleep);
    const msg = S?.status?.sleepGuard?.message || 'Dah lewat — rehat cukup baru otak & otot power esok!';
    sleepBanner.textContent = `🌙 Aina: ${msg}`;
    const key = `${todayKey()}-${new Date().getHours()}`;
    if (sleep && !previewSleepToastGuard() && sleepNotified !== key) {
      sleepNotified = key;
      charactersById.get('aina')?.showBubble('Dah lewat ni… simpan nota dulu, tidur cukup ya! 🌙', 6000);
      toast('🌙 <b>Aina:</b> sudah melepasi 1:00 pagi — rehatlah, esok sambung semula.', '#f59e0b', 9000);
    }
  }
  function previewSleepToastGuard() {
    return false;
  }
  let rafId = 0;
  function lightLoop() {
    rafId = requestAnimationFrame(lightLoop);
    lightNow.i += (lightTarget.i - lightNow.i) * 0.06;
    lightNow.c.lerp(lightTarget.c, 0.08);
    ainaLight.intensity = lightNow.i;
    ainaLight.color.copy(lightNow.c);
  }
  lightLoop();

  // ------------------------------------------------------------ pemasa 1 saat (countdown, pomodoro)
  function tickCountdowns() {
    document.querySelectorAll('[data-countdown]').forEach((n) => {
      const ms = new Date(n.dataset.countdown).getTime() - Date.now();
      if (ms <= 0) return void (n.textContent = 'TAMAT');
      const d = Math.floor(ms / 86400000);
      const h = Math.floor((ms % 86400000) / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      const s = Math.floor((ms % 60000) / 1000);
      n.textContent = `${d}h ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    });
  }
  let pomoFinishing = false;
  function tickPomodoro() {
    const node = document.querySelector('[data-pomo]');
    const rem = pomoRemaining();
    if (node) {
      node.textContent = rem === null ? '25:00' : rem > 0 ? `${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}` : '00:00';
    }
    if (rem !== null && rem <= 0 && !pomoFinishing) {
      pomoFinishing = true;
      toast('🍅 <b>Pomodoro selesai!</b> Rehat 5 minit dulu.', '#22c55e', 9000);
      charactersById.get('aina')?.showBubble('Pomodoro siap! Rehat 5 minit ya 🍅', 5000);
      bridgeClient.post('status', { tracker: { pomodoroActive: false } }).then(() => bridgeClient.refresh()).finally(() => (pomoFinishing = false));
    }
  }
  const tickTimer = setInterval(() => {
    tickCountdowns();
    tickPomodoro();
    updateLight();
  }, 1000);
  const holoTimer = setInterval(() => {
    if (S) drawSjkHolo();
  }, 30000);

  // ------------------------------------------------------------ handoff pulse 3D
  const pulseTimer = setInterval(() => {
    const list = (S?.status?.handoffs || []).filter((h) => h.active && Date.now() - new Date(h.at).getTime() < 2 * 3600 * 1000);
    list.forEach((h, i) => {
      setTimeout(() => {
        const from = charactersById.get(h.from);
        const to = charactersById.get(h.to);
        if (from && to) collabFx.triggerExchangePulse(from.group.position, to.group.position, new THREE.Color(agentColor(h.from)).getHex());
      }, i * 700);
    });
  }, 3600);

  // ------------------------------------------------------------ sinkron keadaan -> dunia 3D
  function syncCharacters() {
    const first = firstState;
    AGENT_KEYS.forEach((k, idx) => {
      const ch = charactersById.get(k);
      const s = stOf(k);
      if (!ch || !s.state) return;
      if (prevAgentState[k] !== s.state) {
        if (!meetingOn && prevAgentState[k] !== undefined) {
          ch.setMode(s.state === 'idle' ? 'rest' : 'work');
          syncChar?.(ch);
        } else if (first && !meetingOn) {
          ch.setMode(s.state === 'idle' ? 'rest' : 'work');
          syncChar?.(ch);
        }
        prevAgentState[k] = s.state;
      }
      if (s.speechBubble && prevBubble[k] !== s.speechBubble) {
        const delay = first ? 5500 + idx * 2600 : 0;
        setTimeout(() => ch.showBubble(s.speechBubble, 5200), delay);
        prevBubble[k] = s.speechBubble;
      }
    });
  }

  function syncMeeting() {
    const active = Boolean(S?.status?.meetingActive);
    if (Date.now() - lastLocalMeetingChange < 4000) return;
    if (active && !meetingOn) {
      meetingOn = true;
      mtg.topic = S.status.meetingTopic || mtg.topic;
      summonHuddle(AGENT_KEYS, 'collab');
      toast(`🏛 Mesyuarat bermula: <b>${E(S.status.meetingTopic || '')}</b>`, '#06b6d4');
    } else if (!active && meetingOn) {
      meetingOn = false;
      releaseHuddle(AGENT_KEYS);
    }
  }

  function syncIncomingReplies() {
    for (const o of S?.outbox || []) {
      if (seenOutbox.has(o.id)) continue;
      seenOutbox.add(o.id);
      if (firstState || o.source === 'bridge-context' || !AGENT_KEYS.includes(o.agent)) continue;
      const ch = charactersById.get(o.agent);
      if (!ch) continue;
      officeStore.addMessage(o.agent, {
        senderType: 'ai',
        kind: 'single',
        staffId: o.agent,
        staffName: ch.config.name,
        staffRole: ch.config.role,
        staffColor: ch.config.accentColor,
        text: o.text,
        modelUsed: `OpenBot · ${ch.config.name}`,
        modelTierUsed: 'pro',
        fallbackUsed: false,
        actionsExecuted: [],
        groundingSources: [],
        devWorkspaceNotice: '',
      });
      if (commandHub.getActiveChannel() === o.agent) commandHub.renderMessages();
      else commandHub.markChannelUnread(o.agent);
      ch.showBubble('Jawapan terperinci dari OpenBot sudah sampai!', 4000);
      toast(`💬 <b>${E(ch.config.name)}</b> (OpenBot) membalas — lihat di Hab Sembang.`, ch.config.accentColor);
    }
  }

  // ------------------------------------------------------------ gelung utama keadaan
  let lastBriefStamp = '';
  bridgeClient.subscribe((state, isOnline) => {
    const wasOnline = online;
    online = isOnline;
    chip.dataset.online = String(isOnline);
    chip.querySelector('.bx-chip-text').textContent = isOnline
      ? `Bridge :3100 · ${state?.webhookConfigured ? 'webhook' : 'mod fail'}`
      : 'Bridge OFFLINE — jalankan `bun run office`';
    if (!state) return;
    S = state;
    if (!wasOnline && isOnline && !firstState) toast('🟢 Bridge bersambung semula.', '#22c55e');
    renderRoster();
    if (inspectedKey) renderInspector();
    if (briefM.ov.classList.contains('open')) renderBriefing();
    if (kanM.ov.classList.contains('open') && !kanM.box.querySelector('input:focus')) renderKanban();
    if (mtgM.ov.classList.contains('open')) {
      // jangan padam draf; hanya segarkan senarai minit lepas apabila tiada medan difokus
      const active = document.activeElement;
      if (!active || !mtgM.ov.contains(active)) renderMeeting();
    }
    const stamp = `${state.briefing?.updatedAt}|${(state.briefing?.calendar || []).length}`;
    if (stamp !== lastBriefStamp) {
      const wasFirst = lastBriefStamp === '';
      lastBriefStamp = stamp;
      drawBossHolo();
      if (!wasFirst) onBriefingUpdated?.();
    }
    drawSjkHolo();
    syncCharacters();
    syncMeeting();
    syncIncomingReplies();
    updateLight();

    if (firstState) {
      firstState = false;
      if (localStorage.getItem('markas_briefing_day') !== todayKey() && state.briefing?.calendar) {
        localStorage.setItem('markas_briefing_day', todayKey());
        setTimeout(openBriefing, 2800);
      }
    }
  });
  bridgeClient.connect();

  // ------------------------------------------------------------ API awam untuk main.js
  return {
    inspect,
    closeInspector,
    openKanban,
    openBriefing,
    openMeeting,
    async postAction(action) {
      try {
        await bridgeClient.post('status', { action });
      } catch {
        /* bridge offline: UI tempatan tetap berfungsi */
      }
    },
    async onMeetingStarted() {
      meetingOn = true;
      lastLocalMeetingChange = Date.now();
      mtg.topic = mtg.topic || 'Mesyuarat Eksekutif MARKAS-AI';
      try {
        await bridgeClient.post('status', { action: 'meeting_start', topic: mtg.topic });
      } catch {
        /* abai */
      }
    },
    dispose() {
      clearInterval(tickTimer);
      clearInterval(holoTimer);
      clearInterval(pulseTimer);
      cancelAnimationFrame(rafId);
      bridgeClient.disconnect();
    },
  };
}
