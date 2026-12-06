import type { AgentState, RoleId } from './types';

/** Sapaan pas avatar di-tap (spec v2, teks persis). */
export const GREETINGS: Record<RoleId, readonly [string, string, string]> = {
  aizen: ['Yo bro! Sprint aman terkendali 📋', 'Halo! Butuh update progres?', 'Sip, semua lagi on track 👍'],
  rukia: ['Hai! Ada ide fitur baru? ✏️', 'Halo bro, desainnya udah siap!', 'Yo! Mau ngobrolin requirement?'],
  ichigo: ['Yo! Lagi ngoding nih 💻', 'Halo bro! Dino-nya makin keren 🦖', 'Hai! Build-nya ijo semua!'],
  urahara: ['Halo! Bug aman, gue jagain 🔍', 'Yo bro, udah gue tes semua!', 'Hai! Nemu bug? Lapor ke gue 😎'],
  ulqiorra: ['Hai. CI ijo, deploy lancar ✅', 'Halo bro, server aman.', 'Yo. Pipeline siap jalan 🚀'],
  inoue: ['Haii! Dokumentasinya udah rapi 📒', 'Halo bro! Mau baca panduan main?', 'Hai hai! Semangat ya hari ini ✨'],
};

export const WAITING_GREETING = 'Bro, gue lagi nunggu jawaban lo nih 🙋';

/** Pilih sapaan acak, nggak pernah sama dengan `last`. Lagi `nunggu` → sapaan nunggu. */
export function pickGreeting(role: RoleId, state: AgentState, last: string | null, rnd: () => number): string {
  if (state === 'nunggu') return WAITING_GREETING;
  const opts = GREETINGS[role].filter((g) => g !== last);
  return opts[Math.min(opts.length - 1, Math.floor(rnd() * opts.length))];
}
