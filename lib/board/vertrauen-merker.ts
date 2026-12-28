/**
 * VERTRAUEN MERKEN (28.12., Tempo-Plan C, Doku `docs/regeln/vertrauen-aktuell.md`). Keine Spielregel: dieselben Werte, nur seltener gerechnet.
 *
 * `gleicheVorstandsVertrauenAb` rechnete bei JEDEM Speichern die Ziele aller Klubs. Hier merkt sich der Prozess zu einer Kennung (SHA-1 über alles,
 * was die Rechnung lesen kann) das errechnete Vertrauen. Ändert sich daran nichts (Einstellungen, Merkliste, Postfach, Aufstellung ...), wird nicht gerechnet.
 * Je Klub lässt sich nicht trennen: die Ziele messen Ränge über alle Klubs.
 *
 * Die Kennung nimmt ALLES aus dem Spielstand, außer den unten genannten Feldern. Ein neues Feld zählt also von selbst mit. Wer die Rechnung ein
 * ausgenommenes Feld lesen lässt, macht `tests/vertrauen-merker.test.ts` (Mitleser) rot und streicht es hier.
 *
 * Nur im Arbeitsspeicher, nichts im Spielstand. Rückweg `OLY_VERTRAUEN_MERKEN=aus` (rechnet wieder bei jedem Speichern).
 * `OLY_VERTRAUEN_MERKEN=pruefen`: rechnet bei jedem Treffer trotzdem, meldet eine Abweichung (`console.error`) und nimmt das frisch Gerechnete.
 */
import { createHash } from "node:crypto";

import type { GameState, TeamBoardConfidenceRecord } from "@/lib/data/olyDataTypes";
import { merkerAktiv } from "@/lib/foundation/rechen-merker";
import { istGebuendelt } from "@/lib/persistence/gesammelt-speichern";

export const NICHT_GELESEN = {
  spielstand: ["saveVersion", "appliedEventIds", "lastAppliedEventId", "playerBaselines", "baselineWriteGuardEvents", "ausruestung", "gameInboxItems", "merkliste", "logs", "mappingReport", "playerFormState", "playerRelationshipEvents", "transferListings"],
  saison: ["persistedSeasonDerivations", "matchdayResolveSnapshots", "spielerBeziehungen", "injuryEvents", "transferWishlist", "zeitungsArchiv"],
  spieler: [
    "portraitPath",
    "portraitUrl",
    "flavorDe",
    "flavorEn",
    "injuryHistory",
    "previousDisciplineRatings",
    "lastSeasonDisciplineValues",
    "currentDisciplineValues",
    "attributeSheetRatings",
    "lastOrganicProgression",
    "economyAfterUpgradePreview",
    "leistungsErwartung",
  ],
  aufstellung: ["entries"],
} as const;

const MERKPLAETZE = 8;
const gemerkt = new Map<string, Record<string, TeamBoardConfidenceRecord>>();
export const vertrauenMerkerZaehler = { gerechnet: 0, gemerkt: 0, abweichungen: 0 };

const schalter = () => (process.env.OLY_VERTRAUEN_MERKEN ?? "").trim().toLowerCase();

// GROSSE LISTEN (Spieler, Leistungen, Ergebnisse, Archiv): je Eintrag einmal gehasht und am Objekt gemerkt. Diese Einträge werden im Code nur
// NEU gebaut (Spread, `map`), nie im Objekt geändert; alles Kleine wird jedes Mal ganz gelesen.
const eintragsKennungen = new WeakMap<object, string>();
function listenKennungen(liste: readonly object[], projektion: (eintrag: object) => unknown = (e) => e): string {
  let alle = "";
  for (const eintrag of liste) {
    let kennung = eintragsKennungen.get(eintrag);
    if (!kennung) eintragsKennungen.set(eintrag, (kennung = createHash("sha1").update(JSON.stringify(projektion(eintrag))).digest("base64")));
    alle += kennung;
  }
  return alle;
}
const GROSSE_SAISON_LISTEN = ["playerDisciplinePerformances", "disciplineResults", "seasonSnapshots"];

function ohne(objekt: object, felder: readonly string[]): Record<string, unknown> {
  const rest: Record<string, unknown> = { ...(objekt as Record<string, unknown>) };
  for (const feld of felder) delete rest[feld];
  return rest;
}

export function vertrauenKennung(gameState: GameState): string {
  const hash = createHash("sha1");
  const nimm = (name: string, wert: unknown) => {
    hash.update(`\n${name}=`);
    hash.update(JSON.stringify(wert) ?? "");
  };
  for (const [name, wert] of Object.entries(gameState)) {
    if ((NICHT_GELESEN.spielstand as readonly string[]).includes(name) || name === "seasonState") continue;
    nimm(name, name === "players" ? listenKennungen(gameState.players, (p) => ohne(p, NICHT_GELESEN.spieler)) : wert);
  }
  for (const [name, wert] of Object.entries(gameState.seasonState)) {
    if ((NICHT_GELESEN.saison as readonly string[]).includes(name)) continue;
    if (name === "lineupDrafts" && Array.isArray(wert)) {
      nimm(name, (wert as object[]).map((aufstellung) => ohne(aufstellung, NICHT_GELESEN.aufstellung)));
    } else if (name === "boardConfidence" && wert) {
      // `berechnet` ist nur die Notiz des Abgleichs, die Rechnung liest sie nicht.
      nimm(name, Object.entries(wert as Record<string, object>).map(([key, eintrag]) => [key, ohne(eintrag, ["berechnet"])]));
    } else if (GROSSE_SAISON_LISTEN.includes(name) && Array.isArray(wert)) {
      nimm(name, listenKennungen(wert as object[]));
    } else {
      nimm(name, wert);
    }
  }
  return hash.digest("base64");
}

/** Das errechnete Vertrauen dieses Stands; `rechne` läuft nur, wenn sich an den gelesenen Daten etwas geändert hat. */
export function gemerktesVertrauen(gameState: GameState, rechne: () => Record<string, TeamBoardConfidenceRecord>): Record<string, TeamBoardConfidenceRecord> {
  const stufe = schalter();
  // Im Buchungsblock eines Spieltags (`mitRechenMerker`) ändert fast jedes Speichern Gelesenes (gemessen 3 Treffer von 47): dort spart die Kennung nichts.
  // Ebenso in der KI-Einkaufsrunde zur Saisonmitte (`gebuendeltSpeichern`): gemessen 0 Treffer von 95, die Kennung kostete nur Zeit.
  if (stufe === "aus" || ((merkerAktiv() || istGebuendelt()) && stufe !== "pruefen")) return rechne();
  const kennung = vertrauenKennung(gameState);
  const bekannt = gemerkt.get(kennung);
  if (bekannt) {
    vertrauenMerkerZaehler.gemerkt += 1;
    if (stufe !== "pruefen") return structuredClone(bekannt);
    const frisch = rechne();
    if (JSON.stringify(frisch) !== JSON.stringify(bekannt)) {
      vertrauenMerkerZaehler.abweichungen += 1;
      console.error("[vertrauen-merker] Abweichung: gemerktes und frisch gerechnetes Vertrauen sind verschieden");
    }
    return frisch;
  }
  const ergebnis = rechne();
  vertrauenMerkerZaehler.gerechnet += 1;
  gemerkt.set(kennung, structuredClone(ergebnis));
  if (gemerkt.size > MERKPLAETZE) gemerkt.delete(gemerkt.keys().next().value!);
  return ergebnis;
}

/** Nur für Tests. */
export function vergesseVertrauen(): void {
  gemerkt.clear();
}
