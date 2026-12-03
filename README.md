# MOTION Studio

Ta plateforme de création : montage vidéo, motion design, vidéos complètes et sites 3D.
Tout tourne sur ton PC : tes rushs ne partent sur aucun serveur.

## Lancer

1. Installe **Node.js LTS** (https://nodejs.org) si ce n'est pas déjà fait.
2. Double-clique sur **`Lancer MOTION Studio.bat`**.
   La première fois, il installe tout (quelques minutes), puis ouvre http://localhost:3210 dans ton navigateur.

La première transcription télécharge aussi le moteur whisper.cpp et le modèle « small » (environ 500 Mo, une seule fois),
rangés dans `%USERPROFILE%\MOTION-Studio\outils`.

Tes projets sont rangés dans `%USERPROFILE%\MOTION-Studio\projets\<projet>\` (rushs dans `media\`, vidéos finies dans `media\exports\`).

## Sections

| Section | État |
|---|---|
| Montage vidéo | Prête : import de rushs, transcription mot à mot, coupe des blancs et des « euh », montage par le texte (clic sur un mot pour le couper), sous-titres animés (Impact, Karaoké, Minimal), zooms automatiques, sons calés, musique, aperçu en direct, export MP4 9:16 / 16:9 / 1:1 en 30 ou 60 i/s. |
| Pont CapCut | Prêt : liste tes projets CapCut, importe leurs rushs, et envoie un montage vers CapCut comme brouillon modifiable (coupes, sous-titres, musique, transition CapCut au choix). |
| Motion sur vidéo | Prête : tu importes une vidéo finie et tu poses des calques animés (titre cinétique, bandeau nom, call-out flèche, compteur, bulle de texte, écran de fin) avec charte graphique (couleurs, police) et son d'entrée. Sous-titres auto en option. |
| Vidéo complète | Prête : script → scènes automatiques (accroche, texte cinétique, liste, chiffre clé, image, écran de fin) → voix off calée au mot près → storyboard à valider → rendu 9:16, 16:9 et 1:1. |
| Sites 3D | Prochaine étape |

## CapCut : ce qui est possible, et ce qui ne l'est pas

CapCut n'a pas d'API officielle. Le pont lit et écrit les fichiers de brouillon de CapCut PC
(`%LOCALAPPDATA%\CapCut\User Data\Projects\com.lveditor.draft`) grâce à l'outil libre
[capcut-cli](https://github.com/renezander030/capcut-cli) (licence MIT, non affilié à ByteDance).

- Marche avec CapCut PC jusqu'à la version 9. Les versions 10 et plus refusent parfois les brouillons créés par un outil.
- Ferme CapCut avant d'envoyer un montage, puis rouvre-le : le brouillon apparaît dans la liste des projets.
- Les transitions et effets CapCut sont placés dans le brouillon par leur nom. Leurs fichiers restent dans CapCut :
  on ne peut pas les copier dans MOTION Studio. Les sons de MOTION Studio sont faits par code (`npm run sons`),
  et tu peux remplacer `public/sons/whoosh.wav`, `pop.wav` ou `clic.wav` par les tiens.

## Réglages avancés (variables d'environnement)

| Variable | Rôle |
|---|---|
| `MOTION_PORT` | Port (3210 par défaut) |
| `MOTION_WORKSPACE` | Dossier des projets |
| `MOTION_WHISPER_MODEL` | `small` par défaut ; `medium` est plus précis mais plus lent |
| `MOTION_LANGUE` | `fr` par défaut |
| `MOTION_CAPCUT_DRAFTS` | Dossier des brouillons CapCut s'il n'est pas à l'endroit habituel |
| `MOTION_TRANSCRIBE_CMD` | Autre moteur de transcription : la commande reçoit `(wav, sortie.json)` et écrit `[{t, s, e}]` |

## Pour développer

```
npm install
npm run dev        # serveur + interface avec rechargement automatique (http://localhost:5173)
npm run typecheck
npm run remotion   # Remotion Studio pour travailler les compositions
```

Structure : `server/` (API locale, transcription, rendu, pont CapCut), `src/web/` (interface),
`src/remotion/` (compositions vidéo), `src/shared/plan.ts` (le calcul du montage, partagé par l'aperçu, le rendu et CapCut).

Remotion est gratuit pour un usage individuel ou une petite entreprise ; une licence d'entreprise est demandée au-delà
(voir https://remotion.dev/license) : à vérifier avant de commercialiser.
