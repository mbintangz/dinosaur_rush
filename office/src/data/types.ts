export type RoleId = 'aizen' | 'rukia' | 'ichigo' | 'urahara' | 'ulqiorra' | 'inoue';
export type AgentState = 'kerja' | 'review' | 'nunggu' | 'idle';

export const ROLES: readonly RoleId[] = ['aizen', 'rukia', 'ichigo', 'urahara', 'ulqiorra', 'inoue'];
export const STATES: readonly AgentState[] = ['kerja', 'review', 'nunggu', 'idle'];

export interface AgentStatus {
  readonly state: AgentState;
  readonly task: string;
  /** ISO time */
  readonly since: string;
}

export interface StatusFile {
  readonly updatedAt: string;
  readonly activePlan?: string;
  readonly agents: Partial<Record<RoleId, AgentStatus>>;
}

export interface JournalItem {
  readonly at: string;
  readonly who: string;
  readonly text: string;
  readonly kind: 'push' | 'pr' | 'ci' | 'status';
}

export type CiState = 'success' | 'failure' | 'pending' | 'unknown';

export interface OfficeView {
  readonly agents: Record<RoleId, AgentStatus & { readonly stale: boolean }>;
  readonly activeCount: number;
  readonly sprintProgress: { readonly done: number; readonly total: number } | null;
  readonly openPrs: number | null;
  readonly ci: CiState;
  readonly journal: readonly JournalItem[];
  readonly banner: string | null;
}

export const ROLE_INFO: Record<RoleId, { name: string; title: string; accent: string }> = {
  aizen: { name: 'Aizen', title: 'Scrum Master', accent: '#8e5cd9' },
  rukia: { name: 'Rukia', title: 'Solution Architect', accent: '#6fc3f0' },
  ichigo: { name: 'Ichigo', title: 'Game Developer', accent: '#e8453c' },
  urahara: { name: 'Urahara', title: 'QA', accent: '#4caf50' },
  ulqiorra: { name: 'Ulqiorra', title: 'DevOps', accent: '#2bb5a8' },
  inoue: { name: 'Inoue', title: 'Tech Writer', accent: '#f4c430' },
};
