// ===================================================================================
// KAMPFROLLEN FUER DEN MOTOR (TDM-Benchmark P2, 13.12.): erzeugt, nicht von Hand abgeschrieben.
//
// Quelle ist data/generated/kampfrollen.json (Rolle + Waffe je Figur, von Chris korrigierbar). Der Motor
// (public/mockups/battle-mode.engine.js) ist plain JS ohne Modul-Import; deshalb schreibt dieses Skript
// die Tabelle als Block zwischen zwei Marker in das Engine-Modul arena-engine/20-01 (gleiches Muster wie
// scripts/generiere-kampf-archetyp-daten.ts). Danach `node scripts/engine-zusammensetzen.mjs`.
//
//   node scripts/generiere-kampfrollen.mjs              -> Block auf die Konsole
//   node scripts/generiere-kampfrollen.mjs --schreiben  -> Block ins Modul 20-01 schreiben
//   node scripts/generiere-kampfrollen.mjs --pruefen    -> Exit 1, wenn JSON ungueltig oder Modul nicht aktuell
// ===================================================================================
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const JSON_PFAD = path.join(WURZEL, "data/generated/kampfrollen.json");
export const MODUL_PFAD = path.join(WURZEL, "arena-engine/20-01-kern-skill-schema-kader-archetypen.js");
export const STATS_PFAD = path.join(WURZEL, "data/generated/oly-player-stats.json");
/** Die Tags (Unterklassen), die heilen. Dieselbe Liste wie `HEILER` im Motor (arena-engine/20-01); der Test haelt beide gleich. */
export const HEILER_TAGS = ["Cleric", "Healer", "Shaman", "Druid"];
export const MARKER_AUF = "  // <<< GENERIERT: kampfrollen — nicht von Hand ändern";
export const MARKER_ZU = "  // >>> ENDE GENERIERT: kampfrollen";

/** Liest und prueft die Datei; wirft bei einem Fehler mit einer lesbaren Meldung (wer korrigiert, soll sofort sehen, was nicht stimmt). */
export function ladeKampfrollen() {
  const daten = JSON.parse(readFileSync(JSON_PFAD, "utf8"));
  const rollen = new Set(daten.rollen);
  const waffen = new Set(daten.waffen);
  if (rollen.size !== 5) throw new Error("kampfrollen.json: genau fuenf Rollen erwartet (nahkampf, fernkampf, magie, heiler, assassine).");
  for (const [name, e] of Object.entries(daten.figuren)) {
    if (!rollen.has(e.rolle)) throw new Error(`kampfrollen.json: "${name}" hat die unbekannte Rolle "${e.rolle}".`);
    if (!waffen.has(e.waffe)) throw new Error(`kampfrollen.json: "${name}" hat die unbekannte Waffe "${e.waffe}".`);
    if (typeof e.sicher !== "boolean") throw new Error(`kampfrollen.json: "${name}" braucht sicher: true oder false.`);
  }
  return daten;
}

/**
 * MISCHROLLEN (Chris, 13.12.): die Tags geben die Heilung, das Bild die Kampfart. Diese Auswertung folgt aus den Tags:
 *  - mischrollen: Heiler-Tag, Rolle nicht "heiler" (z. B. Paladin: Nahkampf, heilt)
 *  - reinHeiler:  Heiler-Tag und Rolle "heiler" (Priester)
 *  - ohneTag:     Rolle "heiler" ohne Heiler-Tag (nur die Ausnahmen aus "heilerOhneTag", im Kampf heilen sie nicht)
 *  - ohneEintrag: Heiler-Tag, aber nicht in der Datei (heilen trotzdem; die Rolle ist dann das alte Raten "heiler")
 */
export function heilerAbgleich(daten = ladeKampfrollen()) {
  const stats = JSON.parse(readFileSync(STATS_PFAD, "utf8"));
  const tags = new Set(HEILER_TAGS);
  /** @type {{ mischrollen: [string, string][], reinHeiler: string[], ohneTag: string[], ohneEintrag: string[] }} */
  const r = { mischrollen: [], reinHeiler: [], ohneTag: [], ohneEintrag: [] };
  for (const s of stats) {
    const hatTag = (s.subclasses || []).some((x) => tags.has(x));
    const e = daten.figuren[s.name];
    if (!e) { if (hatTag) r.ohneEintrag.push(s.name); continue; }
    if (hatTag && e.rolle === "heiler") r.reinHeiler.push(s.name);
    else if (hatTag) r.mischrollen.push([s.name, e.rolle]);
    else if (e.rolle === "heiler") r.ohneTag.push(s.name);
  }
  return r;
}

/** Fehlermeldungen, wenn die Datei der Mischrollen-Regel widerspricht (leer = in Ordnung). */
export function heilerFehler(daten = ladeKampfrollen()) {
  const erlaubt = new Set(daten.heilerOhneTag || []);
  return heilerAbgleich(daten).ohneTag.filter((n) => !erlaubt.has(n)).map((n) => `"${n}" hat die Rolle heiler, aber kein Heiler-Tag und steht nicht in "heilerOhneTag".`);
}

export function blockBauen(daten = ladeKampfrollen()) {
  const zeilen = Object.keys(daten.figuren)
    .sort((a, b) => a.localeCompare(b, "en"))
    .map((n) => `    ${JSON.stringify(n)}:[${JSON.stringify(daten.figuren[n].rolle)},${JSON.stringify(daten.figuren[n].waffe)}]`);
  return [
    MARKER_AUF,
    "  // Erzeugt von scripts/generiere-kampfrollen.mjs aus data/generated/kampfrollen.json (Rolle, Waffe je Spielername).",
    "  // Wer hier etwas von Hand ändert, verliert es beim nächsten Lauf; Korrekturen gehören in die JSON-Datei.",
    `  const KAMPFROLLEN={\n${zeilen.join(",\n")}\n  };`,
    MARKER_ZU,
  ].join("\n");
}

function neuerModulText(alt, block) {
  const iAuf = alt.indexOf(MARKER_AUF);
  const iZu = alt.indexOf(MARKER_ZU);
  if (iAuf === -1 || iZu === -1) throw new Error(`generiere-kampfrollen: Marker nicht gefunden in ${MODUL_PFAD}.`);
  return alt.slice(0, iAuf) + block + alt.slice(iZu + MARKER_ZU.length);
}

/** true, wenn der Block im Modul genau dem entspricht, was die JSON-Datei ergibt. */
export function modulAktuell() {
  const alt = readFileSync(MODUL_PFAD, "utf8");
  return neuerModulText(alt, blockBauen()) === alt;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = process.argv.slice(2);
  if (arg.includes("--pruefen")) {
    const fehler = heilerFehler();
    if (fehler.length) {
      console.error("Kampfrollen: Mischrollen-Regel verletzt (das Heiler-Tag gibt die Heilung, Rolle heiler nur mit Tag):\n" + fehler.join("\n"));
      process.exit(1);
    }
    if (!modulAktuell()) {
      console.error("Kampfrollen: das Engine-Modul 20-01 passt nicht zu data/generated/kampfrollen.json. Lauf: node scripts/generiere-kampfrollen.mjs --schreiben && node scripts/engine-zusammensetzen.mjs");
      process.exit(1);
    }
    console.log("Kampfrollen: Modul 20-01 ist aktuell.");
  } else if (arg.includes("--schreiben")) {
    const alt = readFileSync(MODUL_PFAD, "utf8");
    writeFileSync(MODUL_PFAD, neuerModulText(alt, blockBauen()), "utf8");
    console.log(`Geschrieben nach ${MODUL_PFAD}.`);
  } else {
    console.log(blockBauen());
  }
}
