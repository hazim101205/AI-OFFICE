/**
 * Klien Bridge OpenBot: cache keadaan, langganan SSE (/api/bridge/stream) dengan
 * sandaran polling, dan pembantu POST. Semua URL relatif (proxy Vite -> :3100).
 */
const BASE = '/api/bridge';

export const ROOM_TO_AGENT = {
  boss: 'boss',
  studio: 'lina',
  media: 'mira',
  archive: 'mira',
  personal: 'aina',
  srm: 'aiman',
  sjk: 'haziq',
};

class BridgeClient {
  constructor() {
    this.state = null;
    this.online = false;
    this.listeners = new Set();
    this.es = null;
    this.pollTimer = null;
    this._firstState = null;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    if (this.state) fn(this.state, this.online);
    return () => this.listeners.delete(fn);
  }

  _emit() {
    this.listeners.forEach((fn) => {
      try {
        fn(this.state, this.online);
      } catch (err) {
        console.error('[bridge] pendengar ralat', err);
      }
    });
  }

  _apply(state) {
    this.state = state;
    this.online = true;
    this._emit();
  }

  _setOffline() {
    if (this.online) {
      this.online = false;
      this._emit();
    }
  }

  async get(name, opts = {}) {
    const res = await fetch(`${BASE}/${name}`, { cache: 'no-store', signal: opts.signal });
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    return res.json();
  }

  async post(name, body, opts = {}) {
    const res = await fetch(`${BASE}/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
      signal: opts.signal,
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      /* bukan JSON */
    }
    if (!res.ok || data?.ok === false) {
      throw Object.assign(new Error(data?.error || `HTTP ${res.status}`), { status: res.status });
    }
    this.online = true;
    return data;
  }

  async refresh() {
    try {
      this._apply(await this.get('state'));
    } catch {
      this._setOffline();
    }
    return this.state;
  }

  async ensureState() {
    if (this.state) return this.state;
    return this.refresh().then((s) => {
      if (!s) throw new Error('Bridge offline');
      return s;
    });
  }

  connect() {
    if (this.es || this.pollTimer) return;
    this.refresh();
    if (typeof EventSource === 'undefined') {
      this._startPolling();
      return;
    }
    this.es = new EventSource(`${BASE}/stream`);
    this.es.addEventListener('state', (ev) => {
      try {
        this._apply(JSON.parse(ev.data));
      } catch {
        /* abai */
      }
    });
    this.es.onerror = () => {
      this._setOffline();
      // EventSource menyambung semula sendiri; sandaran polling ringan
      if (!this.pollTimer) this._startPolling(6000);
    };
    this.es.onopen = () => {
      if (this.pollTimer) {
        clearInterval(this.pollTimer);
        this.pollTimer = null;
      }
    };
  }

  _startPolling(ms = 3000) {
    this.pollTimer = setInterval(() => this.refresh(), ms);
  }

  disconnect() {
    this.es?.close();
    this.es = null;
    clearInterval(this.pollTimer);
    this.pollTimer = null;
  }

  // ---- pembantu domain
  agent(key) {
    return (this.state?.agents || []).find((a) => a.key === key) || null;
  }

  agentStatus(key) {
    return this.state?.status?.agents?.[key] || null;
  }

  chatUrl(key) {
    return this.agent(key)?.chatUrl || '';
  }

  /** Petakan briefing.json + kanban.json ke bentuk yang dijangka CommandHub. */
  toHubBriefing(state) {
    if (!state?.briefing || !state.briefing.calendar) return null;
    const b = state.briefing;
    const tasks = (state.kanban?.tasks || []).filter((t) => t.column !== 'done');
    return {
      ok: true,
      workspaceEnabled: true,
      isLocalDevFallback: false,
      generatedAt: b.updatedAt || state.serverTime,
      calendar: {
        ok: true,
        events: (b.calendar || []).map((c) => ({
          title: c.title,
          start: c.date,
          date: c.date,
          location: c.note || '',
        })),
      },
      tasks: {
        ok: true,
        items: tasks.map((t) => ({
          title: t.title,
          due: t.due,
          notes: `${t.assignee} · ${t.priority}`,
        })),
      },
      driveRooms: {},
      bridge: b,
    };
  }
}

export const bridgeClient = new BridgeClient();
