// Génère un site immersif 3D complet (une page HTML + ses images) à partir des réglages de la section « Sites 3D ».
import {Brand, SiteDoc, SiteSection} from './types';

const uid = () => Math.random().toString(36).slice(2, 9);

export const newSite = (): SiteDoc => ({
  title: 'Ton studio créatif',
  tagline: 'Motion design, vidéos et expériences 3D qui font arrêter le scroll.',
  cta: 'Démarrer un projet',
  ctaLink: '#contact',
  shape: 'blob',
  theme: 'sombre',
  email: 'contact@monsite.com',
  phone: '+225 07 00 00 00 00',
  sections: [
    {
      id: uid(),
      type: 'services',
      title: 'Ce que je fais',
      text: 'Des contenus pensés pour capter l’attention dès la première seconde.',
      items: [
        {title: 'Montage vidéo', text: 'Sous-titres mot à mot, zooms, sons calés, rendu 9:16.'},
        {title: 'Motion design', text: 'Pubs animées, habillages, écrans produits.'},
        {title: 'Sites 3D', text: 'Des sites qui se parcourent comme un film.'},
      ],
    },
    {
      id: uid(),
      type: 'chiffres',
      title: 'En quelques chiffres',
      text: '',
      items: [
        {title: 'vidéos livrées', text: '', value: '350+'},
        {title: 'clients', text: '', value: '80'},
        {title: 'vues générées', text: '', value: '12M'},
      ],
    },
    {
      id: uid(),
      type: 'galerie',
      title: 'Réalisations',
      text: 'Une sélection de projets récents.',
      items: [
        {title: 'Pub Chariow', text: 'Motion design 9:16 et 16:9'},
        {title: 'Kit montage', text: 'Talking head habillé'},
        {title: 'Lancement produit', text: 'Vidéo 30 s, 60 i/s'},
        {title: 'Site immersif', text: 'Expérience 3D au scroll'},
      ],
    },
    {id: uid(), type: 'contact', title: 'On travaille ensemble ?', text: 'Raconte-moi ton projet, je te réponds sous 24 h.', items: []},
  ],
});

export const newSection = (type: SiteSection['type']): SiteSection => {
  const base = {id: uid(), type, title: '', text: '', items: [] as SiteSection['items']};
  switch (type) {
    case 'services':
      return {...base, title: 'Services', items: [{title: 'Service 1', text: 'Description courte.'}, {title: 'Service 2', text: 'Description courte.'}, {title: 'Service 3', text: 'Description courte.'}]};
    case 'galerie':
      return {...base, title: 'Galerie', items: [{title: 'Projet 1', text: ''}, {title: 'Projet 2', text: ''}, {title: 'Projet 3', text: ''}]};
    case 'chiffres':
      return {...base, title: 'Chiffres', items: [{title: 'clients', text: '', value: '100+'}, {title: 'pays', text: '', value: '12'}]};
    case 'texte':
      return {...base, title: 'À propos', text: 'Écris ici ton histoire, ta mission, ce qui te rend unique.'};
    case 'contact':
      return {...base, title: 'Contact', text: 'Parlons de ton projet.'};
  }
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]!);
const slugId = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'section';

const GOOGLE: Record<Brand['font'], string> = {
  Poppins: 'Poppins:wght@400;600;800',
  Montserrat: 'Montserrat:wght@400;600;800',
  'Bebas Neue': 'Bebas+Neue&family=Inter:wght@400;600',
  Inter: 'Inter:wght@400;600;800',
};

const sectionHtml = (s: SiteSection, asset: (f: string) => string) => {
  const id = s.type === 'contact' ? 'contact' : slugId(s.title);
  const head = `<div class="head reveal"><h2>${esc(s.title)}</h2>${s.text ? `<p>${esc(s.text)}</p>` : ''}</div>`;
  switch (s.type) {
    case 'services':
      return `<section id="${id}" class="sec">${head}<div class="cards">${s.items
        .map((it, i) => `<article class="card reveal tilt" style="--d:${i * 90}ms"><span class="num">0${i + 1}</span><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p></article>`)
        .join('')}</div></section>`;
    case 'galerie':
      return `<section id="${id}" class="sec">${head}<div class="gallery">${s.items
        .map(
          (it, i) =>
            `<figure class="shot reveal tilt" style="--d:${i * 80}ms">${it.image ? `<img src="${asset(it.image)}" alt="${esc(it.title)}" loading="lazy">` : `<div class="ph" style="--h:${(i * 47) % 360}"></div>`}<figcaption><b>${esc(it.title)}</b>${it.text ? `<span>${esc(it.text)}</span>` : ''}</figcaption></figure>`,
        )
        .join('')}</div></section>`;
    case 'chiffres':
      return `<section id="${id}" class="sec">${head}<div class="stats">${s.items
        .map((it) => `<div class="stat reveal"><b data-count="${esc(it.value ?? '')}">${esc(it.value ?? '')}</b><span>${esc(it.title)}</span></div>`)
        .join('')}</div></section>`;
    case 'texte':
      return `<section id="${id}" class="sec narrow"><h2 class="reveal">${esc(s.title)}</h2><p class="big reveal">${esc(s.text)}</p></section>`;
    case 'contact':
      return '';
  }
};

/** Page HTML complète. `assetBase` : préfixe des images et du modèle 3D. */
export const renderSite = (doc: SiteDoc, brand: Brand, assetBase: string, threeBase = 'https://cdn.jsdelivr.net/npm/three@0.160.0/') => {
  const asset = (f: string) => `${assetBase}${encodeURIComponent(f)}`;
  const dark = doc.theme === 'sombre';
  const bg = dark ? brand.ink : brand.light;
  const fg = dark ? '#ffffff' : brand.ink;
  const contact = doc.sections.find((s) => s.type === 'contact');
  const nav = doc.sections.filter((s) => s.type !== 'contact' && s.type !== 'texte').slice(0, 3);
  const words = doc.title.split(/\s+/).filter(Boolean);
  const font = brand.font;
  const cfg = {shape: doc.shape, model: doc.model ? asset(doc.model) : '', primary: brand.primary, fg, dark};

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(doc.title)} · ${esc(brand.name)}</title>
<meta name="description" content="${esc(doc.tagline)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=${GOOGLE[font]}&display=swap" rel="stylesheet">
<style>
:root{--bg:${bg};--fg:${fg};--acc:${brand.primary};--mute:${dark ? 'rgba(255,255,255,.62)' : 'rgba(0,0,0,.6)'};--card:${dark ? 'rgba(255,255,255,.06)' : 'rgba(255,255,255,.7)'};--line:${dark ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.1)'}}
*{box-sizing:border-box;margin:0}
html{scroll-behavior:smooth}
body{background:var(--bg);color:var(--fg);font:17px/1.6 '${font === 'Bebas Neue' ? 'Inter' : font}',system-ui,sans-serif;overflow-x:hidden}
h1,h2,h3,.brand{font-family:'${font}',system-ui,sans-serif;font-weight:${font === 'Bebas Neue' ? 400 : 800};letter-spacing:-.02em;line-height:1.02}
a{color:inherit}
#gl{position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}
.veil{position:fixed;inset:0;z-index:1;pointer-events:none;background:radial-gradient(ellipse at 50% 120%,${brand.primary}22,transparent 60%)}
main{position:relative;z-index:2}
nav{position:fixed;top:0;left:0;right:0;z-index:10;display:flex;align-items:center;justify-content:space-between;gap:20px;padding:18px max(5vw,20px);backdrop-filter:blur(10px);background:${dark ? 'rgba(0,0,0,.18)' : 'rgba(255,255,255,.4)'}}
.brand{font-size:22px;display:flex;align-items:center;gap:10px;text-decoration:none}
.brand i{width:22px;height:22px;border-radius:7px;background:var(--acc)}
nav ul{display:flex;gap:26px;list-style:none;padding:0}
nav ul a{text-decoration:none;color:var(--mute);font-weight:600;font-size:15px}
nav ul a:hover{color:var(--fg)}
.btn{display:inline-flex;align-items:center;gap:10px;background:var(--acc);color:${brand.ink};font-weight:700;text-decoration:none;padding:14px 26px;border-radius:999px;transition:transform .2s}
.btn:hover{transform:translateY(-2px) scale(1.03)}
.hero{min-height:100svh;display:flex;flex-direction:column;justify-content:center;padding:120px max(5vw,20px) 80px;max-width:1240px;margin:0 auto}
.hero h1{font-size:clamp(48px,9vw,132px);max-width:11ch}
.hero h1 span{display:inline-block;opacity:0;transform:translateY(60px) rotateX(-60deg);filter:blur(12px);animation:w 1s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:calc(var(--i)*110ms + 200ms)}
.hero h1 span:last-child{color:var(--acc)}
@keyframes w{to{opacity:1;transform:none;filter:none}}
.hero p{font-size:clamp(18px,2vw,22px);color:var(--mute);max-width:40ch;margin:26px 0 34px;opacity:0;animation:w .9s .9s forwards}
.hero .btn{align-self:flex-start;opacity:0;animation:w .9s 1.1s forwards}
.hint{position:absolute;bottom:28px;left:50%;transform:translateX(-50%);font-size:13px;color:var(--mute);letter-spacing:.08em}
.hint::after{content:"";display:block;width:2px;height:34px;margin:8px auto 0;background:linear-gradient(var(--acc),transparent);animation:h 1.6s infinite}
@keyframes h{0%{transform:scaleY(0);transform-origin:top}50%{transform:scaleY(1);transform-origin:top}51%{transform-origin:bottom}100%{transform:scaleY(0);transform-origin:bottom}}
.sec{max-width:1240px;margin:0 auto;padding:clamp(80px,12vw,160px) max(5vw,20px)}
.sec.narrow{max-width:900px}
.head{margin-bottom:48px;max-width:640px}
.head h2,.sec>h2{font-size:clamp(38px,5.5vw,72px)}
.head p{color:var(--mute);margin-top:14px;font-size:19px}
.big{font-size:clamp(22px,2.6vw,34px);line-height:1.4;margin-top:24px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:22px;perspective:1000px}
.card{background:var(--card);border:1px solid var(--line);border-radius:26px;padding:34px 30px;backdrop-filter:blur(14px);min-height:250px;display:flex;flex-direction:column;gap:12px;transform-style:preserve-3d}
.card .num{font-family:'${font}';color:var(--acc);font-size:15px;font-weight:700}
.card h3{font-size:30px;margin-top:auto}
.card p{color:var(--mute)}
.gallery{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(260px,32%);gap:22px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:16px;perspective:1200px}
.shot{scroll-snap-align:start;border-radius:24px;overflow:hidden;background:var(--card);border:1px solid var(--line)}
.shot img,.shot .ph{display:block;width:100%;aspect-ratio:4/5;object-fit:cover}
.ph{background:linear-gradient(150deg,hsl(var(--h) 70% 55%),${brand.primary} 70%,${brand.ink})}
.shot figcaption{padding:16px 20px;display:flex;flex-direction:column}
.shot figcaption span{color:var(--mute);font-size:15px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:22px}
.stat{border-top:2px solid var(--acc);padding-top:20px}
.stat b{display:block;font-family:'${font}';font-size:clamp(56px,7vw,96px);line-height:1;font-weight:${font === 'Bebas Neue' ? 400 : 800};font-variant-numeric:tabular-nums}
.stat span{color:var(--mute)}
.contact{min-height:90svh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:120px max(5vw,20px)}
.contact h2{font-size:clamp(46px,8vw,120px);max-width:12ch}
.contact p{color:var(--mute);font-size:20px;margin:22px 0 34px;max-width:42ch}
.coords{display:flex;gap:28px;flex-wrap:wrap;justify-content:center;margin-top:34px;color:var(--mute)}
footer{position:relative;z-index:2;padding:30px max(5vw,20px);display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;color:var(--mute);font-size:14px;border-top:1px solid var(--line)}
.reveal{opacity:0;transform:perspective(900px) translateY(70px) rotateX(22deg);transition:opacity 1s cubic-bezier(.2,.8,.2,1),transform 1.1s cubic-bezier(.2,.8,.2,1);transition-delay:var(--d,0ms)}
.reveal.in{opacity:1;transform:none}
@media(max-width:720px){nav ul{display:none}.gallery{grid-auto-columns:78%}}
@media(prefers-reduced-motion:reduce){.reveal,.hero h1 span,.hero p,.hero .btn{opacity:1;transform:none;filter:none;animation:none;transition:none}}
</style>
<script type="importmap">{"imports":{"three":"${threeBase}build/three.module.js","three/addons/":"${threeBase}examples/jsm/"}}</script>
</head>
<body>
<canvas id="gl"></canvas><div class="veil"></div>
<nav><a class="brand" href="#"><i></i>${esc(brand.name)}</a><ul>${nav.map((s) => `<li><a href="#${slugId(s.title)}">${esc(s.title)}</a></li>`).join('')}</ul><a class="btn" href="${esc(doc.ctaLink || '#contact')}">${esc(doc.cta)}</a></nav>
<main>
<header class="hero"><h1>${words.map((w, i) => `<span style="--i:${i}">${esc(w)}</span>`).join(' ')}</h1><p>${esc(doc.tagline)}</p><a class="btn" href="${esc(doc.ctaLink || '#contact')}">${esc(doc.cta)} →</a><div class="hint">DÉFILE</div></header>
${doc.sections.map((s) => sectionHtml(s, asset)).join('\n')}
<section id="contact" class="contact"><h2 class="reveal">${esc(contact?.title || 'On en parle ?')}</h2><p class="reveal">${esc(contact?.text || doc.tagline)}</p><a class="btn reveal" href="mailto:${esc(doc.email)}">${esc(doc.cta)} →</a><div class="coords reveal">${doc.email ? `<a href="mailto:${esc(doc.email)}">${esc(doc.email)}</a>` : ''}${doc.phone ? `<a href="tel:${esc(doc.phone.replace(/\s/g, ''))}">${esc(doc.phone)}</a>` : ''}</div></section>
</main>
<footer><span>© ${new Date().getFullYear()} ${esc(brand.name)}</span><span>Fait avec MOTION Studio</span></footer>
<script>
// Apparitions au défilement, compteurs, cartes qui suivent la souris.
(function(){
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);var b=e.target.querySelector('[data-count]');if(b)count(b)}})},{threshold:.18});
document.querySelectorAll('.reveal').forEach(function(el){io.observe(el)});
function count(b){var raw=b.dataset.count,m=raw.match(/[\\d.,]+/);if(!m)return;var n=parseFloat(m[0].replace(',','.')),pre=raw.slice(0,m.index),suf=raw.slice(m.index+m[0].length),t0=performance.now();
(function f(t){var p=Math.min(1,(t-t0)/1400),v=n*(1-Math.pow(1-p,3));b.textContent=pre+(n%1?v.toFixed(1):Math.round(v))+suf;if(p<1)requestAnimationFrame(f)})(t0)}
document.querySelectorAll('.tilt').forEach(function(el){el.addEventListener('pointermove',function(e){var r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;el.style.transform='perspective(900px) rotateY('+x*10+'deg) rotateX('+(-y*10)+'deg) translateZ(10px)'});el.addEventListener('pointerleave',function(){el.style.transform=''})});
})();
</script>
<script type="module">
import * as THREE from 'three';
const C = ${JSON.stringify(cfg)};
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
camera.position.set(0, 0, 6);
const acc = new THREE.Color(C.primary);
scene.add(new THREE.AmbientLight(0xffffff, C.dark ? 0.35 : 0.8));
const l1 = new THREE.DirectionalLight(0xffffff, 2.2); l1.position.set(3, 4, 5); scene.add(l1);
const l2 = new THREE.PointLight(acc, 40, 20); l2.position.set(-4, -2, 3); scene.add(l2);
const l3 = new THREE.PointLight(0x7aa2ff, 18, 20); l3.position.set(4, -3, -2); scene.add(l3);
// Environnement simple pour les reflets
const pm = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const envBox = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({side: THREE.BackSide, color: C.dark ? 0x222233 : 0xdddddd}));
envScene.add(envBox);
const glow = new THREE.Mesh(new THREE.SphereGeometry(2, 16, 8), new THREE.MeshBasicMaterial({color: acc}));
glow.position.set(-5, 3, 4); envScene.add(glow);
scene.environment = pm.fromScene(envScene).texture;

const hero = new THREE.Group(); scene.add(hero);
let uTime = {value: 0};
const metal = (o) => new THREE.MeshPhysicalMaterial(Object.assign({color: acc, metalness: 0.35, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1}, o || {}));
function build(shape) {
  if (shape === 'blob') {
    const m = metal({metalness: 0.15, roughness: 0.12});
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = 'uniform float uTime;\\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\\nfloat w = sin(position.x*2.2+uTime)*sin(position.y*2.6+uTime*1.3)*sin(position.z*2.0+uTime*0.8);\\ntransformed += normal * w * 0.22;');
    };
    hero.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 48), m));
  } else if (shape === 'tore') {
    hero.add(new THREE.Mesh(new THREE.TorusKnotGeometry(0.95, 0.3, 300, 40), metal({metalness: 0.7, roughness: 0.2})));
  } else if (shape === 'anneaux') {
    hero.add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 48, 32), metal()));
    [1.1, 1.5, 1.9].forEach((r, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035 + i * 0.01, 16, 160), metal({metalness: 0.8, color: i === 1 ? new THREE.Color(C.fg) : acc}));
      ring.rotation.set(Math.PI / 2 + i * 0.5, i * 0.7, 0); ring.userData.spin = 0.2 + i * 0.15; hero.add(ring);
    });
  } else if (shape === 'cristal') {
    const g = new THREE.IcosahedronGeometry(1.45, 0);
    hero.add(new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({color: acc, metalness: 0, roughness: 0.05, transmission: 0.9, thickness: 1.2, ior: 1.6, flatShading: true, clearcoat: 1})));
    hero.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.5})));
  } else if (shape === 'particules') {
    const n = 16000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), white = new THREE.Color(C.fg);
    for (let i = 0; i < n; i++) {
      const r = Math.pow(Math.random(), 0.7) * 2.6, arm = (i % 3) * (Math.PI * 2 / 3), a = r * 2.2 + arm + (Math.random() - 0.5) * 0.5;
      pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = (Math.random() - 0.5) * 0.25 * (2.8 - r); pos[i * 3 + 2] = Math.sin(a) * r;
      const c = acc.clone().lerp(white, Math.random() * 0.6 * (1 - r / 2.6)); col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({size: 0.022, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    p.rotation.x = 0.5; hero.add(p);
  } else if (shape === 'modele' && C.model) {
    import('three/addons/loaders/GLTFLoader.js').then(({GLTFLoader}) => new GLTFLoader().load(C.model, (gl) => {
      const o = gl.scene, box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3()).length();
      o.scale.setScalar(3 / size); box.setFromObject(o); o.position.sub(box.getCenter(new THREE.Vector3())); hero.add(o);
    }));
  } else build('blob');
}
build(C.shape);
// Champ d'étoiles pour la profondeur
{
  const n = 1400, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.set([(Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, -Math.random() * 30 + 4], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  var stars = new THREE.Points(g, new THREE.PointsMaterial({color: C.dark ? 0xffffff : 0x333333, size: 0.035, transparent: true, opacity: C.dark ? 0.6 : 0.35}));
  scene.add(stars);
}
let sp = 0, ss = 0, mx = 0, my = 0, smx = 0, smy = 0;
addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
function size() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', size); size();
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime(); uTime.value = t;
  const max = document.documentElement.scrollHeight - innerHeight; sp = max > 0 ? scrollY / max : 0;
  ss += (sp - ss) * 0.06; smx += (mx - smx) * 0.05; smy += (my - smy) * 0.05;
  const narrow = innerWidth < 720;
  // Le défilement fait voyager l'objet : centre → droite → gauche → centre.
  const k = ss * 3;
  hero.position.x = narrow ? 0 : 1.8 * Math.cos(k * Math.PI / 1.5);
  hero.position.y = narrow ? 0.9 - ss * 0.5 : -ss * 0.6;
  const sc = (narrow ? 0.7 : 1) * (1 - Math.sin(ss * Math.PI) * 0.25);
  hero.scale.setScalar(sc);
  hero.rotation.y = t * 0.25 + ss * Math.PI * 4 + smx * 0.6;
  hero.rotation.x = smy * 0.4 + ss * Math.PI;
  hero.children.forEach((c) => { if (c.userData.spin) c.rotation.z += c.userData.spin * 0.01; });
  stars.rotation.y = t * 0.01; stars.position.z = ss * 14;
  camera.position.z = 6 - Math.sin(ss * Math.PI) * 1.2;
  renderer.render(scene, camera);
});
</script>
</body>
</html>`;
};
