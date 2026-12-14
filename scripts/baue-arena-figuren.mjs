#!/usr/bin/env node
// PIXEL-FIGUREN FUER DEN ARENA-MOTOR (02.11.).
//
// Der Motor (public/mockups/battle-mode.engine.js) kennt seine Kaempfer nur beim NAMEN
// (`u.n`), nicht bei der Spieler-ID. Die PixelLab-Figuren liegen dagegen unter dem Slug der
// Spieler-ID (`player-0001-umbros` -> `public/sprites/figuren/umbros/`, Index
// data/generated/figuren-sprites.json, Leser lib/data/figurenSprites.ts). Dieses Skript baut
// die Bruecke einmal vorab: Name -> {Slug, Kantenlaenge, Rotationen, je Animationsart und
// Richtung die ERSTE passende Gruppe} und schreibt sie als kleines Datenskript nach
// public/mockups/battle-mode.figuren.js (setzt window.__ARENA_FIGUREN).
//
// Wie figurAnimation() in lib/data/figurenSprites.ts zaehlt die erste Gruppe im Index; nur
// wenn ihr eine Richtung fehlt, springt die naechste Gruppe derselben Art ein.
//
// Reine Anzeige-Daten: der Motor liest sie ausschliesslich in zeichneSprite()/figur(), nie in
// der Simulation. Neu bauen nach jedem Figuren-Export:
//   node scripts/baue-arena-figuren.mjs
// tests/arena-pixel-figuren.test.ts prueft, dass die eingecheckte Datei zum Index passt.
//
// STOFF JE SPIELER (Blut- und Treffer-Effekte, 07.12., docs/design/blut-effekte-bau-07-12.md): eine zweite Tabelle
// `window.__ARENA_STOFFE` fuer ALLE Spieler (nicht nur die mit PixelLab-Figur) -- welcher Stoff bei einem Treffer
// spritzt (rot, gruen, Oel, Glut ...), aus lib/battle/kreatur-stoff.ts plus data/figuren-stoff-overrides.json, dazu
// die Farbstufen je Stoff und die Sperre fuer Figuren mit eingebackenem Blut
// (data/generated/figuren-eingebackenes-blut.json, fehlt sie: leer). Ebenfalls reine Anzeige-Daten; die Datei gehoert
// nicht zum Eingabe-Hash des Vorlaufs (lib/battle/arena-eingabe-hash.ts hasht nur Engine und Rezepte).

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { STOFF_ART, STOFF_STANDARD, STOFFE, blutSperreJeSlug, pruefeUeberschreibung, stoffFuer } from "../lib/battle/kreatur-stoff.ts";

const hier = dirname(fileURLToPath(import.meta.url));
const wurzel = resolve(hier, "..");

export const ARENA_FIGUREN_ZIEL = resolve(wurzel, "public", "mockups", "battle-mode.figuren.js");
// HYROX-ARBEITSPOSEN (Nahkamera-PR, 08.11.): drei zusaetzliche, OPTIONALE Arten neben den vier
// Kampf-Grundarten -- nur bei Figuren gesetzt, fuer die eine eigene PixelLab-Animation bestellt
// wurde (s. docs/design/spurt-hyrox-nahkamera-08-11.md). Fehlt eine Figur in `a`, liest
// zeichnePixelFigur() im Motor den bestehenden "angriff"-Rueckfall -- bit-identisch zum
// Verhalten ohne diese drei Zeilen.
// "pfiff" (17.11.) gibt es nur beim Schiedsrichter (s. OFFIZIELLE unten).
const ARTEN = ["walk", "angriff", "treffer", "tod", "hyroxTechnik", "hyroxKletter", "hyroxKraft", "pfiff"];
// OFFIZIELLE (17.11.): Index-Eintraege, die KEIN Spieler sind (Slug beginnt mit "__", heute nur
// "__schiri", s. scripts/figuren-sprites-export.py). Sie stehen in der Tabelle unter ihrem Slug
// statt unter einem Spielernamen -- kein Spielername beginnt mit "__", der Motor holt sie gezielt
// (zeichneSchiri), Kader/Scouting/Galerie sehen sie nie.
export const istOffiziellerSlug = (slug) => String(slug).startsWith("__");

/**
 * @param {Record<string, {canvas:number, rotationen:string[], animationen:{name:string,kind:string,frames:number,dirs:string[]}[]}>} index
 * @param {{id:string,name:string}[]} spieler
 * @returns {Record<string, {s:string,c:number,r:string[],a:Record<string,Partial<Record<"east"|"south"|"north"|"south-east"|"north-east",[string,number]>>>}>}
 */
export function baueArenaFigurenTabelle(index, spieler) {
  const tabelle = {};
  const eintrag = (slug) => {
    const e = index[slug];
    const a = {};
    // Je Art UND Richtung die erste Gruppe, die diese Richtung hat: bei Draco etwa hat "walk"
    // nur einen Sued-Streifen, der Ost-Streifen steckt erst in "walk2". "north" ist optional
    // (Chris, 06.11.: echte Ruecken-Animation statt der Ost-Naeherung beim Nordlauf) — fehlt
    // sie einer Figur, liest zeichnePixelFigur() im Motor weiterhin die bisherige Ost-Naeherung.
    for (const art of ARTEN) {
      const je = {};
      // LAUFRICHTUNG (Chris, 13.12.): die Diagonalen (south-east, north-east; West ist Ost gespiegelt) stehen im Index unter
      // `diagonalDirs` der Gruppe. Nur wer sie hat (Stand 14.12.: 183 Figuren), bekommt die Eintraege; alle anderen bleiben bei vier Richtungen.
      for (const dir of ["east", "south", "north", "south-east", "north-east"]) {
        const gruppe = e.animationen.find((g) => g.kind === art && (g.dirs.includes(dir) || (g.diagonalDirs || []).includes(dir)));
        if (gruppe) je[dir] = [gruppe.name, gruppe.frames];
      }
      if (Object.keys(je).length) a[art] = je;
    }
    // Grundposen der Diagonalen (Stehen), nur wenn der Index acht Rotationen kennt.
    const diag = (e.rotationen8 || []).filter((d) => d === "south-east" || d === "north-east" || d === "south-west" || d === "north-west");
    return { s: slug, c: e.canvas, r: [...e.rotationen, ...diag], a };
  };
  const namen = [...spieler].sort((a, b) => a.id.localeCompare(b.id));
  for (const p of namen) {
    const treffer = /^player-\d+-(.+)$/.exec(String(p.id).toLowerCase());
    const slug = treffer ? treffer[1] : null;
    if (!slug || !index[slug]) continue;
    // Doppelte Namen: der erste (nach ID sortiert) gewinnt — heute gibt es keine Kollision
    // unter den Figuren-Spielern, der Test haelt das fest.
    if (tabelle[p.name]) continue;
    tabelle[p.name] = eintrag(slug);
  }
  for (const slug of Object.keys(index).sort()) {
    if (istOffiziellerSlug(slug)) tabelle[slug] = eintrag(slug);
  }
  return tabelle;
}

/**
 * Stoff-Tabelle fuer den Motor: `je` listet je Stoff die Spielernamen (der Standard `std` faellt weg, das ist die
 * grosse Mehrheit), `farben` eigene Farben einzelner Figuren, `pal` die Farbstufen je Stoff, `blut` je Spielername
 * die Ereignisse mit eingebackenem Blut ("t" Treffer, "d" Tod).
 * @param {{id:string,name:string,race?:string,subclasses?:string[]}[]} spieler
 * @param {{spieler?:Record<string,{stoff:string,farben?:string[]}>}} ueberschreibungen
 * @param {unknown} blutRoh Inhalt von data/generated/figuren-eingebackenes-blut.json (oder null)
 * @param {Record<string,{s:string}>} figurenTabelle Ergebnis von baueArenaFigurenTabelle (Name -> Slug)
 */
export function baueArenaStoffTabelle(spieler, ueberschreibungen, blutRoh, figurenTabelle) {
  const ue = (ueberschreibungen && ueberschreibungen.spieler) || {};
  for (const [id, e] of Object.entries(ue)) {
    const fehler = pruefeUeberschreibung(e);
    if (fehler) throw new Error(`data/figuren-stoff-overrides.json, ${id}: ${fehler}`);
  }
  const je = {};
  const farben = {};
  const gesehen = new Set();
  for (const p of [...spieler].sort((a, b) => a.id.localeCompare(b.id))) {
    if (gesehen.has(p.name)) continue; // doppelte Namen: der erste nach ID gewinnt (wie bei den Figuren)
    gesehen.add(p.name);
    const e = stoffFuer({ id: p.id, race: p.race, subclasses: p.subclasses }, ue);
    if (e.stoff !== STOFF_STANDARD) (je[e.stoff] ||= []).push(p.name);
    if (e.farben) farben[p.name] = e.farben;
  }
  for (const k of Object.keys(je)) je[k].sort();
  const sperre = blutSperreJeSlug(blutRoh);
  const blut = {};
  for (const name of Object.keys(figurenTabelle).sort()) {
    const slug = figurenTabelle[name].s;
    if (sperre[slug]) blut[name] = sperre[slug];
  }
  const pal = {};
  for (const st of STOFFE) pal[st] = STOFF_ART[st].zweit ? [...STOFF_ART[st].pal, ...STOFF_ART[st].zweit] : [...STOFF_ART[st].pal];
  const nass = STOFFE.filter((st) => STOFF_ART[st].nass);
  const trocken = STOFFE.filter((st) => STOFF_ART[st].trocken);
  const jeSortiert = {};
  for (const st of STOFFE) if (je[st]) jeSortiert[st] = je[st];
  return { std: STOFF_STANDARD, pal, nass, trocken, je: jeSortiert, farben, blut };
}

export function leseStoffZusatz() {
  const ueberschreibungen = JSON.parse(readFileSync(resolve(wurzel, "data", "figuren-stoff-overrides.json"), "utf8"));
  const blutPfad = resolve(wurzel, "data", "generated", "figuren-eingebackenes-blut.json");
  const blutRoh = existsSync(blutPfad) ? JSON.parse(readFileSync(blutPfad, "utf8")) : null;
  return { ueberschreibungen, blutRoh };
}

export function baueArenaFigurenQuelle(index, spieler, zusatz = leseStoffZusatz()) {
  const tabelle = baueArenaFigurenTabelle(index, spieler);
  const namen = Object.keys(tabelle).sort();
  const zeilen = namen.map((n) => `  ${JSON.stringify(n)}:${JSON.stringify(tabelle[n])}`);
  const stoffe = baueArenaStoffTabelle(spieler, zusatz.ueberschreibungen, zusatz.blutRoh, tabelle);
  const stoffZeilen = Object.entries(stoffe).map(([k, v]) => `  ${JSON.stringify(k)}:${JSON.stringify(v)}`);
  return [
    "// GENERIERT von scripts/baue-arena-figuren.mjs — nicht von Hand bearbeiten.",
    "// PixelLab-Figuren fuer den Arena-Motor: Spielername -> Ordner unter public/sprites/figuren/.",
    "// Reine Anzeige-Daten (zeichneSprite/figur), keine Simulation. Quelle: data/generated/figuren-sprites.json",
    "// + data/generated/oly-player-stats.json (Name <-> Spieler-ID).",
    "window.__ARENA_FIGUREN={",
    zeilen.join(",\n"),
    "};",
    "// Stoff des Treffer-Effekts je Spieler (Blut- und Treffer-Effekte 07.12.): lib/battle/kreatur-stoff.ts,",
    "// data/figuren-stoff-overrides.json, data/generated/figuren-eingebackenes-blut.json. Reine Anzeige.",
    "window.__ARENA_STOFFE={",
    stoffZeilen.join(",\n"),
    "};",
    "",
  ].join("\n");
}

export function leseArenaFigurenEingaben() {
  const index = JSON.parse(readFileSync(resolve(wurzel, "data", "generated", "figuren-sprites.json"), "utf8"));
  const spieler = JSON.parse(readFileSync(resolve(wurzel, "data", "generated", "oly-player-stats.json"), "utf8"));
  return { index, spieler };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { index, spieler } = leseArenaFigurenEingaben();
  const quelle = baueArenaFigurenQuelle(index, spieler);
  writeFileSync(ARENA_FIGUREN_ZIEL, quelle);
  const anzahl = Object.keys(baueArenaFigurenTabelle(index, spieler)).length;
  console.log(`battle-mode.figuren.js geschrieben: ${anzahl} Figuren, ${(quelle.length / 1024).toFixed(1)} KiB`);
}
