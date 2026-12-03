import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Player, PlayerRef} from '@remotion/player';
import {Montage} from '../../remotion/Montage';
import {computePlan, isFiller, norm} from '../../shared/plan';
import {Format, Job, MontageSettings, Project, SubStyle} from '../../shared/types';
import {api, Catalog, fmt, follow, importClips} from '../api';

const LAST = 'motion.dernierProjet';
const store = {
  get: () => {
    try {
      return localStorage.getItem(LAST);
    } catch {
      return null;
    }
  },
  set: (v: string) => {
    try {
      localStorage.setItem(LAST, v);
    } catch {
      /* rien */
    }
  },
};

export const MontageSection: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [p, setP] = useState<Project | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [frame, setFrame] = useState(0);
  const [mode, setMode] = useState<'couper' | 'fort'>('couper');
  const [cat, setCat] = useState<Catalog | null>(null);
  const player = useRef<PlayerRef>(null);
  const saveT = useRef<number>();

  const loadList = useCallback(async () => {
    const list = (await api.projects()).filter((x) => (x.kind ?? 'montage') === 'montage');
    setProjects(list);
    return list;
  }, []);

  useEffect(() => {
    loadList()
      .then(async (list) => {
        const want = store.get();
        const pick = list.find((x) => x.id === want) ?? list[0];
        setP(pick ?? (await api.create('Mon premier montage')));
        if (!pick) loadList();
      })
      .catch((e) => setError(`Le serveur ne répond pas : ${e.message}`));
    api.catalog().then(setCat).catch(() => null);
  }, [loadList]);

  useEffect(() => {
    if (p) store.set(p.id);
  }, [p?.id]);

  const plan = useMemo(() => (p ? computePlan(p.clips, p.settings) : null), [p]);

  // Réglages : effet immédiat sur l'aperçu, sauvegarde un instant après.
  const set = (patch: Partial<MontageSettings>) => {
    if (!p) return;
    const next = {...p, settings: {...p.settings, ...patch}};
    setP(next);
    window.clearTimeout(saveT.current);
    saveT.current = window.setTimeout(() => api.patch(next.id, {settings: next.settings}).catch((e) => setError(e.message)), 400);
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
    const done = await follow(job, (j) => setJobs((js) => js.map((x) => (x.id === j.id ? j : x))));
    if (done.status === 'erreur') setError(done.error ?? 'Erreur');
    if (p) setP(await api.project(p.id));
    return done;
  };

  useEffect(() => {
    const pl = player.current;
    if (!pl) return;
    const f = (e: {detail: {frame: number}}) => setFrame(e.detail.frame);
    pl.addEventListener('frameupdate', f);
    return () => pl.removeEventListener('frameupdate', f);
  }, [p?.id, plan?.duration]);

  if (error && !p) return <div className="empty err">{error}</div>;
  if (!p || !plan) return <div className="empty">Chargement…</div>;

  const st = p.settings;
  const t = frame / plan.fps;
  const seek = (s: number) => player.current?.seekTo(Math.max(0, Math.round(s * plan.fps)));
  const transcribed = p.clips.length > 0 && p.clips.every((c) => c.words);
  const durationInFrames = Math.max(1, Math.round(plan.duration * plan.fps));
  const raw = p.clips.reduce((a, c) => a + c.duration, 0);
  const running = jobs.filter((j) => j.status === 'en-cours');

  const toggleWord = (ci: number, wi: number, word: string) => {
    if (mode === 'couper') {
      const id = `${ci}:${wi}`;
      set({removedWords: st.removedWords.includes(id) ? st.removedWords.filter((x) => x !== id) : [...st.removedWords, id]});
    } else {
      const n = norm(word);
      set({keywords: st.keywords.includes(n) ? st.keywords.filter((x) => x !== n) : [...st.keywords, n]});
    }
  };
  const outIndex = new Map(plan.words.map((w) => [w.id, w]));

  return (
    <>
      <div className="top">
        <div>
          <h1>Montage vidéo</h1>
          <p className="sub">Rushs bruts, puis montage avec sous-titres mot à mot, zooms et sons calés.</p>
        </div>
        <div className="row-flex">
          <select value={p.id} onChange={async (e) => setP(await api.project(e.target.value))} aria-label="Projet">
            {projects.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          <button
            className="b"
            onClick={() =>
              run('nouveau', async () => {
                const name = `Montage du ${new Date().toLocaleDateString('fr-FR')}`;
                const np = await api.create(name);
                await loadList();
                setP(np);
              })
            }
          >
            + Nouveau projet
          </button>
          <button className="b" disabled={!p.clips.length || Boolean(busy)} onClick={() => run('capcut', async () => void (await track(await api.toCapCut(p.id))))}>
            Envoyer vers CapCut
          </button>
          <button className="b pri" disabled={!p.clips.length || running.some((j) => j.kind === 'rendu')} onClick={() => run('rendu', async () => void (await track(await api.render(p.id))))}>
            Exporter MP4
          </button>
        </div>
      </div>

      <div className="row-flex">
        <input
          type="text"
          value={p.name}
          aria-label="Nom du projet"
          style={{width: 280}}
          onChange={(e) => setP({...p, name: e.target.value})}
          onBlur={() => api.patch(p.id, {name: p.name}).then(() => loadList())}
        />
        {error ? <span className="err">{error}</span> : null}
      </div>

      {jobs.length ? (
        <div className="jobs">
          {jobs.slice(0, 4).map((j) => (
            <div className="job" key={j.id}>
              <b style={{width: 110}}>{j.kind === 'rendu' ? 'Export MP4' : j.kind === 'capcut' ? 'Envoi CapCut' : 'Transcription'}</b>
              <span style={{flex: 2}} className={j.status === 'erreur' ? 'err' : ''}>
                {j.status === 'erreur' ? j.error : j.status === 'termine' ? <JobDone j={j} p={p} /> : j.message}
              </span>
              {j.status === 'en-cours' ? (
                <div className="bar">
                  <i style={{width: `${Math.round(j.progress * 100)}%`}} />
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      <div className="ws">
        <div className="pan rushs">
          <h3>Rushs</h3>
          <div className="list">
            {p.clips.map((c) => (
              <div className="clip" key={c.id}>
                <video className="th" src={`/media/${p.id}/${encodeURIComponent(c.file)}#t=1`} muted preload="metadata" />
                <div style={{flex: 1}}>
                  <b title={c.name}>{c.name}</b>
                  <small>
                    {fmt(c.duration)} · {c.width}×{c.height} {c.words ? <span className="badge ok">transcrit</span> : <span className="badge">à transcrire</span>}
                  </small>
                </div>
                <button className="x" title="Retirer ce rush" onClick={() => run('retirer', async () => setP(await api.removeClip(p.id, c.id)))}>
                  ×
                </button>
              </div>
            ))}
            <Drop label={busy === 'import' ? 'Import en cours…' : '+ Importer des rushs (vidéos)'} accept="video/*,.mp4,.mov,.m4v,.mkv,.avi,.webm,.mts,.3gp" multiple onFiles={(fs) => run('import', () => importClips(p.id, fs, setP))} />
            <button className="b" disabled={!p.clips.length || transcribed || running.some((j) => j.kind === 'transcription')} onClick={() => run('transcription', async () => void (await track(await api.transcribe(p.id))))}>
              {transcribed ? 'Rushs transcrits' : 'Transcrire la voix'}
            </button>
            <div className="opt" style={{borderTop: '1px solid var(--line)', marginTop: 4}}>
              <label>
                Musique
                <small>{st.music ? st.music.name : 'Aucune'}</small>
              </label>
              {st.music ? (
                <>
                  <input type="range" min={0} max={0.6} step={0.02} value={st.music.volume} onChange={(e) => set({music: {...st.music!, volume: Number(e.target.value)}})} aria-label="Volume musique" />
                  <button className="b sm ghost" onClick={() => set({music: undefined})}>
                    ×
                  </button>
                </>
              ) : (
                <Drop small label="Ajouter" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4" onFiles={(fs) => run('musique', async () => setP(await api.music(p.id, fs[0])))} />
              )}
            </div>
          </div>
        </div>

        <div className="stage">
          <div style={{width: '100%', maxWidth: st.format === '9:16' ? 340 : st.format === '1:1' ? 520 : 760}}>
            <Player
              ref={player}
              component={Montage}
              inputProps={{project: p, mediaBase: ''}}
              durationInFrames={durationInFrames}
              fps={plan.fps}
              compositionWidth={plan.width}
              compositionHeight={plan.height}
              style={{width: '100%', borderRadius: 10, overflow: 'hidden'}}
              controls
              acknowledgeRemotionLicense
            />
          </div>
          <div className="stats">
            <span>
              Durée <b>{fmt(plan.duration)}</b> sur {fmt(raw)} de rushs
            </span>
            <span>
              Coupé <b>{fmt(plan.removed)}</b>
            </span>
            <span>
              <b>{plan.segments.length}</b> plans · <b>{plan.zooms.filter((z) => !z.cut).length / 2}</b> zooms · <b>{plan.sfx.length}</b> sons
            </span>
          </div>
          <div className="chips">
            {(['9:16', '16:9', '1:1'] as Format[]).map((f) => (
              <button key={f} className={`chip ${st.format === f ? 'on' : ''}`} onClick={() => set({format: f})}>
                {f}
              </button>
            ))}
            {([30, 60] as const).map((f) => (
              <button key={f} className={`chip ${st.fps === f ? 'on' : ''}`} onClick={() => set({fps: f})}>
                {f} i/s
              </button>
            ))}
          </div>
        </div>

        <div className="pan">
          <h3>Assistant de montage</h3>
          <Opt label="Couper les blancs" hint={`Pauses de plus de ${st.silenceGap.toFixed(2)} s`} on={st.cutSilences} onChange={(v) => set({cutSilences: v})}>
            <input type="range" min={0.2} max={1.5} step={0.05} value={st.silenceGap} onChange={(e) => set({silenceGap: Number(e.target.value)})} aria-label="Durée de blanc" />
          </Opt>
          <Opt label="Retirer les « euh »" on={st.removeFillers} onChange={(v) => set({removeFillers: v})} />
          <Opt label="Sous-titres mot à mot" on={st.subtitles} onChange={(v) => set({subtitles: v})} />
          {st.subtitles ? (
            <div className="opt">
              <div className="chips">
                {(
                  [
                    ['impact', 'Impact'],
                    ['karaoke', 'Karaoké'],
                    ['minimal', 'Minimal'],
                  ] as [SubStyle, string][]
                ).map(([k, n]) => (
                  <button key={k} className={`chip ${st.subStyle === k ? 'on' : ''}`} onClick={() => set({subStyle: k})}>
                    {n}
                  </button>
                ))}
              </div>
              <input type="color" value={st.accent} onChange={(e) => set({accent: e.target.value})} aria-label="Couleur des mots forts" title="Couleur des mots forts" />
            </div>
          ) : null}
          {st.subtitles ? (
            <div className="opt">
              <label>Hauteur des sous-titres</label>
              <input type="range" min={0.15} max={0.9} step={0.01} value={st.subPosition} onChange={(e) => set({subPosition: Number(e.target.value)})} aria-label="Hauteur des sous-titres" />
            </div>
          ) : null}
          <Opt label="Zooms automatiques" hint="Punch à chaque coupe, poussée sur les mots forts" on={st.zooms} onChange={(v) => set({zooms: v})}>
            <input type="range" min={0.1} max={1} step={0.05} value={st.zoomStrength} onChange={(e) => set({zoomStrength: Number(e.target.value)})} aria-label="Force des zooms" />
          </Opt>
          <Opt label="Sons calés" hint="Whoosh sur les coupes, pop sur les mots forts" on={st.sfx} onChange={(v) => set({sfx: v})}>
            <input type="range" min={0} max={1} step={0.05} value={st.sfxVolume} onChange={(e) => set({sfxVolume: Number(e.target.value)})} aria-label="Volume des sons" />
          </Opt>
          <div className="opt">
            <label>
              Transition CapCut
              <small>Placée entre les plans à l’envoi vers CapCut</small>
            </label>
            <select value={st.capcutTransition} onChange={(e) => set({capcutTransition: e.target.value})} style={{maxWidth: 120}} aria-label="Transition CapCut">
              <option value="">Aucune</option>
              {cat?.transitions.map((x) => (
                <option key={x.slug} value={x.slug}>
                  {x.name}
                  {x.vip ? ' (Pro)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pan" style={{gridColumn: '1/-1'}}>
          <h3>
            Timeline · {fmt(plan.duration)}
            <span className="note">Clique pour te déplacer</span>
          </h3>
          <Timeline plan={plan} t={t} seek={seek} clipNames={p.clips.map((c) => c.name)} music={Boolean(st.music)} />
        </div>

        <div className="pan" style={{gridColumn: '1/-1'}}>
          <h3>
            <span>Texte du montage</span>
            <span className="chips">
              <button className={`chip ${mode === 'couper' ? 'on' : ''}`} onClick={() => setMode('couper')}>
                Clic = couper le mot
              </button>
              <button className={`chip ${mode === 'fort' ? 'on' : ''}`} onClick={() => setMode('fort')}>
                Clic = mot fort
              </button>
            </span>
          </h3>
          {!p.clips.some((c) => c.words) ? (
            <p className="note">Lance « Transcrire la voix » : le texte apparaît ici. Tu pourras couper un passage en cliquant sur ses mots, comme dans un traitement de texte.</p>
          ) : (
            <div className="words">
              {p.clips.map((c, ci) => (
                <React.Fragment key={c.id}>
                  {p.clips.length > 1 ? <div className="clipsep">{c.name}</div> : null}
                  {(c.words ?? []).map((w, wi) => {
                    const id = `${ci}:${wi}`;
                    const o = outIndex.get(id);
                    const cut = st.removedWords.includes(id);
                    const filler = !cut && st.removeFillers && isFiller(w.t);
                    const now = o && t >= o.s && t < o.e;
                    return (
                      <button
                        key={id}
                        className={`w ${cut ? 'cut' : ''} ${filler ? 'filler' : ''} ${o?.key ? 'key' : ''} ${now ? 'now' : ''}`}
                        onClick={() => toggleWord(ci, wi, w.t)}
                        onDoubleClick={() => o && seek(o.s)}
                        title={o ? `${fmt(o.s)} · double-clic pour y aller` : 'Mot coupé'}
                      >
                        {w.t}
                      </button>
                    );
                  })}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        {p.exports.length ? (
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
        ) : null}
      </div>
    </>
  );
};

const JobDone: React.FC<{j: Job; p: Project}> = ({j, p}) => {
  const r = j.result as {file?: string; name?: string} | undefined;
  if (j.kind === 'rendu' && r?.file)
    return (
      <>
        Vidéo prête :{' '}
        <a href={`/media/${p.id}/${r.file}`} target="_blank" rel="noreferrer">
          {r.file.replace('exports/', '')}
        </a>
      </>
    );
  if (j.kind === 'capcut') return <>Brouillon « {r?.name} » créé. Ouvre CapCut (ou redémarre-le) pour le voir.</>;
  return <>Transcription terminée.</>;
};

const Opt: React.FC<{label: string; hint?: string; on: boolean; onChange: (v: boolean) => void; children?: React.ReactNode}> = ({label, hint, on, onChange, children}) => (
  <div className="opt wrap">
    <label>
      {label}
      {hint ? <small>{hint}</small> : null}
    </label>
    <input type="checkbox" className="tg" checked={on} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
    {on && children ? <div className="full">{children}</div> : null}
  </div>
);

const Drop: React.FC<{label: string; accept: string; multiple?: boolean; small?: boolean; onFiles: (f: File[]) => void}> = ({label, accept, multiple, small, onFiles}) => {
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

const COLORS = ['#5b6475', '#6d7689'];

const Timeline: React.FC<{plan: ReturnType<typeof computePlan>; t: number; seek: (s: number) => void; clipNames: string[]; music: boolean}> = ({plan, t, seek, clipNames, music}) => {
  const D = plan.duration || 1;
  const pc = (s: number) => `${(s / D) * 100}%`;
  const click = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    seek(((e.clientX - r.left) / r.width) * D);
  };
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((k) => fmt(k * D));
  const lane = (label: string, children: React.ReactNode) => (
    <div className="trk">
      <span>{label}</span>
      <div className="lane" onClick={click}>
        {children}
        <div className="playhead" style={{left: pc(t)}} />
      </div>
    </div>
  );
  return (
    <div className="tl">
      <div className="ruler">
        {ticks.map((x, i) => (
          <span key={i}>{x}</span>
        ))}
      </div>
      {lane(
        'Plans',
        plan.segments.map((s, i) => (
          <div key={i} className="seg" style={{left: pc(s.outStart), width: `calc(${pc(s.to - s.from)} - 2px)`, background: COLORS[i % 2]}} title={clipNames[s.clip]}>
            {i + 1}
          </div>
        )),
      )}
      {lane(
        'Zooms',
        plan.zooms
          .filter((z) => !z.cut || z.scale > 1)
          .map((z, i) => <div key={i} className="mark" style={{left: pc(z.at), background: z.cut ? '#ff8a6b' : '#ffb199', width: z.cut ? 3 : 6}} />),
      )}
      {lane(
        'Sous-titres',
        plan.groups.map((g, i) => (
          <div key={i} className="seg" style={{left: pc(g.s), width: `calc(${pc(g.e - g.s)} - 1px)`, background: '#ffcc00'}}>
            {g.words.map((w) => w.t).join(' ')}
          </div>
        )),
      )}
      {lane(
        'Sons',
        plan.sfx.map((h, i) => <div key={i} className="mark" style={{left: pc(h.at), background: h.kind === 'pop' ? '#8b6cff' : '#2cc5b0'}} title={h.kind} />),
      )}
      {music ? lane('Musique', <div className="seg" style={{left: 0, width: '100%', background: '#1f8f80'}} />) : null}
    </div>
  );
};
