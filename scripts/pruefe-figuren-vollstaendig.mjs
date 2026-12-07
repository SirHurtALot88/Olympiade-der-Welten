#!/usr/bin/env node
// FIGUREN-VOLLSTAENDIGKEIT (07.12.): prueft alle PixelLab-Figuren auf Vollstaendigkeit und grobe Bildfehler.
//
// Chris am 07.12.: „bitte als naechstes die animationen pruefen und gucken dass am ende alle chars die da
// sind welche haben“. Doku und Ergebnis: docs/design/figuren-vollstaendig-07-12.md.
//
// Zwei Stufen:
//   1. STRUKTUR (schnell, nur Dateikoepfe): Index data/generated/figuren-sprites.json gegen die Ordner unter
//      public/sprites/figuren/, Grundposen south/east/west/north, die vier Kanon-Arten walk/angriff/treffer/tod
//      je Sued/Ost/Nord (so, wie der Motor sie waehlt: erste Gruppe der Art mit dieser Richtung), Bildzahl
//      gegen Streifenbreite, verwaiste Dateien, Arten-Datei, Fussabdruck und battle-mode.figuren.js.
//      `pruefeStruktur()` ist synchron und wird von tests/figuren-vollstaendig.test.ts als Waechter genutzt.
//   2. PIXEL (`--pixel`, dekodiert jedes Bild mit sharp, etwa eine Minute): leere Bilder, Figur verschwindet
//      in einzelnen Bildern, Inhalt am Bildrand (abgeschnitten), Startbild passt nicht zur Grundpose, und
//      zwei Kandidaten-Heuristiken fuer Drehfehler: Nord-Streifen, der der Sued-Grundpose aehnlicher ist als
//      der Nord-Grundpose (Figur dreht zur Kamera), Ost-Streifen, der dem gespiegelten Ost aehnlicher ist
//      (Animation in falscher Richtung). Heuristiken liefern KANDIDATEN, keine Urteile: jeder Kandidat wird
//      im Kontaktbogen (`--bogen`) von Auge geprueft.
//
// Aufruf:
//   node scripts/pruefe-figuren-vollstaendig.mjs                    Struktur, Exit 1 bei Fehlern
//   node scripts/pruefe-figuren-vollstaendig.mjs --pixel [--json <bericht.json>] [--kader <kader.json>]
//        [--bogen <bogen.png>] [--nur <slug> ...]
//   <kader.json>: {kader: {<teamId>: [<playerId>, ...]}, menschen: [<teamId>, ...]} (aus dem live-save-Abbild)
//
// Reine Lesepruefung: schreibt nur die angegebenen Berichtsdateien, bestellt nichts, aendert keinen Index.

import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { baueArenaFigurenQuelle, baueArenaFigurenTabelle, istOffiziellerSlug } from "./baue-arena-figuren.mjs";

const hier = dirname(fileURLToPath(import.meta.url));
export const WURZEL = resolve(hier, "..");

export const KANON_ARTEN = ["walk", "angriff", "treffer", "tod"];
export const ANIM_RICHTUNGEN = ["south", "east", "north"];
export const GRUNDPOSEN = ["south", "east", "west", "north"];
// Optionale Sonderarten (nur einzelne Figuren, s. baue-arena-figuren.mjs) -- kein Kanon, keine Pflicht.
export const SONDERARTEN = ["pfiff", "hyroxTechnik", "hyroxKletter", "hyroxKraft"];
// Schiedsrichter (17.11.): nur walk und pfiff sind bestellt, er kaempft nicht.
const KANON_JE_OFFIZIELLEM = { __schiri: ["walk", "pfiff"] };

// Begruendete Ausnahmen: Ordner ohne Index-Eintrag, die bewusst im Repo liegen.
export const AUSNAHMEN_ORDNER = new Map([
  ["corsair-legacy", "Sicherung der alten Corsair-Figur (docs/design/corsair-koerperform-kandidat-08-11.md), bewusst ohne Index-Eintrag"],
]);

// Schwere: "fehler" = im Spiel sichtbar kaputt oder Daten inkonsistent (Waechter), "warnung" = auffaellig,
// aber spielbar, "kandidat" = Heuristik, von Auge zu pruefen.
export const KATEGORIEN = {
  "ordner-fehlt": "fehler",
  "ordner-ohne-eintrag": "fehler",
  "ordner-ausnahme": "hinweis",
  "grundpose-fehlt": "fehler",
  "grundpose-groesse": "warnung",
  "art-fehlt": "fehler",
  "streifen-fehlt": "fehler",
  "streifen-bildzahl": "fehler",
  "streifen-format": "hinweis",
  "datei-verwaist": "warnung",
  "art-ungesichert": "warnung",
  "fussabdruck": "fehler",
  "arena-tabelle": "fehler",
  "bild-defekt": "fehler",
  "bild-leer": "fehler",
  "figur-verschwindet": "kandidat",
  "rand-abgeschnitten": "kandidat",
  "startbild-fremd": "kandidat",
  "nord-zur-kamera": "kandidat",
  "falsche-richtung": "kandidat",
};

function befund(liste, slug, kategorie, detail, extra = {}) {
  liste.push({ slug, kategorie, schwere: KATEGORIEN[kategorie] || "warnung", detail, ...extra });
}

/** Breite und Hoehe aus dem PNG-Kopf (IHDR), ohne zu dekodieren. */
export function pngMasse(pfad) {
  const fd = openSync(pfad, "r");
  try {
    const b = Buffer.alloc(24);
    readSync(fd, b, 0, 24, 0);
    if (b.readUInt32BE(0) !== 0x89504e47 || b.toString("ascii", 12, 16) !== "IHDR") return null;
    return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  } finally {
    closeSync(fd);
  }
}

export function leseEingaben(wurzel = WURZEL) {
  const gen = (n) => JSON.parse(readFileSync(resolve(wurzel, "data", "generated", n), "utf8"));
  return {
    index: gen("figuren-sprites.json"),
    arten: gen("figuren-sprites-animationsarten.json"),
    fussabdruck: gen("figuren-fussabdruck.json"),
    spieler: gen("oly-player-stats.json"),
    arenaQuelle: readFileSync(resolve(wurzel, "public", "mockups", "battle-mode.figuren.js"), "utf8"),
    ordner: resolve(wurzel, "public", "sprites", "figuren"),
  };
}

/** Die Gruppe, die der Motor fuer Art und Richtung zeigt (erste Gruppe der Art mit dieser Richtung). */
export function motorGruppe(eintrag, art, richtung) {
  return eintrag.animationen.find((g) => g.kind === art && g.dirs.includes(richtung)) || null;
}

/**
 * STUFE 1: Struktur. Synchron, liest nur PNG-Koepfe.
 * @returns {{figuren: string[], befunde: object[], streifen: object[]}}
 */
export function pruefeStruktur(eingaben = leseEingaben()) {
  const { index, arten, fussabdruck, spieler, arenaQuelle, ordner } = eingaben;
  const befunde = [];
  const streifen = [];
  const slugs = Object.keys(index).sort();
  const ordnerListe = existsSync(ordner) ? readdirSync(ordner).filter((n) => statSync(resolve(ordner, n)).isDirectory()) : [];

  for (const n of ordnerListe) {
    if (index[n]) continue;
    if (AUSNAHMEN_ORDNER.has(n)) befund(befunde, n, "ordner-ausnahme", AUSNAHMEN_ORDNER.get(n));
    else befund(befunde, n, "ordner-ohne-eintrag", `public/sprites/figuren/${n}/ ohne Index-Eintrag`);
  }

  for (const slug of slugs) {
    const e = index[slug];
    const dir = resolve(ordner, slug);
    if (!existsSync(dir)) {
      befund(befunde, slug, "ordner-fehlt", `Index-Eintrag ohne Ordner public/sprites/figuren/${slug}/`);
      continue;
    }
    const erwartet = new Set();
    // Grundposen
    for (const r of GRUNDPOSEN) {
      const datei = `${r}.png`;
      erwartet.add(datei);
      const pfad = resolve(dir, datei);
      if (!e.rotationen.includes(r) || !existsSync(pfad)) {
        befund(befunde, slug, "grundpose-fehlt", `Grundpose ${r} fehlt${e.rotationen.includes(r) ? " (Datei)" : " (Index)"}`, { richtung: r });
        continue;
      }
      const m = pngMasse(pfad);
      if (!m) befund(befunde, slug, "bild-defekt", `${datei} ist kein lesbares PNG`, { richtung: r });
      else if (m.w !== m.h || m.w !== e.canvas) befund(befunde, slug, "grundpose-groesse", `${datei} ${m.w}x${m.h}, Canvas laut Index ${e.canvas}`, { richtung: r });
    }
    // Pflichtarten so, wie der Motor sie waehlt
    const pflicht = istOffiziellerSlug(slug) ? KANON_JE_OFFIZIELLEM[slug] || [] : KANON_ARTEN;
    for (const art of pflicht) {
      for (const r of ANIM_RICHTUNGEN) {
        if (!motorGruppe(e, art, r)) befund(befunde, slug, "art-fehlt", `${art} ${r}: keine Gruppe im Index`, { art, richtung: r });
      }
    }
    // Jede Gruppe: Dateien, Bildzahl, Format, Arten-Datei
    for (const g of e.animationen) {
      const gesichert = arten[g.gid];
      if (!gesichert) befund(befunde, slug, "art-ungesichert", `${g.name}: Gruppe ${g.gid} fehlt in figuren-sprites-animationsarten.json (Quelle ${g.quelle})`, { art: g.kind });
      else if (gesichert !== g.kind) befund(befunde, slug, "art-ungesichert", `${g.name}: Index sagt ${g.kind}, Arten-Datei ${gesichert}`, { art: g.kind });
      else if (g.quelle && g.quelle !== "gespeichert") befund(befunde, slug, "art-ungesichert", `${g.name}: Art aus „${g.quelle}“ geschaetzt (Index), in der Arten-Datei steht sie`, { art: g.kind });
      for (const r of g.dirs) {
        const datei = `${g.name}-${r}.png`;
        erwartet.add(datei);
        const pfad = resolve(dir, datei);
        const motor = motorGruppe(e, g.kind, r) === g;
        if (!existsSync(pfad)) {
          befund(befunde, slug, "streifen-fehlt", `${datei} fehlt`, { art: g.kind, richtung: r });
          continue;
        }
        const m = pngMasse(pfad);
        if (!m) {
          befund(befunde, slug, "bild-defekt", `${datei} ist kein lesbares PNG`, { art: g.kind, richtung: r });
          continue;
        }
        if (m.w % g.frames !== 0) {
          befund(befunde, slug, "streifen-bildzahl", `${datei}: Breite ${m.w} nicht durch ${g.frames} Bilder teilbar`, { art: g.kind, richtung: r });
          continue;
        }
        const fw = m.w / g.frames;
        if (fw !== m.h) befund(befunde, slug, "streifen-format", `${datei}: Bild ${fw}x${m.h} nicht quadratisch (PixelLab-Canvas dieser Richtung; der Motor rechnet mit Breite/Bildzahl und Hoehe, kein Fehler)`, { art: g.kind, richtung: r });
        streifen.push({ slug, art: g.kind, name: g.name, richtung: r, datei, frames: g.frames, fw, fh: m.h, motor });
      }
    }
    // Verwaiste Dateien
    for (const f of readdirSync(dir)) {
      if (f.endsWith(".png") && !erwartet.has(f)) befund(befunde, slug, "datei-verwaist", `${f} liegt im Ordner, steht aber nicht im Index`);
    }
    // Fussabdruck (nur Spieler)
    if (!istOffiziellerSlug(slug)) {
      const fa = fussabdruck[slug];
      if (!fa) befund(befunde, slug, "fussabdruck", "kein Eintrag in data/generated/figuren-fussabdruck.json");
      else if (fa[0] !== e.canvas) befund(befunde, slug, "fussabdruck", `Fussabdruck-Canvas ${fa[0]}, Index ${e.canvas}`);
    }
  }
  for (const slug of Object.keys(fussabdruck)) if (!index[slug]) befund(befunde, slug, "fussabdruck", "Fussabdruck ohne Index-Eintrag");

  // battle-mode.figuren.js: aktuell und jede referenzierte Datei vorhanden
  if (baueArenaFigurenQuelle(index, spieler) !== arenaQuelle) {
    befund(befunde, "*", "arena-tabelle", "public/mockups/battle-mode.figuren.js veraltet: `node scripts/baue-arena-figuren.mjs`");
  }
  const tabelle = baueArenaFigurenTabelle(index, spieler);
  const inTabelle = new Set(Object.values(tabelle).map((t) => t.s));
  for (const slug of slugs) if (!inTabelle.has(slug)) befund(befunde, slug, "arena-tabelle", "Figur hat keinen Spielernamen in battle-mode.figuren.js (Slug ohne Spieler-ID?)");
  for (const [name, t] of Object.entries(tabelle)) {
    for (const r of t.r) if (!existsSync(resolve(ordner, t.s, `${r}.png`))) befund(befunde, t.s, "arena-tabelle", `${name}: ${r}.png fehlt`);
    for (const [art, je] of Object.entries(t.a)) {
      for (const [r, [stamm]] of Object.entries(je)) {
        if (!existsSync(resolve(ordner, t.s, `${stamm}-${r}.png`))) befund(befunde, t.s, "arena-tabelle", `${name}: ${art} ${r} (${stamm}-${r}.png) fehlt`);
      }
    }
  }
  return { figuren: slugs, befunde, streifen };
}

// ---------------------------------------------------------------------------------------------------------
// STUFE 2: Pixel
// ---------------------------------------------------------------------------------------------------------

const ALPHA = 20;
const RASTER = 4; // Signatur: Bloecke zu 4x4 Pixeln
// Schwellen der Kandidaten-Heuristiken (geeicht am Bestand 07.12., s. Doku).
export let GRENZE_VORN = 0.35;
export let GRENZE_KOPF = 0.5;
export let GRENZE_GESPIEGELT = -0.3;

async function ladeRoh(sharp, pfad) {
  const { data, info } = await sharp(pfad).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

/** Kennzahlen eines Bildes (x0..x0+fw im Streifen): deckende Pixel, Rahmen, Randkontakt, Schwerpunkt. */
function bildKennzahlen(roh, x0, fw, fh) {
  let n = 0, l = fw, o = fh, r = -1, u = -1, sx = 0, sy = 0;
  const rand = { links: 0, rechts: 0, oben: 0, unten: 0 };
  for (let y = 0; y < fh; y++) {
    for (let x = 0; x < fw; x++) {
      const a = roh.data[(y * roh.w + x0 + x) * 4 + 3];
      if (a <= ALPHA) continue;
      n++; sx += x; sy += y;
      if (x < l) l = x; if (x > r) r = x; if (y < o) o = y; if (y > u) u = y;
      if (x === 0) rand.links++; if (x === fw - 1) rand.rechts++; if (y === 0) rand.oben++; if (y === fh - 1) rand.unten++;
    }
  }
  return { n, rahmen: n ? [l, o, r, u] : null, cx: n ? sx / n : fw / 2, cy: n ? sy / n : fh / 2, rand };
}

/**
 * Signatur fuer den Richtungsvergleich: Bild am Fusspunkt (Mitte unten des Rahmens) ausgerichtet, in einem
 * festen Fenster von 96x96 Pixeln, in 4x4-Bloecke gemittelt (vormultipliziertes RGB plus Deckung). Ohne
 * Skalierung, weil Animationsbilder dieselbe Pixelgroesse wie die Grundpose haben.
 */
function signatur(roh, x0, fw, fh, k, spiegeln = false) {
  const F = 96, B = F / RASTER;
  const v = new Float32Array(B * B * 4);
  if (!k.rahmen) return v;
  const [l, , r, u] = k.rahmen;
  const fussX = (l + r) / 2, fussY = u;
  for (let y = 0; y < F; y++) {
    const sy = Math.round(fussY - (F - 4) + y);
    if (sy < 0 || sy >= fh) continue;
    for (let x = 0; x < F; x++) {
      let sx = Math.round(fussX - F / 2 + x);
      if (spiegeln) sx = Math.round(fussX + F / 2 - 1 - x);
      if (sx < 0 || sx >= fw) continue;
      const i = (sy * roh.w + x0 + sx) * 4;
      const a = roh.data[i + 3] > ALPHA ? 1 : 0;
      if (!a) continue;
      const j = ((y / RASTER | 0) * B + (x / RASTER | 0)) * 4;
      v[j] += roh.data[i]; v[j + 1] += roh.data[i + 1]; v[j + 2] += roh.data[i + 2]; v[j + 3] += 255;
    }
  }
  const z = RASTER * RASTER;
  for (let i = 0; i < v.length; i++) v[i] /= z;
  return v;
}

function abstand(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / (a.length / 4) / 255;
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[s.length >> 1] : 0;
};

/**
 * Farbverteilung eines Bildes: je Farbfach (3 Bit je Kanal) die Pixelzahl und die mittlere waagerechte Lage
 * relativ zur Rahmenmitte. Lageunabhaengiger als ein Pixelvergleich und deshalb robuster gegen Posen.
 */
function farben(roh, x0, fw, fh, k) {
  const m = new Map();
  if (!k.rahmen) return m;
  const mitte = (k.rahmen[0] + k.rahmen[2]) / 2;
  for (let y = 0; y < fh; y++) {
    for (let x = 0; x < fw; x++) {
      const i = (y * roh.w + x0 + x) * 4;
      if (roh.data[i + 3] <= ALPHA) continue;
      const f = ((roh.data[i] >> 5) << 6) | ((roh.data[i + 1] >> 5) << 3) | (roh.data[i + 2] >> 5);
      const e = m.get(f) || { n: 0, sx: 0 };
      e.n++; e.sx += x - mitte;
      m.set(f, e);
    }
  }
  return m;
}

/**
 * Vorderseiten-Farben: Farbfaecher, die in der Sued-Grundpose mindestens 4 Pixel haben und in der
 * Nord-Grundpose keine (Gesicht, Augen, Brust, Vorderseite der Kleidung). Anteil dieser Pixel in einem
 * Bild, gemessen an ihrer Menge in der Sued-Grundpose: 0 = reine Rueckenansicht, 1 = volle Vorderseite.
 */
function vorderseitenFaecher(sued, nord) {
  const faecher = new Set();
  let summe = 0;
  for (const [f, e] of sued) if (e.n >= 4 && !nord.has(f)) { faecher.add(f); summe += e.n; }
  return { faecher, summe, sued };
}
function vorderseitenAnteil(fa, vs) {
  if (!vs.summe) return 0;
  let n = 0;
  // je Fach hoechstens so viel wie in der Sued-Grundpose: ein greller Effekt in einer einzigen Farbe
  // (Blitz, Explosion) kann so nicht allein eine Vorderseite vortaeuschen.
  for (const f of vs.faecher) n += Math.min(fa.get(f)?.n || 0, vs.sued.get(f).n);
  return n / vs.summe;
}

/**
 * Kopf-Farben: normiertes Farbhistogramm des oberen Drittels des Bildrahmens (dort sitzen Gesicht bzw.
 * Hinterkopf, Haare, Kapuze). Effekte und Waffen weiter unten stoeren es kaum.
 */
function kopfHisto(roh, x0, fw, fh, k, anteil = 0.34) {
  const m = new Map();
  if (!k.rahmen) return m;
  const [l, o, r, u] = k.rahmen;
  const bis = o + Math.max(4, Math.round((u - o + 1) * anteil));
  let n = 0;
  for (let y = o; y < bis && y < fh; y++) {
    for (let x = l; x <= r; x++) {
      const i = (y * roh.w + x0 + x) * 4;
      if (roh.data[i + 3] <= ALPHA) continue;
      const f = ((roh.data[i] >> 5) << 6) | ((roh.data[i + 1] >> 5) << 3) | (roh.data[i + 2] >> 5);
      m.set(f, (m.get(f) || 0) + 1);
      n++;
    }
  }
  for (const [f, c] of m) m.set(f, c / n);
  return m;
}
function histoSchnitt(a, b) {
  let s = 0;
  for (const [f, p] of a) s += Math.min(p, b.get(f) || 0);
  return s;
}

/** Blickrichtung ueber die Farblage: Kosinus der mittleren Lagen gemeinsamer Farben (+1 gleich, -1 gespiegelt). */
function blickGleich(fa, fb) {
  let s = 0, qa = 0, qb = 0;
  for (const [f, a] of fa) {
    const b = fb.get(f);
    if (!b || a.n < 3 || b.n < 3) continue;
    const w = Math.min(a.n, b.n), xa = a.sx / a.n, xb = b.sx / b.n;
    s += w * xa * xb; qa += w * xa * xa; qb += w * xb * xb;
  }
  return qa && qb ? s / Math.sqrt(qa * qb) : 0;
}

/**
 * @param {{slugs?: string[], struktur?: ReturnType<typeof pruefeStruktur>, eingaben?: object}} opt
 * @returns {Promise<{befunde: object[], messwerte: object[]}>}
 */
export async function pruefePixel(opt = {}) {
  const sharp = (await import("sharp")).default;
  const eingaben = opt.eingaben || leseEingaben();
  const struktur = opt.struktur || pruefeStruktur(eingaben);
  const { index, ordner } = eingaben;
  const nur = opt.slugs ? new Set(opt.slugs) : null;
  const befunde = [];
  const messwerte = [];
  const proFigur = new Map();
  for (const s of struktur.streifen) {
    if (nur && !nur.has(s.slug)) continue;
    if (!proFigur.has(s.slug)) proFigur.set(s.slug, []);
    proFigur.get(s.slug).push(s);
  }
  for (const [slug, liste] of proFigur) {
    const e = index[slug];
    // Grundposen-Signaturen
    const grund = {};
    for (const r of GRUNDPOSEN) {
      const pfad = resolve(ordner, slug, `${r}.png`);
      if (!existsSync(pfad)) continue;
      try {
        const roh = await ladeRoh(sharp, pfad);
        const k = bildKennzahlen(roh, 0, roh.w, roh.h);
        grund[r] = { k, sig: signatur(roh, 0, roh.w, roh.h, k), farben: farben(roh, 0, roh.w, roh.h, k), kopf: kopfHisto(roh, 0, roh.w, roh.h, k) };
        if (!k.n) befund(befunde, slug, "bild-leer", `Grundpose ${r} ist leer`, { richtung: r });
      } catch (err) {
        befund(befunde, slug, "bild-defekt", `${r}.png laesst sich nicht dekodieren: ${err.message}`, { richtung: r });
      }
    }
    const vs = grund.south && grund.north ? vorderseitenFaecher(grund.south.farben, grund.north.farben) : null;
    for (const s of liste) {
      let roh;
      try {
        roh = await ladeRoh(sharp, resolve(ordner, slug, s.datei));
      } catch (err) {
        befund(befunde, slug, "bild-defekt", `${s.datei} laesst sich nicht dekodieren: ${err.message}`, { art: s.art, richtung: s.richtung });
        continue;
      }
      const ks = [];
      for (let f = 0; f < s.frames; f++) ks.push(bildKennzahlen(roh, f * s.fw, s.fw, s.fh));
      const ns = ks.map((k) => k.n);
      const med = median(ns);
      const m = { slug, art: s.art, name: s.name, richtung: s.richtung, frames: s.frames, fw: s.fw, motor: s.motor, n: ns };
      messwerte.push(m);
      const ort = { art: s.art, richtung: s.richtung, datei: s.datei, motor: s.motor };
      // leer / verschwindet. Tod darf am Ende vergehen (Zerfall, Verwelken), deshalb dort nur die erste Haelfte.
      const leere = ns.map((n, i) => (n === 0 ? i : -1)).filter((i) => i >= 0);
      const bis = s.art === "tod" ? Math.ceil(s.frames / 2) : s.frames;
      const leerVorne = leere.filter((i) => i < bis);
      if (ns.every((n) => n === 0)) befund(befunde, slug, "bild-leer", `${s.datei}: alle ${s.frames} Bilder leer`, { ...ort, bilder: leere });
      else if (leerVorne.length) befund(befunde, slug, "bild-leer", `${s.datei}: leere Bilder ${leerVorne.join(", ")}`, { ...ort, bilder: leerVorne });
      const schwach = ns.map((n, i) => (i < bis && n > 0 && n < 0.3 * med ? i : -1)).filter((i) => i >= 0);
      if (schwach.length) befund(befunde, slug, "figur-verschwindet", `${s.datei}: Bilder ${schwach.join(", ")} unter 30 % der ueblichen Deckung (${med} px)`, { ...ort, bilder: schwach });
      // Randkontakt: links/rechts/oben (unten stehen Fuesse und Stuerze oft auf der Kante)
      const randBilder = ks.map((k, i) => (Math.max(k.rand.links, k.rand.rechts, k.rand.oben) >= 3 ? i : -1)).filter((i) => i >= 0);
      if (randBilder.length) {
        const max = Math.max(...ks.map((k) => Math.max(k.rand.links, k.rand.rechts, k.rand.oben)));
        befund(befunde, slug, "rand-abgeschnitten", `${s.datei}: Inhalt am Bildrand in ${randBilder.length} von ${s.frames} Bildern (bis ${max} px auf einer Kante)`, { ...ort, bilder: randBilder, max });
      }
      // Richtungsvergleich gegen die Grundposen
      if (!grund.south || !grund.north || !grund.east) continue;
      const fs = ks.map((k, f) => farben(roh, f * s.fw, s.fw, s.fh, k));
      // Startbild: PixelLab beginnt jeden Streifen mit der Grundpose seiner Richtung.
      const d0 = abstand(signatur(roh, 0, s.fw, s.fh, ks[0]), grund[s.richtung].sig);
      m.startAbstand = +d0.toFixed(3);
      if (d0 > 0.05) befund(befunde, slug, "startbild-fremd", `${s.datei}: erstes Bild ist nicht die ${s.richtung}-Grundpose (Abstand ${d0.toFixed(3)})`, { ...ort, bilder: [0], abstand: +d0.toFixed(3) });
      // Vorderseite oder Ruecken? Zwei Masse je Bild, beide 0 = Nord-Grundpose, 1 = Sued-Grundpose:
      //   kopf:  Farbhistogramm des oberen Drittels (Gesicht gegen Hinterkopf), auf die Spanne zwischen
      //          Sued- und Nord-Grundpose normiert (nur, wenn sich die beiden dort genug unterscheiden);
      //   vorn:  Anteil der Vorderseiten-Farben (nur, wenn die Sued-Grundpose genug davon hat).
      const basis = 1 - histoSchnitt(grund.south.kopf, grund.north.kopf);
      const kopf = basis >= 0.08 ? ks.map((k, f) => {
        if (!ns[f]) return null;
        const h = kopfHisto(roh, f * s.fw, s.fw, s.fh, k);
        return (histoSchnitt(h, grund.south.kopf) - histoSchnitt(h, grund.north.kopf) + basis) / (2 * basis);
      }) : null;
      const vorn = vs && vs.summe >= 12 ? fs.map((fa, f) => (ns[f] ? vorderseitenAnteil(fa, vs) : null)) : null;
      if (kopf) m.kopf = kopf.map((x) => (x == null ? null : +x.toFixed(3)));
      if (vorn) m.vorn = vorn.map((x) => (x == null ? null : +x.toFixed(3)));
      const front = ks.map((_, f) => Math.max(kopf?.[f] ?? 0, vorn?.[f] ?? 0));
      m.front = front.map((x) => +x.toFixed(3));
      if (s.richtung === "north" && (kopf || vorn)) {
        const bilder = ks.map((_, f) => ((kopf?.[f] ?? 0) >= GRENZE_KOPF || (vorn?.[f] ?? 0) >= GRENZE_VORN ? f : -1)).filter((i) => i >= 0);
        m.verdacht = +Math.max(...front).toFixed(3);
        if (bilder.length) {
          befund(befunde, slug, "nord-zur-kamera", `${s.datei}: ${bilder.length} von ${s.frames} Bildern mit Vorderseiten-Merkmalen (Mass bis ${Math.max(...front).toFixed(2)})`, { ...ort, bilder, max: m.verdacht });
        }
      } else if (s.richtung === "south" && kopf) {
        const bilder = kopf.map((x, i) => (x != null && x < 0.35 ? i : -1)).filter((i) => i >= 0);
        if (bilder.length / s.frames >= 0.5) befund(befunde, slug, "falsche-richtung", `${s.datei}: in ${bilder.length} von ${s.frames} Bildern aehnelt der Kopf dem Hinterkopf (zeigt den Ruecken?)`, { ...ort, bilder });
      }
      if (s.richtung === "east") {
        // Ost: Lage der Farben wie in der Ost-Grundpose (+1) oder gespiegelt (-1)?
        const blick = fs.map((fa, f) => (ns[f] ? blickGleich(fa, grund.east.farben) : 1));
        m.blick = blick.map((x) => +x.toFixed(3));
        const bilder = blick.map((x, i) => (x <= GRENZE_GESPIEGELT ? i : -1)).filter((i) => i >= 0);
        if (bilder.length / s.frames >= 0.3) befund(befunde, slug, "falsche-richtung", `${s.datei}: ${bilder.length} von ${s.frames} Bildern blicken gespiegelt (nach Westen?)`, { ...ort, bilder, min: +Math.min(...blick).toFixed(3) });
      }
    }
  }
  return { befunde, messwerte };
}

// ---------------------------------------------------------------------------------------------------------
// Kontaktbogen der Kandidaten
// ---------------------------------------------------------------------------------------------------------

/**
 * Je Kandidat eine Zeile: Beschriftung, Grundposen Sued/Ost/Nord, dann die Bilder des Streifens (jedes, bei
 * mehr als 12 jedes zweite), auffaellige Bilder rot umrandet. Massstab 2.
 */
export async function schreibeBogen(kandidaten, ziel, eingaben = leseEingaben(), opt = {}) {
  const sharp = (await import("sharp")).default;
  const Z = opt.zelle || 112, S = 2, TEXT = 300, PAD = 4;
  const zeilen = [];
  for (const k of kandidaten) {
    const zellen = [];
    for (const r of ["south", "east", "north"]) zellen.push({ pfad: resolve(eingaben.ordner, k.slug, `${r}.png`), x0: 0, fw: null, rot: false, grund: true });
    const pfad = resolve(eingaben.ordner, k.slug, k.datei);
    const m = pngMasse(pfad);
    const fw = m.h; // quadratisch angenommen, sonst Streifenbreite / Bildzahl
    const frames = Math.round(m.w / fw) || 1;
    const echtFw = m.w / (k.frames || frames);
    const schritt = (k.frames || frames) > 12 ? 2 : 1;
    const markiert = new Set(k.bilder || []);
    for (let f = 0; f < (k.frames || frames); f += schritt) zellen.push({ pfad, x0: Math.round(f * echtFw), fw: Math.round(echtFw), fh: m.h, rot: markiert.has(f) || markiert.has(f + 1) });
    zeilen.push({ k, zellen });
  }
  const spalten = Math.max(...zeilen.map((z) => z.zellen.length));
  const breite = TEXT + spalten * (Z + PAD);
  const hoehe = zeilen.length * (Z + PAD) + PAD;
  const teile = [];
  let y = PAD;
  for (const { k, zellen } of zeilen) {
    let x = TEXT;
    for (const c of zellen) {
      let bild = sharp(c.pfad);
      if (c.fw) bild = bild.extract({ left: c.x0, top: 0, width: c.fw, height: c.fh });
      const puffer = await bild.png().toBuffer();
      const meta = await sharp(puffer).metadata();
      // groesser als die Zelle: verkleinern; klein: bis Massstab 2 vergroessern (immer ohne Glaetten)
      const s = Math.min(S, Z / Math.max(meta.width, meta.height));
      const w = Math.max(1, Math.round(meta.width * s)), h = Math.max(1, Math.round(meta.height * s));
      const zugeschnitten = await sharp(puffer).resize({ width: w, height: h, kernel: "nearest" }).png().toBuffer();
      if (c.rot) teile.push({ input: Buffer.from(`<svg width="${Z}" height="${Z}"><rect x="1" y="1" width="${Z - 2}" height="${Z - 2}" fill="none" stroke="#e03030" stroke-width="3"/></svg>`), left: x, top: y });
      if (c.grund) teile.push({ input: Buffer.from(`<svg width="${Z}" height="${Z}"><rect x="0" y="0" width="${Z}" height="${Z}" fill="#dfe6ee"/></svg>`), left: x, top: y });
      teile.push({ input: zugeschnitten, left: x + Math.floor((Z - w) / 2), top: y + Z - h });
      x += Z + PAD;
    }
    const esc = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const zeile1 = `${k.slug}${k.kader ? " [" + k.kader + "]" : ""}`;
    const zeile2 = `${k.kategorie}: ${k.datei}`;
    const zeile3 = (k.notiz || "").slice(0, 46);
    teile.push({ input: Buffer.from(`<svg width="${TEXT - 8}" height="${Z}"><text x="4" y="22" font-family="sans-serif" font-size="17" font-weight="bold" fill="#111">${esc(zeile1)}</text><text x="4" y="46" font-family="sans-serif" font-size="14" fill="#333">${esc(zeile2)}</text><text x="4" y="68" font-family="sans-serif" font-size="13" fill="#a01010">${esc(zeile3)}</text></svg>`), left: 4, top: y });
    y += Z + PAD;
  }
  await sharp({ create: { width: breite, height: hoehe, channels: 4, background: { r: 250, g: 250, b: 250, alpha: 1 } } })
    .composite(teile)
    .png()
    .toFile(ziel);
  return { breite, hoehe, zeilen: zeilen.length };
}

// ---------------------------------------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------------------------------------

function kaderZuordnung(pfad) {
  if (!pfad) return new Map();
  const k = JSON.parse(readFileSync(pfad, "utf8"));
  const menschen = new Set(k.menschen || []);
  const m = new Map();
  for (const [team, ids] of Object.entries(k.kader || {})) {
    for (const id of ids) {
      const t = /^player-\d+-(.+)$/.exec(id);
      if (t) m.set(t[1], menschen.has(team) ? `Mensch ${team}` : team);
    }
  }
  return m;
}

async function main() {
  const args = process.argv.slice(2);
  const wert = (n) => {
    const i = args.indexOf(n);
    return i >= 0 ? args[i + 1] : null;
  };
  const nurIdx = args.indexOf("--nur");
  const nur = nurIdx >= 0 ? args.slice(nurIdx + 1).filter((a) => !a.startsWith("--")) : null;
  const eingaben = leseEingaben();
  const struktur = pruefeStruktur(eingaben);
  const kader = kaderZuordnung(wert("--kader"));
  let befunde = struktur.befunde;
  let messwerte = [];
  if (args.includes("--pixel")) {
    const p = await pruefePixel({ eingaben, struktur, slugs: nur });
    befunde = befunde.concat(p.befunde);
    messwerte = p.messwerte;
  }
  if (nur) befunde = befunde.filter((b) => nur.includes(b.slug) || b.slug === "*");
  for (const b of befunde) if (kader.has(b.slug)) b.kader = kader.get(b.slug);

  const zaehl = {};
  for (const b of befunde) zaehl[b.kategorie] = (zaehl[b.kategorie] || 0) + 1;
  const spieler = struktur.figuren.filter((s) => !istOffiziellerSlug(s));
  console.log(`Figuren im Index: ${struktur.figuren.length} (${spieler.length} Spieler), Streifen: ${struktur.streifen.length}, davon im Motor: ${struktur.streifen.filter((s) => s.motor).length}`);
  for (const [k, n] of Object.entries(zaehl).sort()) {
    const figuren = new Set(befunde.filter((b) => b.kategorie === k).map((b) => b.slug)).size;
    console.log(`  ${k.padEnd(20)} ${KATEGORIEN[k] || ""}`.padEnd(34) + `${String(n).padStart(4)} Befunde, ${figuren} Figuren`);
  }
  const fehler = befunde.filter((b) => b.schwere === "fehler");
  for (const b of fehler.slice(0, 60)) console.log(`FEHLER ${b.slug}: ${b.kategorie} ${b.detail}`);
  if (wert("--json")) {
    writeFileSync(wert("--json"), JSON.stringify({ figuren: struktur.figuren.length, streifen: struktur.streifen.length, befunde, messwerte }, null, 1));
    console.log("Bericht:", wert("--json"));
  }
  if (wert("--bogen")) {
    const kand = befunde.filter((b) => b.schwere !== "warnung" && b.datei && b.motor !== false);
    const r = await schreibeBogen(kand.map((b) => ({ ...b, frames: index(b), notiz: b.detail.split(": ").slice(1).join(": ") })), wert("--bogen"), eingaben);
    console.log(`Kontaktbogen: ${wert("--bogen")} (${r.zeilen} Zeilen)`);
  }
  function index(b) {
    const g = motorGruppe(eingaben.index[b.slug], b.art, b.richtung);
    return g ? g.frames : null;
  }
  process.exitCode = fehler.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
