/**
 * VERMITTLER ZUM GEGENLESEN (27.12., Paket KM4, `docs/regeln/vermittler-bieter.md`): zehn Verkaufsversuche des aktiven Teams nacheinander im
 * Fenster zur Saisonmitte. Jede Zusage wird gleich gebucht, der nächste Versuch sieht den neuen Stand; am Ende die Kasse je Liga. Läuft auf einer KOPIE; Stempel und Klub-Pläne
 * entstehen in der Kopie, der Server-Spielstand wird nie berührt.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite OLY_TEAM_ID=V-W npx tsx scripts/zeige-vermittler.ts
 */
import { aktualisiereKlubPlaene } from "@/lib/ai/klub-plan";
import type { GameState } from "@/lib/data/olyDataTypes";
import { bucheVermittler } from "@/lib/market/spielervermittler";
import { sucheVermittlerAngebote } from "@/lib/market/spielervermittler-markt";
import { executeLocalTransfermarktBuy, executeLocalTransfermarktSell } from "@/lib/market/transfermarkt-local-service";
import { legeVermittlerAngebote } from "@/lib/market/vermittler-angebot";
import { vermittlerBieterAnsicht } from "@/lib/market/vermittler-ansicht";
import { vermittlerGebuehrAuf } from "@/lib/market/verkaufs-chance";
import { mindestGehaltImWechsel, mitWechselGehalt } from "@/lib/market/wechsel-gehalt";
import { verkaufeUeberVermittlerInsAusland } from "@/lib/schatten/auslands-angebote";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";

const db = process.env.OLY_APP_SQLITE_PATH;
if (!db || !db.startsWith("/tmp/")) throw new Error("Nur gegen eine Kopie: OLY_APP_SQLITE_PATH=/tmp/… setzen.");

const persistence = createPersistenceService();
const saveId = process.env.OLY_SAVE_ID ?? [...persistence.listSaves()].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0]!.saveId;
const save = persistence.getSaveById(saveId)!;
const seasonId = save.gameState.season.id;
const neu = { seasonId, wechsel: [{ ab: null, format: "neu" as const }], ursprung: "neu" as const };
const basis: GameState = aktualisiereKlubPlaene({
  ...save.gameState,
  seasonState: { ...save.gameState.seasonState, klubPlanRegel: neu, interesseStufen: neu, vermittlerBieter: neu, verkaufVormerkungen: [], angebote: [], auslandsAngebotListe: [] },
});

const teamId = process.env.OLY_TEAM_ID ?? basis.teams.find((t) => t.humanControlled)!.teamId;
const name = (id: string) => basis.players.find((p) => p.id === id)?.name ?? id;
const kader = basis.rosters
  .filter((r) => r.teamId === teamId)
  .sort((a, b) => (basis.players.find((p) => p.id === b.playerId)?.marketValue ?? 0) - (basis.players.find((p) => p.id === a.playerId)?.marketValue ?? 0));

// Fenster zur Saisonmitte, damit jede Zusage sofort gebucht werden kann.
const mitte = Math.floor(basis.season.matchdayIds.length / 2);
persistence.saveSingleplayerState(
  saveId,
  {
    ...basis,
    gamePhase: "season_active",
    season: { ...basis.season, currentMatchday: mitte + 1 },
    matchdayState: { ...basis.matchdayState, matchdayId: basis.season.matchdayIds[mitte]!, status: "planning" },
    seasonState: { ...basis.seasonState, matchdayResults: (basis.seasonState.matchdayResults ?? []).filter((m) => m.matchdayId !== basis.season.matchdayIds[mitte]) },
  },
  { status: save.status, restoresPreviousState: true },
);
const jetzt = () => persistence.getSaveById(saveId)!.gameState;
const kassen = (stand: GameState) => {
  const summe = { liga1: 0, liga2: 0 };
  for (const t of stand.teams) summe[ligaDerSaisonVon(stand, t.teamId) ?? "liga2"] += t.cash;
  return summe;
};
const kasse = (g: GameState, id: string) => g.teams.find((t) => t.teamId === id)!.cash;

/** Neun beim Vorschlag, der zehnte verlangt mehr als das Doppelte. */
const versuche = [...kader.slice(0, 9).map((r) => ({ r, faktor: 1 })), { r: kader[9] ?? kader[0]!, faktor: 2.2 }];
console.log(`Stand: ${saveId} · ${seasonId} · Fenster zur Saisonmitte · Team ${teamId}`);
const vor = kassen(jetzt());
const bilanz = { liga: 0, ausland: 0, ligaPreise: 0, auslandPreise: 0, gebuehren: 0 };
for (const [i, { r, faktor }] of versuche.entries()) {
  const stand = jetzt();
  const vorher = vermittlerBieterAnsicht(stand, teamId, r.id);
  if (!vorher) {
    console.log(`${i + 1}. ${name(r.playerId)}: Regel gilt nicht.`);
    continue;
  }
  const mindest = Math.round(vorher.mindestVorschlag * faktor * 2) / 2;
  const gebucht = bucheVermittler(stand, { teamId, activePlayerId: r.id, quelle: "mensch", mindestPreis: mindest });
  if (!gebucht.ok) {
    console.log(`${i + 1}. ${name(r.playerId)}: ${gebucht.grund}`);
    continue;
  }
  const gefragt = legeVermittlerAngebote(sucheVermittlerAngebote(gebucht.gameState, saveId));
  const e = vermittlerBieterAnsicht(gefragt, teamId, r.id)!.ergebnis!;
  const kopf = `${i + 1}. ${name(r.playerId)} · Verkaufswert ${vorher.verkaufswert.toFixed(1)} C · Mindestpreis ${mindest.toFixed(1)} C`;
  if (e.art === "keiner") {
    console.log(`${kopf}\n   KEINER: ${e.gefragt} gefragt, ${e.ohneBedarf} ohne Bedarf, ${e.ohneGeld} ohne Geld, ${e.zuTeuer} zahlen den Mindestpreis nicht.`);
    continue;
  }
  console.log(`${kopf}\n   ${e.bieter.map((b) => `${b.name} ${b.preis.toFixed(1)}${b.gewinnt ? " (bekommt ihn)" : ""}`).join(" · ")} · Gebühr ${e.gebuehr.toFixed(1)} · an dich ${e.netto.toFixed(1)} C`);

  // Zusage: derselbe Vollzug wie im Fenster.
  const sieger = e.bieter[0]!;
  const preis = sieger.preis;
  if (sieger.ausland) {
    const dort = verkaufeUeberVermittlerInsAusland({ saveId, persistence, teamId, activePlayerId: r.id, klubId: sieger.teamId, preis });
    if (!dort) console.log("   Buchung: kommt nicht zustande.");
    else {
      bilanz.ausland += 1;
      bilanz.auslandPreise += preis;
      bilanz.gebuehren += vermittlerGebuehrAuf(preis);
      console.log(`   Gebucht (Ausland): dein Konto ${(kasse(jetzt(), teamId) - kasse(stand, teamId)).toFixed(2)} C.`);
    }
    continue;
  }
  const verkauf = executeLocalTransfermarktSell({ saveId, seasonId, teamId, activePlayerId: r.id, transferSource: "verkauf_vormerkung", vermittlerPreis: preis, vermittlerGebuehr: vermittlerGebuehrAuf(preis), idempotencyKey: `zeige:${r.id}:v` });
  if (!verkauf.activePlayerRemoved) {
    console.log(`   Buchung: Verkauf abgelehnt (${verkauf.blockingReasons?.join(", ")}).`);
    continue;
  }
  const kauf = executeLocalTransfermarktBuy(mitWechselGehalt({ saveId, seasonId, teamId: sieger.teamId, playerId: r.playerId, transferSource: "spielervermittler", purchasePriceOverride: preis, purchasePriceOverrideReason: "spielervermittler", klubAbloese: true, bypassSoldThisSeasonCooldown: true, idempotencyKey: `zeige:${r.id}:k` }, mindestGehaltImWechsel(stand, stand.rosters.find((x) => x.id === r.id))));
  if (!kauf.activePlayerCreated) {
    persistence.saveSingleplayerState(saveId, stand, { status: save.status, restoresPreviousState: true });
    console.log(`   Buchung: ${sieger.name} kann doch nicht (${kauf.blockingReasons?.join(", ")}), zurückgenommen.`);
    continue;
  }
  bilanz.liga += 1;
  bilanz.ligaPreise += preis;
  bilanz.gebuehren += vermittlerGebuehrAuf(preis);
  console.log(`   Gebucht (${ligaDerSaisonVon(jetzt(), sieger.teamId)}): dein Konto ${(kasse(jetzt(), teamId) - kasse(stand, teamId)).toFixed(2)} C, Käufer ${(kasse(jetzt(), sieger.teamId) - kasse(stand, sieger.teamId)).toFixed(2)} C.`);
}
const nach = kassen(jetzt());
console.log(`\nGeldregel: ${bilanz.liga} Buchungen in den Ligen (${bilanz.ligaPreise.toFixed(2)} C), ${bilanz.ausland} ins Ausland (${bilanz.auslandPreise.toFixed(2)} C), Gebühren ${bilanz.gebuehren.toFixed(2)} C.`);
console.log(`Kasse Liga 1: ${vor.liga1.toFixed(2)} → ${nach.liga1.toFixed(2)} · Liga 2: ${vor.liga2.toFixed(2)} → ${nach.liga2.toFixed(2)} · beide: ${(nach.liga1 + nach.liga2 - vor.liga1 - vor.liga2).toFixed(2)} C`);
