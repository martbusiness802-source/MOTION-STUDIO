import path from 'node:path';
import fs from 'node:fs';
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import {BASE_URL, BROWSER, ROOT} from './config';
import {exportsDir} from './store';
import {Format, Project} from '../src/shared/types';

let bundled: Promise<string> | null = null;

/** Prépare les compositions une fois par lancement du serveur. */
const getBundle = () => {
  bundled ??= bundle({entryPoint: path.join(ROOT, 'src', 'remotion', 'index.ts')}).catch((e) => {
    bundled = null;
    throw e;
  });
  return bundled;
};

/** Rend un projet (montage, motion ou vidéo complète) dans le format demandé. */
export const renderProject = async (input: Project, format: Format | undefined, onProgress: (p: number, msg: string) => void) => {
  const project: Project = format ? {...input, settings: {...input.settings, format}} : input;
  const id = project.kind === 'creation' ? 'Creation' : 'Montage';
  onProgress(0.01, 'Préparation du rendu…');
  const serveUrl = await getBundle();
  const inputProps = {project, mediaBase: BASE_URL};
  const composition = await selectComposition({serveUrl, id, inputProps, browserExecutable: BROWSER});
  fs.mkdirSync(exportsDir(project.id), {recursive: true});
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const name = `${project.kind ?? 'montage'}-${project.settings.format.replace(':', 'x')}-${stamp}.mp4`;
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
