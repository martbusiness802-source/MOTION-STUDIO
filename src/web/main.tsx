import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './styles.css';
import {MontageSection} from './sections/Montage';
import {CapCutSection} from './sections/CapCut';
import {Bientot} from './sections/Bientot';
import {MotionSection} from './sections/Motion';
import {CreationSection} from './sections/Creation';

const I: Record<string, string> = {
  cut: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>',
  mo: '<path d="M4 18c4-10 12-10 16 0"/><circle cx="12" cy="9" r="2.5"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>',
  cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
  cc: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>',
};

const SECTIONS = [
  {id: 'montage', n: 'Montage vidéo', i: 'cut'},
  {id: 'motion', n: 'Motion sur vidéo', i: 'mo'},
  {id: 'creation', n: 'Vidéo complète', i: 'film'},
  {id: 'sites', n: 'Sites 3D', i: 'cube', soon: true},
  {id: 'capcut', n: 'Pont CapCut', i: 'cc'},
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

const fromHash = (): SectionId => {
  const h = location.hash.replace('#', '').split('/')[0];
  return (SECTIONS.find((s) => s.id === h)?.id ?? 'montage') as SectionId;
};

const App = () => {
  const [sec, setSec] = useState<SectionId>(fromHash());
  useEffect(() => {
    const f = () => setSec(fromHash());
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return (
    <div className="app">
      <nav className="side">
        <div className="logo">
          <i />
          MOTION Studio
        </div>
        {SECTIONS.map((s) => (
          <button key={s.id} className={`nav ${sec === s.id ? 'on' : ''}`} onClick={() => (location.hash = s.id)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{__html: I[s.i]}} />
            {s.n}
            {'soon' in s ? <small>bientôt</small> : null}
          </button>
        ))}
        <div className="foot">
          Tout tourne sur ton PC
          <br />
          Rendu Remotion
        </div>
      </nav>
      <main>
        {sec === 'montage' ? <MontageSection /> : null}
        {sec === 'capcut' ? <CapCutSection /> : null}
        {sec === 'motion' ? <MotionSection /> : null}
        {sec === 'creation' ? <CreationSection /> : null}
        {sec === 'sites' ? <Bientot id={sec} /> : null}
      </main>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(<App />);
