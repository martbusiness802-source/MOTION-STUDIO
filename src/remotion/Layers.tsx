// Calques animés posés par-dessus une vidéo (section « Motion sur vidéo »).
import React from 'react';
import {AbsoluteFill, Audio, Easing, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Brand, Layer} from '../shared/types';
import {fontOf, heavy} from './fonts';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const Layers: React.FC<{layers: Layer[]; brand: Brand; mediaBase: string}> = ({layers, brand, mediaBase}) => {
  const {fps} = useVideoConfig();
  return (
    <>
      {layers.map((l) => {
        const from = Math.round(l.start * fps);
        const dur = Math.max(1, Math.round(l.duration * fps));
        return (
          <Sequence key={l.id} from={from} durationInFrames={dur} layout="none">
            <LayerView l={l} brand={brand} dur={dur} />
            {l.sound ? <Audio src={`${mediaBase}/sons/${l.sound}.wav`} volume={0.55} /> : null}
          </Sequence>
        );
      })}
    </>
  );
};

/** Entrée en ressort, sortie en fondu sur les 10 dernières images. */
const useLife = (dur: number) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const k = spring({frame: f, fps, config: {damping: 14, stiffness: 160}});
  const out = interpolate(f, [dur - 10, dur], [1, 0], {...clamp, easing: Easing.in(Easing.cubic)});
  return {f, fps, k, out};
};

const LayerView: React.FC<{l: Layer; brand: Brand; dur: number}> = ({l, brand, dur}) => {
  const {width, height} = useVideoConfig();
  const u = Math.min(width, height) / 1080;
  const {f, fps, k, out} = useLife(dur);
  const font = fontOf(brand);
  const w8 = heavy(brand);
  const pos = (anchor = 'center'): React.CSSProperties => ({
    position: 'absolute',
    left: l.x * width,
    top: l.y * height,
    transform: anchor === 'center' ? 'translate(-50%, -50%)' : 'translate(0, -50%)',
  });

  switch (l.type) {
    case 'titre': {
      const words = l.text.split(/\s+/).filter(Boolean);
      return (
        <div style={{...pos(), width: width * 0.88, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 22 * u, opacity: out}}>
          {words.map((w, i) => {
            const kk = spring({frame: f - i * 4, fps, config: {damping: 15, stiffness: 160}});
            const accent = i === words.length - 1;
            return (
              <span key={i} style={{fontFamily: font, fontWeight: w8, fontSize: 112 * u, lineHeight: 1.02, letterSpacing: -2 * u, color: accent ? brand.primary : '#fff', display: 'inline-block', opacity: Math.min(1, kk * 1.6), transform: `translateY(${(1 - kk) * 50 * u}px)`, filter: `blur(${Math.max(0, (1 - kk) * 16)}px)`, textShadow: '0 8px 30px rgba(0,0,0,0.45)'}}>
                {w}
              </span>
            );
          })}
          {l.text2 ? <div style={{flexBasis: '100%', textAlign: 'center', fontFamily: font, fontWeight: 600, fontSize: 40 * u, color: '#fff', opacity: interpolate(f, [12, 24], [0, 1], clamp), marginTop: 10 * u, textShadow: '0 4px 16px rgba(0,0,0,0.5)'}}>{l.text2}</div> : null}
        </div>
      );
    }
    case 'bandeau': {
      const bar = interpolate(f, [0, 14], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
      const txt = spring({frame: f - 8, fps, config: {damping: 16, stiffness: 150}});
      return (
        <div style={{...pos('left'), opacity: out, display: 'flex', alignItems: 'stretch', gap: 18 * u}}>
          <div style={{width: 12 * u, borderRadius: 6 * u, background: brand.primary, transform: `scaleY(${bar})`}} />
          <div style={{background: 'rgba(15,15,18,0.86)', borderRadius: 22 * u, padding: `${18 * u}px ${30 * u}px`, clipPath: `inset(0 ${(1 - bar) * 100}% 0 0 round ${22 * u}px)`}}>
            <div style={{fontFamily: font, fontWeight: w8, fontSize: 52 * u, color: '#fff', lineHeight: 1.1, transform: `translateX(${(1 - txt) * -30 * u}px)`, opacity: txt}}>{l.text}</div>
            {l.text2 ? <div style={{fontFamily: font, fontWeight: 600, fontSize: 32 * u, color: brand.primary, transform: `translateX(${(1 - txt) * -30 * u}px)`, opacity: txt}}>{l.text2}</div> : null}
          </div>
        </div>
      );
    }
    case 'callout': {
      const r = 110 * u;
      const draw = interpolate(f, [0, 18], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
      const circ = 2 * Math.PI * r;
      const lab = spring({frame: f - 14, fps, config: {damping: 13, stiffness: 170}});
      const pulse = 1 + 0.04 * Math.sin(f / 5);
      return (
        <div style={{...pos(), width: r * 2 + 20 * u, height: r * 2 + 20 * u, opacity: out}}>
          <svg width="100%" height="100%" viewBox={`0 0 ${r * 2 + 20 * u} ${r * 2 + 20 * u}`} style={{overflow: 'visible', transform: `scale(${pulse})`}}>
            <circle cx={r + 10 * u} cy={r + 10 * u} r={r} fill="none" stroke={brand.primary} strokeWidth={10 * u} strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - draw)} style={{filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.4))'}} />
            <path d={`M ${r * 2 + 10 * u} ${-40 * u} Q ${r * 2 + 60 * u} ${r * 0.2} ${r * 1.75 + 10 * u} ${r * 0.55}`} fill="none" stroke={brand.primary} strokeWidth={9 * u} strokeLinecap="round" strokeDasharray={400 * u} strokeDashoffset={400 * u * (1 - interpolate(f, [8, 22], [0, 1], clamp))} />
          </svg>
          {l.text ? (
            <div style={{position: 'absolute', left: r * 1.6, top: -110 * u, whiteSpace: 'nowrap', background: brand.primary, color: brand.ink, fontFamily: font, fontWeight: w8, fontSize: 40 * u, padding: `${10 * u}px ${22 * u}px`, borderRadius: 16 * u, transform: `scale(${lab}) rotate(-3deg)`, transformOrigin: 'left bottom', boxShadow: '0 10px 30px rgba(0,0,0,0.35)'}}>
              {l.text}
            </div>
          ) : null}
        </div>
      );
    }
    case 'compteur': {
      const p = interpolate(f, [4, Math.min(dur - 12, 4 + fps * 1.2)], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});
      const v = l.from + (l.to - l.from) * p;
      const dec = Number.isInteger(l.to) && Number.isInteger(l.from) ? 0 : 1;
      const txt = v.toLocaleString('fr-FR', {minimumFractionDigits: dec, maximumFractionDigits: dec});
      return (
        <div style={{...pos(), textAlign: 'center', opacity: out, transform: `translate(-50%, -50%) scale(${0.7 + 0.3 * k})`}}>
          <div style={{fontFamily: font, fontWeight: w8, fontSize: 170 * u, lineHeight: 1, color: brand.primary, letterSpacing: -4 * u, fontVariantNumeric: 'tabular-nums', textShadow: '0 10px 40px rgba(0,0,0,0.45)'}}>
            {txt}
            {l.text}
          </div>
          {l.text2 ? <div style={{fontFamily: font, fontWeight: 600, fontSize: 42 * u, color: '#fff', marginTop: 8 * u, textShadow: '0 4px 16px rgba(0,0,0,0.5)'}}>{l.text2}</div> : null}
        </div>
      );
    }
    case 'texte': {
      return (
        <div style={{...pos(), opacity: out, transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * k}) rotate(${(1 - k) * -6}deg)`}}>
          <div style={{background: '#fff', color: brand.ink, fontFamily: font, fontWeight: w8, fontSize: 50 * u, padding: `${20 * u}px ${32 * u}px`, borderRadius: 34 * u, maxWidth: width * 0.8, textAlign: 'center', boxShadow: '0 20px 50px rgba(0,0,0,0.35)', lineHeight: 1.15}}>
            {l.text}
            {l.text2 ? <div style={{fontWeight: 600, fontSize: 32 * u, color: brand.primary, marginTop: 6 * u}}>{l.text2}</div> : null}
          </div>
        </div>
      );
    }
    case 'fin': {
      const bg = interpolate(f, [0, 12], [0, 1], clamp);
      const cta = spring({frame: f - 14, fps, config: {damping: 12, stiffness: 160}});
      return (
        <AbsoluteFill style={{opacity: out, alignItems: 'center', justifyContent: 'center', background: brand.ink, clipPath: `circle(${bg * 110}% at 50% 50%)`, flexDirection: 'column', gap: 34 * u}}>
          <div style={{fontFamily: font, fontWeight: w8, fontSize: 120 * u, color: '#fff', letterSpacing: -3 * u, transform: `scale(${0.8 + 0.2 * k})`, textAlign: 'center', padding: `0 ${40 * u}px`}}>{l.text || brand.name}</div>
          {l.text2 ? (
            <div style={{background: brand.primary, color: brand.ink, fontFamily: font, fontWeight: w8, fontSize: 46 * u, padding: `${20 * u}px ${44 * u}px`, borderRadius: 999, transform: `scale(${cta})`, boxShadow: '0 16px 40px rgba(0,0,0,0.35)'}}>{l.text2}</div>
          ) : null}
        </AbsoluteFill>
      );
    }
    default:
      return null;
  }
};
