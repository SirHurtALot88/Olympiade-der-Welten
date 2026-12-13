#!/usr/bin/env node
/**
 * Misst, wie verschieden die erzeugten Hoellenschlund-Strecken aussehen (13.12., Chris: "voellig unterschiedlich").
 * Zieht den Seed-Generator (zfHStreckeBauen, zfHThemaFuerSeed) aus arena-engine/61-09-zeitfahren-iso-welt.js, baut N Strecken aus Seed-Texten
 * wie im Spiel (nur die Hash-Funktion ist ein Ersatz) und rechnet:
 *   - Lage-Aehnlichkeit: Weg auf 64x48 Kacheln gerastert, 3 Kacheln verbreitert, IoU je Paar. "Zwilling" = IoU >= 0,5.
 *   - Formabstand: Kursverlauf entlang der Strecke (rotations- und spiegelunabhaengig), mittlere Abweichung in Grad; "gleiche Form" < 45 Grad.
 *   - Streuung von Schlucht, Vulkan und Lavasee (Belegung eines 4x3-Rasters), Grundform-Klassen, Streckenlaenge.
 * Aufruf: node scripts/miss-strecken-verschiedenheit.mjs [anzahl=60] [--json]
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const modul = readFileSync(path.join(WURZEL, "arena-engine/61-09-zeitfahren-iso-welt.js"), "utf8");
const rezept = readFileSync(path.join(WURZEL, "arena-engine/62-03-zeitfahren-art.js"), "utf8");
const N = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) || 60);
const JSON_AUS = process.argv.includes("--json");

const block = /gelaende:\[([\s\S]*?)\]\s*,\s*bergSkill/.exec(rezept);
const zonen = [...block[1].matchAll(/\{von:([\d.]+),bis:([\d.]+),art:"(\w+)"\}/g)].map((m) => ({ von: +m[1], bis: +m[2], art: m[3] }));

const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; };
const mulZeile = /^ {2}function zfHMul\(a\)[^\n]*$/m.exec(modul)[0];
const kleinZeilen = ["  const zfHK=(v,a,b)=>v<a?a:v>b?b:v;", "  const zfHL=(a,b,t)=>a+(b-a)*t;"];
const a0 = modul.indexOf("// ---- STRECKE AUS DEM SEED"), a1 = modul.indexOf("// ---- Die Welt als Daten");
const w0 = modul.indexOf("  const ZF_ISO_WELTEN="), w1 = modul.indexOf("  // Kulissen-Id -> Welt-Id");
if (a0 < 0 || a1 < a0 || w0 < 0 || w1 < w0) throw new Error("Generator oder Welt-Eintrag im Modul nicht gefunden");
const bau = new Function("kulisseHash", "BA", `${mulZeile}\n${kleinZeilen.join("\n")}\n${modul.slice(w0, w1)}\n${modul.slice(a0, a1)}\nreturn {zfHThemaFuerSeed, ZF_ISO_WELTEN};`)(hash, () => ({ gelaende: zonen }));
const grund = bau.ZF_ISO_WELTEN.hoellenschlund;

const WB = 72, HB = 52, EXT = 6;
const strecken = [];
for (let i = 0; i < N; i++) {
  const sk = `strecke|time-trial|${100000 + i * 7919}|D-P|C-C|${1 + (i % 30)}`;
  const t = bau.zfHThemaFuerSeed(grund, sk), g = t.gemalt;
  if (!g.erzeugt) { strecken.push({ fest: true }); continue; }
  strecken.push({ sk, g, t });
}
const fest = strecken.filter((s) => s.fest).length;
const ok = strecken.filter((s) => !s.fest);

// Weg-Punkte (alle 2 m) -> Maske
const maske = (p) => { const m = new Uint8Array(WB * HB), r = 3; for (const q of p) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + dy * dy > r * r) continue; const x = Math.floor(q[0]) + dx, y = Math.floor(q[1]) + dy; if (x >= 0 && y >= 0 && x < WB && y < HB) m[y * WB + x] = 1; } return m; };
const iou = (a, b) => { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { if (a[k] && b[k]) i++; if (a[k] || b[k]) u++; } return i / u; };
// Kursverlauf (32 Stuetzstellen entlang der Bogenlaenge, relativ zum Start), rotationsinvariant; Spiegelung = Vorzeichen
const kurs = (p) => {
  const n = p.length, out = [];
  const h = (k) => { const a = Math.max(0, k - 2), b = Math.min(n - 1, k + 2); return Math.atan2(p[b][1] - p[a][1], p[b][0] - p[a][0]); };
  let prev = h(0), tot = 0; const verl = [0];
  for (let k = 1; k < n; k++) { let d = h(k) - prev; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; tot += d; prev = h(k); verl.push(tot); }
  for (let j = 0; j < 32; j++) out.push((verl[Math.round((j / 31) * (n - 1))] * 180) / Math.PI);
  return out;
};
const formAbstand = (a, b) => { let m = 1e9; for (const sp of [1, -1]) { let s = 0; for (let j = 0; j < 32; j++) s += Math.abs(a[j] - sp * b[j]); m = Math.min(m, s / 32); } return m; };

const ms = ok.map((s) => maske(s.g.punkte)), ks = ok.map((s) => kurs(s.g.punkte));
const ious = [], fa = [], zw = new Array(ok.length).fill(0), gleicheForm = new Array(ok.length).fill(0);
for (let i = 0; i < ok.length; i++) for (let j = i + 1; j < ok.length; j++) {
  const v = iou(ms[i], ms[j]), f = formAbstand(ks[i], ks[j]); ious.push(v); fa.push(f);
  if (v >= 0.5) { zw[i]++; zw[j]++; } if (f < 45) { gleicheForm[i]++; gleicheForm[j]++; }
}
const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const anteil = (a, f) => a.filter(f).length / a.length;
const raster = (pts, nx = 4, ny = 3) => { const z = new Set(); for (const [x, y] of pts) z.add(Math.min(nx - 1, Math.floor((x / WB) * nx)) + "," + Math.min(ny - 1, Math.floor((y / HB) * ny))); return z.size; };
// Grundform: Vorzeichenmuster der drei Kurven (auf die erste normiert) und Groessenklasse je Kurve (weit >= 120 Grad)
const klasse = (s) => { const k = kurs(s.g.punkte), n = s.g.punkte.length, L = s.g.erzeugt.laenge - 2 * EXT; const ang = []; for (const z of zonen.filter((q) => q.art === "kurve")) { const i0 = Math.round((EXT + z.von * L) / 2), i1 = Math.round((EXT + z.bis * L) / 2); ang.push(kursAt(s.g.punkte, i1) - kursAt(s.g.punkte, i0)); } const sg = Math.sign(ang[0]) || 1; return ang.map((a) => (Math.sign(a * sg) > 0 ? "+" : "-") + (Math.abs(a) >= 120 ? "W" : "k")).join(""); };
const kursAt = (p, k) => { const a = Math.max(0, k - 2), b = Math.min(p.length - 1, k + 2); return (Math.atan2(p[b][1] - p[a][1], p[b][0] - p[a][0]) * 180) / Math.PI; };
const unwrap = null; void unwrap;
const klassen = new Map(); for (const s of ok) { const c = klasse2(s); klassen.set(c, (klassen.get(c) || 0) + 1); }
function klasse2(s) {
  const p = s.g.punkte, L = s.g.erzeugt.laenge - 2 * EXT, ang = [];
  for (const z of zonen.filter((q) => q.art === "kurve")) {
    const i0 = Math.round((EXT + z.von * L) / 2), i1 = Math.round((EXT + z.bis * L) / 2); let sum = 0, prev = kursAt(p, i0);
    for (let k = i0 + 1; k <= i1; k++) { let d = kursAt(p, k) - prev; while (d > 180) d -= 360; while (d < -180) d += 360; sum += d; prev = kursAt(p, k); }
    ang.push(sum);
  }
  const sg = Math.sign(ang[0]) || 1;
  return ang.map((a) => (a * sg > 0 ? "+" : "-") + (Math.abs(a) >= 150 ? "H" : Math.abs(a) >= 100 ? "W" : "k")).join("");
}
void klasse;
const laengen = ok.map((s) => s.g.erzeugt.laenge);
const lavaPunkte = ok.map((s) => s.g.lavaSee ? [s.g.lavaSee.x, s.g.lavaSee.y] : null).filter(Boolean);
const res = {
  anzahl: N, festeStrecke: fest,
  lageIoU: { median: +med(ious).toFixed(3), mittel: +(ious.reduce((a, b) => a + b, 0) / ious.length).toFixed(3), paareAehnlich50: +anteil(ious, (v) => v >= 0.5).toFixed(3), paareAehnlich40: +anteil(ious, (v) => v >= 0.4).toFixed(3) },
  seedsMitZwilling50: +(zw.filter((v) => v > 0).length / ok.length).toFixed(3),
  formAbstandGrad: { median: +med(fa).toFixed(1), paareGleicheForm45: +anteil(fa, (v) => v < 45).toFixed(3) },
  seedsMitGleicherForm45: +(gleicheForm.filter((v) => v > 0).length / ok.length).toFixed(3),
  grundformKlassen: { anzahl: klassen.size, haeufigste: [...klassen.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5) },
  laenge: { min: +Math.min(...laengen).toFixed(0), max: +Math.max(...laengen).toFixed(0) },
  streuung4x3: { start: raster(ok.map((s) => s.g.punkte[0])), schlucht: raster(ok.map((s) => [s.g.schlucht.x, s.g.schlucht.y])), vulkan: raster(ok.map((s) => s.g.vulkan)), lavasee: lavaPunkte.length ? raster(lavaPunkte) : null, von: 12 },
};
console.log(JSON.stringify(res, null, JSON_AUS ? 0 : 2));
