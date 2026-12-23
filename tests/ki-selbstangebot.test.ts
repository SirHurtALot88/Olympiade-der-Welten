/**
 * KI-TEAMS NUTZEN SELBSTANGEBOTE (20.12., Stempel `vertragsloseAngebot`, Doku `docs/regeln/gehalts-markt.md`).
 *
 *  1. Der Kaderplaner (`buildOrganicDraftFrame`, damit auch Merkliste und KI-Vormerklauf) rechnet bei einem Spieler, der sich anbietet, mit seinem gesenkten Gehalt.
 *  2. Direkte Planer-Kaeufe im Kauffenster (`ai-transfer-window-session-service`) fragen die Einigungsregel, scheitern weich und buchen das Scheitern.
 * Ohne aktive Regel bleibt alles bit-gleich.
 */
import { grundGehaltFuer } from "@/lib/contracts/grund-gehalt";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildOrganicDraftFrame } from "@/lib/ai/organic-squad/draft-adapter";
import { selbstAngebotAuslandFuer } from "@/lib/contracts/selbstangebot-spielstand";
import { createGameStateFromSeed, loadFreshSeasonOneSeedData } from "@/lib/data/dataAdapter";
import { stempleGehaltsMarkt } from "@/lib/resolve/gehalts-markt";
import { stempleVertragsloseAngebot } from "@/lib/resolve/vertragslose-angebot";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const ENV = ["OLY_VERTRAGSLOSE_ANGEBOT", "OLY_GEHALTS_MARKT", "OLY_VERHANDLUNG"] as const;
const gemerkt: Record<string, string | undefined> = {};

describe("KI-Teams nutzen Selbstangebote", () => {
  beforeEach(() => {
    for (const n of ENV) {
      gemerkt[n] = process.env[n];
      delete process.env[n];
    }
  });
  afterEach(() => {
    for (const n of ENV) {
      if (gemerkt[n] === undefined) delete process.env[n];
      else process.env[n] = gemerkt[n];
    }
  });

  function rahmen(aktiv: boolean, abschlag: number) {
    if (aktiv) {
      process.env.OLY_VERTRAGSLOSE_ANGEBOT = "neu";
      process.env.OLY_GEHALTS_MARKT = "neu";
      process.env.OLY_VERHANDLUNG = "neu";
    }
    const gs0 = createGameStateFromSeed(loadFreshSeasonOneSeedData());
    const sortiert = [...gs0.players].sort((a, b) => (a.marketValue ?? 0) - (b.marketValue ?? 0));
    const kandidaten = sortiert.slice(0, sortiert.length - 200);
    const anbieter = kandidaten[kandidaten.length - 1]!;
    const gestempelt = stempleVertragsloseAngebot(stempleGehaltsMarkt(stempleVerhandlungRegel(gs0)));
    const gs = {
      ...gestempelt,
      seasonState: {
        ...gestempelt.seasonState,
        selbstAngebote: { seasonId: gestempelt.season.id, fenster: 1, frei: {}, gescheitert: {}, anbieter: { [anbieter.id]: { grund: "ohne_angebot", abschlag } }, liste: [] },
      },
    };
    const team = gs.teams[0]!;
    const frame = buildOrganicDraftFrame({
      gameState: gs,
      team,
      identity: (gs.teamIdentities ?? []).find((i) => i.teamId === team.teamId) ?? null,
      startingSquad: sortiert.slice(sortiert.length - 200, sortiert.length - 192),
      candidates: kandidaten,
      draftSeed: "ki-selbstangebot",
    });
    const gehalt = (id: string) => frame.planInput.candidates.find((c) => c.playerId === id)?.salary;
    return { gs, anbieter, gehalt, frame };
  }

  it("Planer: bei aktiver Regel zaehlt der Anbieter mit gesenktem Gehalt, alle anderen unveraendert", () => {
    const aus = rahmen(false, 0.8);
    const an = rahmen(true, 0.8);
    const vorher = aus.gehalt(aus.anbieter.id)!;
    expect(vorher).toBeGreaterThan(0);
    expect(an.gehalt(an.anbieter.id)!).toBeCloseTo(vorher * 0.8, 6);
    const anderer = an.frame.planInput.candidates.find((c) => c.playerId !== an.anbieter.id)!;
    expect(an.gehalt(anderer.playerId)).toBe(aus.gehalt(anderer.playerId));
  });

  it("Planer: ohne aktive Regel (Stempel alt) keine Wirkung, auch wenn ein Buch da ist", () => {
    const aus = rahmen(false, 0.5);
    expect(selbstAngebotAuslandFuer(aus.gs as never)).toBeUndefined();
    const roh = aus.frame.planInput.candidates.find((c) => c.playerId === aus.anbieter.id)!;
    expect(roh.salary).toBe(grundGehaltFuer(aus.gs as never, aus.anbieter as never) ?? aus.anbieter.displaySalary);
  });

  it("Planer: ein Abschlag von 1 (kein Rabatt) aendert nichts", () => {
    const eins = rahmen(true, 1);
    const roh = eins.frame.planInput.candidates.find((c) => c.playerId === eins.anbieter.id)!;
    expect(roh.salary).toBe(grundGehaltFuer(eins.gs as never, eins.anbieter as never) ?? eins.anbieter.displaySalary);
  });

  it("Direkter Planer-Kauf im Fenster: Einigung vor dem Kauf, Scheitern ohne Abbruch und im Buch", () => {
    const quelle = readFileSync(join(process.cwd(), "lib/ai/ai-transfer-window-session-service.ts"), "utf8");
    const kauf = quelle.indexOf('transferSource: "ai_organic_squad_buy"');
    const einigung = quelle.indexOf("pruefeEinigung(stand.gameState, input.teamId, decision.playerId)");
    expect(einigung).toBeGreaterThan(0);
    expect(einigung).toBeLessThan(kauf);
    expect(quelle).toContain("merkeGescheitert(spaet.gameState, gescheiterteEinigungen)");
    expect(quelle).toContain("einigung_gescheitert:${input.teamId}:${decision.playerId}");
  });
});
