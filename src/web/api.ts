import {Job, Kind, Project} from '../shared/types';

const j = async <T,>(r: Response): Promise<T> => {
  const body = await r.json().catch(() => ({}));
  if (!r.ok || (body && typeof body === 'object' && 'error' in body && r.status >= 400)) throw new Error((body as {error?: string}).error ?? `Erreur ${r.status}`);
  return body as T;
};
const send = (method: string, url: string, body?: unknown) =>
  fetch(url, {method, headers: body ? {'Content-Type': 'application/json'} : undefined, body: body ? JSON.stringify(body) : undefined});

export const api = {
  projects: () => fetch('/api/projects').then((r) => j<Project[]>(r)),
  project: (id: string) => fetch(`/api/projects/${id}`).then((r) => j<Project>(r)),
  create: (name: string, kind: Kind = 'montage') => send('POST', '/api/projects', {name, kind}).then((r) => j<Project>(r)),
  remove: (id: string) => send('DELETE', `/api/projects/${id}`).then((r) => j(r)),
  patch: (id: string, body: Partial<Project>) => send('PATCH', `/api/projects/${id}`, body).then((r) => j<Project>(r)),
  upload: (id: string, files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    return fetch(`/api/projects/${id}/clips`, {method: 'POST', body: fd}).then((r) => j<Project>(r));
  },
  music: (id: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return fetch(`/api/projects/${id}/music`, {method: 'POST', body: fd}).then((r) => j<Project>(r));
  },
  removeClip: (id: string, clipId: string) => send('DELETE', `/api/projects/${id}/clips/${clipId}`).then((r) => j<Project>(r)),
  transcribe: (id: string, force = false) => send('POST', `/api/projects/${id}/transcribe`, {force}).then((r) => j<Job>(r)),
  render: (id: string, formats?: string[]) => send('POST', `/api/projects/${id}/render`, {formats}).then((r) => j<Job>(r)),
  voice: (id: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return fetch(`/api/projects/${id}/voice`, {method: 'POST', body: fd}).then((r) => j<Project>(r));
  },
  image: (id: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return fetch(`/api/projects/${id}/image`, {method: 'POST', body: fd}).then((r) => j<{file: string}>(r));
  },
  toCapCut: (id: string) => send('POST', `/api/projects/${id}/capcut`, {}).then((r) => j<Job>(r)),
  job: (id: string) => fetch(`/api/jobs/${id}`).then((r) => j<Job>(r)),
  openFolder: (id: string, exports = false) => send('POST', `/api/projects/${id}/open-folder`, {exports}).then((r) => j(r)),
  siteExport: (id: string) => send('POST', `/api/projects/${id}/site-export`, {}).then((r) => j<{dir: string}>(r)),
  drafts: () => fetch('/api/capcut/drafts').then((r) => j<DraftList>(r)),
  catalog: () => fetch('/api/capcut/catalog').then((r) => j<Catalog>(r)),
  importDraft: (folder: string) => send('POST', '/api/capcut/import', {folder}).then((r) => j<Project>(r)),
};

export type DraftMedia = {path: string; name: string; duration: number; exists: boolean; type: string};
export type Draft = {folder: string; name: string; modified: string; appVersion: string; readable: boolean; reason?: string; media: DraftMedia[]};
export type DraftList = {root: string; found: boolean; drafts: Draft[]};
export type CatalogItem = {slug: string; name: string; vip: boolean};
export type Catalog = {transitions: CatalogItem[]; effets: CatalogItem[]; textes: CatalogItem[]};

/** Suit une tâche jusqu'à la fin. */
export const follow = async (job: Job, onTick: (j: Job) => void): Promise<Job> => {
  let cur = job;
  onTick(cur);
  while (cur.status === 'en-cours') {
    await new Promise((r) => setTimeout(r, 900));
    cur = await api.job(job.id);
    onTick(cur);
  }
  return cur;
};

export const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
};
