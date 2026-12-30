/**
 * KAUFRUNDE BEIM VERMITTLER messen (`docs/regeln/ki-kaufpreis.md`): auf einer KOPIE bekommen alle KI-Klubs im Fenster zur Saisonmitte Auftraege
 * (auslaufende Vertraege zuerst, dann der teuerste Spieler), dann laeuft eine echte Verkaufsrunde. `OLY_KI_KAUFPREIS=alt` misst ohne Deckel.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/miss-ki-kaufpreis.ts
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { restSaisonenMitBruchteil, inGeldnot } from "@/lib/market/abloese-modell";
import { bucheVermittler } from "@/lib/market/spielervermittler";
import { fuehreVermittlerAuftraegeAus } from "@/lib/market/spielervermittler-markt";
import { steuertKiTeam } from "@/lib/market/transferliste";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const db = process.env.OLY_APP_SQLITE_PATH;
if (!db || !db.startsWith("/tmp/")) throw new Error("Nur gegen eine Kopie: OLY_APP_SQLITE_PATH=/tmp/… setzen.");

const persistence = createPersistenceService();
const saveId = [...persistence.listSaves()].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0]!.saveId;
const save = persistence.getSaveById(saveId)!;
const format = process.env.OLY_KI_KAUFPREIS === "alt" ? ("alt" as const) : ("neu" as const);
const basis = save.gameState;
const mitte = Math.floor(basis.season.matchdayIds.length / 2);
let stand: GameState = {
  ...basis,
  gamePhase: "season_active",
  season: { ...basis.season, currentMatchday: mitte + 1 },
  matchdayState: { ...basis.matchdayState, matchdayId: basis.season.matchdayIds[mitte]!, status: "planning" },
  seasonState: {
    ...basis.seasonState,
    kiKaufpreis: { seasonId: basis.season.id, wechsel: [{ ab: null, format }], ursprung: "neu" },
    matchdayResults: (basis.seasonState.matchdayResults ?? []).filter((m) => m.matchdayId !== basis.season.matchdayIds[mitte]),
    verkaufVormerkungen: [],
    angebote: [],
    auslandsAngebotListe: [],
  },
};

const mw = (id: string) => stand.players.find((p) => p.id === id)?.marketValue ?? 0;
const kredit = (teamId: string) => (stand.seasonState.loans ?? []).some((l) => l.borrowerTeamId === teamId && l.status !== "repaid" && l.principalOutstanding > 0);
const not = new Set(stand.teams.filter((t) => kredit(t.teamId) || inGeldnot(stand, t.teamId)).map((t) => t.teamId));
let auftraege = 0;
for (const team of stand.teams.filter((t) => steuertKiTeam(stand, t.teamId))) {
  const kader = stand.rosters
    .filter((r) => r.teamId === team.teamId)
    .sort((a, b) => Number((restSaisonenMitBruchteil(stand, a) ?? 9) > 1) - Number((restSaisonenMitBruchteil(stand, b) ?? 9) > 1) || mw(b.playerId) - mw(a.playerId));
  let je = 0;
  for (const r of kader) {
    if (je >= 2) break;
    const e = bucheVermittler(stand, { teamId: team.teamId, activePlayerId: r.id, quelle: "ki" });
    if (!e.ok) continue;
    stand = e.gameState;
    je += 1;
    auftraege += 1;
  }
}
persistence.saveSingleplayerState(saveId, stand, { status: save.status, restoresPreviousState: true });
const ergebnisse = fuehreVermittlerAuftraegeAus({ saveId, persistence });
const nach = persistence.getSaveById(saveId)!.gameState;
const bekannt = new Set((basis.transferHistory ?? []).map((h) => h.id));
const kaeufe = (nach.transferHistory ?? []).filter((h) => !bekannt.has(h.id) && h.transferType === "buy" && h.source === "spielervermittler");
const quoten = kaeufe.filter((h) => (h.marketValue ?? 0) > 0).map((h) => h.fee / h.marketValue!).sort((a, b) => a - b);
const median = quoten.length ? (quoten[Math.floor((quoten.length - 1) / 2)]! + quoten[Math.ceil((quoten.length - 1) / 2)]!) / 2 : 0;
const notAuftraege = ergebnisse.filter((e) => not.has(e.teamId));
console.log(
  JSON.stringify({
    saison: basis.season.id,
    regel: format,
    auftraege,
    kaeufe: kaeufe.length,
    median: Math.round(median * 100) / 100,
    ueber130: quoten.filter((q) => q > 1.301).length,
    max: Math.round((quoten.at(-1) ?? 0) * 100) / 100,
    summe: Math.round(kaeufe.reduce((s, h) => s + h.fee, 0)),
    ohneKaeufer: ergebnisse.filter((e) => e.ergebnis === "kein_kaeufer").length,
    notAuftraege: notAuftraege.length,
    notGeplatzt: notAuftraege.filter((e) => e.ergebnis !== "verkauft").length,
  }),
);
