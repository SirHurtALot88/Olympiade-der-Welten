/**
 * WÄCHTER GEGEN UNBEGRENZTE CSS-REGELN (23.12.).
 *
 * Ein Stilblatt, das eine Seite importiert, bleibt geladen, wenn man die Seite wieder verlässt. Die Weltkarte nannte
 * ihre Wurzel `.wk`, so hieß auch jedes Wertkästchen in `globals.css`: nach dem Besuch der Karte waren Profil, Kader
 * und Saisonstand zerschossen, bis man neu lud. Deshalb gilt:
 *
 *   1. Eine nackte Klassenregel (`.name`, `.name:hover`) steht nur in EINEM Blatt.
 *   2. Außerhalb von `globals.css`/`z-skala.css` hat jede Regel eine Klasse, ID oder ein Attribut (kein `button {}`).
 *   3. Jede Regel der Weltkarte beginnt mit `.wkarte`.
 *   4. Keine NEUE nackte Regel mit ein oder zwei Buchstaben: `.rr` (Ausrüstung) traf die Rangzelle `span.rr` im
 *      Saisonstand. Regel 1 sieht das nicht, weil die fremde Regel dort nicht nackt ist.
 *   5. Was die Karriereenden mit den Krediten an Klassennamen teilen, gilt nur unter `.kre`.
 *   6. Eine nackte Klasse eines Seitenblatts ist in keinem anderen Blatt Zusatzklasse (`.zeile.name`): sonst bekommt
 *      das Element die ganze Seitenschale. Die Ausrüstung hieß `.aus` wie jede „läuft aus“-Markierung (24.12.: Kaderkarten
 *      zu hohen schwarzen Kästen), die Einstellungen `.ein` wie „Einnahme“.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import postcss from "postcss";
import { describe, expect, it } from "vitest";

const WURZEL = process.cwd();
const UEBERALL_GELADEN = new Set(["app/globals.css", "app/z-skala.css"]);

/** Absichtlich geteilte Klassen: beide Blätter gehören zum selben Baustein. Nur mit Grund erweitern. */
const BEKANNT_GETEILT: Record<string, string> = {
  "app-shell": "die Scout-Planung passt die App-Schale an",
  "elm": "Einsatzliste: Grundblatt und Optik-Blatt",
  "elm-toast": "Einsatzliste: Grundblatt und Optik-Blatt",
  "foundation-shell-layout": "die Broadcast-Schale stellt das Layout um",
  "saisonstand-look-schalter": "derselbe Umschalter in Saisonstand und Training",
  "saisonstand-look-schalter__knopf": "derselbe Umschalter in Saisonstand und Training",
  "sm-railknopf": "Startseite: Grundblatt und App-Anpassung",
  "sm-sp": "Startseite: Grundblatt und App-Anpassung",
  "spr": "Spielerprofil und sein Reiter Vergleich",
};

function cssDateien(ordner: string): string[] {
  return readdirSync(join(WURZEL, ordner), { withFileTypes: true }).flatMap((eintrag) => {
    const pfad = join(ordner, eintrag.name);
    if (eintrag.isDirectory()) return cssDateien(pfad);
    return eintrag.name.endsWith(".css") ? [relative(WURZEL, join(WURZEL, pfad)).split(sep).join("/")] : [];
  });
}

function selektoren(datei: string): string[] {
  const alle: string[] = [];
  postcss.parse(readFileSync(join(WURZEL, datei), "utf8")).walkRules((regel) => {
    const eltern = regel.parent;
    if (eltern?.type === "atrule" && /keyframes$/.test((eltern as { name: string }).name)) return;
    alle.push(...regel.selectors.map((s) => s.trim()));
  });
  return alle;
}

const BLAETTER = [...cssDateien("app"), ...cssDateien("components")].map((datei) => ({ datei, selektoren: selektoren(datei) }));
const NACKTE_KLASSE = /^\.([A-Za-z_][\w-]*)(?:::?[\w-]+(?:\([^)]*\))?)*$/;

describe("CSS: keine Regel greift in fremde Seiten", () => {
  it("findet die Stilblätter", () => {
    expect(BLAETTER.length).toBeGreaterThan(50);
  });

  it("eine nackte Klassenregel steht nur in einem Blatt", () => {
    const orte = new Map<string, Set<string>>();
    for (const blatt of BLAETTER) {
      for (const selektor of blatt.selektoren) {
        const klasse = NACKTE_KLASSE.exec(selektor)?.[1];
        if (!klasse) continue;
        orte.set(klasse, (orte.get(klasse) ?? new Set()).add(blatt.datei));
      }
    }
    const doppelt = [...orte]
      .filter(([klasse, dateien]) => dateien.size > 1 && !(klasse in BEKANNT_GETEILT))
      .map(([klasse, dateien]) => `.${klasse}: ${[...dateien].join(", ")}`);
    expect(doppelt).toEqual([]);
  });

  it("außerhalb der globalen Blätter gibt es keine Regel nur auf Elementnamen", () => {
    const offen = BLAETTER.filter((b) => !UEBERALL_GELADEN.has(b.datei)).flatMap((b) =>
      b.selektoren.filter((s) => !/[.#[]/.test(s)).map((s) => `${b.datei}: ${s}`),
    );
    expect(offen).toEqual([]);
  });

  it("keine neue nackte Regel mit ein oder zwei Buchstaben", () => {
    // Bestand vom 23.12.; hier nichts Neues eintragen, sondern die Klasse länger benennen oder begrenzen.
    const bestand = new Set(["bl", "gg", "ov", "rk", "vf", "te", "sm", "bc", "sb", "wr", "zq"]);
    const offen = BLAETTER.filter((b) => !UEBERALL_GELADEN.has(b.datei)).flatMap((b) =>
      b.selektoren
        .filter((s) => {
          const klasse = NACKTE_KLASSE.exec(s)?.[1];
          return klasse != null && klasse.length <= 2 && !bestand.has(klasse);
        })
        .map((s) => `${b.datei}: ${s}`),
    );
    expect(offen).toEqual([]);
  });

  it("eine nackte Seitenklasse ist in keinem anderen Blatt Zusatzklasse", () => {
    // Bestand vom 24.12., gewollt geteilt oder ohne Kasten; hier nichts Neues eintragen, sondern die Wurzel länger benennen.
    const bestand = new Set(["app-shell", "bc", "bc-blatt--modal", "bl", "fin", "is-acht", "is-minus", "is-null", "is-plus", "oly-spielende", "spr"]);
    const nackt = new Map<string, Set<string>>();
    const zusatz = new Map<string, Set<string>>();
    const merke = (karte: Map<string, Set<string>>, klasse: string, datei: string) => karte.set(klasse, (karte.get(klasse) ?? new Set()).add(datei));
    for (const blatt of BLAETTER) {
      for (const selektor of blatt.selektoren) {
        const klasse = NACKTE_KLASSE.exec(selektor)?.[1];
        if (klasse && !UEBERALL_GELADEN.has(blatt.datei)) merke(nackt, klasse, blatt.datei);
        for (const glied of selektor.replace(/\([^)]*\)/g, "").split(/[\s>+~]+/)) {
          for (const [, weitere] of [...glied.matchAll(/\.([A-Za-z_][\w-]*)/g)].slice(1)) merke(zusatz, weitere, blatt.datei);
        }
      }
    }
    const offen = [...nackt]
      .filter(([klasse]) => !bestand.has(klasse))
      .flatMap(([klasse, dateien]) => [...(zusatz.get(klasse) ?? [])].filter((d) => !dateien.has(d)).map((d) => `.${klasse} (${[...dateien].join(", ")}) als Zusatzklasse in ${d}`));
    expect(offen).toEqual([]);
  });

  it("Karriereenden: mit den Krediten geteilte Klassen gelten nur unter .kre", () => {
    const klassen = (s: string) => [...s.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]);
    const blatt = (datei: string) => BLAETTER.find((b) => b.datei === datei)!.selektoren;
    const kredite = new Set(blatt("app/foundation/finances/kredite-modern.css").flatMap(klassen));
    const offen = blatt("app/foundation/karriereenden/karriereenden.css").filter((s) => {
      const [erste, zweite] = klassen(s);
      return erste !== "kre" && kredite.has(erste) && (!zweite || kredite.has(zweite));
    });
    expect(offen).toEqual([]);
  });

  it("jede Regel der Weltkarte beginnt mit .wkarte", () => {
    const karte = BLAETTER.find((b) => b.datei === "app/foundation/weltkarte/weltkarte.css");
    expect(karte).toBeDefined();
    expect(karte!.selektoren.filter((s) => !/^\.wkarte(?![\w])/.test(s))).toEqual([]);
  });
});
