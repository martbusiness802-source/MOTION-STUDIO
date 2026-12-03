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
  /** Copie légère en H.264 pour l'aperçu, quand le navigateur ne lit pas l'original (HEVC 10 bits, ProRes…). */
  proxy?: string;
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

export type Kind = 'montage' | 'motion' | 'creation' | 'site';

/** Charte graphique : couleurs et police utilisées par les calques et les scènes. */
export type Brand = {name: string; primary: string; ink: string; light: string; font: FontName; logo?: string};
export type FontName = 'Poppins' | 'Montserrat' | 'Bebas Neue' | 'Inter';
export const FONTS: FontName[] = ['Poppins', 'Montserrat', 'Bebas Neue', 'Inter'];

export const BRANDS: Brand[] = [
  {name: 'MOTION', primary: '#FF5A1F', ink: '#141414', light: '#F6EEE3', font: 'Poppins'},
  {name: 'Chariow', primary: '#FFCC00', ink: '#1C1E21', light: '#FFFFFF', font: 'Poppins'},
  {name: 'Néon', primary: '#8B6CFF', ink: '#0D0E11', light: '#EEF0F4', font: 'Montserrat'},
  {name: 'Impact', primary: '#FFD23F', ink: '#111111', light: '#FFFFFF', font: 'Bebas Neue'},
];

export type SoundName = '' | 'whoosh' | 'pop' | 'clic';

/** Calque animé posé sur une vidéo (section Motion sur vidéo). Temps en secondes, position 0 à 1. */
export type Layer = {
  id: string;
  type: 'titre' | 'bandeau' | 'callout' | 'compteur' | 'texte' | 'fin';
  start: number;
  duration: number;
  x: number;
  y: number;
  text: string;
  text2: string;
  /** Compteur : valeur de départ et d'arrivée. */
  from: number;
  to: number;
  sound: SoundName;
};

export const LAYER_TYPES: {type: Layer['type']; name: string; hint: string}[] = [
  {type: 'titre', name: 'Titre cinétique', hint: 'Gros titre qui sort du flou, mot par mot'},
  {type: 'bandeau', name: 'Bandeau nom', hint: 'Nom + fonction en bas de l’écran'},
  {type: 'callout', name: 'Call-out flèche', hint: 'Cercle + flèche qui pointent un endroit'},
  {type: 'compteur', name: 'Compteur', hint: 'Un chiffre qui défile jusqu’à sa valeur'},
  {type: 'texte', name: 'Bulle de texte', hint: 'Carte de texte qui rebondit'},
  {type: 'fin', name: 'Écran de fin', hint: 'Marque + appel à l’action'},
];

/** Une scène de la vidéo complète, calée sur la voix off. */
export type Scene = {
  id: string;
  type: 'accroche' | 'texte' | 'liste' | 'chiffre' | 'image' | 'fin';
  /** Phrase du script dite pendant la scène. */
  line: string;
  /** Texte affiché (vide = la phrase dite). */
  title: string;
  items: string[];
  number: number;
  suffix: string;
  image?: string;
  bg: 'couleur' | 'sombre' | 'clair';
  /** Début et fin en secondes (calés sur la voix off, ou estimés sans voix). */
  start: number;
  end: number;
  /** Instant (depuis le début de la scène) où chaque mot de la phrase est dit. */
  times?: number[];
};

export const SCENE_TYPES: {type: Scene['type']; name: string}[] = [
  {type: 'accroche', name: 'Accroche'},
  {type: 'texte', name: 'Texte cinétique'},
  {type: 'liste', name: 'Liste'},
  {type: 'chiffre', name: 'Chiffre clé'},
  {type: 'image', name: 'Image / capture'},
  {type: 'fin', name: 'Écran de fin'},
];

export type CreationDoc = {
  script: string;
  voice?: {file: string; name: string; duration: number; words?: Word[]};
  scenes: Scene[];
  /** Storyboard validé : le rendu final est débloqué. */
  approved: boolean;
  cta: string;
  contact: string;
};

/** Site immersif 3D (section « Sites 3D »). */
export type SiteShape = 'blob' | 'tore' | 'anneaux' | 'cristal' | 'particules' | 'modele';
export const SITE_SHAPES: {shape: SiteShape; name: string}[] = [
  {shape: 'blob', name: 'Sphère liquide'},
  {shape: 'tore', name: 'Tore nœud'},
  {shape: 'anneaux', name: 'Anneaux en orbite'},
  {shape: 'cristal', name: 'Cristal'},
  {shape: 'particules', name: 'Galaxie de particules'},
  {shape: 'modele', name: 'Mon modèle 3D (.glb)'},
];
export type SiteItem = {title: string; text: string; image?: string; value?: string};
export type SiteSection = {
  id: string;
  type: 'services' | 'galerie' | 'chiffres' | 'texte' | 'contact';
  title: string;
  text: string;
  items: SiteItem[];
};
export const SITE_SECTION_TYPES: {type: SiteSection['type']; name: string; hint: string}[] = [
  {type: 'services', name: 'Services', hint: 'Cartes qui arrivent en profondeur'},
  {type: 'galerie', name: 'Galerie', hint: 'Réalisations en carrousel 3D'},
  {type: 'chiffres', name: 'Chiffres', hint: 'Compteurs animés'},
  {type: 'texte', name: 'Texte', hint: 'Bloc de présentation'},
  {type: 'contact', name: 'Contact', hint: 'Appel à l’action + coordonnées'},
];
export type SiteDoc = {
  title: string;
  tagline: string;
  cta: string;
  ctaLink: string;
  shape: SiteShape;
  model?: string;
  theme: 'sombre' | 'clair';
  sections: SiteSection[];
  email: string;
  phone: string;
};

export type Project = {
  id: string;
  kind?: Kind;
  site?: SiteDoc;
  brand?: Brand;
  layers?: Layer[];
  creation?: CreationDoc;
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
