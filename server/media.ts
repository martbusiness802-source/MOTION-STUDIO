import {spawn, ChildProcess} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';
import {RenderInternals} from '@remotion/renderer';

/**
 * Moteur ffmpeg. On essaie, dans l'ordre : MOTION_FFMPEG, ffmpeg-static,
 * le ffmpeg livré avec Remotion, puis un ffmpeg installé sur l'ordinateur.
 * Le premier qui répond à « -version » est gardé.
 */
type Engine = {name: string; start: (args: string[]) => ChildProcess};

const fromPath = (name: string, bin: string): Engine => ({name, start: (args) => spawn(bin, args, {windowsHide: true})});

const candidates = (): Engine[] => {
  const list: Engine[] = [];
  if (process.env.MOTION_FFMPEG) list.push(fromPath('MOTION_FFMPEG', process.env.MOTION_FFMPEG));
  const st = ffmpegPath as unknown as string | null;
  if (st && fs.existsSync(st)) list.push(fromPath('ffmpeg-static', st));
  try {
    const bin = RenderInternals.getExecutablePath({type: 'ffmpeg', indent: false, logLevel: 'error', binariesDirectory: null});
    const cwd = path.dirname(bin);
    const env = process.platform === 'darwin' ? {...process.env, DYLD_LIBRARY_PATH: cwd} : process.platform === 'linux' ? {...process.env, LD_LIBRARY_PATH: cwd} : process.env;
    if (fs.existsSync(bin)) list.push({name: 'remotion', start: (args) => spawn(bin, args, {cwd, env, windowsHide: true})});
  } catch {
    // Remotion n'a pas de ffmpeg pour cette machine.
  }
  list.push(fromPath('système', 'ffmpeg'));
  return list;
};

const exec = (e: Engine, args: string[]) =>
  new Promise<{code: number; out: string}>((resolve) => {
    let p: ChildProcess;
    try {
      p = e.start(args);
    } catch (err) {
      return resolve({code: -1, out: String((err as Error).message)});
    }
    let out = '';
    p.stdout?.on('data', (d) => (out += d.toString()));
    p.stderr?.on('data', (d) => (out += d.toString()));
    p.on('error', (err) => resolve({code: -1, out: out + String(err.message)}));
    p.on('close', (code) => resolve({code: code ?? -1, out}));
  });

let chosen: Promise<Engine> | null = null;
const engine = () =>
  (chosen ??= (async () => {
    const tried: string[] = [];
    for (const e of candidates()) {
      const r = await exec(e, ['-hide_banner', '-version']);
      if (r.code === 0 && /ffmpeg version/i.test(r.out)) {
        console.log(`[media] ffmpeg utilisé : ${e.name}`);
        return e;
      }
      tried.push(`${e.name} (${r.out.trim().slice(0, 120) || 'code ' + r.code})`);
    }
    chosen = null;
    throw new Error(`Le moteur vidéo (ffmpeg) est introuvable. Essais : ${tried.join(' ; ')}`);
  })());

export const runFfmpeg = async (args: string[]) => {
  const r = await exec(await engine(), args);
  if (r.code !== 0) throw new Error(`ffmpeg a échoué (${r.code}) : ${r.out.slice(-600)}`);
  return r.out;
};

export type Probe = {codec: string; vStream: string; duration: number; width: number; height: number; fps: number; hasAudio: boolean; hasVideo: boolean};

/** Lit durée, taille, images/s et présence de son avec ffmpeg -i. */
export const probe = async (file: string): Promise<Probe> => {
  const {out} = await exec(await engine(), ['-hide_banner', '-i', file]);
  if (!/Input #0/.test(out)) {
    const why = out.trim().split(/\r?\n/).filter(Boolean).pop() ?? '';
    throw new Error(`Impossible de lire ce fichier${why ? ` (${why})` : ''}.`);
  }
  const lines = out.split(/\r?\n/);
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(out);
  const duration = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : 0;
  const vLine = lines.find((l) => /Stream #.*Video:/.test(l) && !/attached pic/.test(l)) ?? '';
  const size = /, (\d{2,5})x(\d{2,5})/.exec(vLine);
  const fpsM = /([\d.]+) fps/.exec(vLine) ?? /([\d.]+) tbr/.exec(vLine);
  // Rotation (téléphones) : on inverse la taille pour l'affichage.
  const rotated = /rotation of -?90|rotate\s*:\s*-?90|displaymatrix: rotation of -?90/.test(out);
  let width = size ? Number(size[1]) : 0;
  let height = size ? Number(size[2]) : 0;
  if (rotated) [width, height] = [height, width];
  const codec = /Video: (\w+)/.exec(vLine)?.[1] ?? '';
  return {
    codec,
    vStream: /Stream #(\d+:\d+)/.exec(vLine)?.[1] ?? '0:v:0',
    duration,
    width,
    height,
    fps: fpsM ? Number(fpsM[1]) : 30,
    hasAudio: /Stream #.*Audio:/.test(out),
    hasVideo: Boolean(vLine),
  };
};

/** Extrait la voix en WAV 16 kHz mono, le format attendu par whisper. */
export const extractWav = (input: string, output: string) =>
  runFfmpeg(['-y', '-i', input, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', output]);

/** Codecs que Chrome/Edge lisent partout : les autres reçoivent une copie d'aperçu. */
export const needsProxy = (codec: string) => Boolean(codec) && !['h264', 'vp8', 'vp9', 'av1'].includes(codec);

/** Copie d'aperçu 720p en H.264 (l'export final utilise toujours l'original). */
export const makeProxy = (input: string, output: string, vStream: string) =>
  runFfmpeg(['-y', '-i', input, '-map', vStream, '-map', '0:a?', '-vf', "scale='if(gt(iw,ih),-2,720)':'if(gt(iw,ih),720,-2)'", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', output]);
