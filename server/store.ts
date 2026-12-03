import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {WORKSPACE} from './config';
import {BRANDS, defaultSettings, Job, Kind, Project} from '../src/shared/types';
import {newCreation} from '../src/shared/scenes';
import {newSite} from '../src/shared/site';

fs.mkdirSync(WORKSPACE, {recursive: true});

export const projectDir = (id: string) => {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error('Identifiant de projet invalide');
  return path.join(WORKSPACE, id);
};
export const mediaDir = (id: string) => path.join(projectDir(id), 'media');
export const exportsDir = (id: string) => path.join(projectDir(id), 'media', 'exports');

const file = (id: string) => path.join(projectDir(id), 'project.json');

export const listProjects = (): Project[] =>
  fs
    .readdirSync(WORKSPACE, {withFileTypes: true})
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(WORKSPACE, d.name, 'project.json')))
    .map((d) => readProject(d.name))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

export const readProject = (id: string): Project => {
  const p = JSON.parse(fs.readFileSync(file(id), 'utf8')) as Project;
  p.settings = {...defaultSettings(), ...p.settings};
  p.exports ??= [];
  p.kind ??= 'montage';
  return p;
};

export const saveProject = (p: Project) => {
  p.updatedAt = new Date().toISOString();
  fs.mkdirSync(mediaDir(p.id), {recursive: true});
  const tmp = file(p.id) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(p, null, 1));
  fs.renameSync(tmp, file(p.id));
  return p;
};

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'projet';

export const createProject = (name: string, kind: Kind = 'montage'): Project => {
  const id = `${slug(name)}-${crypto.randomBytes(3).toString('hex')}`;
  const now = new Date().toISOString();
  const settings = defaultSettings();
  const p: Project = {id, kind, name: name || 'Nouveau projet', createdAt: now, updatedAt: now, clips: [], settings, exports: [], brand: BRANDS[0]};
  if (kind === 'motion') {
    // Vidéo déjà montée : on ne coupe rien, on habille.
    Object.assign(settings, {cutSilences: false, removeFillers: false, zooms: false, sfx: false, subtitles: false});
    p.layers = [];
  }
  if (kind === 'creation') p.creation = newCreation();
  if (kind === 'site') p.site = newSite();
  return saveProject(p);
};

export const deleteProject = (id: string) => fs.rmSync(projectDir(id), {recursive: true, force: true});

// ---- tâches longues (transcription, rendu, envoi CapCut) ----
const jobs = new Map<string, Job>();

export const startJob = (kind: Job['kind'], projectId: string, run: (job: Job) => Promise<unknown>) => {
  const job: Job = {id: crypto.randomUUID(), kind, projectId, status: 'en-cours', progress: 0, message: 'Démarrage…'};
  jobs.set(job.id, job);
  run(job)
    .then((result) => Object.assign(job, {status: 'termine', progress: 1, result, message: 'Terminé'}))
    .catch((e: Error) => {
      console.error(`[${kind}]`, e);
      Object.assign(job, {status: 'erreur', error: e.message, message: 'Erreur'});
    });
  return job;
};

export const getJob = (id: string) => jobs.get(id);
export const listJobs = (projectId: string) => [...jobs.values()].filter((j) => j.projectId === projectId);
