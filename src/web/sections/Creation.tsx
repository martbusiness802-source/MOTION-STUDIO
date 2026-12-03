// Section « Vidéo complète » : script → voix off → storyboard validé → rendu 9:16 et 16:9.
import React, {useMemo, useRef, useState} from 'react';
import {Player, PlayerRef, Thumbnail} from '@remotion/player';
import {Creation} from '../../remotion/Creation';
import {brandOf} from '../../remotion/fonts';
import {buildScenes, creationDuration, splitScript} from '../../shared/scenes';
import {CreationDoc, Format, FORMAT_SIZE, Scene, SCENE_TYPES} from '../../shared/types';
import {api, fmt} from '../api';
import {BrandEditor, Drop, Exports, Jobs, Num, ProjectName, ProjectPicker, useProjectState} from '../common';

const STEPS = ['Script', 'Voix off', 'Storyboard', 'Rendu'] as const;

export const CreationSection: React.FC = () => {
  const st = useProjectState('creation', 'Ma vidéo motion');
  const {p} = st;
  const [step, setStep] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [formats, setFormats] = useState<Format[]>(['9:16', '16:9']);
  const player = useRef<PlayerRef>(null);
  const doc = p?.creation;
  const duration = useMemo(() => (doc ? creationDuration(doc) : 1), [doc]);

  if (st.error && !p) return <div className="empty err">{st.error}</div>;
  if (!p || !doc) return <div className="empty">Chargement…</div>;

  const brand = brandOf(p.brand);
  const fps = p.settings.fps;
  const size = FORMAT_SIZE[p.settings.format];
  const setDoc = (patch: Partial<CreationDoc>) => st.update({creation: {...doc, ...patch, approved: patch.approved ?? false}});
  const setScene = (id: string, patch: Partial<Scene>) => setDoc({scenes: doc.scenes.map((s) => (s.id === id ? {...s, ...patch} : s))});
  const scene = doc.scenes.find((s) => s.id === sel);
  const running = st.jobs.filter((j) => j.status === 'en-cours');
  const lines = splitScript(doc.script);
  const done = [lines.length > 0 && doc.scenes.length > 0, Boolean(doc.voice?.words), doc.approved, p.exports.length > 0];
  const durationInFrames = Math.max(1, Math.round(duration * fps));

  const preview = (
    <div style={{width: '100%', maxWidth: p.settings.format === '9:16' ? 320 : p.settings.format === '1:1' ? 480 : 700}}>
      <Player ref={player} component={Creation} inputProps={{project: p, mediaBase: ''}} durationInFrames={durationInFrames} fps={fps} compositionWidth={size.width} compositionHeight={size.height} style={{width: '100%', borderRadius: 10, overflow: 'hidden'}} controls acknowledgeRemotionLicense />
    </div>
  );

  return (
    <>
      <div className="top">
        <div>
          <h1>Vidéo complète</h1>
          <p className="sub">Ta méthode : script, voix off, storyboard à valider, puis rendu 9:16 et 16:9.</p>
        </div>
        <div className="row-flex">
          <ProjectPicker st={st} newName={() => `Vidéo du ${new Date().toLocaleDateString('fr-FR')}`} />
        </div>
      </div>
      <ProjectName st={st} />
      <Jobs jobs={st.jobs} p={p} />

      <div className="steps">
        {STEPS.map((s, i) => (
          <button key={s} className={`st ${step === i ? 'cur' : ''} ${done[i] ? 'done' : ''}`} onClick={() => setStep(i)}>
            <b>
              {i + 1}. {s}
            </b>
            <small>
              {i === 0
                ? `${lines.length} phrase(s) · ${doc.scenes.length} scène(s)`
                : i === 1
                  ? doc.voice
                    ? doc.voice.words
                      ? `${doc.voice.name} · calée`
                      : `${doc.voice.name} · à transcrire`
                    : 'Facultatif pour un premier aperçu'
                  : i === 2
                    ? doc.approved
                      ? 'Validé'
                      : 'À valider'
                    : `${p.exports.length} export(s)`}
            </small>
          </button>
        ))}
      </div>

      {step === 0 ? (
        <div className="two">
          <div className="pan">
            <h3>Script de la voix off</h3>
            <textarea value={doc.script} onChange={(e) => setDoc({script: e.target.value})} rows={12} style={{width: '100%', background: 'var(--p2)', border: '1px solid var(--line)', borderRadius: 8, padding: 12, font: 'inherit', fontSize: 15, lineHeight: 1.6, color: 'var(--ink)', resize: 'vertical'}} aria-label="Script" />
            <p className="note">Une phrase = une scène. Les chiffres deviennent des compteurs, les phrases avec des virgules deviennent des listes, la dernière phrase devient l’écran de fin.</p>
            <div className="row-flex" style={{marginTop: 10}}>
              <button
                className="b pri"
                disabled={!lines.length}
                onClick={() => {
                  setDoc({scenes: buildScenes(doc)});
                  setStep(2);
                }}
              >
                {doc.scenes.length ? 'Mettre à jour les scènes' : 'Créer les scènes'}
              </button>
              <span className="note">Les scènes déjà modifiées gardent leurs réglages si leur phrase n’a pas changé.</span>
            </div>
          </div>
          <div className="pan">
            <h3>Fin de vidéo et charte</h3>
            <div className="opt">
              <label>Bouton de fin</label>
              <input type="text" value={doc.cta} onChange={(e) => setDoc({cta: e.target.value})} style={{width: 170}} />
            </div>
            <div className="opt">
              <label>Contact / site</label>
              <input type="text" value={doc.contact} onChange={(e) => setDoc({contact: e.target.value})} style={{width: 170}} />
            </div>
            <BrandEditor brand={brand} onChange={(b) => st.update({brand: b})} />
          </div>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="two">
          <div className="pan">
            <h3>Voix off</h3>
            {doc.voice ? (
              <div className="list">
                <div className="clip">
                  <div style={{flex: 1}}>
                    <b>{doc.voice.name}</b>
                    <small>
                      {fmt(doc.voice.duration)} {doc.voice.words ? <span className="badge ok">calée au mot près</span> : <span className="badge">pas encore transcrite</span>}
                    </small>
                  </div>
                </div>
                <audio controls src={`/media/${p.id}/${encodeURIComponent(doc.voice.file)}`} style={{width: '100%'}} />
                <button className="b pri" disabled={running.some((j) => j.kind === 'transcription')} onClick={() => st.run('transcription', async () => (await st.flush(), void (await st.track(await api.transcribe(p.id, true)))))}>
                  {doc.voice.words ? 'Recaler sur la voix' : 'Transcrire et caler les scènes'}
                </button>
                <Drop label="Remplacer la voix off" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4" onFiles={(fs) => st.run('voix', async () => (await st.flush(), st.setP(await api.voice(p.id, fs[0]))))} />
              </div>
            ) : (
              <Drop label={st.busy === 'voix' ? 'Import…' : '+ Importer ta voix off (MP3 ElevenLabs, WAV…)'} accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4" onFiles={(fs) => st.run('voix', async () => (await st.flush(), st.setP(await api.voice(p.id, fs[0]))))} />
            )}
            <p className="note" style={{marginTop: 10}}>
              Sans voix off, les scènes sont minutées à environ 0,4 s par mot pour un premier aperçu. Avec la voix, chaque mot apparaît pile quand il est dit.
            </p>
          </div>
          <div className="pan">
            <h3>Musique et sons</h3>
            <div className="opt">
              <label>
                Musique
                <small>{p.settings.music ? p.settings.music.name : 'Aucune'}</small>
              </label>
              {p.settings.music ? (
                <>
                  <input type="range" min={0} max={0.6} step={0.02} value={p.settings.music.volume} onChange={(e) => st.update({settings: {...p.settings, music: {...p.settings.music!, volume: Number(e.target.value)}}})} aria-label="Volume musique" />
                  <button className="b sm ghost" onClick={() => st.update({settings: {...p.settings, music: undefined}})}>
                    ×
                  </button>
                </>
              ) : (
                <Drop small label="Ajouter" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4" onFiles={(fs) => st.run('musique', async () => (await st.flush(), st.setP(await api.music(p.id, fs[0]))))} />
              )}
            </div>
            <div className="opt">
              <label>
                Whoosh entre les scènes, pop sur les chiffres
                <small>Volume</small>
              </label>
              <input type="checkbox" className="tg" checked={p.settings.sfx} onChange={(e) => st.update({settings: {...p.settings, sfx: e.target.checked}})} aria-label="Sons" />
            </div>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="ws" style={{gridTemplateColumns: 'minmax(0,1fr) 300px'}}>
          <div className="pan">
            <h3>
              Storyboard · {doc.scenes.length} scènes · {fmt(duration)}
              <span className="row-flex">
                <span className="chips">
                  {(['9:16', '16:9', '1:1'] as Format[]).map((f) => (
                    <button key={f} className={`chip ${p.settings.format === f ? 'on' : ''}`} onClick={() => st.update({settings: {...p.settings, format: f}})}>
                      {f}
                    </button>
                  ))}
                </span>
                <button className={`b ${doc.approved ? '' : 'pri'}`} disabled={!doc.scenes.length} onClick={() => setDoc({approved: !doc.approved})}>
                  {doc.approved ? 'Storyboard validé ✓' : 'Valider le storyboard'}
                </button>
              </span>
            </h3>
            {!doc.scenes.length ? (
              <p className="note">Écris ton script à l’étape 1 puis clique sur « Créer les scènes ».</p>
            ) : (
              <div className="board" style={{gridTemplateColumns: `repeat(auto-fill, minmax(${p.settings.format === '9:16' ? 150 : 230}px, 1fr))`}}>
                {doc.scenes.map((s, i) => (
                  <button key={s.id} className={`frame-card ${sel === s.id ? 'on' : ''}`} onClick={() => setSel(s.id)}>
                    <Thumbnail component={Creation} inputProps={{project: p, mediaBase: ''}} compositionWidth={size.width} compositionHeight={size.height} durationInFrames={durationInFrames} fps={fps} frameToDisplay={Math.min(durationInFrames - 1, Math.round((s.start + Math.min(1.6, (s.end - s.start) * 0.8)) * fps))} style={{width: '100%', borderRadius: 8, overflow: 'hidden', display: 'block'}} />
                    <span className="tc">
                      {i + 1} · {fmt(s.start)} → {fmt(s.end)} · {SCENE_TYPES.find((x) => x.type === s.type)?.name}
                    </span>
                    <span className="line">« {s.line} »</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="pan">
            {scene ? (
              <>
                <h3>
                  Scène {doc.scenes.indexOf(scene) + 1}
                  <button className="b sm" onClick={() => player.current?.seekTo(Math.round(scene.start * fps))}>
                    Voir
                  </button>
                </h3>
                <p className="note">« {scene.line} »</p>
                <div className="opt">
                  <label>Type</label>
                  <select value={scene.type} onChange={(e) => setScene(scene.id, {type: e.target.value as Scene['type']})} aria-label="Type de scène">
                    {SCENE_TYPES.map((x) => (
                      <option key={x.type} value={x.type}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="opt">
                  <label>Fond</label>
                  <div className="chips">
                    {(['couleur', 'sombre', 'clair'] as const).map((b) => (
                      <button key={b} className={`chip ${scene.bg === b ? 'on' : ''}`} onClick={() => setScene(scene.id, {bg: b})}>
                        {b}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="opt wrap">
                  <label>
                    Texte affiché
                    <small>Vide = la phrase dite, mot par mot</small>
                  </label>
                  <div className="full">
                    <input type="text" value={scene.title} onChange={(e) => setScene(scene.id, {title: e.target.value})} style={{width: '100%'}} />
                  </div>
                </div>
                {scene.type === 'liste' ? (
                  <div className="opt wrap">
                    <label>Éléments (un par ligne)</label>
                    <div className="full">
                      <textarea rows={4} value={scene.items.join('\n')} onChange={(e) => setScene(scene.id, {items: e.target.value.split('\n')})} style={{width: '100%', background: 'var(--p2)', border: '1px solid var(--line)', borderRadius: 7, color: 'var(--ink)', font: 'inherit', padding: 6}} />
                    </div>
                  </div>
                ) : null}
                {scene.type === 'chiffre' ? (
                  <div className="opt">
                    <label>Chiffre · après</label>
                    <Num label="Chiffre" value={scene.number} step={1} onChange={(v) => setScene(scene.id, {number: v})} width={100} />
                    <input type="text" value={scene.suffix} onChange={(e) => setScene(scene.id, {suffix: e.target.value})} style={{width: 60}} aria-label="Après le chiffre" />
                  </div>
                ) : null}
                {scene.type === 'image' ? (
                  <div className="opt">
                    <label>{scene.image ? 'Image ajoutée' : 'Image ou capture'}</label>
                    <Drop
                      small
                      label={scene.image ? 'Remplacer' : 'Ajouter'}
                      accept="image/*"
                      onFiles={(fs) =>
                        st.run('image', async () => {
                          const r = await api.image(p.id, fs[0]);
                          setScene(scene.id, {image: r.file});
                        })
                      }
                    />
                  </div>
                ) : null}
                <button className="b sm ghost" style={{marginTop: 8}} onClick={() => setSel(null)}>
                  ← Aperçu
                </button>
              </>
            ) : (
              <>
                <h3>Aperçu</h3>
                <div className="stage" style={{padding: 8}}>
                  {preview}
                </div>
                <p className="note">Clique sur une scène du storyboard pour la modifier. Toute modification demande de revalider le storyboard.</p>
              </>
            )}
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="two">
          <div className="stage">{preview}</div>
          <div className="pan">
            <h3>Rendu final</h3>
            {!doc.approved ? <div className="warn">Valide d’abord le storyboard (étape 3) : le rendu final est bloqué tant qu’il n’est pas validé.</div> : null}
            <div className="opt">
              <label>Formats</label>
              <div className="chips">
                {(['9:16', '16:9', '1:1'] as Format[]).map((f) => (
                  <button key={f} className={`chip ${formats.includes(f) ? 'on' : ''}`} onClick={() => setFormats(formats.includes(f) ? formats.filter((x) => x !== f) : [...formats, f])}>
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div className="opt">
              <label>Images par seconde</label>
              <div className="chips">
                {([30, 60] as const).map((f) => (
                  <button key={f} className={`chip ${fps === f ? 'on' : ''}`} onClick={() => st.update({settings: {...p.settings, fps: f}})}>
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <button className="b pri" style={{marginTop: 10}} disabled={!doc.approved || !formats.length || running.some((j) => j.kind === 'rendu')} onClick={() => st.run('rendu', async () => (await st.flush(), void (await st.track(await api.render(p.id, formats)))))}>
              Rendre {formats.join(' + ')}
            </button>
          </div>
          <Exports p={p} />
        </div>
      ) : null}
    </>
  );
};
