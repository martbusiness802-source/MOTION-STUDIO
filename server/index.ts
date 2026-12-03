import express from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {exec} from 'node:child_process';
import {PORT, ROOT, WORKSPACE, BASE_URL, BROWSER} from './config';
import {createProject, deleteProject, getJob, listJobs, listProjects, mediaDir, readProject, saveProject, startJob} from './store';
import {ensureBrowser} from '@remotion/renderer';
import {makeProxy, needsProxy, probe} from './media';
import {transcribeFile} from './transcribe';
import {renderProject} from './render';
import {retime} from '../src/shared/scenes';
import {renderSite} from '../src/shared/site';
import {BRANDS} from '../src/shared/types';
import {catalog, draftsRoot, exportToCapCut, getDraft, listDrafts} from './capcut';
import {Clip, Format, Project} from '../src/shared/types';

const app = express();
app.use(express.json({limit: '20mb'}));

const safeName = (n: string) => n.replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(-80);

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, _f, cb) => {
      const dir = mediaDir(req.params.id);
      fs.mkdirSync(dir, {recursive: true});
      cb(null, dir);
    },
    filename: (_req, f, cb) => {
      f.originalname = Buffer.from(f.originalname, 'latin1').toString('utf8');
      cb(null, `${crypto.randomBytes(3).toString('hex')}-${safeName(f.originalname)}`);
    },
  }),
});

const wrap = (fn: (req: express.Request, res: express.Response) => unknown) => async (req: express.Request, res: express.Response) => {
  try {
    const out = await fn(req, res);
    if (out !== undefined && !res.headersSent) res.json(out);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.status(400).json({error: (e as Error).message});
  }
};

const addClip = async (project: Project, file: string, name: string): Promise<Clip> => {
  const info = await probe(path.join(mediaDir(project.id), file));
  if (!info.hasVideo) throw new Error(`« ${name} » n’est pas une vidéo.`);
  const clip: Clip = {id: crypto.randomBytes(4).toString('hex'), file, name, duration: info.duration, width: info.width, height: info.height, fps: info.fps, hasAudio: info.hasAudio};
  project.clips.push(clip);
  if (needsProxy(info.codec)) {
    // Copie d'aperçu en arrière-plan : le navigateur ne sait pas toujours lire HEVC/ProRes.
    const proxy = `apercu-${clip.id}.mp4`;
    const dir = mediaDir(project.id);
    makeProxy(path.join(dir, file), path.join(dir, proxy), info.vStream)
      .then(async () => {
        // Le projet est enregistré juste après l'ajout : on attend qu'il contienne le rush.
        for (let i = 0; i < 20; i++) {
          const p = readProject(project.id);
          const c = p.clips.find((x) => x.id === clip.id);
          if (c) return void ((c.proxy = proxy), saveProject(p));
          await new Promise((r) => setTimeout(r, 1000));
        }
      })
      .catch((e) => console.error('[aperçu]', (e as Error).message));
  }
  return clip;
};

// ---------- projets ----------
app.get('/api/projects', wrap(() => listProjects()));
app.post('/api/projects', wrap((req) => createProject(String(req.body?.name ?? 'Nouveau projet'), req.body?.kind)));
app.get('/api/projects/:id', wrap((req) => readProject(req.params.id)));
app.delete('/api/projects/:id', wrap((req) => (deleteProject(req.params.id), {ok: true})));

/** Met à jour le nom, les réglages, l'ordre des rushs ou les mots corrigés. */
app.patch(
  '/api/projects/:id',
  wrap((req) => {
    const p = readProject(req.params.id);
    const b = req.body as Partial<Project>;
    if (typeof b.name === 'string') p.name = b.name;
    if (b.settings) p.settings = {...p.settings, ...b.settings};
    if (b.brand) p.brand = b.brand;
    if (Array.isArray(b.layers)) p.layers = b.layers;
    if (b.site) p.site = b.site;
    if (b.creation && p.creation) p.creation = {...p.creation, ...b.creation, voice: p.creation.voice};
    if (Array.isArray(b.clips)) {
      const byId = new Map(p.clips.map((c) => [c.id, c]));
      p.clips = b.clips.filter((c) => byId.has(c.id)).map((c) => ({...byId.get(c.id)!, words: c.words ?? byId.get(c.id)!.words}));
    }
    return saveProject(p);
  }),
);

app.post(
  '/api/projects/:id/clips',
  upload.array('files'),
  wrap(async (req) => {
    const p = readProject(req.params.id);
    const errors: string[] = [];
    for (const f of (req.files as Express.Multer.File[]) ?? []) {
      try {
        await addClip(p, f.filename, f.originalname);
      } catch (e) {
        errors.push((e as Error).message);
        fs.rmSync(path.join(mediaDir(p.id), f.filename), {force: true});
      }
    }
    saveProject(p);
    if (errors.length) throw new Error(errors.join(' '));
    return p;
  }),
);

app.delete(
  '/api/projects/:id/clips/:clipId',
  wrap((req) => {
    const p = readProject(req.params.id);
    const c = p.clips.find((x) => x.id === req.params.clipId);
    p.clips = p.clips.filter((x) => x.id !== req.params.clipId);
    p.settings.removedWords = [];
    if (c) for (const f of [c.file, c.proxy]) if (f) fs.rmSync(path.join(mediaDir(p.id), f), {force: true});
    return saveProject(p);
  }),
);

app.post(
  '/api/projects/:id/music',
  upload.single('file'),
  wrap(async (req) => {
    const p = readProject(req.params.id);
    const f = req.file!;
    const info = await probe(path.join(mediaDir(p.id), f.filename));
    if (!info.hasAudio) throw new Error('Ce fichier ne contient pas de son.');
    p.settings.music = {file: f.filename, name: f.originalname, volume: 0.12};
    return saveProject(p);
  }),
);

app.post(
  '/api/projects/:id/voice',
  upload.single('file'),
  wrap(async (req) => {
    const p = readProject(req.params.id);
    if (!p.creation) throw new Error('Ce projet n’est pas une vidéo complète.');
    const f = req.file!;
    const info = await probe(path.join(mediaDir(p.id), f.filename));
    if (!info.hasAudio) throw new Error('Ce fichier ne contient pas de son.');
    p.creation.voice = {file: f.filename, name: f.originalname, duration: info.duration};
    p.creation.approved = false;
    p.creation.scenes = retime(p.creation);
    return saveProject(p);
  }),
);

app.post(
  '/api/projects/:id/image',
  upload.single('file'),
  wrap((req) => ({file: req.file!.filename})),
);

// ---------- tâches longues ----------
app.post(
  '/api/projects/:id/transcribe',
  wrap((req) => {
    const p = readProject(req.params.id);
    if (p.kind === 'creation') {
      const v = p.creation?.voice;
      if (!v) throw new Error('Importe ta voix off avant de la transcrire.');
      return startJob('transcription', p.id, async (job) => {
        const words = await transcribeFile(path.join(mediaDir(p.id), v.file), mediaDir(p.id), (m, pr) => {
          job.message = `Voix off : ${m}`;
          job.progress = pr ?? 0;
        });
        const fresh = readProject(p.id);
        if (fresh.creation?.voice) {
          fresh.creation.voice.words = words;
          fresh.creation.scenes = retime(fresh.creation);
          fresh.creation.approved = false;
        }
        saveProject(fresh);
        return {ok: true};
      });
    }
    const todo = p.clips.filter((c) => req.body?.force || !c.words);
    if (!todo.length) throw new Error('Tous les rushs sont déjà transcrits.');
    return startJob('transcription', p.id, async (job) => {
      for (const [k, c] of todo.entries()) {
        const words = await transcribeFile(path.join(mediaDir(p.id), c.file), mediaDir(p.id), (m, pr) => {
          job.message = `${c.name} : ${m}`;
          job.progress = (k + (pr ?? 0)) / todo.length;
        });
        const fresh = readProject(p.id);
        const target = fresh.clips.find((x) => x.id === c.id);
        if (target) target.words = words;
        saveProject(fresh);
      }
      return {ok: true};
    });
  }),
);

app.post(
  '/api/projects/:id/render',
  wrap((req) => {
    const p = readProject(req.params.id);
    if (p.kind === 'creation') {
      if (!p.creation?.scenes.length) throw new Error('Crée les scènes avant d’exporter.');
      if (!p.creation.approved) throw new Error('Valide le storyboard avant le rendu final.');
    } else if (!p.clips.length) throw new Error('Importe une vidéo avant d’exporter.');
    const formats: Format[] = Array.isArray(req.body?.formats) && req.body.formats.length ? req.body.formats : [p.settings.format];
    return startJob('rendu', p.id, async (job) => {
      const files: string[] = [];
      for (const [i, format] of formats.entries()) {
        const file = await renderProject(p, format, (pr, m) => {
          job.progress = (i + pr) / formats.length;
          job.message = formats.length > 1 ? `${format} : ${m}` : m;
        });
        files.push(file);
        const fresh = readProject(p.id);
        fresh.exports.unshift({file, createdAt: new Date().toISOString(), format});
        saveProject(fresh);
      }
      return {file: files[0], files};
    });
  }),
);

app.post(
  '/api/projects/:id/capcut',
  wrap((req) => {
    const p = readProject(req.params.id);
    return startJob('capcut', p.id, async (job) => {
      job.message = 'Création du brouillon CapCut…';
      return exportToCapCut(p);
    });
  }),
);

app.get('/api/jobs/:id', wrap((req) => getJob(req.params.id) ?? {status: 'erreur', error: 'Tâche introuvable'}));
app.get('/api/projects/:id/jobs', wrap((req) => listJobs(req.params.id)));

/** Ouvre le dossier d'un projet dans l'explorateur. */
app.post(
  '/api/projects/:id/open-folder',
  wrap((req) => {
    const dir = path.join(mediaDir(req.params.id), req.body?.exports ? 'exports' : '');
    fs.mkdirSync(dir, {recursive: true});
    const cmd = process.platform === 'win32' ? `explorer "${dir}"` : process.platform === 'darwin' ? `open "${dir}"` : `xdg-open "${dir}"`;
    exec(cmd);
    return {ok: true, dir};
  }),
);

// ---------- sites 3D ----------
/** Aperçu en direct du site (les images viennent du dossier du projet). */
app.get('/site/:id/', (req, res) => {
  try {
    const p = readProject(req.params.id);
    if (!p.site) return res.status(404).send('Pas de site dans ce projet');
    res.type('html').send(renderSite(p.site, p.brand ?? BRANDS[0], `/media/${p.id}/`, '/vendor/three/'));
  } catch (e) {
    res.status(404).send((e as Error).message);
  }
});

/** Écrit le site prêt à mettre en ligne : site/index.html + site/assets/. */
app.post(
  '/api/projects/:id/site-export',
  wrap((req) => {
    const p = readProject(req.params.id);
    if (!p.site) throw new Error('Ce projet n’est pas un site.');
    const dir = path.join(mediaDir(p.id), 'site');
    fs.rmSync(dir, {recursive: true, force: true});
    fs.mkdirSync(path.join(dir, 'assets'), {recursive: true});
    const files = [p.site.model, ...p.site.sections.flatMap((s) => s.items.map((i) => i.image))].filter((f): f is string => Boolean(f));
    for (const f of files) {
      const src = path.join(mediaDir(p.id), f);
      if (fs.existsSync(src)) fs.copyFileSync(src, path.join(dir, 'assets', f));
    }
    fs.writeFileSync(path.join(dir, 'index.html'), renderSite(p.site, p.brand ?? BRANDS[0], 'assets/'));
    const cmd = process.platform === 'win32' ? `explorer "${dir}"` : process.platform === 'darwin' ? `open "${dir}"` : `xdg-open "${dir}"`;
    if (req.body?.open !== false) exec(cmd);
    return {dir, files: files.length + 1};
  }),
);

// ---------- pont CapCut ----------
app.get('/api/capcut/drafts', wrap(() => listDrafts()));
app.get('/api/capcut/catalog', wrap(() => catalog()));
app.post(
  '/api/capcut/import',
  wrap(async (req) => {
    const d = getDraft(String(req.body?.folder ?? ''));
    const vids = d.media.filter((m) => m.exists && m.type === 'video');
    if (!vids.length) throw new Error('Aucun rush vidéo trouvé sur le disque pour ce projet CapCut.');
    const p = createProject(d.name);
    fs.mkdirSync(mediaDir(p.id), {recursive: true});
    for (const m of vids) {
      const file = `${crypto.randomBytes(3).toString('hex')}-${safeName(path.basename(m.path))}`;
      fs.copyFileSync(m.path, path.join(mediaDir(p.id), file));
      await addClip(p, file, m.name);
    }
    return saveProject(p);
  }),
);

// ---------- fichiers ----------
app.get('/media/:id/*', (req, res) => {
  try {
    const rel = (req.params as unknown as Record<string, string>)[0];
    const base = mediaDir(req.params.id);
    const file = path.resolve(base, rel);
    if (!file.startsWith(path.resolve(base))) return res.status(403).end();
    res.sendFile(file, {acceptRanges: true, headers: {'Access-Control-Allow-Origin': '*'}});
  } catch {
    res.status(404).end();
  }
});
app.use('/vendor/three', express.static(path.join(ROOT, 'node_modules', 'three')));
app.use('/sons', express.static(path.join(ROOT, 'public', 'sons'), {setHeaders: (r) => r.setHeader('Access-Control-Allow-Origin', '*')}));

const web = path.join(ROOT, 'dist', 'web');
if (fs.existsSync(web)) {
  app.use(express.static(web));
  app.get(/^\/(?!api|media|sons|vendor|site\/).*/, (_req, res) => res.sendFile(path.join(web, 'index.html')));
}

// Filet de sécurité : une erreur imprévue (téléchargement raté, fichier illisible…)
// fait échouer la tâche en cours, mais ne doit jamais éteindre MOTION Studio.
process.on('unhandledRejection', (e) => console.error('[erreur non gérée]', e));
process.on('uncaughtException', (e) => console.error('[erreur non gérée]', e));

app.listen(PORT, () => {
  console.log(`\n  MOTION Studio est lancé : ${BASE_URL}`);
  console.log(`  Projets : ${WORKSPACE}`);
  console.log(`  Brouillons CapCut : ${draftsRoot()}\n`);
  if (process.env.MOTION_OPEN === '1') {
    const cmd = process.platform === 'win32' ? `start "" "${BASE_URL}"` : process.platform === 'darwin' ? `open ${BASE_URL}` : `xdg-open ${BASE_URL}`;
    exec(cmd);
  }
  // Prépare en arrière-plan le navigateur de rendu (téléchargé une seule fois),
  // pour que le premier export ne reste pas bloqué.
  if (!BROWSER) ensureBrowser({logLevel: 'error'}).catch((e) => console.error('[rendu] navigateur de rendu non téléchargé :', (e as Error).message));
});
