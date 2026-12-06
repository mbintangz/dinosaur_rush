import * as THREE from 'three';
import { isDaytime } from './data/derive';
import { createPoller, startPolling, type PollMeta } from './data/github';
import { pickGreeting } from './data/greetings';
import { planAgents, type AgentPlan } from './data/idle';
import { createRealtime, RT_URL } from './data/realtime';
import { createSkinStore } from './data/skinStore';
import { ROLES, type AgentState, type OfficeView, type RoleId } from './data/types';
import { createOffice, type Theme } from './scene/office';
import { createPanels, wibTime } from './ui/panels';
import { createSkinPanel } from './ui/skinPanel';

const params = new URLSearchParams(location.search);
const demo = params.get('demo') === '1';
const sceneEl = document.querySelector<HTMLElement>('#scene')!;
const perf = document.querySelector<HTMLElement>('#perf')!;
perf.hidden = params.get('stats') !== '1';
const office = createOffice(sceneEl, sceneEl.querySelector('canvas')!, { quality: params.get('quality'), avatar: params.get('avatar'), stats: perf.hidden ? null : perf });
const panels = createPanels(document.querySelector('#stats')!, document.querySelector('#panel')!);
const live = document.querySelector<HTMLElement>('#live')!;
const src = document.querySelector<HTMLElement>('#src')!;
const clock = document.querySelector<HTMLElement>('#clock')!;
const themeSel = document.querySelector<HTMLSelectElement>('#theme')!;

// ---- tema (siang/malam ikut jam WIB, crossfade 2 dtk) ----
const THEME_KEY = 'office-theme';
themeSel.value = localStorage.getItem(THEME_KEY) ?? 'auto';
let night = false;
let currentTheme: Theme | null = null;
function applyTheme() {
  const pick = themeSel.value;
  const theme: Theme = pick === 'day' || pick === 'night' ? pick : isDaytime(new Date()) ? 'day' : 'night';
  if (theme === currentTheme) return;
  const first = currentTheme === null;
  currentTheme = theme;
  night = theme === 'night';
  document.documentElement.classList.toggle('night', night);
  office.setTheme(theme, first ? 0 : 2);
}
themeSel.addEventListener('change', () => {
  localStorage.setItem(THEME_KEY, themeSel.value);
  applyTheme();
});
applyTheme();

// ---- skin lokal ----
const skinStore = createSkinStore(typeof indexedDB === 'undefined' ? undefined : indexedDB);
const loader = new THREE.TextureLoader();
const skinPanel = createSkinPanel(document.querySelector('#skins')!, skinStore, (role, blob) => {
  if (!blob) return office.agents.setSkin(role, null);
  const url = URL.createObjectURL(blob);
  loader.load(
    url,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      office.agents.setSkin(role, tex);
      URL.revokeObjectURL(url);
      rerender();
    },
    undefined,
    () => office.agents.setSkin(role, null), // gagal dimuat → chibi
  );
});
document.querySelector('#skinBtn')!.addEventListener('click', () => skinPanel.open());
void skinPanel.load();

// ---- data ----
let lastView: { v: OfficeView; meta: PollMeta } | null = null;
let plans: Partial<Record<RoleId, AgentPlan>> = {};
let rtOn = false;
const rerender = () => lastView && panels.render(lastView.v, lastView.meta, new Date(), { plans, thumb: skinPanel.thumb });
const render = (v: OfficeView, meta: PollMeta) => {
  lastView = { v, meta };
  office.setView(v);
  replan();
  rerender();
  lastDelayed = meta.delayed;
  showLive();
};
let lastDelayed = false;
// QA office v3 O3: "Live" cuma hijau kalau beneran realtime (atau demo); fallback GitHub = kuning
const showLive = () => {
  const dot = lastDelayed ? '🟠' : rtOn || demo ? '🟢' : '🟡';
  live.textContent = lastDelayed ? '🟠 data tertunda' : `${dot} Update · ${wibTime(new Date())}`;
};
const showSource = () => {
  // QA office v3 O4: mode demo nggak pakai GitHub
  src.textContent = demo ? '🧪 Demo (data contoh)' : rtOn ? '🟢 Realtime' : '🟡 GitHub (bisa telat 5 mnt) ⓘ';
  src.title = demo
    ? 'Mode demo: status contoh, nggak ambil data asli'
    : rtOn
      ? 'Status langsung dari database realtime'
      : 'Status dari GitHub · bisa telat sampai 5 menit karena cache GitHub. Realtime dicoba lagi tiap 60 dtk.';
  showLive();
};

const poller = createPoller({ owner: 'mbintangz', repo: 'dinosaur_rush', fetchFn: demo ? demoFetch : undefined, onView: render });
startPolling(poller, {
  isHidden: () => document.hidden,
  onVisibility: (cb) => document.addEventListener('visibilitychange', cb),
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (id) => window.clearTimeout(id as number),
});
// realtime Firebase (≤ 5 dtk); error berulang → GitHub, lalu coba sambung lagi tiap 60 dtk (QA office v3 O5)
const RT_RETRY_MS = 60_000;
const connectRealtime = () => {
  createRealtime(
    RT_URL,
    typeof EventSource === 'undefined' ? undefined : EventSource,
    (raw) => {
      if (!rtOn) {
        rtOn = true;
        showSource();
      }
      poller.setExternalStatus(raw);
    },
    () => {
      rtOn = false;
      showSource();
      poller.setExternalStatus(null);
      window.setTimeout(connectRealtime, RT_RETRY_MS);
    },
  );
};
if (!demo && params.get('rt') !== '0' && typeof EventSource !== 'undefined') connectRealtime();
showSource();

// ---- jadwal aktivitas idle (tiap 1 dtk) ----
const idleSince: Partial<Record<RoleId, number>> = {};
function replan() {
  if (!lastView) return;
  const states = {} as Record<RoleId, AgentState>;
  for (const r of ROLES) {
    const a = lastView.v.agents[r];
    states[r] = a.state;
    const t = Date.parse(a.since);
    if (a.state === 'idle' && !Number.isNaN(t)) idleSince[r] = t;
    else delete idleSince[r];
  }
  const next = planAgents(plans, states, new Date(), night, idleSince);
  const changed = ROLES.some((r) => next[r] !== plans[r]);
  plans = next;
  office.setPlans(next);
  if (changed) rerender();
}
setInterval(replan, 1000);

// jam + "x mnt lalu" tiap 5 dtk tanpa fetch ulang
const tick = () => {
  clock.textContent = wibTime(new Date());
  applyTheme();
  rerender();
};
tick();
setInterval(tick, 5000);

// ---- tap avatar → lambai + sapaan ----
office.onTap((role) => {
  const a = office.agents.list[role];
  const text = pickGreeting(role, a.state, a.lastGreeting, Math.random);
  office.agents.wave(role, text, Date.now());
});

async function demoFetch(input: RequestInfo | URL): Promise<Response> {
  const url = String(input);
  const ago = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
  if (url.includes('status.json'))
    return new Response(JSON.stringify({
      updatedAt: ago(1),
      agents: {
        aizen: { state: 'kerja', task: 'Susun backlog Sprint 2', since: ago(12) },
        rukia: { state: 'nunggu', task: 'Nanya ke tangbin soal misi stage', since: ago(5) },
        ichigo: { state: 'kerja', task: 'Bangun virtual office', since: ago(30) },
        urahara: { state: 'review', task: 'Tes Sprint 1 di HP', since: ago(8) },
        ulqiorra: { state: 'kerja', task: 'Cek deploy Pages', since: ago(180) },
        inoue: { state: 'idle', task: '', since: ago(60) },
      },
    }));
  if (url.includes('raw.githubusercontent.com')) return new Response('- [x] a\n- [x] b\n- [ ] c\n- [ ] d');
  if (url.includes('/pulls')) return Response.json([{}]);
  if (url.includes('/check-runs')) return Response.json({ check_runs: [{ status: 'completed', conclusion: 'success' }] });
  return Response.json([
    { type: 'PullRequestEvent', created_at: ago(20), actor: { login: 'mbintangz' }, payload: { action: 'closed', number: 3, pull_request: { merged: true, title: 'Sprint 1 core runner' } } },
    { type: 'PushEvent', created_at: ago(40), actor: { login: 'mbintangz' }, payload: { ref: 'refs/heads/development' } },
  ]);
}
