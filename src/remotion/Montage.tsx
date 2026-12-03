import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, getRemotionEnvironment, OffthreadVideo, Sequence, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {brandOf} from './fonts';
import {Layers} from './Layers';
import {computePlan, Group, Plan, zoomAt} from '../shared/plan';
import {MontageSettings, Project} from '../shared/types';

export type MontageProps = {
  project: Project;
  /** Préfixe des URL des fichiers (vide dans l'aperçu, http://localhost:3210 au rendu). */
  mediaBase: string;
};

const FONT = 'Poppins, sans-serif';
const INK = '#141414';

export const useMontagePlan = (project: Project) =>
  useMemo(() => computePlan(project.clips, project.settings), [project]);

export const Montage: React.FC<MontageProps> = ({project, mediaBase}) => {
  const plan = useMontagePlan(project);
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const st = project.settings;
  const scale = zoomAt(plan.zooms, t, fps);
  const media = (file: string) => `${mediaBase}/media/${project.id}/${encodeURIComponent(file)}`;

  if (!project.clips.length) {
    return (
      <AbsoluteFill style={{background: '#0d0e11', color: '#9aa1ad', fontFamily: FONT, fontSize: 48, alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 80}}>
        {project.kind === 'motion' ? 'Importe ta vidéo montée pour commencer' : 'Importe un rush pour commencer'}
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{background: '#000'}}>
      <AbsoluteFill style={{transform: `scale(${scale})`, transformOrigin: '50% 42%'}}>
        {plan.segments.map((s, i) => {
          const from = Math.round(s.outStart * fps);
          const to = Math.round((s.outStart + s.to - s.from) * fps);
          if (to <= from) return null;
          const clip = project.clips[s.clip];
          return (
            <Sequence key={i} from={from} durationInFrames={to - from} premountFor={Math.round(fps)}>
              <OffthreadVideo
                src={media(clip.proxy && !getRemotionEnvironment().isRendering ? clip.proxy : clip.file)}
                trimBefore={Math.round(s.from * fps)}
                style={{width: '100%', height: '100%', objectFit: 'cover'}}
                pauseWhenBuffering
              />
            </Sequence>
          );
        })}
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0) 20%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.35) 100%)'}} />
      {st.subtitles ? <Subtitles plan={plan} t={t} frame={frame} st={st} /> : null}
      {project.layers?.length ? <Layers layers={project.layers} brand={brandOf(project.brand)} mediaBase={mediaBase} /> : null}
      {plan.sfx.map((h, i) => (
        <Sequence key={`sfx${i}`} from={Math.round(h.at * fps)} durationInFrames={Math.round(fps * 1.2)}>
          <Audio src={`${mediaBase}/sons/${h.kind}.wav`} volume={st.sfxVolume * (h.kind === 'pop' ? 0.7 : 1)} />
        </Sequence>
      ))}
      {st.music ? <Audio src={media(st.music.file)} volume={st.music.volume} loop /> : null}
    </AbsoluteFill>
  );
};

const Subtitles: React.FC<{plan: Plan; t: number; frame: number; st: MontageSettings}> = ({plan, t, frame, st}) => {
  const {fps, width, height} = useVideoConfig();
  const g = plan.groups.find((x) => t >= x.s && t < x.e);
  if (!g) return null;
  return <SubGroup g={g} t={t} frame={frame} fps={fps} width={width} height={height} st={st} />;
};

const SubGroup: React.FC<{g: Group; t: number; frame: number; fps: number; width: number; height: number; st: MontageSettings}> = ({g, t, frame, fps, width, height, st}) => {
  const unit = Math.min(width, height) / 1080;
  const size = (height > width ? 78 : 62) * unit;
  const k = spring({frame: frame - Math.round(g.s * fps), fps, config: {damping: 13, stiffness: 190}});
  const top = height * st.subPosition;

  if (st.subStyle === 'minimal') {
    return (
      <div style={{position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center', transform: 'translateY(-50%)', opacity: Math.min(1, k * 2)}}>
        <div style={{fontFamily: FONT, fontWeight: 600, fontSize: size * 0.72, color: '#fff', background: 'rgba(0,0,0,0.62)', padding: `${8 * unit}px ${26 * unit}px`, borderRadius: 18 * unit, maxWidth: width * 0.86, textAlign: 'center'}}>
          {g.words.map((w) => w.t).join(' ')}
        </div>
      </div>
    );
  }

  return (
    <div style={{position: 'absolute', left: 0, right: 0, top, display: 'flex', justifyContent: 'center', transform: `translateY(-50%) scale(${0.85 + 0.15 * k})`, opacity: Math.min(1, k * 2)}}>
      <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', maxWidth: width * 0.9, columnGap: 16 * unit, rowGap: 6 * unit}}>
        {g.words.map((w, i) => {
          const on = t >= w.s;
          const next = g.words[i + 1];
          const active = on && (!next || t < next.s);
          const kk = spring({frame: frame - Math.round(w.s * fps), fps, config: {damping: 12, stiffness: 220}});
          if (st.subStyle === 'karaoke') {
            return (
              <span key={w.id} style={{fontFamily: FONT, fontWeight: 800, fontSize: size, letterSpacing: -1.5 * unit, lineHeight: 1.12, color: on ? (w.key ? st.accent : '#fff') : 'rgba(255,255,255,0.45)', textShadow: '0 4px 0 rgba(0,0,0,0.5), 0 8px 26px rgba(0,0,0,0.5)', transform: `scale(${on ? 1 + 0.08 * (1 - kk) : 1})`, display: 'inline-block'}}>
                {w.t}
              </span>
            );
          }
          return (
            <span
              key={w.id}
              style={{
                fontFamily: FONT, fontWeight: 800, fontSize: size, letterSpacing: -1.5 * unit, lineHeight: 1.12, display: 'inline-block', padding: `0 ${14 * unit}px`, borderRadius: 18 * unit,
                background: active ? (w.key ? st.accent : '#fff') : 'transparent',
                boxShadow: active ? '0 8px 22px rgba(0,0,0,0.25)' : 'none',
                color: active ? INK : w.key && on ? st.accent : '#fff',
                opacity: on ? 1 : 0.5,
                transform: `scale(${on ? 1 + 0.1 * (1 - kk) + (active ? 0.04 : 0) : 1}) rotate(${active ? -1.5 : 0}deg)`,
                textShadow: active ? 'none' : '0 4px 0 rgba(0,0,0,0.5), 0 8px 26px rgba(0,0,0,0.5)',
              }}
            >
              {w.t}
            </span>
          );
        })}
      </div>
    </div>
  );
};
