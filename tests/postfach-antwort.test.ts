/** Chris 23.12.: was eine Antwort bewirkt, steht erst nach der Wahl im Brief (lib/foundation/inbox-antwort.ts). */
import { describe, expect, it } from "vitest";

import type { GameInboxItem, GameState } from "@/lib/data/olyDataTypes";
import { antwortAusMarken, antwortErgebnis, antwortMarke, erfuellteWunschBriefe } from "@/lib/foundation/inbox-antwort";

const meldung = (source: string, targetParams: Record<string, unknown>, itemId = `${source}:x`): GameInboxItem =>
  ({ itemId, source, targetParams, status: "open", teamId: "T1" }) as unknown as GameInboxItem;

const stand = (seasonState: Record<string, unknown>) =>
  ({
    season: { id: "season-1" },
    matchdayState: { matchdayId: "md-1" },
    seasonState,
    teams: [{ teamId: "T2", name: "Nachbarn" }],
    players: [{ id: "p1", name: "Ada" }],
  }) as unknown as GameState;

const wunschId = "player_training_wish:save-1:season-1:T1:p1:hart";

describe("Antwort auf einen Brief", () => {
  it("merkt sich den erfüllten Wunsch und baut den verschwundenen Brief mit Folgen wieder auf", () => {
    const item = meldung("player_training_wish", { wunsch: "hart", aktuell: "leicht" }, wunschId);
    const marke = antwortMarke(item, "wunsch-erfuellen")!;
    expect(marke).toBe(`antwort|wunsch-erfuellen:leicht|${wunschId}`);

    const [brief] = erfuellteWunschBriefe(stand({}), "T1", [marke], []);
    expect(brief?.status).toBe("done");
    const ergebnis = antwortErgebnis(stand({}), brief!, antwortAusMarken([marke], brief!));
    expect(ergebnis?.wahl).toBe("Auf hart gestellt");
    expect(ergebnis?.wirkung.map((w) => w.text).join(" · ")).toContain("Moral +");
    // Anderes Team oder noch vorhandene Meldung: kein zweiter Brief.
    expect(erfuellteWunschBriefe(stand({}), "T2", [marke], [])).toEqual([]);
    expect(erfuellteWunschBriefe(stand({}), "T1", [marke], [item])).toEqual([]);
  });

  it("zeigt beim Kredit, was gebucht ist, und vor der Antwort nichts", () => {
    const anfrage = { anfrageId: "a1", borrowerTeamId: "T2", principal: 5, gesamtZinsen: 0.6, termSeasons: 2, rateJeSpieltag: 0.3 };
    const item = meldung("ki_kredit_anfrage", { anfrageId: "a1" });
    expect(antwortErgebnis(stand({ kiKreditAnfragen: [{ ...anfrage, status: "offen" }] }), item, null)).toBeNull();

    const ja = antwortErgebnis(stand({ kiKreditAnfragen: [{ ...anfrage, status: "angenommen" }] }), item, null);
    expect(ja?.wirkung.map((w) => w.text)).toEqual(["Kasse −5,0 C", "Zinsen +0,6 C"]);
    const nein = antwortErgebnis(stand({ kiKreditAnfragen: [{ ...anfrage, status: "abgelehnt", ergebnis: "anderswo", anderswoVon: "Bank" }] }), item, null);
    expect(nein?.saetze.join(" ")).toContain("bei Bank geliehen");
  });

  it("nennt beim Angebot nur dann eine Wahl, wenn der Manager selbst geantwortet hat", () => {
    const item = meldung("angebot_vorgang", { angebotId: "g1", rolle: "kaeufer", spieler: "Ada", verkaeufer: "Nachbarn" });
    const gs = stand({ angebote: [{ id: "g1", status: "abgelehnt", grund: "letztes_abgelehnt", betrag: 4 }] });
    expect(antwortErgebnis(gs, item, null)).toBeNull();
    const nein = antwortErgebnis(gs, item, { art: "angebot-gegen-ablehnen" });
    expect(nein?.wirkung.map((w) => w.text).join(" · ")).toContain("keine neue Anfrage bei Nachbarn");
  });
});

describe("Auslandsverkauf im Postfach (Probelauf 30.12.)", () => {
  const angebot = { id: "a1", seasonId: "season-1", teamId: "T1", playerId: "p1", kaeuferId: "AUS", kaeuferName: "Stubborn Stags", betrag: 10.8, restgehalt: 0, status: "angenommen", entscheidung: "mensch" };
  const item = { source: "auslands_angebot", targetParams: { angebotId: "a1" }, itemId: "x" } as unknown as GameInboxItem;
  const kasse = (plaene: unknown[]) =>
    antwortErgebnis({ season: { id: "season-1" }, players: [], rosters: [], teams: [], seasonState: { auslandsAngebotListe: [angebot], abloeseRatenPlaene: plaene } } as unknown as GameState, item, null)!.wirkung[0]!.text;

  it("sagt nicht „im Fenster“, wenn das Geld mit der Einigung geflossen ist", () => {
    expect(kasse([{ id: "abloese-vorab:ausland:season-1:a1" }])).toBe("Kasse +10,8 C mit der Einigung");
  });
  it("bleibt bei „im Fenster“, solange nichts gezahlt ist", () => {
    expect(kasse([])).toBe("Kasse +10,8 C im Fenster");
  });
});
