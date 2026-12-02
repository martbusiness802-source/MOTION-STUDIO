import path from 'node:path';
import fs from 'node:fs';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {BASE_URL, BROWSER, ROOT} from './config';
import {exportsDir} from './store';
import {Project} from '../src/shared/types';

let bundled: Promise<string> | null = null;

/** Prépare les compositions une fois par lancement du serveur. */
const getBundle = () => {
  bundled ??= bundle({entryPoint: path.join(ROOT, 'src', 'remotion', 'index.ts')}).catch((e) => {
    bundled = null;
    throw e;
  });
  return bundled;
};

export const renderMontage = async (project: Project, onProgress: (p: number, msg: string) => void) => {
  onProgress(0.01, 'Préparation du rendu…');
  const serveUrl = await getBundle();
  const inputProps = {project, mediaBase: BASE_URL};
  const composition = await selectComposition({serveUrl, id: 'Montage', inputProps, browserExecutable: BROWSER});
  fs.mkdirSync(exportsDir(project.id), {recursive: true});
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const name = `montage-${project.settings.format.replace(':', 'x')}-${stamp}.mp4`;
  await renderMedia({
    serveUrl,
    composition,
    inputProps,
    codec: 'h264',
    crf: 18,
    outputLocation: path.join(exportsDir(project.id), name),
    browserExecutable: BROWSER,
    onProgress: ({progress}) => onProgress(0.03 + progress * 0.97, `Rendu ${Math.round(progress * 100)} %`),
  });
  return `exports/${name}`;
};
