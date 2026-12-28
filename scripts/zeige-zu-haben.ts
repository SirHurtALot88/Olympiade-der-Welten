/**
 * PROBE „ZU HABEN“ (`docs/regeln/zu-haben.md`): was bekäme jedes unserer Teams in EINER Marktwoche angeboten, und sagt der Klub bei diesem Preis wirklich Ja?
 * Stempelt die nötigen Regeln auf eine KOPIE, lässt die KI-Klubs ihre Liste neu schreiben und rechnet dieselben Funktionen wie die Seite. Kein Saisonlauf.
 *
 *   OLY_APP_SQLITE_PATH=<Kopie> npx tsx scripts/zeige-zu-haben.ts [Kürzel ...]
 */
import { GET } from "@/app/api/transfermarkt/free-agents/route";
import type { GameState } from "@/lib/data/olyDataTypes";
import { antwortDerVerkaeuferKi, legeAngebotAn } from "@/lib/market/angebot-vorgang";
import { kiMarktListeAbschluss } from "@/lib/market/ki-markt-liste";
import type { TransfermarktFreeAgentItem } from "@/lib/market/transfermarkt-read-service";
import { zuHabenEintraege, zuHabenLage, zuHabenVorauswahl } from "@/lib/market/zu-haben-eintraege";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { stempleKiMarktListeNeuesSpiel } from "@/lib/resolve/ki-markt-liste";
import { stempleZuHabenNeuesSpiel } from "@/lib/resolve/zu-haben";

const persistence = createPersistenceService();
const saveId = persistence.listSaves()[0]!.saveId;

async function feed(teamId: string, seasonId: string): Promise<TransfermarktFreeAgentItem[]> {
  const url = `http://lokal/api/transfermarkt/free-agents?${new URLSearchParams({ saveId, seasonId, source: "sqlite", teamId, transferliste: "1", fullPool: "true" })}`;
  const antwort = await GET(new Request(url));
  const daten = (await antwort.json()) as { items?: TransfermarktFreeAgentItem[]; error?: string };
  if (!daten.items) throw new Error(daten.error ?? "kein Feed");
  return daten.items;
}

async function main() {
  const save = persistence.getSaveById(saveId)!;
  const { kiMarktListe: _k, zuHaben: _z, ...rest } = save.gameState.seasonState as GameState["seasonState"] & Record<string, unknown>;
  let gs: GameState = stempleZuHabenNeuesSpiel(stempleKiMarktListeNeuesSpiel({ ...save.gameState, seasonState: rest as GameState["seasonState"] }));
  gs = kiMarktListeAbschluss(gs, gs.matchdayState.matchdayId);
  persistence.saveSingleplayerState(saveId, gs, { status: save.status });
  gs = persistence.getSaveById(saveId)!.gameState;

  const nur = new Set(process.argv.slice(2));
  const teams = gs.teams.filter((t) => nur.size === 0 || nur.has(t.teamId));
  const anzahl = [0, 0, 0, 0];
  let geprueft = 0;
  let ja = 0;
  for (const team of teams) {
    const items = await feed(team.teamId, gs.season.id);
    const lage = zuHabenLage(gs, team.teamId);
    const roh = zuHabenVorauswahl(gs, team.teamId, items, lage);
    const eintraege = zuHabenEintraege(gs, team.teamId, roh, roh.map((r) => r.item), lage, 1);
    anzahl[eintraege.length]! += 1;
    console.log(`${team.teamId}: ${eintraege.length} (frei ${lage.frei.toFixed(1)} C, gelistet im Markt ${items.filter((i) => i.transferliste).length})`);
    for (const e of eintraege) {
      const disziplin = e.wahl.bester.disziplinId;
      console.log(`    ${e.item.name} von ${e.klub}: ${e.preis} C (ausgeschrieben ${e.item.transferliste!.richtpreis}, MW ${e.item.transferliste!.marktwert}) · ${e.grundKurz} · ${disziplin} ${e.wahl.bester.vorher}.→${e.wahl.bester.nachher}. · Haken: ${e.haken.titel}`);
      // Gezeigt = gebucht: ein Gebot in Höhe des gezeigten Preises muss der Klub annehmen.
      const gebot = legeAngebotAn(gs, { kaeuferTeamId: team.teamId, playerId: e.item.playerId, betrag: e.preis, anbieterart: "mensch" });
      if (!gebot.ok) {
        console.log(`      Gebot nicht möglich: ${gebot.grund}`);
        continue;
      }
      geprueft += 1;
      const urteil = antwortDerVerkaeuferKi(gebot.gameState, gebot.angebot, saveId);
      if (urteil.status === "angenommen") ja += 1;
      else console.log(`      Antwort: ${urteil.status} ${urteil.gegenBetrag ?? urteil.grund ?? ""}`);
    }
  }
  console.log(`\nTeams mit 0/1/2/3 Angeboten: ${anzahl.join("/")} (von ${teams.length}). Gebote zum gezeigten Preis: ${ja} von ${geprueft} angenommen.`);
}

void main();
