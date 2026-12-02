// Génère les sons de base (libres de droits, faits par code) dans public/sons.
// Tu peux ajouter tes propres sons dans ce dossier en gardant les mêmes noms.
import fs from 'node:fs';
import path from 'node:path';

const SR = 44100;
const out = path.join(process.cwd(), 'public', 'sons');
fs.mkdirSync(out, {recursive: true});

const wav = (name: string, data: Float32Array) => {
  const buf = Buffer.alloc(44 + data.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + data.length * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(data.length * 2, 40);
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  data.forEach((v, i) => buf.writeInt16LE(Math.round((v / (peak || 1)) * 0.89 * 32767), 44 + i * 2));
  fs.writeFileSync(path.join(out, name), buf);
};

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;

// whoosh : souffle filtré dont la fréquence monte puis redescend
{
  const n = Math.round(SR * 0.55);
  const d = new Float32Array(n);
  let lp = 0;
  let bp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const env = Math.sin(Math.PI * Math.pow(t, 0.7)) ** 2;
    const cutoff = 0.02 + 0.25 * Math.sin(Math.PI * t);
    lp += cutoff * (rnd() - lp);
    bp += cutoff * (lp - bp);
    d[i] = (lp - bp) * env;
  }
  wav('whoosh.wav', d);
}

// pop : petite bulle qui descend en fréquence
{
  const n = Math.round(SR * 0.14);
  const d = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = 900 * Math.exp(-t * 28) + 220;
    ph += (2 * Math.PI * f) / SR;
    d[i] = Math.sin(ph) * Math.exp(-t * 32) * Math.min(1, i / 40);
  }
  wav('pop.wav', d);
}

// clic : clic d'interface sec
{
  const n = Math.round(SR * 0.05);
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    d[i] = (Math.sin(2 * Math.PI * 2400 * t) * 0.6 + rnd() * 0.4) * Math.exp(-t * 160);
  }
  wav('clic.wav', d);
}
console.log('Sons générés dans', out);
