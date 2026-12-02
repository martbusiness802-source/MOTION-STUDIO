import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {downloadWhisperModel, installWhisperCpp, toCaptions, transcribe, WhisperModel} from '@remotion/install-whisper-cpp';
import {LANGUE, TOOLS, WHISPER_MODEL, WHISPER_VERSION} from './config';
import {extractWav} from './media';
import {Word} from '../src/shared/types';

const WHISPER_DIR = path.join(TOOLS, 'whisper.cpp');

let ready: Promise<void> | null = null;

/** Installe whisper.cpp et télécharge le modèle la première fois (quelques minutes, une seule fois). */
const ensureWhisper = (onMsg: (m: string) => void) => {
  ready ??= (async () => {
    fs.mkdirSync(TOOLS, {recursive: true});
    onMsg('Installation du moteur de transcription (une seule fois)…');
    await installWhisperCpp({to: WHISPER_DIR, version: WHISPER_VERSION, printOutput: false});
    onMsg(`Téléchargement du modèle « ${WHISPER_MODEL} » (une seule fois)…`);
    await downloadWhisperModel({model: WHISPER_MODEL as WhisperModel, folder: WHISPER_DIR, printOutput: false});
  })().catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
};

/** Regroupe les morceaux de mots de whisper en vrais mots (un nouveau mot commence par une espace). */
const tokensToWords = (caps: {text: string; startMs: number; endMs: number}[]): Word[] => {
  const words: Word[] = [];
  for (const c of caps) {
    const raw = c.text;
    if (!raw.trim() || /^\[.*\]$/.test(raw.trim())) continue;
    const startsWord = /^\s/.test(raw) || words.length === 0;
    const piece = raw.trim();
    if (startsWord || /^[«(]/.test(piece)) words.push({t: piece, s: c.startMs / 1000, e: c.endMs / 1000});
    else {
      const last = words[words.length - 1];
      last.t += piece;
      last.e = c.endMs / 1000;
    }
  }
  // Ponctuation isolée (« , » « ? ») collée au mot précédent.
  const out: Word[] = [];
  for (const w of words) {
    if (/^[.,!?;:»)]+$/.test(w.t) && out.length) {
      out[out.length - 1].t += w.t;
      out[out.length - 1].e = Math.max(out[out.length - 1].e, w.e);
    } else out.push(w);
  }
  return out.filter((w) => w.e > w.s || (w.e = w.s + 0.05));
};

/** Recolle les morceaux : « d 'envoyer » → « d'envoyer », « celui -ci » → « celui-ci ». */
const cleanWords = (ws: Word[]): Word[] => {
  const out: Word[] = [];
  for (const w of ws) {
    const t = w.t.trim();
    if (!t) continue;
    const prev = out[out.length - 1];
    if (prev && (/^['’-]/.test(t) || /['’]$/.test(prev.t) || /^[.,!?;:»)]+$/.test(t))) {
      prev.t += t;
      prev.e = Math.max(prev.e, w.e);
    } else out.push({t, s: w.s, e: Math.max(w.e, w.s + 0.05)});
  }
  return out;
};

/** Moteur externe facultatif : MOTION_TRANSCRIBE_CMD="python mon_script.py" reçoit (wav, sortie.json) et écrit [{t,s,e}]. */
const externalTranscribe = (wav: string, outJson: string) =>
  new Promise<Word[]>((resolve, reject) => {
    const cmd = process.env.MOTION_TRANSCRIBE_CMD!;
    const p = spawn(`${cmd} "${wav}" "${outJson}"`, {shell: true, windowsHide: true});
    let err = '';
    p.stderr.on('data', (d) => (err += d.toString()));
    p.on('close', (code) => {
      if (code !== 0) return reject(new Error(`Transcription externe en échec : ${err.slice(-500)}`));
      resolve(JSON.parse(fs.readFileSync(outJson, 'utf8')) as Word[]);
    });
  });

export const transcribeFile = async (input: string, workDir: string, onMsg: (m: string, p?: number) => void): Promise<Word[]> => {
  const wav = path.join(workDir, `${path.basename(input)}.16k.wav`);
  onMsg('Extraction de la voix…', 0.05);
  await extractWav(input, wav);
  try {
    if (process.env.MOTION_TRANSCRIBE_CMD) {
      onMsg('Transcription…', 0.2);
      return cleanWords(await externalTranscribe(wav, wav + '.json'));
    }
    await ensureWhisper((m) => onMsg(m, 0.1));
    onMsg('Transcription mot à mot…', 0.2);
    const res = await transcribe({
      inputPath: wav,
      whisperPath: WHISPER_DIR,
      whisperCppVersion: WHISPER_VERSION,
      model: WHISPER_MODEL as WhisperModel,
      tokenLevelTimestamps: true,
      language: LANGUE as 'fr',
      printOutput: false,
      onProgress: (p) => onMsg('Transcription mot à mot…', 0.2 + 0.75 * p),
    });
    const {captions} = toCaptions({whisperCppOutput: res});
    return cleanWords(tokensToWords(captions));
  } finally {
    fs.rmSync(wav, {force: true});
  }
};
