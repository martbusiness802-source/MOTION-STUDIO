// Types partagés entre l'interface, le serveur et les compositions Remotion.

/** Un mot transcrit, en secondes dans le rush d'origine. */
export type Word = {t: string; s: number; e: number};

/** Un rush importé dans un projet. */
export type Clip = {
  id: string;
  /** Nom du fichier dans le dossier media/ du projet. */
  file: string;
  /** Nom affiché (nom d'origine). */
  name: string;
  duration: number;
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
  words?: Word[];
};

export type Format = '9:16' | '16:9' | '1:1';
export type SubStyle = 'impact' | 'minimal' | 'karaoke';

export type MontageSettings = {
  format: Format;
  fps: 30 | 60;
  /** Couper les blancs entre les phrases. */
  cutSilences: boolean;
  /** Blanc minimum (secondes) à partir duquel on coupe. */
  silenceGap: number;
  /** Retirer « euh », « hum », « bah »… */
  removeFillers: boolean;
  subtitles: boolean;
  subStyle: SubStyle;
  /** Position verticale des sous-titres, 0 = haut, 1 = bas. */
  subPosition: number;
  /** Couleur des mots forts. */
  accent: string;
  zooms: boolean;
  /** 0 à 1. */
  zoomStrength: number;
  /** Sons (whoosh sur les coupes, pop sur les mots forts). */
  sfx: boolean;
  sfxVolume: number;
  music?: {file: string; name: string; volume: number};
  /** Mots forts choisis à la main (mis en couleur, zoom, pop). */
  keywords: string[];
  /** Mots retirés à la main, sous la forme "indexRush:indexMot". */
  removedWords: string[];
  /** Transition CapCut à placer entre les plans quand on envoie vers CapCut. */
  capcutTransition: string;
};

export type Project = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  clips: Clip[];
  settings: MontageSettings;
  exports: {file: string; createdAt: string; format: Format}[];
};

export const defaultSettings = (): MontageSettings => ({
  format: '9:16',
  fps: 30,
  cutSilences: true,
  silenceGap: 0.45,
  removeFillers: true,
  subtitles: true,
  subStyle: 'impact',
  subPosition: 0.74,
  accent: '#FFD23F',
  zooms: true,
  zoomStrength: 0.6,
  sfx: true,
  sfxVolume: 0.5,
  keywords: [],
  removedWords: [],
  capcutTransition: '',
});

export type Job = {
  id: string;
  kind: 'transcription' | 'rendu' | 'capcut';
  projectId: string;
  status: 'en-cours' | 'termine' | 'erreur';
  progress: number;
  message: string;
  result?: unknown;
  error?: string;
};

export const FORMAT_SIZE: Record<Format, {width: number; height: number}> = {
  '9:16': {width: 1080, height: 1920},
  '16:9': {width: 1920, height: 1080},
  '1:1': {width: 1080, height: 1080},
};
