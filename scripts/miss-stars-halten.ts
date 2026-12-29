/**
 * STARS HALTEN nachspielen (`docs/regeln/stars-halten.md`): auf einer KOPIE des Standes Fruehverlaengerung (Spieltage 1 bis 9), Star-Verkaeufe und die
 * Kaufrunden (Liga, Ausland) rechnen. `ARM=alt` misst ohne die Regel. Kein Saisonlauf.
 *
 *   OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite ARM=neu npx tsx scripts/miss-stars-halten.ts
 */
import { berechneKaeuferGebote } from "@/lib/ai/kaeufer-gebot";
import { fuehreAuslandsKaufRunde } from "@/lib/ai/ki-ausland-runde";
import { fuehreKiFruehVerlaengerungenAus } from "@/lib/contracts/ki-frueh-verlaengerung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { kaderNachWert, starVerkaeufe, verstaerkungAbMarktwert } from "@/lib/market/stars-halten";
import { steuertKiTeam } from "@/lib/market/transferliste";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const db = process.env.OLY_APP_SQLITE_PATH;
if (!db || !db.startsWith("/tmp/")) throw new Error("Nur gegen eine Kopie: OLY_APP_SQLITE_PATH=/tmp/… setzen.");
const arm = process.env.ARM === "alt" ? ("alt" as const) : ("neu" as const);
const persistence = createPersistenceService();
const saveId = [...persistence.listSaves()].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))[0]!.saveId;
const save = persistence.getSaveById(saveId)!;
const basis = save.gameState;
const stempel = (format: "alt" | "neu") => ({ seasonId: basis.season.id, wechsel: [{ ab: null, format }], ursprung: "neu" as const });
const stand0: GameState = { ...basis, seasonState: { ...basis.seasonState, starsHalten: stempel(arm), haltefrist: stempel("neu") } };
const speichere = (g: GameState) => persistence.saveSingleplayerState(saveId, g, { status: save.status, restoresPreviousState: true });
const lies = () => persistence.getSaveById(saveId)!.gameState;
const spieltage = (g: GameState, n: number): GameState => ({
  ...g,
  gamePhase: "season_active",
  season: { ...g.season, currentMatchday: n + 1 },
  matchdayState: { ...g.matchdayState, matchdayId: g.season.matchdayIds[n]!, status: "planning" },
  seasonState: { ...g.seasonState, matchdayResults: [...(g.seasonState.matchdayResults ?? []).filter((m) => m.seasonId !== g.season.id), ...g.season.matchdayIds.slice(0, n).map((matchdayId) => ({ id: `probe-${matchdayId}`, seasonId: g.season.id, matchdayId }) as never)] },
});

const laufend = (g: GameState) => {
  const teams = g.teams.filter((t) => steuertKiTeam(g, t.teamId));
  const je = [0, 0, 0, 0, 0, 0];
  let ueber2 = 0;
  for (const t of teams) {
    const k = kaderNachWert(g, t.teamId).slice(0, 6).map((z) => z.eintrag.contractLength);
    k.forEach((l) => (je[Math.min(5, l)]! += 1));
    ueber2 += Math.max(0, ...[1, 2, 3, 4, 5].map((l) => k.filter((x) => x === l).length - 2), 0) > 0 ? 1 : 0;
  }
  return { starsJeRestlaufzeit: je.slice(1).join("/"), klubsMitMehrAls2ImSelbenJahr: ueber2 };
};

// MODUS=ende: ein Stand am Saisonende (Kaeufe im Saisonwechsel-Fenster), ohne Fruehverlaengerung.
const ENDE = process.env.MODUS === "ende";
if (ENDE) speichere(stand0);
if (!ENDE) {
speichere(spieltage(stand0, 1));
const vorher = laufend(lies());
let verlaengert = 0;
let stars = 0;
for (let n = 1; n <= 9; n += 1) {
  speichere(spieltage(lies(), n));
  const e = fuehreKiFruehVerlaengerungenAus({ saveId, persistence });
  verlaengert += e.verlaengert.length;
  stars += e.verlaengert.filter((v) => v.art === "star").length;
}
const g9 = lies();
const verkauf = g9.teams.flatMap((t) => starVerkaeufe(g9, t.teamId).map((s) => ({ t: t.teamId, ...s })));
console.log(JSON.stringify({ arm, vorher, nachher: laufend(g9), verlaengert, davonStars: stars, starVerkaeufe: verkauf.length }));
speichere(g9);
}
const g9 = lies();

// Kaufrunden im Fenster zur Saisonmitte.
const mitte = Math.floor(g9.season.matchdayIds.length / 2);
const fenster: GameState = ENDE ? g9 : { ...spieltage(g9, mitte), seasonState: { ...spieltage(g9, mitte).seasonState, matchdayResults: spieltage(g9, mitte).seasonState.matchdayResults!.filter((m) => m.matchdayId !== g9.season.matchdayIds[mitte]), angebote: [], auslandsAngebotListe: [], verkaufVormerkungen: [] } };
const reich = fenster.teams.filter((t) => verstaerkungAbMarktwert(fenster, t.teamId) != null).map((t) => t.shortCode);
const mw = (id: string) => fenster.players.find((p) => p.id === id)?.marketValue ?? 0;
const liga = berechneKaeuferGebote(fenster, { saveId }).gebote.filter((b) => !istAuslandKlubId(b.besitzerTeamId) && steuertKiTeam(fenster, b.besitzerTeamId));
const aus = berechneKaeuferGebote(fenster, { saveId, ausland: true }).gebote;
const achtbester = (team: string) => kaderNachWert(fenster, team)[7]?.mw ?? 0;
speichere(fenster);
const bekannt = new Set((fenster.transferHistory ?? []).map((h) => h.id));
fuehreAuslandsKaufRunde({ saveId, persistence });
const kaeufe = (lies().transferHistory ?? []).filter((h) => !bekannt.has(h.id) && h.transferType === "buy");
console.log(
  JSON.stringify({
    arm,
    sucher: reich.length,
    sucherKlubs: arm === "neu" ? reich.join(" ") : undefined,
    ligaGebote: liga.length,
    ligaUeber13: liga.filter((b) => b.betrag > 1.3 * mw(b.playerId) + 0.05).length,
    ligaMax: Math.round(Math.max(0, ...liga.map((b) => b.betrag / (mw(b.playerId) || 1))) * 100) / 100,
    auslandGebote: aus.length,
    davonBesserAlsAchtbester: aus.filter((b) => mw(b.playerId) > achtbester(b.teamId)).length,
    auslandKaeufe: kaeufe.length,
    auslandKaeufeSumme: Math.round(kaeufe.reduce((s, h) => s + (h.fee ?? 0), 0)),
    kaeufeBesserAlsAchtbester: kaeufe.filter((h) => mw(h.playerId) > achtbester(h.toTeamId!)).length,
    kaeufeMwAb40: kaeufe.filter((h) => mw(h.playerId) >= 40).length,
    mm: aus.filter((b) => fenster.teams.find((t) => t.teamId === b.teamId)?.shortCode === "M-M").map((b) => `${Math.round(mw(b.playerId))}`),
  }),
);
