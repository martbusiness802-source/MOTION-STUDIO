// Découpe le script en scènes et les cale sur la voix off (section « Vidéo complète »).
import {norm} from './plan';
import {CreationDoc, Scene, Word} from './types';

const uid = () => Math.random().toString(36).slice(2, 9);

/** Une phrase par scène : coupure sur . ! ? … et sur les retours à la ligne. */
export const splitScript = (script: string) =>
  script
    .replace(/\r/g, '')
    .split(/\n+|(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.replace(/[^\p{L}\p{N}]/gu, '').length > 0);


const guessType = (line: string, i: number, n: number): Pick<Scene, 'type' | 'number' | 'suffix' | 'items' | 'bg'> => {
  const num = /(\d[\d\s.,]*)\s*(%|k|K|M|€|\$|fois|pays|clients|créateurs|heures|h|jours)?/.exec(line);
  if (i === n - 1 && n > 1) return {type: 'fin', number: 0, suffix: '', items: [], bg: 'sombre'};
  if (i === 0) return {type: 'accroche', number: 0, suffix: '', items: [], bg: 'couleur'};
  if (num) {
    const v = Number(num[1].replace(/\s/g, '').replace(',', '.'));
    if (Number.isFinite(v) && v > 0) return {type: 'chiffre', number: v, suffix: num[2] ? (num[2].length > 2 ? ` ${num[2]}` : num[2]) : '', items: [], bg: i % 2 ? 'clair' : 'sombre'};
  }
  const parts = line.split(/,|;|:/).map((x) => x.trim()).filter(Boolean);
  if (parts.length >= 3) return {type: 'liste', number: 0, suffix: '', items: parts.slice(-4), bg: i % 2 ? 'clair' : 'sombre'};
  return {type: 'texte', number: 0, suffix: '', items: [], bg: (['sombre', 'clair', 'couleur'] as const)[i % 3]};
};

const similar = (a: string, b: string) => a === b || (a.length >= 4 && b.length >= 4 && a.slice(0, 4) === b.slice(0, 4));

/**
 * Aligne le script sur la voix off, mot par mot (alignement global, tolérant aux erreurs de transcription).
 * Renvoie, pour chaque phrase, son début, sa fin et l'instant où chacun de ses mots est dit.
 */
export const alignLines = (lines: string[], words: Word[]): {start: number; end: number; times: number[]}[] => {
  const S: {n: string; line: number}[] = [];
  lines.forEach((l, li) => l.split(/\s+/).filter(Boolean).forEach((w) => S.push({n: norm(w), line: li})));
  const V = words.map((w) => norm(w.t));
  const n = S.length;
  const m = V.length;
  if (!n || !m) return lines.map(() => ({start: 0, end: 1, times: []}));
  // Programmation dynamique : score max (match +2, saut -1).
  const W = m + 1;
  const dp = new Float32Array((n + 1) * W);
  const bt = new Uint8Array((n + 1) * W);
  for (let i = 1; i <= n; i++) {
    dp[i * W] = -i;
    bt[i * W] = 1;
  }
  for (let j = 1; j <= m; j++) {
    dp[j] = -j * 0.5;
    bt[j] = 2;
  }
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const diag = dp[(i - 1) * W + j - 1] + (similar(S[i - 1].n, V[j - 1]) ? 2 : -0.6);
      const up = dp[(i - 1) * W + j] - 1;
      const left = dp[i * W + j - 1] - 0.5;
      if (diag >= up && diag >= left) {
        dp[i * W + j] = diag;
        bt[i * W + j] = 0;
      } else if (up >= left) {
        dp[i * W + j] = up;
        bt[i * W + j] = 1;
      } else {
        dp[i * W + j] = left;
        bt[i * W + j] = 2;
      }
    }
  }
  const at: (number | null)[] = new Array(n).fill(null);
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    const b = bt[i * W + j];
    if (b === 0) {
      at[i - 1] = j - 1;
      i--;
      j--;
    } else if (b === 1) i--;
    else j--;
  }
  // Temps de chaque mot du script ; les mots non retrouvés sont interpolés entre leurs voisins.
  const t: number[] = new Array(n);
  for (let k = 0; k < n; k++) {
    const a = at[k];
    if (a !== null) {
      t[k] = words[a].s;
      continue;
    }
    let p = k - 1;
    while (p >= 0 && at[p] === null) p--;
    let q = k + 1;
    while (q < n && at[q] === null) q++;
    const tp = p >= 0 ? words[at[p]!].s : 0;
    const tq = q < n ? words[at[q]!].s : words[m - 1].e;
    t[k] = tp + ((tq - tp) * (k - p)) / (q - p);
  }
  for (let k = 1; k < n; k++) t[k] = Math.max(t[k], t[k - 1]);
  const lastEnd = words[m - 1].e;
  const out = lines.map((_, li) => {
    const idx = S.map((x, k) => (x.line === li ? k : -1)).filter((k) => k >= 0);
    const times = idx.map((k) => t[k]);
    return {start: times[0] ?? 0, end: 0, times};
  });
  return out.map((r, li) => {
    const start = li === 0 ? 0 : r.start;
    const end = li + 1 < out.length ? out[li + 1].start : lastEnd + 0.8;
    return {start, end: Math.max(end, start + 0.4), times: r.times.map((x) => Math.max(0, x - start))};
  });
};

/** Sans voix off : 0,38 s par mot, 1,6 s minimum. */
const estimate = (lines: string[]) => {
  let t = 0;
  return lines.map((l) => {
    const n = l.split(/\s+/).filter(Boolean).length;
    const d = Math.max(1.6, n * 0.38 + 0.5);
    const r = {start: t, end: t + d, times: Array.from({length: n}, (_, i) => i * 0.38)};
    t += d;
    return r;
  });
};

/** Crée les scènes depuis le script, en gardant les réglages des scènes dont la phrase n'a pas changé. */
export const buildScenes = (doc: CreationDoc): Scene[] => {
  const lines = splitScript(doc.script);
  const times = doc.voice?.words?.length ? alignLines(lines, doc.voice.words) : estimate(lines);
  const old = new Map(doc.scenes.map((s) => [s.line, s]));
  return lines.map((line, i) => {
    const prev = old.get(line);
    const base = prev ?? {id: uid(), line, title: '', image: undefined, ...guessType(line, i, lines.length)};
    return {...base, line, start: times[i].start, end: times[i].end, times: times[i].times};
  });
};

/** Recale les scènes existantes (après l'import ou la transcription de la voix). */
export const retime = (doc: CreationDoc): Scene[] => {
  const lines = doc.scenes.map((s) => s.line);
  const times = doc.voice?.words?.length ? alignLines(lines, doc.voice.words) : estimate(lines);
  return doc.scenes.map((s, i) => ({...s, start: times[i].start, end: times[i].end, times: times[i].times}));
};

export const creationDuration = (doc: CreationDoc) => {
  const last = doc.scenes[doc.scenes.length - 1];
  return Math.max(last?.end ?? 3, doc.voice?.duration ?? 0, 1);
};

/** Mots affichés dans une scène (orthographe du script), avec leur moment d'apparition calé sur la voix. */
export const sceneWords = (s: Scene): {t: string; at: number}[] => {
  if (!s.title) {
    const tk = s.line.split(/\s+/).filter(Boolean);
    if (s.times?.length === tk.length) return tk.map((t, i) => ({t, at: s.times![i]}));
  }
  const tk = (s.title || s.line).split(/\s+/).filter(Boolean);
  const span = Math.max(0.6, (s.end - s.start) * 0.6);
  return tk.map((t, i) => ({t, at: (i / Math.max(1, tk.length)) * span}));
};

export const newCreation = (): CreationDoc => ({
  script:
    'Tu vends des produits digitaux ?\nAvec ta boutique, tu encaisses partout en Afrique.\nPaiement mobile, carte, virement : tout est déjà prêt.\nPlus de 200 000 créateurs nous font confiance.\nCrée ta boutique gratuitement aujourd’hui.',
  scenes: [],
  approved: false,
  cta: 'Commencer maintenant',
  contact: 'monsite.com',
});
