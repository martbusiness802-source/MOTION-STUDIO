// Vidéo complète en motion design, scène par scène, calée sur la voix off.
import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {sceneWords} from '../shared/scenes';
import {Brand, Project, Scene, Word} from '../shared/types';
import {brandOf, fontOf, heavy} from './fonts';

export type CreationProps = {project: Project; mediaBase: string};

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

const colors = (s: Scene, b: Brand) =>
  s.bg === 'couleur' ? {bg: b.primary, fg: b.ink, acc: '#fff'} : s.bg === 'clair' ? {bg: b.light, fg: b.ink, acc: b.primary} : {bg: b.ink, fg: '#fff', acc: b.primary};

export const Creation: React.FC<CreationProps> = ({project, mediaBase}) => {
  const {fps} = useVideoConfig();
  const doc = project.creation;
  const brand = brandOf(project.brand);
  const st = project.settings;
  const media = (f: string) => `${mediaBase}/media/${project.id}/${encodeURIComponent(f)}`;
  if (!doc?.scenes.length) {
    return (
      <AbsoluteFill style={{background: brand.ink, color: '#9aa1ad', fontFamily: fontOf(brand), fontSize: 46, alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 80}}>
        Écris ton script puis clique sur « Créer les scènes »
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{background: brand.ink}}>
      {doc.scenes.map((s, i) => {
        const from = Math.round(s.start * fps);
        const dur = Math.max(1, Math.round((s.end - s.start) * fps) + (i + 1 < doc.scenes.length ? 10 : 0));
        return (
          <Sequence key={s.id} from={from} durationInFrames={dur} premountFor={fps}>
            <SceneView s={s} brand={brand} words={doc.voice?.words} img={s.image ? media(s.image) : undefined} doc={doc} first={i === 0} />
          </Sequence>
        );
      })}
      {doc.voice ? <Audio src={media(doc.voice.file)} /> : null}
      {st.music ? <Audio src={media(st.music.file)} volume={st.music.volume} loop /> : null}
      {st.sfx
        ? doc.scenes.map((s, i) => (
            <React.Fragment key={`sfx${s.id}`}>
              {i > 0 ? (
                <Sequence from={Math.max(0, Math.round((s.start - 0.12) * fps))} durationInFrames={fps}>
                  <Audio src={`${mediaBase}/sons/whoosh.wav`} volume={st.sfxVolume * 0.8} />
                </Sequence>
              ) : null}
              {s.type === 'chiffre' || s.type === 'fin' ? (
                <Sequence from={Math.round((s.start + 0.25) * fps)} durationInFrames={fps}>
                  <Audio src={`${mediaBase}/sons/pop.wav`} volume={st.sfxVolume * 0.7} />
                </Sequence>
              ) : null}
            </React.Fragment>
          ))
        : null}
    </AbsoluteFill>
  );
};

const SceneView: React.FC<{s: Scene; brand: Brand; words?: Word[]; img?: string; doc: NonNullable<Project['creation']>; first: boolean}> = ({s, brand, words, img, doc, first}) => {
  const f = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const u = Math.min(width, height) / 1080;
  const tall = height > width;
  const c = colors(s, brand);
  const font = fontOf(brand);
  const w8 = heavy(brand);
  // Transition d'entrée : cercle qui s'ouvre (sauf la première scène).
  const open = first ? 1 : interpolate(f, [0, 12], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
  const k = spring({frame: f - 4, fps, config: {damping: 15, stiffness: 150}});
  const ws = sceneWords(s);
  const big = (s.type === 'accroche' ? 128 : 96) * u * (tall ? 1 : 0.9);

  const kinetic = (size: number, align: 'center' | 'left' = 'center', keyLast = true) => (
    <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: align === 'center' ? 'center' : 'flex-start', columnGap: size * 0.26, rowGap: size * 0.05, maxWidth: width * 0.86}}>
      {ws.map((w, i) => {
        const kk = spring({frame: f - Math.round(w.at * fps), fps, config: {damping: 15, stiffness: 170}});
        const accent = keyLast && i === ws.length - 1;
        return (
          <span key={i} style={{fontFamily: font, fontWeight: w8, fontSize: size, lineHeight: 1.05, letterSpacing: -size * 0.025, color: accent ? c.acc : c.fg, display: 'inline-block', opacity: Math.min(1, kk * 1.6), transform: `translateY(${(1 - kk) * size * 0.45}px)`, filter: `blur(${Math.max(0, (1 - kk) * 14)}px)`}}>
            {w.t}
          </span>
        );
      })}
    </div>
  );

  let body: React.ReactNode = null;
  if (s.type === 'accroche' || s.type === 'texte') body = kinetic(big);
  else if (s.type === 'liste') {
    const items = s.items.length ? s.items : [s.line];
    const span = Math.max(0.5, (s.end - s.start) * 0.7);
    body = (
      <div style={{display: 'flex', flexDirection: 'column', gap: 26 * u, width: width * 0.82}}>
        {s.title ? <div style={{fontFamily: font, fontWeight: w8, fontSize: 70 * u, color: c.fg, marginBottom: 10 * u, opacity: k}}>{s.title}</div> : null}
        {items.map((it, i) => {
          const kk = spring({frame: f - Math.round(((i + 0.3) / items.length) * span * fps), fps, config: {damping: 14, stiffness: 170}});
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 24 * u, background: c.fg === '#fff' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)', borderRadius: 28 * u, padding: `${22 * u}px ${28 * u}px`, transform: `translateX(${(1 - kk) * -80 * u}px)`, opacity: Math.min(1, kk * 1.5)}}>
              <div style={{width: 64 * u, height: 64 * u, borderRadius: 20 * u, background: brand.primary, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                <svg width="60%" height="60%" viewBox="0 0 24 24" fill="none" stroke={brand.ink} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12.5l4.5 4.5L19 7.5" strokeDasharray={30} strokeDashoffset={30 * (1 - kk)} />
                </svg>
              </div>
              <span style={{fontFamily: font, fontWeight: w8, fontSize: 54 * u, color: c.fg, lineHeight: 1.1}}>{it}</span>
            </div>
          );
        })}
      </div>
    );
  } else if (s.type === 'chiffre') {
    const p = interpolate(f, [6, 6 + fps * 1.1], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
    const v = s.number * p;
    const dec = Number.isInteger(s.number) ? 0 : 1;
    body = (
      <div style={{textAlign: 'center', transform: `scale(${0.75 + 0.25 * k})`}}>
        <div style={{fontFamily: font, fontWeight: w8, fontSize: 230 * u, lineHeight: 1, color: c.acc === '#fff' ? c.fg : c.acc, letterSpacing: -6 * u, fontVariantNumeric: 'tabular-nums'}}>
          {/plus de|\+/i.test(s.line) ? '+' : ''}
          {v.toLocaleString('fr-FR', {minimumFractionDigits: dec, maximumFractionDigits: dec})}
          {s.suffix}
        </div>
        <div style={{fontFamily: font, fontWeight: 600, fontSize: 52 * u, color: c.fg, marginTop: 20 * u, maxWidth: width * 0.8, opacity: interpolate(f, [14, 26], [0, 1], clamp)}}>{s.title || s.line.replace(/\s*\+?\d[\d\s.,]*(%|k|K|M|€|\$)?/, ' ').replace(/\s+/g, ' ').trim()}</div>
      </div>
    );
  } else if (s.type === 'image') {
    body = (
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 40 * u}}>
        {kinetic(64 * u, 'center', false)}
        <div style={{width: width * (tall ? 0.78 : 0.5), aspectRatio: '4/3', borderRadius: 36 * u, overflow: 'hidden', background: c.fg === '#fff' ? '#22252c' : '#e6e1da', boxShadow: '0 40px 90px rgba(0,0,0,0.35)', transform: `translateY(${(1 - k) * 120 * u}px) rotate(${(1 - k) * 4}deg)`, opacity: Math.min(1, k * 1.4), display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          {img ? <Img src={img} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : <span style={{fontFamily: font, fontSize: 34 * u, color: '#9aa1ad'}}>Ajoute une image</span>}
        </div>
      </div>
    );
  } else if (s.type === 'fin') {
    const cta = spring({frame: f - 14, fps, config: {damping: 12, stiffness: 160}});
    body = (
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 44 * u, textAlign: 'center'}}>
        {kinetic(84 * u)}
        {doc.cta ? <div style={{background: brand.primary, color: brand.ink, fontFamily: font, fontWeight: w8, fontSize: 52 * u, padding: `${24 * u}px ${54 * u}px`, borderRadius: 999, transform: `scale(${cta})`, boxShadow: '0 20px 50px rgba(0,0,0,0.3)'}}>{doc.cta}</div> : null}
        {doc.contact ? <div style={{fontFamily: font, fontWeight: 600, fontSize: 40 * u, color: c.fg, opacity: interpolate(f, [22, 34], [0, 0.85], clamp)}}>{doc.contact}</div> : null}
      </div>
    );
  }

  return (
    <AbsoluteFill style={{clipPath: `circle(${open * 120}% at 50% 50%)`, background: c.bg}}>
      <AbsoluteFill style={{backgroundImage: `radial-gradient(${c.fg === '#fff' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'} 2px, transparent 2px)`, backgroundSize: `${36 * u}px ${36 * u}px`, backgroundPosition: `0 ${-f * 0.5}px`}} />
      <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 85%, ${brand.primary}33 0%, transparent 60%)`}} />
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: 60 * u}}>{body}</AbsoluteFill>
      <div style={{position: 'absolute', left: 50 * u, top: 50 * u, fontFamily: font, fontWeight: w8, fontSize: 34 * u, color: c.fg, opacity: 0.7, display: 'flex', alignItems: 'center', gap: 12 * u}}>
        <div style={{width: 22 * u, height: 22 * u, borderRadius: 7 * u, background: s.bg === 'couleur' ? brand.ink : brand.primary}} />
        {brand.name}
      </div>
    </AbsoluteFill>
  );
};
