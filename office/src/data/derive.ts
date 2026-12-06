import {
  ROLE_INFO,
  ROLES,
  STATES,
  type AgentState,
  type AgentStatus,
  type CiState,
  type JournalItem,
  type OfficeView,
  type RoleId,
  type StatusFile,
} from './types';

const STALE_MS = 2 * 60 * 60 * 1000;
const WIB_OFFSET_H = 7;
const MAX_TASK = 80;
const MAX_JOURNAL = 20;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown): string => (typeof x === 'string' ? x : '');

export function parseStatus(raw: string | null): { file: StatusFile | null; error: string | null } {
  if (raw === null) return { file: null, error: 'belum ada status' };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { file: null, error: 'status rusak' };
  }
  if (!isObj(data) || (data.agents !== undefined && !isObj(data.agents))) return { file: null, error: 'status rusak' };

  const agents: Partial<Record<RoleId, AgentStatus>> = {};
  const rawAgents = isObj(data.agents) ? data.agents : {};
  for (const role of ROLES) {
    const a = rawAgents[role];
    if (!isObj(a)) continue;
    const state = STATES.includes(a.state as AgentState) ? (a.state as AgentState) : 'idle';
    agents[role] = { state, task: str(a.task).trim().slice(0, MAX_TASK), since: str(a.since) };
  }
  return {
    file: { updatedAt: str(data.updatedAt), activePlan: str(data.activePlan) || undefined, agents },
    error: null,
  };
}

export function countCheckboxes(markdown: string): { done: number; total: number } | null {
  const boxes = markdown.match(/^\s*[-*] \[[ xX]\]/gm) ?? [];
  if (boxes.length === 0) return null;
  const done = boxes.filter((b) => /\[[xX]\]/.test(b)).length;
  return { done, total: boxes.length };
}

export function isStale(s: AgentStatus, now: Date): boolean {
  if (s.state === 'idle') return false;
  const t = Date.parse(s.since);
  if (Number.isNaN(t)) return false;
  return now.getTime() - t > STALE_MS;
}

export function wibHour(d: Date): number {
  return (d.getUTCHours() + WIB_OFFSET_H) % 24;
}

export function isDaytime(now: Date): boolean {
  const h = wibHour(now);
  return h >= 6 && h < 18;
}

function eventToItem(e: unknown): JournalItem | null {
  if (!isObj(e)) return null;
  const at = str(e.created_at);
  const who = isObj(e.actor) ? str(e.actor.login) : '';
  const p = isObj(e.payload) ? e.payload : {};
  if (e.type === 'PushEvent') {
    const branch = str(p.ref).replace('refs/heads/', '') || '?';
    const commits = Array.isArray(p.commits) ? p.commits : [];
    const first = commits.length && isObj(commits[commits.length - 1]) ? str((commits[commits.length - 1] as Record<string, unknown>).message) : '';
    const msg = first.split('\n')[0];
    return { at, who, kind: 'push', text: msg ? `push ke ${branch}: ${msg}` : `push ke ${branch}` };
  }
  if (e.type === 'PullRequestEvent') {
    const pr = isObj(p.pull_request) ? p.pull_request : {};
    const action = p.action === 'closed' && pr.merged === true ? 'merged' : str(p.action);
    const n = typeof p.number === 'number' ? p.number : '?';
    const title = str(pr.title);
    return { at, who, kind: 'pr', text: `PR #${n} ${action}${title ? `: ${title}` : ''}` };
  }
  return null;
}

const byNewest = (a: JournalItem, b: JournalItem) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0);

export function eventsToJournal(events: readonly unknown[]): JournalItem[] {
  return events
    .map(eventToItem)
    .filter((x): x is JournalItem => x !== null)
    .sort(byNewest)
    .slice(0, MAX_JOURNAL);
}

export function deriveView(
  input: { status: string | null; planMd: string | null; openPrs: number | null; ci: CiState; events: readonly unknown[] },
  now: Date,
): OfficeView {
  const { file, error } = parseStatus(input.status);
  const agents = {} as Record<RoleId, AgentStatus & { stale: boolean }>;
  const statusItems: JournalItem[] = [];
  for (const role of ROLES) {
    const s = file?.agents[role] ?? { state: 'idle' as const, task: '', since: '' };
    agents[role] = { ...s, stale: isStale(s, now) };
    if (s.since && (s.state !== 'idle' || s.task)) {
      statusItems.push({ at: s.since, who: ROLE_INFO[role].name, kind: 'status', text: s.task ? `${s.state}: ${s.task}` : s.state });
    }
  }
  return {
    agents,
    activeCount: ROLES.filter((r) => agents[r].state !== 'idle').length,
    sprintProgress: input.planMd ? countCheckboxes(input.planMd) : null,
    openPrs: input.openPrs,
    ci: input.ci,
    journal: [...statusItems, ...eventsToJournal(input.events)].sort(byNewest).slice(0, MAX_JOURNAL),
    banner: error,
  };
}
