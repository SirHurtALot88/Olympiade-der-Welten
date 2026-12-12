// Kennung eines PixelLab-Streifens fuer PIXEL_LAUF_BEREICH (arena-engine/11-01-figur-pixel.js, 07.12.):
// FNV-1a 32 ueber Breite, Hoehe und die Deckmaske (Alpha > 16) -- dieselbe Rechnung wie laufStreifenKennung()
// im Motor. Ein Eintrag der Tabelle gilt nur, solange die Kennung des geladenen Streifens gleich ist; nach einer
// Nachbestellung laeuft wieder der volle Zyklus.
//   node scripts/lauf-streifen-kennung.mjs public/sprites/figuren/lumen-serene/walk-east.png [...]
import sharp from "sharp";

for (const datei of process.argv.slice(2)) {
  const { data, info } = await sharp(datei).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let h = 2166136261 >>> 0;
  const mix = (v) => { h ^= v; h = Math.imul(h, 16777619) >>> 0; };
  mix(info.width & 255); mix(info.width >> 8); mix(info.height & 255); mix(info.height >> 8);
  for (let i = 3; i < data.length; i += 4) mix(data[i] > 16 ? 1 : 0);
  console.log(`${datei}\t${h.toString(16).padStart(8, "0")}\t${info.width}x${info.height}`);
}
