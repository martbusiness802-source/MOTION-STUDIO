// Section « Motion sur vidéo » : calques animés posés sur une vidéo déjà montée.
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Player, PlayerRef} from '@remotion/player';
import {Montage} from '../../remotion/Montage';
import {brandOf} from '../../remotion/fonts';
import {computePlan} from '../../shared/plan';
import {Format, Layer, LAYER_TYPES, SoundName} from '../../shared/types';
import {api, fmt, importClips} from '../api';
import {BrandEditor, Drop, Exports, Jobs, Num, ProjectName, ProjectPicker, useProjectState} from '../common';

const uid = () => Math.random().toString(36).slice(2, 9);
const COLORS: Record<Layer['type'], string> = {titre: '#8b6cff', bandeau: '#ff5533', callout: '#ffcc00', compteur: '#2cc5b0', texte: '#ff8a6b', fin: '#6d7689'};

const preset = (type: Layer['type'], at: number, total: number): Layer => {
  const base = {id: uid(), type, start: at, duration: 3, x: 0.5, y: 0.5, text: '', text2: '', from: 0, to: 100, sound: 'whoosh' as SoundName};
  switch (type) {
    case 'titre':
      return {...base, y: 0.3, text: 'Ton titre ici', text2: '', duration: 2.6};
    case 'bandeau':
      return {...base, x: 0.07, y: 0.62, text: 'Ton nom', text2: 'Ta fonction', duration: 4};
    case 'callout':
      return {...base, x: 0.5, y: 0.45, text: 'Regarde ici', duration: 2.5, sound: 'pop'};
    case 'compteur':
      return {...base, y: 0.35, text: '', text2: 'clients satisfaits', from: 0, to: 200000, duration: 3, sound: 'clic'};
    case 'texte':
      return {...base, y: 0.25, text: 'Astuce rapide', text2: '', duration: 2.5, sound: 'pop'};
    case 'fin':
      return {...base, start: Math.max(0, total - 3), text: '', text2: 'Abonne-toi', duration: 3};
  }
};

export const MotionSection: React.FC = () => {
  const st = useProjectState('motion', 'Mon habillage motion');
  const {p} = st;
  const [frame, setFrame] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const player = useRef<PlayerRef>(null);
  const plan = useMemo(() => (p ? computePlan(p.clips, p.settings) : null), [p]);

  useEffect(() => {
    const pl = player.current;
    if (!pl) return;
    const f = (e: {detail: {frame: number}}) => setFrame(e.detail.frame);
    pl.addEventListener('frameupdate', f);
    return () => pl.removeEventListener('frameupdate', f);
  }, [p?.id, plan?.duration]);

  if (st.error && !p) return <div className="empty err">{st.error}</div>;
  if (!p || !plan) return <div className="empty">Chargement…</div>;

  const layers = p.layers ?? [];
  const brand = brandOf(p.brand);
  const t = frame / plan.fps;
  const D = plan.duration;
  const layer = layers.find((l) => l.id === sel);
  const setLayers = (ls: Layer[]) => st.update({layers: ls});
  const edit = (patch: Partial<Layer>) => layer && setLayers(layers.map((l) => (l.id === layer.id ? {...l, ...patch} : l)));
  const seek = (s: number) => player.current?.seekTo(Math.max(0, Math.round(s * plan.fps)));
  const running = st.jobs.filter((j) => j.status === 'en-cours');
  const video = p.clips[0];

  const add = (type: Layer['type']) => {
    const l = preset(type, Math.min(t, Math.max(0, D - 1)), D);
    l.duration = Math.min(l.duration, Math.max(0.5, D - l.start));
    setLayers([...layers, l]);
    setSel(l.id);
  };

  return (
    <>
      <div className="top">
        <div>
          <h1>Motion sur vidéo</h1>
          <p className="sub">Importe ta vidéo finie, puis pose titres, bandeaux, flèches et compteurs animés par-dessus.</p>
        </div>
        <div className="row-flex">
          <ProjectPicker st={st} newName={() => `Habillage du ${new Date().toLocaleDateString('fr-FR')}`} />
          <button className="b pri" disabled={!video || running.some((j) => j.kind === 'rendu')} onClick={() => st.run('rendu', async () => (await st.flush(), void (await st.track(await api.render(p.id)))))}>
            Exporter MP4
          </button>
        </div>
      </div>
      <ProjectName st={st} />
      <Jobs jobs={st.jobs} p={p} />

      <div className="ws">
        <div className="pan rushs">
          <h3>Vidéo</h3>
          {video ? (
            <div className="clip">
              <video className="th" src={`/media/${p.id}/${encodeURIComponent(video.file)}#t=1`} muted preload="metadata" />
              <div style={{flex: 1}}>
                <b title={video.name}>{video.name}</b>
                <small>
                  {fmt(video.duration)} · {video.width}×{video.height}
                </small>
              </div>
              <button className="x" title="Retirer" onClick={() => st.run('retirer', async () => st.setP(await api.removeClip(p.id, video.id)))}>
                ×
              </button>
            </div>
          ) : (
            <Drop label={st.busy === 'import' ? 'Import en cours…' : '+ Importer ta vidéo montée'} accept="video/*,.mp4,.mov,.m4v,.mkv,.avi,.webm,.mts,.3gp" onFiles={(fs) => st.run('import', () => importClips(p.id, fs.slice(0, 1), st.setP))} />
          )}
          <h3 style={{marginTop: 16}}>Ajouter un calque</h3>
          <div className="list">
            {LAYER_TYPES.map((x) => (
              <button key={x.type} className="clip" style={{border: 0, textAlign: 'left', cursor: 'pointer'}} onClick={() => add(x.type)} disabled={!video}>
                <span style={{width: 10, height: 30, borderRadius: 4, background: COLORS[x.type], flex: 'none'}} />
                <span>
                  <b>{x.name}</b>
                  <small>{x.hint}</small>
                </span>
              </button>
            ))}
          </div>
          <p className="note">Le calque se pose à l’endroit où est la tête de lecture.</p>
        </div>

        <div className="stage">
          <div style={{width: '100%', maxWidth: p.settings.format === '9:16' ? 340 : p.settings.format === '1:1' ? 520 : 760}}>
            <Player
              ref={player}
              component={Montage}
              inputProps={{project: p, mediaBase: ''}}
              durationInFrames={Math.max(1, Math.round(D * plan.fps))}
              fps={plan.fps}
              compositionWidth={plan.width}
              compositionHeight={plan.height}
              style={{width: '100%', borderRadius: 10, overflow: 'hidden'}}
              controls
              acknowledgeRemotionLicense
            />
          </div>
          <div className="chips">
            {(['9:16', '16:9', '1:1'] as Format[]).map((f) => (
              <button key={f} className={`chip ${p.settings.format === f ? 'on' : ''}`} onClick={() => st.update({settings: {...p.settings, format: f}})}>
                {f}
              </button>
            ))}
            <button className={`chip ${p.settings.subtitles ? 'on' : ''}`} onClick={() => st.update({settings: {...p.settings, subtitles: !p.settings.subtitles}})} disabled={!video?.words}>
              Sous-titres auto
            </button>
            {video && !video.words ? (
              <button className="chip" disabled={running.some((j) => j.kind === 'transcription')} onClick={() => st.run('transcription', async () => void (await st.track(await api.transcribe(p.id))))}>
                Transcrire pour les sous-titres
              </button>
            ) : null}
          </div>
        </div>

        <div className="pan">
          {layer ? (
            <>
              <h3>
                {LAYER_TYPES.find((x) => x.type === layer.type)?.name}
                <span className="row-flex">
                  <button className="b sm" onClick={() => seek(layer.start + 0.5)}>
                    Voir
                  </button>
                  <button
                    className="b sm"
                    onClick={() => {
                      setLayers(layers.filter((l) => l.id !== layer.id));
                      setSel(null);
                    }}
                  >
                    Supprimer
                  </button>
                </span>
              </h3>
              {layer.type !== 'compteur' ? (
                <div className="opt">
                  <label>{layer.type === 'bandeau' ? 'Nom' : layer.type === 'fin' ? 'Marque (vide = charte)' : 'Texte'}</label>
                  <input type="text" value={layer.text} onChange={(e) => edit({text: e.target.value})} style={{width: 150}} />
                </div>
              ) : (
                <div className="opt">
                  <label>De → à</label>
                  <Num label="Départ" value={layer.from} step={1} onChange={(v) => edit({from: v})} />
                  <Num label="Arrivée" value={layer.to} step={1} onChange={(v) => edit({to: v})} width={90} />
                </div>
              )}
              {layer.type === 'compteur' ? (
                <div className="opt">
                  <label>Après le chiffre</label>
                  <input type="text" value={layer.text} placeholder="%, k, €…" onChange={(e) => edit({text: e.target.value})} style={{width: 150}} />
                </div>
              ) : null}
              {layer.type !== 'callout' ? (
                <div className="opt">
                  <label>{layer.type === 'bandeau' ? 'Fonction' : layer.type === 'fin' ? 'Bouton' : layer.type === 'compteur' ? 'Légende' : 'Sous-texte'}</label>
                  <input type="text" value={layer.text2} onChange={(e) => edit({text2: e.target.value})} style={{width: 150}} />
                </div>
              ) : null}
              <div className="opt">
                <label>Début · durée (s)</label>
                <Num label="Début" value={layer.start} onChange={(v) => edit({start: Math.min(v, D - 0.2)})} />
                <Num label="Durée" value={layer.duration} min={0.3} onChange={(v) => edit({duration: v})} />
              </div>
              <div className="opt">
                <button className="b sm" onClick={() => edit({start: Math.min(t, D - 0.2)})}>
                  Commencer à {fmt(t)}
                </button>
              </div>
              {layer.type !== 'fin' ? (
                <>
                  <div className="opt wrap">
                    <label>Position horizontale</label>
                    <div className="full">
                      <input type="range" min={0} max={1} step={0.01} value={layer.x} onChange={(e) => edit({x: Number(e.target.value)})} aria-label="Position horizontale" />
                    </div>
                  </div>
                  <div className="opt wrap">
                    <label>Position verticale</label>
                    <div className="full">
                      <input type="range" min={0} max={1} step={0.01} value={layer.y} onChange={(e) => edit({y: Number(e.target.value)})} aria-label="Position verticale" />
                    </div>
                  </div>
                </>
              ) : null}
              <div className="opt">
                <label>Son d’entrée</label>
                <select value={layer.sound} onChange={(e) => edit({sound: e.target.value as SoundName})} aria-label="Son">
                  <option value="">Aucun</option>
                  <option value="whoosh">Whoosh</option>
                  <option value="pop">Pop</option>
                  <option value="clic">Clic</option>
                </select>
              </div>
              <button className="b sm ghost" style={{marginTop: 8}} onClick={() => setSel(null)}>
                ← Charte graphique
              </button>
            </>
          ) : (
            <>
              <h3>Charte graphique</h3>
              <BrandEditor brand={brand} onChange={(b) => st.update({brand: b})} />
              <p className="note" style={{marginTop: 10}}>
                Clique sur un calque dans la timeline pour le modifier.
              </p>
            </>
          )}
        </div>

        <div className="pan" style={{gridColumn: '1/-1'}}>
          <h3>
            Calques · {fmt(D)}
            <span className="note">Clique sur un calque pour le modifier, sur une piste vide pour te déplacer</span>
          </h3>
          <div className="ruler">
            {[0, 0.25, 0.5, 0.75, 1].map((k) => (
              <span key={k}>{fmt(k * D)}</span>
            ))}
          </div>
          {(layers.length ? layers : []).map((l) => (
            <div className="trk" key={l.id}>
              <span>{LAYER_TYPES.find((x) => x.type === l.type)?.name}</span>
              <div
                className="lane"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  seek(((e.clientX - r.left) / r.width) * D);
                }}
              >
                <div
                  className="seg"
                  style={{left: `${(l.start / D) * 100}%`, width: `${(Math.min(l.duration, D - l.start) / D) * 100}%`, background: COLORS[l.type], outline: sel === l.id ? '2px solid #fff' : 'none'}}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSel(l.id);
                    seek(l.start + 0.4);
                  }}
                >
                  {l.text || l.text2 || l.type}
                </div>
                <div className="playhead" style={{left: `${(t / D) * 100}%`}} />
              </div>
            </div>
          ))}
          {!layers.length ? <p className="note">Aucun calque pour l’instant. Ajoute-en un depuis la colonne de gauche.</p> : null}
        </div>
        <Exports p={p} />
      </div>
    </>
  );
};
