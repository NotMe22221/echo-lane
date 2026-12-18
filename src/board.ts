import './styles.css';
import { KEY_PREFIX, ScoreStore, browserStore, dayKey, formatPlayer, type ScoreEntry } from './platform/scoreStore';
import { LIVE_STATUS_KEY, LiveChannel, isLiveMessage, type LiveMessage } from './platform/liveChannel';

/**
 * Second-monitor leaderboard. Open board.html in another tab/window of the
 * same origin as the game. Updates arrive via BroadcastChannel and the
 * 'storage' event; no network is used, so it keeps working offline.
 */
const $ = (id: string) => document.getElementById(id)!;
const kv = browserStore();
const store = new ScoreStore(kv);
const channel = new LiveChannel(null);
const TOP_N = 10;

let lastStatus: Extract<LiveMessage, { type: 'status' }> | null = null;
let newestAt: string | null = null;

const pct = (x: number) => `${Math.round(x * 100)}%`;

function row(e: ScoreEntry, i: number): HTMLTableRowElement {
  const tr = document.createElement('tr');
  if (e.at === newestAt) tr.className = 'fresh';
  const cells = [
    String(i + 1),
    formatPlayer(e.player),
    String(e.score),
    `${pct(e.accuracy)} (${e.correct}/${e.attempts})`,
    e.avgReactionMs !== null ? `${(e.avgReactionMs / 1000).toFixed(2)} s` : '–',
  ];
  for (const text of cells) {
    const td = document.createElement('td');
    td.textContent = text;
    tr.appendChild(td);
  }
  return tr;
}

function renderScores(): void {
  const list = store.list();
  $('day').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const rows = $('rows');
  rows.replaceChildren(...list.slice(0, TOP_N).map(row));
  $('empty').hidden = list.length > 0;
  const best = list[0];
  $('best-score').textContent = best ? String(best.score) : '–';
  $('best-who').textContent = best ? `${formatPlayer(best.player)} · ${pct(best.accuracy)} accuracy` : 'Be the first!';
}

function renderStatus(): void {
  const s = lastStatus;
  if (!s) return;
  // A status left over from an earlier day would name a player who is not on
  // today's board; treat it as "no game tab yet".
  if (dayKey(new Date(s.at)) !== store.today()) {
    $('now-status').textContent = 'Waiting for the game tab…';
    $('now-detail').textContent = '';
    return;
  }
  const who = s.player !== null ? formatPlayer(s.player) : 'Someone';
  const ageS = Math.round((Date.now() - s.at) / 1000);
  const text: Record<typeof s.status, string> = {
    attract: 'Booth open. Next player, step up!',
    practice: `${who} is practising`,
    playing: `${who} is playing · score ${s.score} (${s.correct}/${s.attempts})`,
    results: `${who} finished with ${s.score}`,
  };
  $('now-status').textContent = text[s.status];
  $('now-detail').textContent = ageS > 90 ? `Last update ${ageS} s ago` : '';
}

function onMessage(m: LiveMessage): void {
  if (m.type === 'status') {
    lastStatus = m;
    renderStatus();
  } else {
    newestAt = store.list().reduce<string | null>((acc, e) => (!acc || e.at > acc ? e.at : acc), null);
    renderScores();
  }
}

channel.subscribe(onMessage);
window.addEventListener('storage', (ev) => {
  if (!ev.key || !ev.key.startsWith(KEY_PREFIX)) return;
  if (ev.key === LIVE_STATUS_KEY && ev.newValue) {
    try {
      const msg: unknown = JSON.parse(ev.newValue);
      if (isLiveMessage(msg)) onMessage(msg);
    } catch {
      /* ignore malformed */
    }
  } else if (ev.key.includes(':scores:')) {
    onMessage({ type: 'scores-updated', day: store.today(), at: Date.now() });
  }
});

// Pick up whatever the game wrote before this tab opened.
try {
  const saved: unknown = JSON.parse(kv.getItem(LIVE_STATUS_KEY) ?? 'null');
  if (isLiveMessage(saved)) onMessage(saved);
} catch {
  /* ignore */
}
renderScores();
// One interval for the whole page: handles midnight rollover and status age.
setInterval(() => {
  renderScores();
  renderStatus();
}, 15_000);
