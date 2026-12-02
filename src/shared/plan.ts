// Calcule le montage (coupes, sous-titres, zooms, sons) à partir des rushs et des réglages.
// Le même calcul sert à l'aperçu en direct, au rendu MP4 et à l'export CapCut.
import {Clip, FORMAT_SIZE, MontageSettings} from './types';

export type Segment = {clip: number; from: number; to: number; outStart: number};
export type OutWord = {t: string; s: number; e: number; key: boolean; id: string};
export type Group = {words: OutWord[]; s: number; e: number};
export type ZoomKey = {at: number; scale: number; cut: boolean};
export type SfxHit = {at: number; kind: 'whoosh' | 'pop'};

export type Plan = {
  segments: Segment[];
  words: OutWord[];
  groups: Group[];
  zooms: ZoomKey[];
  sfx: SfxHit[];
  duration: number;
  width: number;
  height: number;
  fps: number;
  /** Durée coupée (secondes) par rapport aux rushs bruts. */
  removed: number;
};

const FILLERS = new Set(['euh', 'euhh', 'heu', 'hum', 'hmm', 'bah', 'ben', 'mmh', 'hein']);

export const norm = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9%€$'-]/g, '')
    .replace(/^'+|'+$/g, '');

export const isFiller = (t: string) => FILLERS.has(norm(t));

type Range = [number, number];

const subtract = (total: Range, cuts: Range[]): Range[] => {
  const sorted = cuts
    .map(([a, b]) => [Math.max(total[0], a), Math.min(total[1], b)] as Range)
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  const out: Range[] = [];
  let cur = total[0];
  for (const [a, b] of sorted) {
    if (a > cur) out.push([cur, a]);
    cur = Math.max(cur, b);
  }
  if (cur < total[1]) out.push([cur, total[1]]);
  return out;
};

export const computePlan = (clips: Clip[], st: MontageSettings): Plan => {
  const {width, height} = FORMAT_SIZE[st.format];
  const fps = st.fps;
  const removedSet = new Set(st.removedWords);
  const keySet = new Set(st.keywords.map(norm).filter(Boolean));
  const segments: Segment[] = [];
  const words: OutWord[] = [];
  let out = 0;
  let raw = 0;

  clips.forEach((clip, ci) => {
    raw += clip.duration;
    const ws = clip.words ?? [];
    const dropped = (i: number) => removedSet.has(`${ci}:${i}`) || (st.removeFillers && isFiller(ws[i].t));
    const cuts: Range[] = [];
    ws.forEach((w, i) => {
      if (dropped(i)) cuts.push([w.s, w.e]);
    });
    const kept = ws.map((w, i) => ({w, i})).filter((x) => !dropped(x.i));
    if (st.cutSilences && kept.length) {
      cuts.push([0, kept[0].w.s - 0.1]);
      for (let k = 0; k + 1 < kept.length; k++) {
        const a = kept[k].w.e + 0.12;
        const b = kept[k + 1].w.s - 0.08;
        if (kept[k + 1].w.s - kept[k].w.e >= st.silenceGap && b > a) cuts.push([a, b]);
      }
      cuts.push([kept[kept.length - 1].w.e + 0.3, clip.duration]);
    }
    const keep = subtract([0, clip.duration], cuts).filter(([a, b]) => b - a >= 0.15);
    for (const [a, b] of keep) {
      const seg: Segment = {clip: ci, from: a, to: b, outStart: out};
      segments.push(seg);
      for (const {w, i} of kept) {
        if (w.s >= a - 0.05 && w.s < b) {
          const s = out + Math.max(0, w.s - a);
          const e = out + Math.min(b - a, Math.max(w.e - a, w.s - a + 0.08));
          const n = norm(w.t);
          const key = keySet.has(n) || /\d/.test(w.t) || n.length >= 10;
          words.push({t: w.t, s, e, key, id: `${ci}:${i}`});
        }
      }
      out += b - a;
    }
  });

  // Groupes de sous-titres : 3 mots max, 16 caractères, coupure sur la ponctuation ou une pause.
  const groups: Group[] = [];
  let cur: OutWord[] = [];
  words.forEach((w, i) => {
    const next = words[i + 1];
    cur.push(w);
    const len = cur.map((x) => x.t).join(' ').length;
    const gap = next ? next.s - w.e : 99;
    if (/[.,!?;:»]$/.test(w.t) || cur.length >= 3 || len > 16 || gap > 0.25 || !next) {
      groups.push({words: cur, s: cur[0].s, e: 0});
      cur = [];
    }
  });
  groups.forEach((g, i) => {
    const last = g.words[g.words.length - 1].e + 0.5;
    g.e = i + 1 < groups.length ? Math.min(groups[i + 1].s, last) : last;
  });

  // Zooms : un « punch » alterné à chaque coupe, et une poussée douce sur les mots forts.
  const zooms: ZoomKey[] = [];
  const sfx: SfxHit[] = [];
  const punch = 1 + 0.12 * st.zoomStrength;
  const push = 1 + 0.22 * st.zoomStrength;
  segments.forEach((s, i) => {
    const base = i % 2 === 1 ? punch : 1;
    if (st.zooms) zooms.push({at: s.outStart, scale: base, cut: true});
    if (i > 0) sfx.push({at: Math.max(0, s.outStart - 0.12), kind: 'whoosh'});
    const segEnd = s.outStart + (s.to - s.from);
    if (st.zooms) {
      let lastKey = -9;
      for (const w of words) {
        if (w.key && w.s >= s.outStart + 0.2 && w.s < segEnd - 0.6 && w.s - lastKey > 2) {
          zooms.push({at: w.s, scale: push, cut: false});
          zooms.push({at: Math.min(segEnd - 0.05, w.s + 1.3), scale: base, cut: false});
          lastKey = w.s;
        }
      }
    }
  });
  zooms.sort((a, b) => a.at - b.at);
  let lastPop = -9;
  for (const w of words) {
    if (w.key && w.s - lastPop > 2) {
      sfx.push({at: w.s, kind: 'pop'});
      lastPop = w.s;
    }
  }
  sfx.sort((a, b) => a.at - b.at);

  return {
    segments,
    words,
    groups,
    zooms,
    sfx: st.sfx ? sfx : [],
    duration: Math.max(out, 1 / fps),
    width,
    height,
    fps,
    removed: Math.max(0, raw - out),
  };
};

export const zoomAt = (zooms: ZoomKey[], t: number, fps: number) => {
  if (!zooms.length) return 1;
  let i = -1;
  while (i + 1 < zooms.length && zooms[i + 1].at <= t) i++;
  if (i < 0) return 1;
  const z = zooms[i];
  if (z.cut) return z.scale;
  const prev = i > 0 ? zooms[i - 1].scale : 1;
  const k = Math.min(1, (t - z.at) * fps / 14);
  const ease = 1 - Math.pow(1 - k, 3);
  return prev + (z.scale - prev) * ease;
};
