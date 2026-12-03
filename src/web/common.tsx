// Briques d'interface partagées par les sections.
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Brand, BRANDS, FONTS, Job, Kind, Project} from '../shared/types';
import {api, follow} from './api';

const keyFor = (kind: Kind) => `motion.dernierProjet.${kind}`;
const ls = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* rien */
    }
  },
};

/** Projets d'une section, projet ouvert, sauvegarde différée, tâches longues. */
export const useProjectState = (kind: Kind, defaultName: string) => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [p, setP] = useState<Project | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const saveT = useRef<number>();
  const pending = useRef<Partial<Project>>({});

  const loadList = useCallback(async () => {
    const list = (await api.projects()).filter((x) => (x.kind ?? 'montage') === kind);
    setProjects(list);
    return list;
  }, [kind]);

  useEffect(() => {
    loadList()
      .then(async (list) => {
        const want = ls.get(keyFor(kind)) ?? (kind === 'montage' ? ls.get('motion.dernierProjet') : null);
        const pick = list.find((x) => x.id === want) ?? list[0];
        if (pick) setP(pick);
        else {
          setP(await api.create(defaultName, kind));
          loadList();
        }
      })
      .catch((e) => setError(`Le serveur ne répond pas : ${e.message}`));
  }, [kind, defaultName, loadList]);

  useEffect(() => {
    if (p) ls.set(keyFor(kind), p.id);
  }, [p?.id, kind]);

  /** Change le projet tout de suite à l'écran, et l'enregistre un instant après. */
  const update = (patch: Partial<Project>) => {
    setP((cur) => {
      if (!cur) return cur;
      const next = {...cur, ...patch};
      pending.current = {...pending.current, ...patch};
      window.clearTimeout(saveT.current);
      saveT.current = window.setTimeout(() => {
        const body = pending.current;
        pending.current = {};
        api.patch(next.id, body).catch((e) => setError(e.message));
      }, 400);
      return next;
    });
  };

  const flush = async () => {
    window.clearTimeout(saveT.current);
    if (p && Object.keys(pending.current).length) {
      const body = pending.current;
      pending.current = {};
      await api.patch(p.id, body);
    }
  };

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setError('');
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const track = async (job: Job) => {
    setJobs((js) => [job, ...js.filter((x) => x.id !== job.id)]);
    const done = await follow(job, (jj) => setJobs((js) => js.map((x) => (x.id === jj.id ? jj : x))));
    if (done.status === 'erreur') setError(done.error ?? 'Erreur');
    if (p) setP(await api.project(p.id));
    return done;
  };

  const open = async (id: string) => {
    await flush();
    setP(await api.project(id));
  };

  const create = async (name: string) => {
    await flush();
    const np = await api.create(name, kind);
    await loadList();
    setP(np);
  };

  return {projects, p, setP, update, flush, jobs, error, setError, busy, run, track, open, create, loadList};
};

export const ProjectPicker: React.FC<{st: ReturnType<typeof useProjectState>; newName: () => string}> = ({st, newName}) => (
  <>
    <select value={st.p?.id} onChange={(e) => st.open(e.target.value)} aria-label="Projet">
      {st.projects.map((x) => (
        <option key={x.id} value={x.id}>
          {x.name}
        </option>
      ))}
    </select>
    <button className="b" onClick={() => st.run('nouveau', () => st.create(newName()))}>
      + Nouveau projet
    </button>
  </>
);

export const ProjectName: React.FC<{st: ReturnType<typeof useProjectState>}> = ({st}) =>
  st.p ? (
    <div className="row-flex">
      <input type="text" value={st.p.name} aria-label="Nom du projet" style={{width: 280}} onChange={(e) => st.update({name: e.target.value})} onBlur={() => st.flush().then(() => st.loadList())} />
      {st.error ? <span className="err">{st.error}</span> : null}
    </div>
  ) : null;

export const Jobs: React.FC<{jobs: Job[]; p: Project}> = ({jobs, p}) =>
  jobs.length ? (
    <div className="jobs">
      {jobs.slice(0, 4).map((j) => {
        const r = j.result as {file?: string; files?: string[]; name?: string} | undefined;
        return (
          <div className="job" key={j.id}>
            <b style={{width: 110}}>{j.kind === 'rendu' ? 'Export MP4' : j.kind === 'capcut' ? 'Envoi CapCut' : 'Transcription'}</b>
            <span style={{flex: 2}} className={j.status === 'erreur' ? 'err' : ''}>
              {j.status === 'erreur' ? (
                j.error
              ) : j.status === 'en-cours' ? (
                j.message
              ) : j.kind === 'rendu' && r?.file ? (
                <>
                  Vidéo prête :{' '}
                  {(r.files ?? [r.file]).map((f) => (
                    <a key={f} href={`/media/${p.id}/${f}`} target="_blank" rel="noreferrer" style={{marginRight: 10}}>
                      {f.replace('exports/', '')}
                    </a>
                  ))}
                </>
              ) : j.kind === 'capcut' ? (
                <>Brouillon « {r?.name} » créé. Ouvre CapCut (ou redémarre-le) pour le voir.</>
              ) : (
                <>Transcription terminée.</>
              )}
            </span>
            {j.status === 'en-cours' ? (
              <div className="bar">
                <i style={{width: `${Math.round(j.progress * 100)}%`}} />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  ) : null;

export const Exports: React.FC<{p: Project}> = ({p}) =>
  p.exports.length ? (
    <div className="pan" style={{gridColumn: '1/-1'}}>
      <h3>
        Exports
        <button className="b sm" onClick={() => api.openFolder(p.id, true)}>
          Ouvrir le dossier
        </button>
      </h3>
      <div className="list">
        {p.exports.map((e) => (
          <div className="clip" key={e.file}>
            <span className="badge">{e.format}</span>
            <a href={`/media/${p.id}/${e.file}`} target="_blank" rel="noreferrer">
              {e.file.replace('exports/', '')}
            </a>
            <small style={{marginLeft: 'auto'}}>{new Date(e.createdAt).toLocaleString('fr-FR')}</small>
          </div>
        ))}
      </div>
    </div>
  ) : null;

export const Drop: React.FC<{label: string; accept: string; multiple?: boolean; small?: boolean; onFiles: (f: File[]) => void}> = ({label, accept, multiple, small, onFiles}) => {
  const [over, setOver] = useState(false);
  return (
    <label
      className={`drop ${over ? 'over' : ''}`}
      style={small ? {padding: '4px 10px', fontSize: 12} : undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const fs = [...e.dataTransfer.files];
        if (fs.length) onFiles(multiple ? fs : fs.slice(0, 1));
      }}
    >
      {label}
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          const fs = [...(e.target.files ?? [])];
          e.target.value = '';
          if (fs.length) onFiles(fs);
        }}
      />
    </label>
  );
};

/** Choix de la charte : modèles prêts, couleurs et police. */
export const BrandEditor: React.FC<{brand: Brand; onChange: (b: Brand) => void}> = ({brand, onChange}) => (
  <>
    <div className="chips" style={{marginBottom: 8}}>
      {BRANDS.map((b) => (
        <button key={b.name} className={`chip ${brand.name === b.name ? 'on' : ''}`} onClick={() => onChange(b)} style={{display: 'flex', gap: 6, alignItems: 'center'}}>
          <i style={{width: 12, height: 12, borderRadius: 4, background: b.primary, display: 'inline-block'}} />
          {b.name}
        </button>
      ))}
    </div>
    <div className="opt">
      <label>Nom de marque</label>
      <input type="text" value={brand.name} onChange={(e) => onChange({...brand, name: e.target.value})} style={{width: 130}} aria-label="Nom de marque" />
    </div>
    <div className="opt">
      <label>Couleurs</label>
      <input type="color" value={brand.primary} onChange={(e) => onChange({...brand, primary: e.target.value})} title="Couleur principale" aria-label="Couleur principale" />
      <input type="color" value={brand.ink} onChange={(e) => onChange({...brand, ink: e.target.value})} title="Fond sombre" aria-label="Fond sombre" />
      <input type="color" value={brand.light} onChange={(e) => onChange({...brand, light: e.target.value})} title="Fond clair" aria-label="Fond clair" />
    </div>
    <div className="opt">
      <label>Police</label>
      <select value={brand.font} onChange={(e) => onChange({...brand, font: e.target.value as Brand['font']})} aria-label="Police">
        {FONTS.map((f) => (
          <option key={f}>{f}</option>
        ))}
      </select>
    </div>
  </>
);

export const Num: React.FC<{value: number; onChange: (v: number) => void; step?: number; min?: number; label: string; width?: number}> = ({value, onChange, step = 0.1, min = 0, label, width = 70}) => (
  <input type="number" value={Number(value.toFixed(2))} step={step} min={min} onChange={(e) => onChange(Math.max(min, Number(e.target.value) || 0))} aria-label={label} style={{width, background: 'var(--p2)', border: '1px solid var(--line)', borderRadius: 7, padding: '5px 7px'}} />
);
