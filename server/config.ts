import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PORT = Number(process.env.MOTION_PORT ?? 3210);
export const BASE_URL = `http://localhost:${PORT}`;

/** Dossier où sont rangés tes projets (rushs, transcriptions, exports). */
export const WORKSPACE = process.env.MOTION_WORKSPACE ?? path.join(os.homedir(), 'MOTION-Studio', 'projets');
/** Outils téléchargés une seule fois (whisper.cpp et son modèle). */
export const TOOLS = process.env.MOTION_TOOLS ?? path.join(os.homedir(), 'MOTION-Studio', 'outils');

/** Modèle de transcription : tiny, base, small, medium, large-v3… small est un bon compromis en français. */
export const WHISPER_MODEL = process.env.MOTION_WHISPER_MODEL ?? 'small';
export const WHISPER_VERSION = '1.5.5';
export const LANGUE = process.env.MOTION_LANGUE ?? 'fr';

/** Navigateur à utiliser pour le rendu (laisser vide : Remotion télécharge le sien). */
export const BROWSER = process.env.REMOTION_BROWSER || undefined;
