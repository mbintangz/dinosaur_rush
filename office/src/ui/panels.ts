import { ACTIVITY_LABEL, type Activity, type AgentPlan } from '../data/idle';
import { ROLE_INFO, ROLES, type AgentState, type OfficeView, type RoleId } from '../data/types';
import type { PollMeta } from '../data/github';

const STATE_LABEL: Record<AgentState, string> = { kerja: 'Kerja', review: 'Review', nunggu: 'Nunggu kamu', idle: 'Santai' };
const CI_LABEL = { success: '✅ Hijau', failure: '❌ Merah', pending: '🟡 Jalan', unknown: '– ' } as const;

const timeFmt = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false });
export const wibTime = (d: Date) => `${timeFmt.format(d).replace('.', ':')} WIB`;

function ago(iso: string, now: Date): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const m = Math.max(0, Math.round((now.getTime() - t) / 60000));
  if (m < 1) return 'barusan';
  if (m < 60) return `${m} mnt lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  return `${Math.floor(h / 24)} hari lalu`;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export interface PanelExtra {
  readonly plans?: Partial<Record<RoleId, AgentPlan>>;
  readonly thumb?: (r: RoleId) => string | null;
}

export interface Panels {
  render(v: OfficeView, meta: PollMeta, now: Date, extra?: PanelExtra): void;
}

const hhmm = (iso: string) => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? '' : wibTime(new Date(t)).replace(' WIB', '');
};

export function createPanels(stats: HTMLElement, panel: HTMLElement): Panels {
  return {
    render(v, meta, now, extra = {}) {
      const sp = v.sprintProgress;
      stats.innerHTML = `
        <div class="stat"><b>${v.activeCount}/6</b><span>Aktif</span></div>
        <div class="stat"><b>${sp ? `${sp.done}/${sp.total}` : '–'}</b><span>Sprint</span></div>
        <div class="stat"><b>${v.openPrs ?? '–'}</b><span>PR open</span></div>
        <div class="stat"><b>${CI_LABEL[v.ci]}</b><span>CI dev</span></div>`;

      const banner = v.banner ? `<div class="banner">ℹ️ ${esc(v.banner)}</div>` : '';
      const delayed = meta.delayed ? `<div class="banner warn">🟠 Data tertunda, dicoba lagi nanti</div>` : '';
      const cards = ROLES.map((r) => {
        const a = v.agents[r];
        const info = ROLE_INFO[r];
        const plan = extra.plans?.[r];
        const act = a.state === 'idle' && plan && plan.activity !== 'desk' ? ` · ${ACTIVITY_LABEL[plan.activity as Activity]}` : '';
        const thumb = extra.thumb?.(r);
        const av = thumb ? `<span class="av" style="background-image:url('${thumb}')"></span>` : `<span class="av">${info.name[0]}</span>`;
        const upd = a.since ? `<span class="upd">update ${hhmm(a.since)}</span>` : '';
        return `<li class="agent ${a.state}" style="--accent:${info.accent}">
          <div class="who">${av}<b>${info.name}</b><small>${info.title}</small>${upd}</div>
          <div class="state"><span class="pill">${a.state === 'idle' ? '💤 Idle' : STATE_LABEL[a.state]}${act}</span>${a.stale ? '<span class="stale">⏳ mungkin basi</span>' : ''}</div>
          ${a.task ? `<div class="task">${esc(a.task)}</div>` : ''}
          ${a.since && a.state !== 'idle' ? `<div class="since">sejak ${ago(a.since, now)}</div>` : ''}
        </li>`;
      }).join('');
      const journal = v.journal.length
        ? v.journal.map((j) => `<li><time>${wibTime(new Date(j.at))}</time> <b>${esc(j.who)}</b> ${esc(j.text)}</li>`).join('')
        : '<li class="empty">Belum ada aktivitas.</li>';
      panel.innerHTML = `${delayed}${banner}
        <h2>Tim</h2><ul class="agents">${cards}</ul>
        <h2>Jurnal</h2><ul class="journal">${journal}</ul>`;
    },
  };
}
