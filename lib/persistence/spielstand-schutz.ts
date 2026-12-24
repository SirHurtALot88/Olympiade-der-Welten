/**
 * SPIELSTAND-SCHUTZ (24.12., Umbauplan Schritt 2, Server-Schalter `OLY_SPIELSTAND_SCHUTZ`).
 *
 *  - `aus`         wie vorher: veraltete Stände werden nur im gemeinsamen Raum abgewiesen.
 *  - `beobachten`  Standard: es wird nichts zusätzlich abgewiesen oder verworfen. Was `scharf` abgewiesen oder verworfen hätte,
 *                  steht im Protokoll (`[spielstand-schutz]` im Server-Log, Datei `spielstand-schutz.log` neben der Datenbank,
 *                  Zähler in `/api/health`).
 *  - `scharf`      jeder veraltete Schreibvorgang wird abgewiesen, ein abgebrochener gebündelter Ablauf schreibt nichts.
 *
 * Der Riegel im gemeinsamen Raum (`koop-schreibkonflikt.ts`) gilt in allen drei Stufen unverändert.
 */
import { appendFileSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

import { getDatabasePath } from "@/lib/persistence/sqlite";

export type SpielstandSchutzStufe = "aus" | "beobachten" | "scharf";

export function spielstandSchutzStufe(): SpielstandSchutzStufe {
  const wert = process.env.OLY_SPIELSTAND_SCHUTZ?.trim().toLowerCase();
  return wert === "aus" || wert === "scharf" ? wert : "beobachten";
}

export type SpielstandSchutzFall = {
  /**
   * `veraltet`: der Schreibende hatte einen älteren Stand gelesen. `dazwischen`: zwischen Prüfen und Schreiben hat ein anderer
   * Prozess gespeichert. `abbruch`: ein gebündelter Ablauf brach ab, sein halber Stand würde bzw. wurde nicht geschrieben.
   */
  art: "veraltet" | "dazwischen" | "abbruch";
  saveId: string;
  geleseneVersion?: number;
  gespeicherteVersion?: number;
  grund?: string;
};

export type SpielstandSchutzMeldung = SpielstandSchutzFall & { zeit: string; stufe: SpielstandSchutzStufe; weg: string[] };

const HOECHSTE_DATEIGROESSE = 256 * 1024;

export function spielstandSchutzProtokollPfad(): string {
  return path.join(path.dirname(getDatabasePath()), "spielstand-schutz.log");
}

function leseZeilen(): string[] {
  try {
    return readFileSync(spielstandSchutzProtokollPfad(), "utf8").split("\n").filter(Boolean);
  } catch {
    return [];
  }
}

/** Vermerkt einen Fall. Darf nie selbst einen Schreibvorgang scheitern lassen. */
export function meldeSpielstandSchutz(fall: SpielstandSchutzFall): void {
  const meldung: SpielstandSchutzMeldung = {
    zeit: new Date().toISOString(),
    stufe: spielstandSchutzStufe(),
    ...fall,
    // Die ersten Aufrufer: daran erkennt man, welcher Weg mit altem Stand schreibt.
    weg: (new Error().stack ?? "").split("\n").slice(2, 12).map((zeile) => zeile.trim()),
  };
  console.warn(`[spielstand-schutz] ${JSON.stringify(meldung)}`);
  try {
    const datei = spielstandSchutzProtokollPfad();
    appendFileSync(datei, `${JSON.stringify(meldung)}\n`);
    if (statSync(datei).size > HOECHSTE_DATEIGROESSE) {
      const zeilen = leseZeilen();
      writeFileSync(datei, `${zeilen.slice(Math.floor(zeilen.length / 2)).join("\n")}\n`);
    }
  } catch {
    // Volle Platte oder fehlendes Verzeichnis: die Zeile im Server-Log steht trotzdem.
  }
}

export function leseSpielstandSchutzMeldungen(): SpielstandSchutzMeldung[] {
  return leseZeilen().flatMap((zeile) => {
    try {
      return [JSON.parse(zeile) as SpielstandSchutzMeldung];
    } catch {
      return [];
    }
  });
}

/** Für `/api/health`: von außen sichtbar, ob es Fälle gab (ohne Spielstand-Inhalt). */
export function spielstandSchutzStand() {
  const meldungen = leseSpielstandSchutzMeldungen();
  const letzte = meldungen.at(-1);
  return {
    stufe: spielstandSchutzStufe(),
    meldungen: meldungen.length,
    letzte: letzte
      ? { zeit: letzte.zeit, art: letzte.art, geleseneVersion: letzte.geleseneVersion, gespeicherteVersion: letzte.gespeicherteVersion, weg: letzte.weg.slice(0, 4) }
      : null,
  };
}
