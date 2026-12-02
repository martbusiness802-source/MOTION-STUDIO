import {spawn} from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';

export const FFMPEG = (process.env.MOTION_FFMPEG || (ffmpegPath as unknown as string)) ?? 'ffmpeg';

export const runFfmpeg = (args: string[]) =>
  new Promise<string>((resolve, reject) => {
    const p = spawn(FFMPEG, args, {windowsHide: true});
    let err = '';
    p.stderr.on('data', (d) => (err += d.toString()));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(err) : reject(new Error(`ffmpeg a échoué (${code}) : ${err.slice(-600)}`))));
  });

export type Probe = {duration: number; width: number; height: number; fps: number; hasAudio: boolean; hasVideo: boolean};

/** Lit durée, taille, images/s et présence de son avec ffmpeg -i. */
export const probe = async (file: string): Promise<Probe> => {
  const out = await new Promise<string>((resolve) => {
    const p = spawn(FFMPEG, ['-hide_banner', '-i', file], {windowsHide: true});
    let err = '';
    p.stderr.on('data', (d) => (err += d.toString()));
    p.on('close', () => resolve(err));
    p.on('error', () => resolve(err));
  });
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(out);
  const duration = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : 0;
  const vLine = out.split('\n').find((l) => /Stream #.*Video:/.test(l) && !/attached pic/.test(l)) ?? '';
  const size = /, (\d{2,5})x(\d{2,5})/.exec(vLine);
  const fpsM = /([\d.]+) fps/.exec(vLine);
  // Rotation (téléphones) : on inverse la taille pour l'affichage.
  const rotated = /rotation of -?90|rotate\s*:\s*-?90|displaymatrix: rotation of -?90/.test(out);
  let width = size ? Number(size[1]) : 0;
  let height = size ? Number(size[2]) : 0;
  if (rotated) [width, height] = [height, width];
  return {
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
