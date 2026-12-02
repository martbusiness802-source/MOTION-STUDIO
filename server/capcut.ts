// Pont CapCut : lit les brouillons CapCut du PC et crée de nouveaux brouillons qui s'ouvrent dans CapCut.
// CapCut n'a pas d'API officielle : on passe par ses fichiers de brouillon (format non documenté),
// avec l'outil libre capcut-cli. Une mise à jour de CapCut peut casser ce pont.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {ROOT} from './config';
import {mediaDir} from './store';
import {computePlan} from '../src/shared/plan';
import {Project} from '../src/shared/types';

const CLI = path.join(ROOT, 'node_modules', 'capcut-cli', 'dist', 'index.js');
const ENUMS = path.join(ROOT, 'node_modules', 'capcut-cli', 'dist', 'enums.json');

export const draftsRoot = () => {
  if (process.env.MOTION_CAPCUT_DRAFTS) return process.env.MOTION_CAPCUT_DRAFTS;
  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA ?? path.join(os.homedir(), 'AppData', 'Local');
    return path.join(local, 'CapCut', 'User Data', 'Projects', 'com.lveditor.draft');
  }
  return path.join(os.homedir(), 'Movies', 'CapCut', 'User Data', 'Projects', 'com.lveditor.draft');
};

export type CapCutMedia = {path: string; name: string; duration: number; exists: boolean; type: string};
export type CapCutDraft = {
  folder: string;
  name: string;
  modified: string;
  appVersion: string;
  readable: boolean;
  reason?: string;
  media: CapCutMedia[];
};

const readJson = (p: string): unknown | null => {
  try {
    const raw = fs.readFileSync(p, 'utf8');
    if (!raw.trimStart().startsWith('{')) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

type Timeline = {platform?: {app_version?: string}; materials?: {videos?: {path?: string; material_name?: string; duration?: number; type?: string}[]; audios?: {path?: string; name?: string; duration?: number}[]}};

const readDraft = (folder: string): CapCutDraft => {
  const dir = path.join(draftsRoot(), folder);
  const meta = (readJson(path.join(dir, 'draft_meta_info.json')) ?? {}) as {draft_name?: string; tm_draft_modified?: number};
  const candidates = ['draft_info.json', 'draft_content.json', 'template-2.tmp'];
  let tl: Timeline | null = null;
  for (const c of candidates) {
    const p = path.join(dir, c);
    if (fs.existsSync(p)) {
      const j = readJson(p) as Timeline | null;
      if (j?.materials) {
        tl = j;
        break;
      }
    }
  }
  const stat = fs.statSync(dir);
  const modified = meta.tm_draft_modified ? new Date(meta.tm_draft_modified / (meta.tm_draft_modified > 1e14 ? 1000 : 1)).toISOString() : stat.mtime.toISOString();
  const media: CapCutMedia[] = [];
  for (const v of tl?.materials?.videos ?? []) {
    if (!v.path || media.some((m) => m.path === v.path)) continue;
    media.push({path: v.path, name: v.material_name || path.basename(v.path), duration: (v.duration ?? 0) / 1e6, exists: fs.existsSync(v.path), type: v.type ?? 'video'});
  }
  for (const a of tl?.materials?.audios ?? []) {
    if (!a.path || media.some((m) => m.path === a.path)) continue;
    media.push({path: a.path, name: a.name || path.basename(a.path), duration: (a.duration ?? 0) / 1e6, exists: fs.existsSync(a.path), type: 'audio'});
  }
  return {
    folder,
    name: meta.draft_name || folder,
    modified,
    appVersion: tl?.platform?.app_version ?? '',
    readable: Boolean(tl),
    reason: tl ? undefined : 'Fichier chiffré ou format inconnu pour cette version de CapCut',
    media,
  };
};

export const listDrafts = () => {
  const root = draftsRoot();
  if (!fs.existsSync(root)) return {root, found: false, drafts: [] as CapCutDraft[]};
  const drafts = fs
    .readdirSync(root, {withFileTypes: true})
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .map((d) => {
      try {
        return readDraft(d.name);
      } catch {
        return null;
      }
    })
    .filter((d): d is CapCutDraft => Boolean(d))
    .sort((a, b) => b.modified.localeCompare(a.modified));
  return {root, found: true, drafts};
};

export const getDraft = (folder: string) => {
  if (folder.includes('/') || folder.includes('\\') || folder.startsWith('.')) throw new Error('Brouillon invalide');
  return readDraft(folder);
};

/** Catalogue des transitions et effets CapCut que l'on peut placer dans un brouillon (par leur nom). */
export const catalog = () => {
  const e = JSON.parse(fs.readFileSync(ENUMS, 'utf8')).capcut as Record<string, {slug: string; name: string; is_vip?: boolean}[]>;
  const pick = (k: string) => (e[k] ?? []).map((x) => ({slug: x.slug, name: x.name, vip: Boolean(x.is_vip)}));
  return {transitions: pick('transitions'), effets: pick('scene_effects'), textes: pick('text_intros')};
};

const runCli = (args: string[]) =>
  new Promise<{code: number; out: string; err: string}>((resolve) => {
    const p = spawn(process.execPath, [CLI, ...args], {windowsHide: true});
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d.toString()));
    p.stderr.on('data', (d) => (err += d.toString()));
    p.on('close', (code) => resolve({code: code ?? 1, out, err}));
  });

/** Construit un brouillon CapCut à partir du montage (coupes, sous-titres, musique, transitions CapCut). */
export const exportToCapCut = async (project: Project) => {
  const st = project.settings;
  const plan = computePlan(project.clips, st);
  if (!plan.segments.length) throw new Error('Rien à envoyer : importe un rush d’abord.');
  const media = (f: string) => path.join(mediaDir(project.id), f);
  const r = (n: number) => Math.round(n * 1000) / 1000;
  const name = `${project.name} (MOTION Studio)`;
  const tracks: unknown[] = [
    {
      type: 'video',
      name: 'Video',
      items: plan.segments.map((s, i) => ({ref: `v${i}`, path: media(project.clips[s.clip].file), start: r(s.outStart), sourceStart: r(s.from), duration: r(s.to - s.from)})),
    },
  ];
  if (st.subtitles && plan.groups.length) {
    tracks.push({
      type: 'text',
      name: 'Sous-titres',
      items: plan.groups.map((g) => ({text: g.words.map((w) => w.t).join(' '), start: r(g.s), duration: r(Math.max(0.1, g.e - g.s)), fontSize: 12, color: '#FFFFFF', y: r(1 - st.subPosition * 2)})),
    });
  }
  if (st.music) tracks.push({type: 'audio', name: 'Musique', items: [{path: media(st.music.file), start: 0, duration: r(plan.duration), volume: st.music.volume}]});
  const operations =
    st.capcutTransition && plan.segments.length > 1
      ? plan.segments.slice(0, -1).map((_, i) => ({op: 'transition', target: `v${i}`, slug: st.capcutTransition, duration: 0.4}))
      : [];
  const spec = {name, width: plan.width, height: plan.height, fps: plan.fps, ratio: st.format, tracks, operations};
  const specPath = path.join(mediaDir(project.id), '..', 'capcut-spec.json');
  fs.writeFileSync(specPath, JSON.stringify(spec, null, 1));
  const args = ['compile', specPath];
  if (process.env.MOTION_CAPCUT_DRAFTS) args.push('--drafts', process.env.MOTION_CAPCUT_DRAFTS);
  const res = await runCli(args);
  if (res.code !== 0) throw new Error(`CapCut a refusé le brouillon : ${(res.err || res.out).slice(-700)}`);
  let info: unknown = null;
  try {
    info = JSON.parse(res.out);
  } catch {
    info = res.out;
  }
  return {name, info};
};
