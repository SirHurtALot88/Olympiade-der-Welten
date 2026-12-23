/**
 * Vermittler mit Zusage (Stempel `vermittlerAngebot`, 22.12.): sein Fund liegt als Angebot im Postfach, ohne Zusage wird nichts verkauft.
 */
import { describe, expect, it } from "vitest";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { GameState } from "@/lib/data/olyDataTypes";
import { createFreshSeasonOneGameState } from "@/lib/game-state/singleplayer-state";
import { antworteAlsVerkaeufer } from "@/lib/market/angebot-vorgang";
import { vermittlerWechselTermin } from "@/lib/market/vermittler-stand";
import { legeVermittlerAngebote, verkauftNurNachZusage, vermittlerAngebotStand, zieheVermittlerAngeboteZurueck } from "@/lib/market/vermittler-angebot";

/** Zwei KI-Klubs mit Geld bieten fuer einen Spieler des menschlichen Teams; die Fenster sind zu (Spieltag 3). */
function spielstand(mitStempel = true) {
  const basis = createFreshSeasonOneGameState();
  const [ich, erster, zweiter] = basis.teams.filter((t) => istKiTeam(basis, t.teamId)).map((t) => t.teamId) as [string, string, string];
  const nachWert = [...basis.players].filter((p) => p.marketValue > 0).sort((a, b) => a.marketValue - b.marketValue || (a.id < b.id ? -1 : 1));
  const platz = (teamId: string) => (p: (typeof nachWert)[number]) => ({ id: `r-${p.id}`, teamId, playerId: p.id, salary: 1, upkeep: 0, contractLength: 3, purchasePrice: p.marketValue, currentValue: p.marketValue });
  const star = nachWert[60]!;
  const rosters = [...nachWert.slice(0, 11).map(platz(erster)), ...nachWert.slice(11, 22).map(platz(zweiter)), ...nachWert.slice(48, 61).map(platz(ich))] as unknown as GameState["rosters"];
  const stempel = { seasonId: basis.season.id, wechsel: [{ ab: null, format: "neu" }] };
  const preis = star.marketValue * 0.7;
  const gs = {
    ...basis,
    gamePhase: "season_active",
    rosters,
    teams: basis.teams.map((t) => ({ ...t, cash: t.teamId === erster || t.teamId === zweiter ? star.marketValue * 10 : 20, humanControlled: t.teamId === ich })),
    season: { ...basis.season, currentMatchday: 3 },
    matchdayState: { ...basis.matchdayState, matchdayId: basis.season.matchdayIds[2]!, status: "planning" },
    seasonState: {
      ...basis.seasonState,
      matchdayResults: [0, 1].map((i) => ({ seasonId: basis.season.id, matchdayId: basis.season.matchdayIds[i]! })),
      verhandlungRegel: stempel,
      transferMitte: stempel,
      transferWechsel: stempel,
      transferImmer: stempel,
      angebotVorgang: stempel,
      spielervermittler: stempel,
      vermittlerAngebot: mitStempel ? stempel : { seasonId: basis.season.id, wechsel: [{ ab: null, format: "alt" }] },
      angebote: [],
      verkaufVormerkungen: [
        {
          id: "v1",
          teamId: ich,
          activePlayerId: `r-${star.id}`,
          playerId: star.id,
          seasonId: basis.season.id,
          vorgemerktAm: null,
          marktwertDamals: star.marketValue,
          vermittler: { mwFix: star.marketValue, faktorMin: 0.55, faktorMax: 0.75, preisMin: star.marketValue * 0.55, preisMax: star.marketValue * 0.75, quelle: "mensch", angebote: [{ teamId: erster, preis }, { teamId: zweiter, preis: preis * 0.95 }] },
        },
      ],
    },
  } as unknown as GameState;
  return { gs, ich, erster, zweiter, star, preis };
}

const angebote = (gs: GameState) => gs.seasonState.angebote ?? [];

describe("Vermittler: erst die Zusage, dann der Verkauf", () => {
  it("der beste Klub landet als offenes Angebot im Postfach, Kader und Kasse bleiben", () => {
    const { gs, ich, erster, star, preis } = spielstand();
    expect(verkauftNurNachZusage(gs)).toBe(true);
    const neu = legeVermittlerAngebote(gs);
    expect(angebote(neu)).toHaveLength(1);
    expect(angebote(neu)[0]).toMatchObject({ vermittler: true, kaeuferTeamId: erster, verkaeuferTeamId: ich, status: "offen" });
    expect(vermittlerAngebotStand(neu, ich, star.id)).toMatchObject({ status: "offen", betrag: Math.round(preis * 100) / 100 });
    expect(neu.rosters).toBe(gs.rosters);
    expect(neu.teams).toBe(gs.teams);
    // Ein zweiter Durchlauf legt nichts dazu.
    expect(legeVermittlerAngebote(neu)).toBe(neu);
  });

  it("Termin am Angebot: ein Klub unserer Ligen holt erst im Fenster, auch vor Spieltag 1", () => {
    const { gs, ich, star } = spielstand();
    const neu = legeVermittlerAngebote(gs);
    expect(vermittlerAngebotStand(neu, ich, star.id)?.wechsel).toContain("zur Saisonmitte");
    const vorStart = {
      ...neu,
      season: { ...neu.season, currentMatchday: 1 },
      matchdayState: { ...neu.matchdayState, matchdayId: neu.season.matchdayIds[0]! },
      seasonState: { ...neu.seasonState, matchdayResults: [] },
    } as GameState;
    expect(vermittlerWechselTermin(vorStart, false)).toContain("zur Saisonmitte");
    expect(vermittlerWechselTermin(vorStart, true)).toBeNull();
  });

  it("abgelehnt: derselbe Klub kommt nicht wieder, der naechste darf", () => {
    const { gs, ich, zweiter } = spielstand();
    const erst = legeVermittlerAngebote(gs);
    const antwort = antworteAlsVerkaeufer(erst, ich, angebote(erst)[0]!.id, { art: "ablehnen" });
    expect(antwort.ok).toBe(true);
    if (!antwort.ok) return;
    const danach = legeVermittlerAngebote(antwort.gameState);
    expect(angebote(danach).filter((a) => a.status === "offen").map((a) => a.kaeuferTeamId)).toEqual([zweiter]);
  });

  it("angenommen: die Zusage steht, es kommt kein weiteres Angebot; Gegenfordern gibt es nicht", () => {
    const { gs, ich, star } = spielstand();
    const erst = legeVermittlerAngebote(gs);
    const id = angebote(erst)[0]!.id;
    expect(antworteAlsVerkaeufer(erst, ich, id, { art: "gegenfordern", betrag: 99 }).ok).toBe(false);
    const antwort = antworteAlsVerkaeufer(erst, ich, id, { art: "annehmen" });
    expect(antwort.ok).toBe(true);
    if (!antwort.ok) return;
    expect(vermittlerAngebotStand(antwort.gameState, ich, star.id)?.status).toBe("angenommen");
    expect(legeVermittlerAngebote(antwort.gameState)).toBe(antwort.gameState);
  });

  it("Auftrag zurueckgenommen: das offene Angebot endet", () => {
    const { gs, ich, star } = spielstand();
    const erst = legeVermittlerAngebote(gs);
    const danach = zieheVermittlerAngeboteZurueck(erst, ich, `r-${star.id}`);
    expect(vermittlerAngebotStand(danach, ich, star.id)).toBeNull();
  });

  it("mit Stempel alt bleibt alles beim Alten", () => {
    const { gs } = spielstand(false);
    expect(verkauftNurNachZusage(gs)).toBe(false);
    expect(legeVermittlerAngebote(gs)).toBe(gs);
  });
});
