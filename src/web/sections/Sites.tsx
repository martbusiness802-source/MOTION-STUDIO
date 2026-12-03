// Section « Sites 3D » : un site immersif qui se parcourt comme un film, prêt à mettre en ligne.
import React, {useEffect, useRef, useState} from 'react';
import {brandOf} from '../../remotion/fonts';
import {newSection} from '../../shared/site';
import {SITE_SECTION_TYPES, SITE_SHAPES, SiteDoc, SiteSection, SiteShape} from '../../shared/types';
import {api} from '../api';
import {BrandEditor, Drop, ProjectName, ProjectPicker, useProjectState} from '../common';

export const SitesSection: React.FC = () => {
  const st = useProjectState('site', 'Mon site 3D');
  const {p} = st;
  const [sel, setSel] = useState<string | null>(null);
  const [device, setDevice] = useState<'ordi' | 'mobile'>('ordi');
  const [rev, setRev] = useState(0);
  const [msg, setMsg] = useState('');
  const frame = useRef<HTMLIFrameElement>(null);
  const site = p?.site;

  // L'aperçu se recharge un instant après chaque modification (après l'enregistrement).
  useEffect(() => {
    if (!p) return;
    const t = window.setTimeout(() => setRev((r) => r + 1), 900);
    return () => window.clearTimeout(t);
  }, [p?.site, p?.brand]);

  if (st.error && !p) return <div className="empty err">{st.error}</div>;
  if (!p || !site) return <div className="empty">Chargement…</div>;

  const brand = brandOf(p.brand);
  const setSite = (patch: Partial<SiteDoc>) => st.update({site: {...site, ...patch}});
  const sec = site.sections.find((s) => s.id === sel);
  const setSec = (id: string, patch: Partial<SiteSection>) => setSite({sections: site.sections.map((s) => (s.id === id ? {...s, ...patch} : s))});
  const move = (id: string, d: number) => {
    const i = site.sections.findIndex((s) => s.id === id);
    const j = i + d;
    if (j < 0 || j >= site.sections.length) return;
    const arr = [...site.sections];
    [arr[i], arr[j]] = [arr[j], arr[i]];
    setSite({sections: arr});
  };
  const upload = async (f: File) => (await api.image(p.id, f)).file;

  return (
    <>
      <div className="top">
        <div>
          <h1>Sites 3D</h1>
          <p className="sub">Un site qui se parcourt comme un film : objet 3D qui voyage au défilement, cartes en profondeur, compteurs animés.</p>
        </div>
        <div className="row-flex">
          <ProjectPicker st={st} newName={() => `Site du ${new Date().toLocaleDateString('fr-FR')}`} />
          <a className="b" href={`/site/${p.id}/`} target="_blank" rel="noreferrer">
            Plein écran
          </a>
          <button
            className="b pri"
            onClick={() =>
              st.run('export', async () => {
                await st.flush();
                const r = await api.siteExport(p.id);
                setMsg(`Site prêt dans ${r.dir}. Glisse ce dossier sur app.netlify.com/drop ou vercel.com/new pour le mettre en ligne.`);
              })
            }
          >
            Exporter le site
          </button>
        </div>
      </div>
      <ProjectName st={st} />
      {msg ? <div className="warn">{msg}</div> : null}

      <div className="ws" style={{gridTemplateColumns: '230px minmax(0,1fr) 300px'}}>
        <div className="pan rushs">
          <h3>Sections</h3>
          <div className="list">
            <button className={`clip ${sel === null ? 'sel' : ''}`} style={{border: 0, textAlign: 'left', cursor: 'pointer'}} onClick={() => setSel(null)}>
              <span>
                <b>Accueil 3D</b>
                <small>{SITE_SHAPES.find((x) => x.shape === site.shape)?.name}</small>
              </span>
            </button>
            {site.sections.map((s) => (
              <div key={s.id} className={`clip ${sel === s.id ? 'sel' : ''}`} style={{cursor: 'pointer'}} onClick={() => setSel(s.id)}>
                <span style={{flex: 1}}>
                  <b>{s.title || SITE_SECTION_TYPES.find((x) => x.type === s.type)?.name}</b>
                  <small>{SITE_SECTION_TYPES.find((x) => x.type === s.type)?.name}</small>
                </span>
                <button className="x" title="Monter" onClick={(e) => (e.stopPropagation(), move(s.id, -1))}>
                  ↑
                </button>
                <button className="x" title="Descendre" onClick={(e) => (e.stopPropagation(), move(s.id, 1))}>
                  ↓
                </button>
              </div>
            ))}
          </div>
          <h3 style={{marginTop: 16}}>Ajouter</h3>
          <div className="chips">
            {SITE_SECTION_TYPES.map((x) => (
              <button
                key={x.type}
                className="chip"
                title={x.hint}
                onClick={() => {
                  const s = newSection(x.type);
                  const arr = [...site.sections];
                  const ci = arr.findIndex((y) => y.type === 'contact');
                  arr.splice(ci >= 0 && x.type !== 'contact' ? ci : arr.length, 0, s);
                  setSite({sections: arr});
                  setSel(s.id);
                }}
              >
                + {x.name}
              </button>
            ))}
          </div>
        </div>

        <div className="stage" style={{padding: 10}}>
          <div className="chips">
            {(['ordi', 'mobile'] as const).map((d) => (
              <button key={d} className={`chip ${device === d ? 'on' : ''}`} onClick={() => setDevice(d)}>
                {d === 'ordi' ? 'Ordinateur' : 'Téléphone'}
              </button>
            ))}
          </div>
          <iframe ref={frame} key={rev} src={`/site/${p.id}/?v=${rev}`} title="Aperçu du site" style={{width: device === 'ordi' ? '100%' : 390, height: 640, border: '1px solid var(--line)', borderRadius: 12, background: '#000'}} />
          <p className="note">Fais défiler l’aperçu pour voir l’objet 3D voyager.</p>
        </div>

        <div className="pan">
          {!sec ? (
            <>
              <h3>Accueil</h3>
              <div className="opt wrap">
                <label>Titre</label>
                <div className="full">
                  <input type="text" value={site.title} onChange={(e) => setSite({title: e.target.value})} style={{width: '100%'}} />
                </div>
              </div>
              <div className="opt wrap">
                <label>Phrase d’accroche</label>
                <div className="full">
                  <input type="text" value={site.tagline} onChange={(e) => setSite({tagline: e.target.value})} style={{width: '100%'}} />
                </div>
              </div>
              <div className="opt">
                <label>Bouton</label>
                <input type="text" value={site.cta} onChange={(e) => setSite({cta: e.target.value})} style={{width: 150}} />
              </div>
              <div className="opt wrap">
                <label>Objet 3D</label>
                <div className="full chips">
                  {SITE_SHAPES.map((x) => (
                    <button key={x.shape} className={`chip ${site.shape === x.shape ? 'on' : ''}`} onClick={() => setSite({shape: x.shape as SiteShape})}>
                      {x.name}
                    </button>
                  ))}
                </div>
              </div>
              {site.shape === 'modele' ? (
                <div className="opt">
                  <label>
                    Modèle .glb
                    <small>{site.model ? 'Ajouté' : 'Exporte-le depuis Blender (glTF binaire)'}</small>
                  </label>
                  <Drop small label={site.model ? 'Remplacer' : 'Ajouter'} accept=".glb,.gltf" onFiles={(fs) => st.run('modele', async () => setSite({model: await upload(fs[0])}))} />
                </div>
              ) : null}
              <div className="opt">
                <label>Ambiance</label>
                <div className="chips">
                  {(['sombre', 'clair'] as const).map((t) => (
                    <button key={t} className={`chip ${site.theme === t ? 'on' : ''}`} onClick={() => setSite({theme: t})}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div className="opt">
                <label>E-mail</label>
                <input type="text" value={site.email} onChange={(e) => setSite({email: e.target.value})} style={{width: 170}} />
              </div>
              <div className="opt">
                <label>Téléphone</label>
                <input type="text" value={site.phone} onChange={(e) => setSite({phone: e.target.value})} style={{width: 170}} />
              </div>
              <h3 style={{marginTop: 14}}>Charte graphique</h3>
              <BrandEditor brand={brand} onChange={(b) => st.update({brand: b})} />
            </>
          ) : (
            <>
              <h3>
                {SITE_SECTION_TYPES.find((x) => x.type === sec.type)?.name}
                <button
                  className="b sm"
                  onClick={() => {
                    setSite({sections: site.sections.filter((s) => s.id !== sec.id)});
                    setSel(null);
                  }}
                >
                  Supprimer
                </button>
              </h3>
              <div className="opt wrap">
                <label>Titre</label>
                <div className="full">
                  <input type="text" value={sec.title} onChange={(e) => setSec(sec.id, {title: e.target.value})} style={{width: '100%'}} />
                </div>
              </div>
              <div className="opt wrap">
                <label>Texte</label>
                <div className="full">
                  <textarea rows={3} value={sec.text} onChange={(e) => setSec(sec.id, {text: e.target.value})} style={{width: '100%', background: 'var(--p2)', border: '1px solid var(--line)', borderRadius: 7, color: 'var(--ink)', font: 'inherit', padding: 6}} />
                </div>
              </div>
              {sec.type !== 'texte' && sec.type !== 'contact' ? (
                <>
                  {sec.items.map((it, i) => (
                    <div className="opt wrap" key={i}>
                      <div className="full" style={{gap: 6}}>
                        {sec.type === 'chiffres' ? (
                          <input type="text" value={it.value ?? ''} placeholder="350+" onChange={(e) => setSec(sec.id, {items: sec.items.map((x, k) => (k === i ? {...x, value: e.target.value} : x))})} style={{width: 70}} aria-label="Valeur" />
                        ) : null}
                        <input type="text" value={it.title} onChange={(e) => setSec(sec.id, {items: sec.items.map((x, k) => (k === i ? {...x, title: e.target.value} : x))})} style={{flex: 1}} aria-label="Titre" />
                        <button className="b sm ghost" onClick={() => setSec(sec.id, {items: sec.items.filter((_, k) => k !== i)})} aria-label="Retirer">
                          ×
                        </button>
                      </div>
                      {sec.type !== 'chiffres' ? (
                        <div className="full" style={{gap: 6, marginTop: 4}}>
                          <input type="text" value={it.text} placeholder="Description" onChange={(e) => setSec(sec.id, {items: sec.items.map((x, k) => (k === i ? {...x, text: e.target.value} : x))})} style={{flex: 1}} aria-label="Description" />
                          {sec.type === 'galerie' ? <Drop small label={it.image ? 'Image ✓' : 'Image'} accept="image/*" onFiles={(fs) => st.run('image', async () => {
                            const f = await upload(fs[0]);
                            setSec(sec.id, {items: sec.items.map((x, k) => (k === i ? {...x, image: f} : x))});
                          })} /> : null}
                        </div>
                      ) : null}
                    </div>
                  ))}
                  <button className="b sm" style={{marginTop: 8}} onClick={() => setSec(sec.id, {items: [...sec.items, {title: 'Nouveau', text: '', value: sec.type === 'chiffres' ? '10' : undefined}]})}>
                    + Ajouter un élément
                  </button>
                </>
              ) : null}
              <button className="b sm ghost" style={{marginTop: 10, display: 'block'}} onClick={() => setSel(null)}>
                ← Accueil et charte
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
};
