import React from 'react';

const INFO = {
  motion: {
    t: 'Motion sur vidéo déjà montée',
    d: 'Tu importes une vidéo finie et tu poses par-dessus des titres, bandeaux, flèches et compteurs animés.',
    items: [
      ['Calques animés', 'Titre cinétique, bandeau nom, call-out flèche, compteur, logo de fin.'],
      ['Kits de marque', 'Couleurs et police par client (ex. kit Chariow : jaune #FFCC00, Poppins).'],
      ['Sons d’entrée', 'Un whoosh ou un clic calé sur chaque apparition.'],
    ],
  },
  creation: {
    t: 'Création de vidéo complète',
    d: 'Ta méthode habituelle : script, voix off, storyboard validé, puis rendu 9:16 et 16:9.',
    items: [
      ['Script voix off', 'Écrit, relu et validé avant tout.'],
      ['Calage sur la voix', 'Ta voix ElevenLabs transcrite au mot près, chaque scène calée dessus.'],
      ['Storyboard', 'Images réelles tirées de la vidéo, avec timecodes, à valider avant le rendu.'],
    ],
  },
  sites: {
    t: 'Sites web immersifs 3D',
    d: 'Des pages qui se parcourent comme un film : scène 3D, défilement animé, mise en ligne en un clic.',
    items: [
      ['Scènes 3D', 'Three.js, avec tes modèles Blender (.glb).'],
      ['Animations au défilement', 'Objets qui tournent, cartes qui volent, galerie en tunnel.'],
      ['Mise en ligne', 'Publication sur Vercel, avec ton nom de domaine.'],
    ],
  },
} as const;

export const Bientot: React.FC<{id: keyof typeof INFO}> = ({id}) => {
  const s = INFO[id];
  return (
    <>
      <div className="top">
        <div>
          <h1>{s.t}</h1>
          <p className="sub">{s.d}</p>
        </div>
        <span className="badge">Prochaine étape de construction</span>
      </div>
      <div className="soon">
        {s.items.map(([a, b]) => (
          <div className="pan" key={a}>
            <b>{a}</b>
            <span className="note">{b}</span>
          </div>
        ))}
      </div>
      <p className="note">Cette section sera construite après la validation du Montage, une section à la fois.</p>
    </>
  );
};
