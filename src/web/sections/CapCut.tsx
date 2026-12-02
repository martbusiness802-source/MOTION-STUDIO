import React, {useEffect, useState} from 'react';
import {api, Catalog, DraftList, fmt} from '../api';

export const CapCutSection: React.FC = () => {
  const [list, setList] = useState<DraftList | null>(null);
  const [cat, setCat] = useState<Catalog | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const [q, setQ] = useState('');

  const load = () => {
    setError('');
    api.drafts().then(setList).catch((e) => setError(e.message));
  };
  useEffect(() => {
    load();
    api.catalog().then(setCat).catch(() => null);
  }, []);

  const importDraft = async (folder: string) => {
    setBusy(folder);
    setError('');
    setMsg('');
    try {
      const p = await api.importDraft(folder);
      try {
        localStorage.setItem('motion.dernierProjet', p.id);
      } catch {
        /* rien */
      }
      setMsg(`Projet « ${p.name} » créé avec ${p.clips.length} rush(s).`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const filt = <T extends {name: string}>(xs: T[]) => xs.filter((x) => x.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <div className="top">
        <div>
          <h1>Pont CapCut</h1>
          <p className="sub">Récupère les rushs de tes projets CapCut, et envoie tes montages vers CapCut sous forme de brouillon.</p>
        </div>
        <button className="b" onClick={load}>
          Rafraîchir
        </button>
      </div>
      <div className="warn">
        CapCut n’a pas d’API officielle. Ce pont lit et écrit les fichiers de brouillon de CapCut sur ton PC. Il marche avec CapCut PC jusqu’à la version 9 ; une mise à jour de CapCut peut le casser. Les transitions et effets de CapCut peuvent être placés dans un brouillon par leur nom, mais leurs fichiers restent dans CapCut. Ferme CapCut avant d’envoyer un montage, puis rouvre-le.
      </div>
      {error ? <p className="err">{error}</p> : null}
      {msg ? (
        <p>
          {msg} <a href="#montage">Ouvrir dans Montage</a>
        </p>
      ) : null}
      <div className="two">
        <div className="pan">
          <h3>Projets CapCut trouvés sur ce PC</h3>
          {!list ? (
            <p className="note">Recherche…</p>
          ) : !list.found ? (
            <p className="note">
              Dossier CapCut introuvable : <code>{list.root}</code>. Si CapCut range ses projets ailleurs, lance MOTION Studio avec la variable MOTION_CAPCUT_DRAFTS (voir le README).
            </p>
          ) : !list.drafts.length ? (
            <p className="note">Aucun projet dans {list.root}.</p>
          ) : (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Projet</th>
                    <th>Modifié</th>
                    <th>Rushs</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {list.drafts.map((d) => {
                    const vids = d.media.filter((m) => m.type === 'video');
                    const ok = vids.filter((m) => m.exists).length;
                    return (
                      <tr key={d.folder}>
                        <td>
                          <b>{d.name}</b>
                          <div className="note">{d.appVersion ? `CapCut ${d.appVersion}` : d.reason}</div>
                        </td>
                        <td style={{whiteSpace: 'nowrap'}}>{new Date(d.modified).toLocaleDateString('fr-FR')}</td>
                        <td>
                          {d.readable ? (
                            <>
                              {ok}/{vids.length} vidéo(s)
                              <div className="note">{fmt(vids.reduce((a, m) => a + m.duration, 0))}</div>
                            </>
                          ) : (
                            <span className="note">illisible</span>
                          )}
                        </td>
                        <td>
                          <button className="b sm" disabled={!ok || Boolean(busy)} onClick={() => importDraft(d.folder)}>
                            {busy === d.folder ? 'Import…' : 'Importer les rushs'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div className="pan">
          <h3>
            Bibliothèque CapCut utilisable dans un brouillon
            <input type="search" placeholder="Chercher" value={q} onChange={(e) => setQ(e.target.value)} style={{width: 120}} />
          </h3>
          {cat ? (
            <>
              <p className="note">
                {cat.transitions.length} transitions, {cat.effets.length} effets, {cat.textes.length} animations de texte. Choisis une transition dans Montage : elle est posée entre les plans quand tu envoies vers CapCut.
              </p>
              <b>Transitions</b>
              <div className="chips" style={{margin: '6px 0 12px', maxHeight: 160, overflow: 'auto'}}>
                {filt(cat.transitions).map((x) => (
                  <span className="chip" key={x.slug}>
                    {x.name}
                    {x.vip ? ' · Pro' : ''}
                  </span>
                ))}
              </div>
              <b>Effets</b>
              <div className="chips" style={{marginTop: 6, maxHeight: 160, overflow: 'auto'}}>
                {filt(cat.effets)
                  .slice(0, 120)
                  .map((x) => (
                    <span className="chip" key={x.slug}>
                      {x.name}
                    </span>
                  ))}
              </div>
            </>
          ) : (
            <p className="note">Chargement…</p>
          )}
        </div>
      </div>
    </>
  );
};
