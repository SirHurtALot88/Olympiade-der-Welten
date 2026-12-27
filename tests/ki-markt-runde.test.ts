/**
 * Marktrunden (K4, `docs/regeln/ki-marktrunden.md`): die Preseason-Marktwoche läuft in drei Runden, erst nach der dritten geht es
 * weiter; dazu Knopf und Reaktion des umworbenen Spielers (Feed und eigene Gebote: `markt-feed.test.ts`).
 */
import { describe, expect, it } from "vitest";
import type { GameState } from "@/lib/data/olyDataTypes";
import { wochenKnopf } from "@/lib/foundation/saison-woche/wochen-modell";
import { applyChrisFrankyOwnershipToTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { umworbenReaktion } from "@/lib/market/umworben-reaktion";
import { stempleKiFensterPlanNeuesSpiel } from "@/lib/resolve/ki-fenster-plan";
import { stempleSaisonKalenderNeuesSpiel } from "@/lib/resolve/saison-kalender";
import { stempleTransferWechsel } from "@/lib/resolve/transfer-wechsel";
import { kalenderHaltStand, meldeKalenderFertig } from "@/lib/season/kalender-halt";
import { marktRundeVon } from "@/lib/season/markt-runden-stand";
import { kalenderFuer } from "@/lib/season/saison-kalender";

const TEAMS = ["T-A", "T-B", "T-KI"].map((teamId) => ({ teamId, name: teamId }));

/** Saison 2, Preseason Woche 2 („Der große Markt“); Chris führt T-A, Franky (wenn gewünscht) T-B. */
function spiel({ franky = false, neu = true, saison = 2 } = {}): GameState {
  const teams = TEAMS as unknown as GameState["teams"];
  const seasonId = `season-${saison}`;
  const basis = stempleTransferWechsel(
    stempleSaisonKalenderNeuesSpiel({
      scenarioMeta: { gameMode: "battle" },
      gamePhase: "season_active",
      season: { id: seasonId, name: `Season ${saison}`, matchdayIds: Array.from({ length: 20 }, (_, i) => `md-${i + 1}`), currentMatchday: 1 },
      matchdayState: { matchdayId: "md-1", status: "planning" },
      teams,
      rosters: ["T-A", "T-B"].flatMap((teamId) => Array.from({ length: 8 }, (_, i) => ({ teamId, playerId: `${teamId}-p${i}` }))),
      seasonState: {
        seasonId,
        matchdayResults: [],
        kalender: { seasonId, erledigtBis: 1 },
        teamControlSettings: applyChrisFrankyOwnershipToTeamControlSettings(teams, ["T-A"], franky ? ["T-B"] : [], null, []),
      },
    } as unknown as GameState),
  );
  return neu ? stempleKiFensterPlanNeuesSpiel(basis) : basis;
}

function klick(gs: GameState, teamId: string, runde: number | null = marktRundeVon(gs)) {
  return meldeKalenderFertig(gs, { teamId, wocheNr: kalenderFuer(gs)!.aktuell.nr, runde });
}

describe("Marktrunden in der Preseason", () => {
  it("die Woche endet erst nach der dritten Runde", () => {
    let gs = spiel();
    expect(kalenderFuer(gs)!.aktuell).toMatchObject({ art: "preseason", imBlock: 2 });
    expect(marktRundeVon(gs)).toBe(1);
    for (const runde of [2, 3]) {
      const e = klick(gs, "T-A");
      expect(e).toMatchObject({ ok: true, weiter: false, neueRunde: runde });
      if (!e.ok) return;
      gs = e.gameState;
      expect(marktRundeVon(gs)).toBe(runde);
      expect(kalenderFuer(gs)!.aktuell.imBlock).toBe(2);
    }
    const letzte = klick(gs, "T-A");
    expect(letzte).toMatchObject({ ok: true, weiter: true });
    if (!letzte.ok) return;
    expect(kalenderFuer(letzte.gameState)!.aktuell.imBlock).toBe(3);
    expect(marktRundeVon(letzte.gameState)).toBeNull();
  });

  it("zu zweit beginnt die Runde erst, wenn beide fertig sind, und ein alter Bildschirm hakt nicht die nächste ab", () => {
    const erster = klick(spiel({ franky: true }), "T-A");
    expect(erster).toMatchObject({ ok: true, weiter: false });
    if (!erster.ok) return;
    expect(erster.neueRunde).toBeUndefined();
    const zweiter = klick(erster.gameState, "T-B");
    expect(zweiter).toMatchObject({ ok: true, neueRunde: 2 });
    if (!zweiter.ok) return;
    expect(klick(zweiter.gameState, "T-A", 1)).toMatchObject({ ok: false, grund: "woche_vorbei" });
    expect(kalenderHaltStand(zweiter.gameState)!.menschen.every((m) => m.status === "offen")).toBe(true);
  });

  it("alte Spiele und Saison 1 haben keine Runden", () => {
    expect(marktRundeVon(spiel({ neu: false }))).toBeNull();
    expect(marktRundeVon(spiel({ saison: 1 }))).toBeNull();
    expect(klick(spiel({ neu: false }), "T-A")).toMatchObject({ ok: true, weiter: true });
  });

  it("der Knopf sagt, wohin es geht: nächste Runde, erst am Ende Woche 3", () => {
    let gs = spiel();
    expect(wochenKnopf(kalenderHaltStand(gs)!, "T-A", [])).toMatchObject({ label: "Zu den Gegenangeboten", kopfLabel: "zu den Gegenangeboten" });
    for (const label of ["Zum Deadline Day", "Zu Woche 3"]) {
      const e = klick(gs, "T-A");
      if (!e.ok) throw new Error(e.grund);
      gs = e.gameState;
      expect(wochenKnopf(kalenderHaltStand(gs)!, "T-A", [])).toMatchObject({ label });
    }
    expect(wochenKnopf(kalenderHaltStand(gs)!, "T-A", [])).toMatchObject({ kopfLabel: "zu Woche 3" });
    // Ist noch etwas offen, sagt der Knopf, wohin er springt.
    const offen = { id: "angebot", titel: "Angebot", hinweis: "", stand: "offen" as const, kurz: "zum Angebot", knopf: "Zum Angebot" };
    expect(wochenKnopf(kalenderHaltStand(gs)!, "T-A", [offen])).toMatchObject({ art: "weiter", label: "Zum Angebot", kopfLabel: "zum Angebot" });
  });
});

describe("der umworbene Spieler", () => {
  const spieler = (traitsPositive: string[], traitsNegative: string[] = [], gender = "f") => ({ name: "Along", traitsPositive, traitsNegative, gender });

  it("Treue bleibt, Ehrgeizige zieht es weg, sonst hört er zu oder lässt abblitzen", () => {
    expect(umworbenReaktion({ spieler: spieler(["Loyal", "Ambitious"]), klub: "Pirate Crew", willGehen: true })).toMatchObject({ art: "bleibt_treu", punkte: 2 });
    expect(umworbenReaktion({ spieler: spieler(["Ambitious"]), klub: "Pirate Crew", willGehen: true })).toMatchObject({ art: "will_weg", punkte: -3 });
    expect(umworbenReaktion({ spieler: spieler([]), klub: "Pirate Crew", willGehen: true })).toMatchObject({ art: "hoert_zu" });
    expect(umworbenReaktion({ spieler: spieler([], ["Diva"]), klub: "Pirate Crew", willGehen: false }).satz).toBe("Along merkt, was sie wert ist.");
    expect(umworbenReaktion({ spieler: spieler([]), klub: "Pirate Crew", willGehen: false })).toMatchObject({ art: "kalt" });
  });
});
