import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { ACTIVITY_LABEL, type Activity, type AgentPlan } from '../data/idle';
import { DESKS, path, seatOf, SPOTS, type IdleSpot, type Place, type Pt } from '../data/layout';
import { ROLE_INFO, ROLES, type AgentState, type AgentStatus, type RoleId } from '../data/types';
import { createChibi, type Chibi } from './chibi';
import { artPoseOf, artTexture, preloadArt } from './chibiArt';
import { createSkinSprite, type SkinPose, type SkinSprite } from './skinSprite';

const WALK = 1.2;
const RUN = 2.5;
const MAX_RUN_S = 3;
const WAVE_S = 2.5;
const STATE_EMOJI: Record<AgentState, string> = { kerja: '⌨️', review: '🔍', nunggu: '✋', idle: '💤' };
const ACT_BUBBLE: Record<Activity, string> = {
  main_game: '🎮',
  kopi: '☕',
  mi_instan: '🍜',
  ngobrol: '💬',
  baca: '📖',
  peregangan: '🙆',
  tidur: 'Zzz',
};
/** Tinggi duduk per tempat (y group chibi). */
const SEAT_Y: Partial<Record<Place, number>> = { game: 0.08, sofa: 0.24, pantry: 0.46 };
const DESK_SEAT_Y = 0.22;
/** Arah hadap kamera isometrik. */
export const FACE_CAMERA = Math.PI / 4;

interface Target {
  place: Place;
  slot: number;
  x: number;
  z: number;
  y: number;
  ry: number;
  seated: boolean;
}

export interface Agent {
  readonly role: RoleId;
  readonly chibi: Chibi;
  readonly label: HTMLDivElement;
  readonly bubble: HTMLDivElement;
  readonly say: HTMLDivElement;
  state: AgentState;
  plan: AgentPlan | null;
  target: Target | null;
  targetKey: string;
  route: Pt[];
  speed: number;
  waveT: number | null;
  cooldownUntil: number;
  lastGreeting: string | null;
  /** tempat terakhir yang dituju (asal jalur berikutnya) */
  at: Place;
  atSlot: number;
  /** disembunyikan karena diganti skin lokal */
  skinned: boolean;
  skin: SkinSprite | null;
  /** chibi original 2D (default), null = belum kemuat / mode 3D */
  art: SkinSprite | null;
}

export interface Agents {
  readonly list: Record<RoleId, Agent>;
  setStatus(role: RoleId, s: AgentStatus & { stale: boolean }): void;
  setPlans(plans: Record<RoleId, AgentPlan>): void;
  wave(role: RoleId, text: string, now: number): boolean;
  update(dt: number, t: number, now: number): void;
  /** Pasang skin lokal (null = balik ke chibi). */
  setSkin(role: RoleId, tex: THREE.Texture | null): void;
  /** posisi grup tiap agent (buat sprite skin) */
  readonly hits: THREE.Mesh[];
}

function placeTarget(role: RoleId, place: Place, slot: number, standAtDesk: boolean): Target {
  if (place === role) {
    const s = seatOf(role);
    if (standAtDesk) return { place, slot: 0, x: s.x + 0.8, z: DESKS[role].z - 0.5, y: 0, ry: 0.5, seated: false };
    return { place, slot: 0, x: s.x, z: s.z, y: DESK_SEAT_Y, ry: 0, seated: true };
  }
  const sp = SPOTS[place as IdleSpot];
  const sl = sp.slots[Math.min(slot, sp.slots.length - 1)];
  return { place, slot, x: sl.x, z: sl.z, y: sl.seated ? (SEAT_Y[place] ?? 0) : 0, ry: sl.ry, seated: sl.seated };
}

const MAX_SAYS = 2;
/** Label nama di atas kepala: gambar 2D lebih tinggi dari chibi 3D. */
const LABEL_Y_3D = 2.55;
const LABEL_Y_ART = 3.0;

export function createAgents(scene: THREE.Scene, opts: { art?: boolean } = {}): Agents {
  const useArt = opts.art !== false;
  if (useArt) preloadArt(ROLES);
  const list = {} as Record<RoleId, Agent>;
  const hits: THREE.Mesh[] = [];
  for (const role of ROLES) {
    const chibi = createChibi(role);
    scene.add(chibi.group);
    hits.push(chibi.hit);
    const el = document.createElement('div');
    el.className = 'agent-label';
    el.style.setProperty('--accent', ROLE_INFO[role].accent);
    const say = document.createElement('div');
    say.className = 'say';
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    const label = document.createElement('div');
    label.className = 'name';
    el.append(say, bubble, label);
    chibi.labelAnchor.add(new CSS2DObject(el));
    const seat = seatOf(role);
    chibi.group.position.set(seat.x, DESK_SEAT_Y, seat.z);
    list[role] = {
      role,
      chibi,
      label,
      bubble,
      say,
      state: 'idle',
      plan: null,
      target: null,
      targetKey: '',
      route: [],
      speed: WALK,
      waveT: null,
      cooldownUntil: 0,
      lastGreeting: null,
      at: role,
      atSlot: 0,
      skinned: false,
      skin: null,
      art: null,
    };
  }

  const slotFor = (self: RoleId, place: Place): number => {
    if (place === self || !(place in SPOTS)) return 0;
    const used = new Set(ROLES.filter((r) => r !== self && list[r].target?.place === place).map((r) => list[r].target!.slot));
    for (let i = 0; i < SPOTS[place as IdleSpot].cap; i++) if (!used.has(i)) return i;
    return 0;
  };

  const retarget = (a: Agent) => {
    const busy = a.state !== 'idle';
    const atDesk = busy || !a.plan || a.plan.spot === 'desk';
    const place: Place = atDesk ? a.role : (a.plan!.spot as IdleSpot);
    const standAtDesk = a.state === 'nunggu' || (!busy && atDesk);
    const key = `${place}|${standAtDesk}`;
    if (a.target && a.targetKey === key) return;
    a.targetKey = key;
    const slot = slotFor(a.role, place);
    const tgt = placeTarget(a.role, place, slot, standAtDesk);
    a.target = tgt;
    const g = a.chibi.group.position;
    const pts = a.at === place ? [{ x: g.x, z: g.z }, { x: tgt.x, z: tgt.z }] : path(a.at, place, a.atSlot, slot);
    pts[0] = { x: g.x, z: g.z };
    pts[pts.length - 1] = { x: tgt.x, z: tgt.z };
    a.route = pts.slice(1);
    a.speed = busy ? RUN : WALK;
    a.at = place;
    a.atSlot = slot;
    if (busy) {
      // interupsi: lari maks 3 dtk, lebih jauh = teleport + poof
      let len = 0;
      let p = { x: g.x, z: g.z };
      for (const q of a.route) {
        len += Math.hypot(q.x - p.x, q.z - p.z);
        p = q;
      }
      if (len / RUN > MAX_RUN_S) {
        a.chibi.group.position.set(tgt.x, tgt.y, tgt.z);
        a.route = [];
        poof(a);
      }
    }
  };

  const poof = (a: Agent) => {
    a.bubble.textContent = '💨';
    a.bubble.dataset.kind = 'poof';
  };

  const refreshBubble = (a: Agent) => {
    const act = a.state === 'idle' && a.plan && a.plan.activity !== 'desk' ? (a.plan.activity as Activity) : null;
    if (a.bubble.dataset.kind === 'poof') return;
    a.bubble.textContent = a.state === 'nunggu' ? '!' : act && a.route.length === 0 ? ACT_BUBBLE[act] : '';
    a.bubble.dataset.kind = a.state === 'nunggu' ? 'nunggu' : act ?? '';
  };

  return {
    list,
    hits,
    setStatus(role, s) {
      const a = list[role];
      const changed = a.state !== s.state;
      a.state = s.state;
      const act = s.state === 'idle' && a.plan && a.plan.activity !== 'desk' ? ` · ${ACTIVITY_LABEL[a.plan.activity as Activity]}` : '';
      a.label.textContent = `${STATE_EMOJI[s.state]} ${ROLE_INFO[role].name}${s.stale ? ' ⏳' : ''}`;
      a.label.title = s.task + act;
      if (changed || !a.target) retarget(a);
      refreshBubble(a);
    },
    setPlans(plans) {
      for (const role of ROLES) {
        const a = list[role];
        const p = plans[role];
        const same = a.plan && p && a.plan.spot === p.spot && a.plan.activity === p.activity && a.plan.start === p.start;
        a.plan = p;
        if (!same) retarget(a);
        refreshBubble(a);
      }
    },
    setSkin(role, tex) {
      const a = list[role];
      if (a.skin) {
        a.chibi.group.remove(a.skin.group);
        a.skin.dispose();
        a.skin = null;
      }
      if (tex) {
        a.skin = createSkinSprite(tex);
        a.chibi.group.add(a.skin.group);
      }
      a.skinned = !!tex;
      a.chibi.labelAnchor.position.y = tex || a.art ? LABEL_Y_ART : LABEL_Y_3D;
      if (a.art) a.art.group.visible = !tex;
      a.chibi.body.visible = !tex && !a.art;
    },
    wave(role, text, now) {
      const a = list[role];
      if (a.waveT !== null || now < a.cooldownUntil) return false;
      // QA office v3 O1: maksimal 2 bubble sapaan sekaligus, yang paling lama ditutup
      const active = ROLES.map((r) => list[r]).filter((o) => o.waveT !== null);
      if (active.length >= MAX_SAYS) {
        const oldest = active.reduce((x, y) => (x.waveT! >= y.waveT! ? x : y));
        oldest.waveT = null;
        oldest.say.classList.remove('on');
      }
      a.waveT = 0;
      a.cooldownUntil = now + 3000;
      a.lastGreeting = text;
      a.say.textContent = `👋 ${text}`;
      a.say.classList.add('on');
      return true;
    },
    update(dt, t) {
      for (const role of ROLES) {
        const a = list[role];
        const g = a.chibi.group;
        let walking = 0;
        if (a.waveT !== null) {
          a.waveT += dt;
          if (a.waveT >= WAVE_S) {
            a.waveT = null;
            a.say.classList.remove('on');
          }
        }
        if (a.route.length && a.waveT === null) {
          const q = a.route[0];
          const dx = q.x - g.position.x;
          const dz = q.z - g.position.z;
          const d = Math.hypot(dx, dz);
          const step = a.speed * dt;
          if (d <= step) {
            g.position.x = q.x;
            g.position.z = q.z;
            a.route.shift();
          } else {
            g.position.x += (dx / d) * step;
            g.position.z += (dz / d) * step;
          }
          g.position.y = 0;
          if (d > 1e-3) g.rotation.y = turn(g.rotation.y, Math.atan2(dx, dz), dt * 10);
          walking = a.speed;
          if (!a.route.length) refreshBubble(a);
        } else if (a.target) {
          g.position.y += (a.target.y - g.position.y) * Math.min(1, dt * 8);
          const want = a.waveT !== null && !a.target.seated ? FACE_CAMERA : a.target.ry;
          g.rotation.y = turn(g.rotation.y, want, dt * 6);
        }
        if (a.bubble.dataset.kind === 'poof' && a.route.length === 0) {
          a.bubble.dataset.until ??= String(t + 0.8);
          if (t > Number(a.bubble.dataset.until)) {
            delete a.bubble.dataset.until;
            a.bubble.dataset.kind = '';
            refreshBubble(a);
          }
        }
        const arrived = a.route.length === 0;
        const act = a.state === 'idle' && a.plan && a.plan.activity !== 'desk' && arrived ? (a.plan.activity as Activity) : null;
        if (useArt && !a.skin) {
          const tex = artTexture(role, artPoseOf(a.state, act, walking > 0, a.waveT !== null));
          if (tex && !a.art) {
            a.art = createSkinSprite(tex, false);
            a.chibi.group.add(a.art.group);
            a.chibi.body.visible = false;
            a.chibi.labelAnchor.position.y = LABEL_Y_ART;
          }
          if (tex && a.art) a.art.setTexture(tex);
          if (a.art) {
            const pose: SkinPose = a.waveT !== null ? 'wave' : walking ? 'walk' : a.state === 'idle' ? 'idle' : a.state;
            a.art.setPose(pose, a.waveT ?? t, act);
            a.art.group.rotation.y = FACE_CAMERA - g.rotation.y;
          }
        }
        if (a.skin) {
          const pose: SkinPose =
            a.waveT !== null ? 'wave' : walking ? 'walk' : a.state === 'idle' ? (arrived && a.target?.seated ? 'sit' : 'idle') : a.state;
          a.skin.setPose(pose, a.waveT ?? t, act);
          // sprite nggak ikut rotasi grup
          a.skin.group.rotation.y = FACE_CAMERA - g.rotation.y;
        }
        if (!a.skin && !a.art) a.chibi.animate(t, {
          state: a.state,
          activity: act,
          seated: arrived && !!a.target?.seated,
          walking,
          wave: a.waveT,
          actT: a.plan ? (Date.now() - a.plan.start) / 1000 : 0,
        });
      }
    },
  };
}

function turn(cur: number, want: number, k: number): number {
  const d = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
  return cur + d * Math.min(1, k);
}
