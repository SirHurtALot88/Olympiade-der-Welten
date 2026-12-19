/**
 * Sichtprüfung Scouting-Aufträge (13.12.): holt den Spielstand aus dem Abbild (Kopie!) und legt für Chris' Team Beispiel-Aufträge an,
 * die ein paar Spieltage laufen. Schreibt zwei Dateien für das Harness (`aufnahme-scout-auftraege-13-12.mjs`), das Abbild bleibt unberührt:
 *   echt.json    Office-Stufe wie im Spielstand (heute 0): ein Auftrag, einen Platz.
 *   buero3.json  nur für das Bild: Office Stufe 3 gesetzt, drei Aufträge (Mensch, Mensch, Chefscout), zwei Plätze belegt plus Gebühr.
 * Aufruf: OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 npx tsx scripts/scout-auftraege-vorbereiten.ts <ordner> [teamId]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { GameState } from "@/lib/data/olyDataTypes";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { stempleScoutTempo } from "@/lib/resolve/scout-tempo";
import { stempleScoutTrupp } from "@/lib/resolve/scout-trupp";
import { fuehreScoutAuftraegeAus, legeScoutAuftragAn } from "@/lib/scouting/scout-auftraege";

const ordner = path.resolve(process.argv[2] ?? "/tmp/scout-auftraege");
const teamId = process.argv[3] ?? "D-P";
mkdirSync(ordner, { recursive: true });

const persistence = createPersistenceService();
const eintrag = (persistence as unknown as { listSaves: () => Array<{ id?: string; saveId?: string }> }).listSaves()[0]!;
// Vierter Parameter: Spielstand-Kennung (sonst der erste der Liste); so lässt sich der Stand von Chris' aktuellem Team wählen.
const saveId = process.argv[4] ?? (eintrag.id ?? eintrag.saveId)!;
// Wie beim Laden: der Tempo-Stempel wird nachgezogen (19.12.: „neu“ wird ab dem nächsten Spieltag zu „schnell“).
const roh = stempleScoutTrupp(stempleScoutTempo(persistence.getSaveById(saveId)!.gameState as GameState));

function lege(gs: GameState, eingabe: Parameters<typeof legeScoutAuftragAn>[2]): GameState {
  const r = legeScoutAuftragAn(gs, teamId, eingabe);
  if (!r.ok) throw new Error(`Anlegen scheiterte: ${r.fehler}`);
  return r.gameState;
}
function laufe(gs: GameState, von: number, bis: number): GameState {
  let next = gs;
  for (let n = von; n <= bis; n += 1) next = fuehreScoutAuftraegeAus(next, { matchdayId: `matchday-${n}` });
  return next;
}
function mitBuero(gs: GameState, stufe: number): GameState {
  const alt = gs.seasonState.teamFacilities?.[teamId]?.facilities ?? {};
  return {
    ...gs,
    seasonState: {
      ...gs.seasonState,
      teamFacilities: {
        ...(gs.seasonState.teamFacilities ?? {}),
        [teamId]: { ...(gs.seasonState.teamFacilities?.[teamId] ?? { teamId, seasonId: gs.season.id }), facilities: { ...alt, scouting_office: { ...(alt.scouting_office ?? {}), level: stufe, enabled: true, conditionPct: 100 } } },
      },
    } as GameState["seasonState"],
  };
}

// Echt: ein Auftrag, Office wie im Spielstand.
// (Hat das Team schon einen Auftrag von Hand, wie im Live-Stand vom 18.12., bleibt es dabei; es laufen nur ein paar Spieltage weiter.)
const hatAuftrag = (gs: GameState) => (gs.seasonState.scoutAuftraegeByTeamId?.[teamId]?.auftraege.length ?? 0) > 0;
let echt = hatAuftrag(roh) ? roh : lege(roh, { bereich: { art: "achse", achse: "pow", ab: 55 }, staerken: [{ art: "disziplin", disziplinId: "tdm", stufe: "stark" }], filter: { marktwertBis: 35, gehaltBis: 9 } });
echt = laufe(echt, hatAuftrag(roh) ? 10 : 7, 13);
writeFileSync(path.join(ordner, "echt.json"), JSON.stringify({ gameState: echt, teamId }));

// Büro 3 (nur Bild): drei Aufträge, zwei Plätze belegt plus der Chefscout verdrängt.
let b3 = mitBuero(roh, 3);
if (!hatAuftrag(b3)) b3 = lege(b3, { bereich: { art: "achse", achse: "pow", ab: 55 }, staerken: [{ art: "disziplin", disziplinId: "tdm", stufe: "stark" }], filter: { marktwertBis: 35, gehaltBis: 9 } });
b3 = lege(b3, { quelle: "chefscout", bereich: { art: "disziplin", disziplinId: "wettessen", stufe: "stark" }, filter: { marktwertBis: 25, gehaltBis: 7 } });
b3 = laufe(b3, hatAuftrag(roh) ? 10 : 7, 13);
writeFileSync(path.join(ordner, "buero3.json"), JSON.stringify({ gameState: b3, teamId }));
console.log("fertig", ordner, saveId, teamId);
