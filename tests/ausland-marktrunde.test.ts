/**
 * AUSLAND IN DEN MARKTRUNDEN (Chris 28.12.: „die Regeln gelten für alle, auch im Ausland“; `docs/regeln/ki-marktrunden.md`): die
 * Auslandsklubs bieten in jeder Runde, je Schritt genau einmal, und nur dem Kreis, der in dem Schritt dran ist.
 */
import { describe, expect, it } from "vitest";
import { MARKT_SCHRITT } from "@/lib/ai/ki-markt-runde";
import type { GameState } from "@/lib/data/olyDataTypes";
import { umworbenSatz } from "@/lib/foundation/saison-woche/markt-runden";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { imNachholFenster } from "@/lib/market/transfer-wechsel-fenster";
import { stempleAuslandMarktNeuesSpiel } from "@/lib/resolve/ausland-markt";
import { stempleAuslandsAngebote } from "@/lib/resolve/auslands-angebote";
import { stempleKiDirektAuslandNeuesSpiel } from "@/lib/resolve/ki-direkt-ausland";
import { stempleSchattenWelt } from "@/lib/resolve/schatten-welt";
import { stempleTransferWechsel } from "@/lib/resolve/transfer-wechsel";
import { entscheidetMensch, erzeugeAuslandsAngebote, fordereAuslandsGegenangebot, beantworteAuslandsAngebot, kiBeantwortetAuslandsAngebote, type AuslandsRunde } from "@/lib/schatten/auslands-angebote";
import { legeSchattenWeltBeiStart } from "@/lib/schatten/schatten-spielstand";

/** Neues Spiel mit Welt im Ausland in der Preseason, das erste Team in Menschenhand. */
function stand(): GameState {
  let gs = structuredClone(createSingleplayerGameState()) as GameState;
  gs = { ...gs, scenarioMeta: { ...gs.scenarioMeta, gameMode: "battle" } as GameState["scenarioMeta"], gamePhase: "season_active" };
  gs = stempleKiDirektAuslandNeuesSpiel(stempleAuslandMarktNeuesSpiel(stempleTransferWechsel(stempleAuslandsAngebote(stempleSchattenWelt(gs)))));
  gs = legeSchattenWeltBeiStart(gs);
  const teamId = gs.rosters[0]!.teamId;
  const bisher = gs.seasonState.teamControlSettings ?? {};
  return { ...gs, seasonState: { ...gs.seasonState, teamControlSettings: { ...bisher, [teamId]: { ...bisher[teamId], teamId, controlMode: "manual" } } } as GameState["seasonState"] };
}

const runde = (schritt: keyof typeof MARKT_SCHRITT): AuslandsRunde => ({ schritt, an: MARKT_SCHRITT[schritt].an, ...MARKT_SCHRITT[schritt].ausland! });
const welle = (gs: GameState, schritt: keyof typeof MARKT_SCHRITT) => imNachholFenster(() => erzeugeAuslandsAngebote(gs, "wechsel", runde(schritt)));

describe("Ausland in den Marktrunden", () => {
  it("alle drei Runden und der Deadline Day haben das Ausland, die Saisonende-Wochen nicht", () => {
    for (const schritt of ["auftakt", "runde1", "runde2", "runde3"] as const) expect(MARKT_SCHRITT[schritt].ausland, schritt).toBeDefined();
    expect(MARKT_SCHRITT.abend.ausland).toBeUndefined();
    expect(MARKT_SCHRITT.abschiede.ausland).toBeUndefined();
  });

  it("der Auftakt bietet nur Menschen, der Deadline Day nur der KI, jeder Schritt nur einmal", () => {
    const gs = stand();
    const auftakt = welle(gs, "auftakt");
    expect(auftakt.neu.length).toBeGreaterThan(0);
    expect(auftakt.neu.length).toBeLessThanOrEqual(MARKT_SCHRITT.auftakt.ausland!.welleMax);
    for (const a of auftakt.neu) {
      expect(entscheidetMensch(gs, a.teamId)).toBe(true);
      expect(a).toMatchObject({ marktRunde: "auftakt", fenster: "wechsel", status: "offen" });
      expect(a.betrag).toBeGreaterThan(0);
    }
    expect(welle(auftakt.gameState, "auftakt").neu).toHaveLength(0);

    const zweite = welle(auftakt.gameState, "runde1");
    expect(zweite.neu.length).toBeGreaterThan(0);
    const schon = new Set(auftakt.neu.map((a) => a.playerId));
    expect(zweite.neu.filter((a) => schon.has(a.playerId) && !a.nachgebote)).toHaveLength(0);

    const schluss = welle(zweite.gameState, "runde3");
    expect(schluss.neu.length).toBeGreaterThan(0);
    for (const a of schluss.neu) expect(entscheidetMensch(gs, a.teamId)).toBe(false);
  });

  it("Gegenforderung: etwas mehr wird abgemacht oder mit letztem Wort beantwortet, weit zu viel vertreibt den Klub, nur einmal", () => {
    const { gameState: gs, neu } = welle(stand(), "auftakt");
    const a = neu[0]!;
    const fordere = (betrag: number) => fordereAuslandsGegenangebot(gs, a.id, a.teamId, betrag);

    expect(fordere(a.betrag).reason).toBe("forderung_zu_niedrig");
    expect(fordereAuslandsGegenangebot(gs, a.id, "Z-Z", a.betrag * 2).reason).toBe("nicht_dein_team");

    const raus = fordere(a.betrag * 3);
    expect(raus.ausgang).toBe("ausgestiegen");
    expect(raus.angebot).toMatchObject({ status: "abgelehnt", betrag: a.betrag });
    expect(raus.gameState.seasonState.auslandsAngebotListe!.filter((x) => x.playerId === a.playerId)).toHaveLength(1);

    const knapp = fordere(a.betrag + 0.01);
    expect(["zugesagt", "letztes_wort"]).toContain(knapp.ausgang);
    expect(knapp.angebot!.betrag).toBeGreaterThanOrEqual(a.betrag);
    if (knapp.ausgang === "zugesagt") expect(knapp.angebot!.status).toBe("angenommen");

    // Etwas ueber jeder Grenze: entweder letztes Wort (nie ueber 30 % mehr) oder Ausstieg; danach weder Fordern noch Nachlegen.
    const hoch = fordere(a.betrag * 1.32);
    expect(hoch.ausgang).not.toBe("zugesagt");
    if (hoch.ausgang === "letztes_wort") {
      expect(hoch.angebot!.betrag).toBeLessThanOrEqual(a.betrag * 1.3 + 0.01);
      expect(fordereAuslandsGegenangebot(hoch.gameState, a.id, a.teamId, a.betrag * 2).reason).toBe("schon_gefordert");
      const ab = beantworteAuslandsAngebot(hoch.gameState, a.id, "ablehnen", a.teamId);
      expect(ab.angebot!.nachgelegt).toBeUndefined();
    }
  });

  it("„Die KI soll das machen“ beantwortet auch die Angebote aus dem Ausland, ohne Nachlegen", () => {
    const { gameState: gs, neu } = welle(stand(), "auftakt");
    const teamId = neu[0]!.teamId;
    const nachher = kiBeantwortetAuslandsAngebote(gs, teamId);
    expect(nachher.angenommen + nachher.abgelehnt).toBe(neu.filter((a) => a.teamId === teamId).length);
    const liste = nachher.gameState.seasonState.auslandsAngebotListe!.filter((a) => a.teamId === teamId);
    expect(liste.filter((a) => a.status === "offen")).toHaveLength(0);
  });

  it("legt ein Auslandsklub nach, sagt der Spieler seine Meinung: einmal je Saison, mit Moral", () => {
    const basis = welle(stand(), "auftakt");
    const gs = { ...basis.gameState, seasonState: { ...basis.gameState.seasonState, kiBeobachter: { seasonId: basis.gameState.season.id, wechsel: [{ ab: null, format: "neu" }] } } } as GameState;
    let gefunden = 0;
    for (const a of basis.neu) {
      const nach = beantworteAuslandsAngebot(gs, a.id, "ablehnen", a.teamId);
      if (!nach.angebot?.nachgelegt) continue;
      gefunden += 1;
      const neu = nach.gameState.seasonState.auslandsAngebotListe!.find((x) => x.playerId === a.playerId && x.status === "offen")!;
      expect(neu.reaktion?.satz).toBeTruthy();
      expect(umworbenSatz(nach.gameState, neu.id)).toBe(neu.reaktion!.satz);
      const zweite = beantworteAuslandsAngebot(nach.gameState, neu.id, "ablehnen", a.teamId);
      const dritter = zweite.gameState.seasonState.auslandsAngebotListe!.find((x) => x.playerId === a.playerId && x.status === "offen");
      expect(dritter?.reaktion).toBeUndefined();
    }
    expect(gefunden).toBeGreaterThan(0);
  });
});
