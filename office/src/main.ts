import { isDaytime } from './data/derive';
import { createPoller, type PollMeta } from './data/github';
import { createOffice, type Theme } from './scene/office';
import { createPanels, wibTime } from './ui/panels';
import type { OfficeView } from './data/types';

const sceneEl = document.querySelector<HTMLElement>('#scene')!;
const office = createOffice(sceneEl, sceneEl.querySelector('canvas')!);
const panels = createPanels(document.querySelector('#stats')!, document.querySelector('#panel')!);
const live = document.querySelector<HTMLElement>('#live')!;
const clock = document.querySelector<HTMLElement>('#clock')!;
const themeSel = document.querySelector<HTMLSelectElement>('#theme')!;

// ---- tema ----
const THEME_KEY = 'office-theme';
themeSel.value = localStorage.getItem(THEME_KEY) ?? 'auto';
let currentTheme: Theme | null = null;
function applyTheme() {
  const pick = themeSel.value;
  const theme: Theme = pick === 'day' || pick === 'night' ? pick : isDaytime(new Date()) ? 'day' : 'night';
  if (theme === currentTheme) return;
  currentTheme = theme;
  document.documentElement.classList.toggle('night', theme === 'night');
  office.setTheme(theme);
}
themeSel.addEventListener('change', () => {
  localStorage.setItem(THEME_KEY, themeSel.value);
  applyTheme();
});
applyTheme();

const tickClock = () => {
  clock.textContent = wibTime(new Date());
  applyTheme();
};
tickClock();
setInterval(tickClock, 15_000);

// ---- data ----
// ?demo=1 menampilkan contoh status (buat cek tampilan tanpa nunggu agent nulis status).
const params = new URLSearchParams(location.search);
let lastView: { v: OfficeView; meta: PollMeta } | null = null;
const render = (v: OfficeView, meta: PollMeta) => {
  lastView = { v, meta };
  office.setView(v);
  panels.render(v, meta, new Date());
  live.textContent = meta.delayed ? '🟠 data tertunda' : `🟢 Live · ${wibTime(new Date())}`;
};

const poller = createPoller({
  owner: 'mbintangz',
  repo: 'dinosaur_rush',
  fetchFn: params.get('demo') === '1' ? demoFetch : undefined,
  onView: render,
});

let timer: number | undefined;
async function run() {
  clearTimeout(timer);
  await poller.tick();
  if (!document.hidden) timer = window.setTimeout(run, poller.nextDelayMs());
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(timer);
  else run();
});
run();
// perbarui "x mnt lalu" tanpa fetch ulang
setInterval(() => lastView && panels.render(lastView.v, lastView.meta, new Date()), 60_000);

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
