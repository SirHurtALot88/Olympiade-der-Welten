/**
 * MONATSDECKEL FÜR DEN CLAUDE-DRAFT (Chris 18.12.: „Monatsdeckel 100 $ mit Zähler, bei Erreichen Rückfall und Inbox-Meldung“).
 *
 * Der Zähler liegt NICHT im Spielstand (der Verbrauch gehört dem Server, nicht einer Liga), sondern in einer kleinen JSON-Datei
 * neben der SQLite (`<Ordner der SQLite>/ki-draft-claude-verbrauch.json`, Volume `oly-data`, überlebt Deploys). Ein Monat = ein
 * Kalendermonat in UTC; mit dem Monatswechsel beginnt der Zähler bei 0. Geschrieben wird atomar (Datei + rename).
 *
 * Preise je Million Token (Stand 11/2026, `claude-api`-Skill), über `OLY_KI_DRAFT_CLAUDE_PREIS_EIN` / `_AUS` änderbar.
 * Deckel über `OLY_KI_DRAFT_CLAUDE_DECKEL_USD` (Standard 100). Die Prüfung vor einer Anfrage rechnet nur, was schon gebucht ist;
 * eine Runde mit 20 gleichzeitigen Anfragen kann den Deckel um höchstens ihre eigenen Kosten (wenige Cent) überschreiten.
 */
import fs from "node:fs";
import path from "node:path";

export const CLAUDE_DRAFT_DECKEL_USD_STANDARD = 100;

/** [Eingabe, Ausgabe] in Dollar je Million Token. */
const PREISE: Record<string, [number, number]> = {
  "claude-haiku-5-5": [0.1, 0.5],
  "claude-sonnet-5-6": [2, 10],
  "claude-sonnet-5-5": [2, 10],
  "claude-sonnet-5": [2, 10],
  "claude-opus-5-5": [4, 20],
};

export type ClaudeDraftVerbrauch = {
  /** "JJJJ-MM" (UTC). */
  monat: string;
  ausgegebenUsd: number;
  aufrufe: number;
  fehler: number;
  tokensEin: number;
  tokensAus: number;
  /** Wann der Deckel in diesem Monat zuerst erreicht wurde (ISO), sonst null. */
  deckelErreichtAm: string | null;
};

export function monatsSchluessel(jetzt: Date = new Date()): string {
  return jetzt.toISOString().slice(0, 7);
}

export function deckelUsd(): number {
  const wert = Number(process.env.OLY_KI_DRAFT_CLAUDE_DECKEL_USD);
  return Number.isFinite(wert) && wert > 0 ? wert : CLAUDE_DRAFT_DECKEL_USD_STANDARD;
}

export function verbrauchsDatei(): string {
  const ausdruecklich = process.env.OLY_KI_DRAFT_CLAUDE_VERBRAUCH_DATEI;
  if (ausdruecklich) return ausdruecklich;
  const sqlite = process.env.OLY_APP_SQLITE_PATH || path.join(process.cwd(), "data", "persistence", "oly-app.sqlite");
  return path.join(path.dirname(sqlite), "ki-draft-claude-verbrauch.json");
}

export function kostenUsd(modell: string, tokensEin: number, tokensAus: number): number {
  const preis = PREISE[modell] ?? PREISE["claude-sonnet-5-5"]!;
  const ein = Number(process.env.OLY_KI_DRAFT_CLAUDE_PREIS_EIN) || preis[0];
  const aus = Number(process.env.OLY_KI_DRAFT_CLAUDE_PREIS_AUS) || preis[1];
  return (tokensEin * ein + tokensAus * aus) / 1e6;
}

function leer(monat: string): ClaudeDraftVerbrauch {
  return { monat, ausgegebenUsd: 0, aufrufe: 0, fehler: 0, tokensEin: 0, tokensAus: 0, deckelErreichtAm: null };
}

/** Der Stand des laufenden Monats (nie ein alter Monat; fehlende oder kaputte Datei = Monat beginnt bei 0). */
export function leseVerbrauch(jetzt: Date = new Date()): ClaudeDraftVerbrauch {
  const monat = monatsSchluessel(jetzt);
  try {
    const roh = JSON.parse(fs.readFileSync(verbrauchsDatei(), "utf8")) as Partial<ClaudeDraftVerbrauch>;
    if (roh.monat !== monat) return leer(monat);
    return {
      monat,
      ausgegebenUsd: Number(roh.ausgegebenUsd) || 0,
      aufrufe: Number(roh.aufrufe) || 0,
      fehler: Number(roh.fehler) || 0,
      tokensEin: Number(roh.tokensEin) || 0,
      tokensAus: Number(roh.tokensAus) || 0,
      deckelErreichtAm: typeof roh.deckelErreichtAm === "string" ? roh.deckelErreichtAm : null,
    };
  } catch {
    return leer(monat);
  }
}

function schreibe(stand: ClaudeDraftVerbrauch): void {
  const datei = verbrauchsDatei();
  try {
    fs.mkdirSync(path.dirname(datei), { recursive: true });
    const tmp = `${datei}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(stand, null, 2));
    fs.renameSync(tmp, datei);
  } catch (fehler) {
    // Ein nicht schreibbarer Zähler darf den Draft nie anhalten, wohl aber laut werden.
    console.warn("[claude-draft] Verbrauchszähler nicht geschrieben:", fehler instanceof Error ? fehler.message : fehler);
  }
}

/** Ist der Deckel dieses Monats erreicht? Der Zähler dazu wird mitgeliefert. */
export function deckelErreicht(jetzt: Date = new Date()): { erreicht: boolean; verbrauch: ClaudeDraftVerbrauch; deckel: number } {
  const verbrauch = leseVerbrauch(jetzt);
  const deckel = deckelUsd();
  return { erreicht: verbrauch.ausgegebenUsd >= deckel, verbrauch, deckel };
}

/** Bucht einen Aufruf (auch einen fehlgeschlagenen, dann ohne Token). Gibt den neuen Stand zurück. */
export function bucheAufruf(
  eingabe: { modell: string; tokensEin: number; tokensAus: number; fehler?: boolean },
  jetzt: Date = new Date(),
): ClaudeDraftVerbrauch {
  const stand = leseVerbrauch(jetzt);
  stand.aufrufe += 1;
  if (eingabe.fehler) stand.fehler += 1;
  stand.tokensEin += eingabe.tokensEin;
  stand.tokensAus += eingabe.tokensAus;
  stand.ausgegebenUsd = Math.round((stand.ausgegebenUsd + kostenUsd(eingabe.modell, eingabe.tokensEin, eingabe.tokensAus)) * 1e6) / 1e6;
  if (!stand.deckelErreichtAm && stand.ausgegebenUsd >= deckelUsd()) stand.deckelErreichtAm = jetzt.toISOString();
  schreibe(stand);
  return stand;
}
