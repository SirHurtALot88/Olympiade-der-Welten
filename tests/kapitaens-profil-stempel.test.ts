import { afterEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import {
  kapitaensProfilAktiv,
  kapitaensProfilFuer,
  kapitaensProfilFuerNeueSaison,
  stempleKapitaensProfilBeimAnlegen,
  stempleKapitaensProfilNachLaden,
} from "@/lib/resolve/kapitaens-profil";

const vorher = process.env.OLY_KAPITAENS_PROFIL;
afterEach(() => {
  if (vorher === undefined) delete process.env.OLY_KAPITAENS_PROFIL;
  else process.env.OLY_KAPITAENS_PROFIL = vorher;
});

function stand(gameMode = "battle", stempel?: { seasonId: string; regel: "profil" | "alt" }): GameState {
  return { scenarioMeta: { gameMode }, season: { id: "s1" }, seasonState: { seasonId: "s1", ...(stempel ? { kapitaensProfil: stempel } : {}) } } as unknown as GameState;
}

describe("Stempel seasonState.kapitaensProfil (07.12.)", () => {
  it("neues Battle-Spiel: Profil ab Saison 1", () => {
    delete process.env.OLY_KAPITAENS_PROFIL;
    const g = stempleKapitaensProfilBeimAnlegen(stand());
    expect(g.seasonState.kapitaensProfil).toEqual({ seasonId: "s1", regel: "profil" });
    expect(kapitaensProfilAktiv(g)).toBe(true);
  });

  it("Manager-Modus bleibt alt (der Legacy-Pfad kennt den Formkanal nicht)", () => {
    expect(stempleKapitaensProfilBeimAnlegen(stand("manager")).seasonState.kapitaensProfil?.regel).toBe("alt");
  });

  it("laufender Spielstand ohne Stempel: die Lade-Migration schreibt alt fuer die laufende Saison", () => {
    const g = stempleKapitaensProfilNachLaden(stand());
    expect(g.seasonState.kapitaensProfil).toEqual({ seasonId: "s1", regel: "alt" });
    expect(kapitaensProfilFuer(g)).toBe("alt");
    // idempotent: dieselbe Referenz beim zweiten Laden
    expect(stempleKapitaensProfilNachLaden(g)).toBe(g);
  });

  it("Saisonwechsel: die neue Saison bekommt den Schalterwert; ein Stempel einer alten Saison zaehlt nicht", () => {
    delete process.env.OLY_KAPITAENS_PROFIL;
    expect(kapitaensProfilFuerNeueSaison("s2", "battle")).toEqual({ seasonId: "s2", regel: "profil" });
    const alterStempel = stand("battle", { seasonId: "s0", regel: "profil" });
    expect(kapitaensProfilAktiv(alterStempel)).toBe(false);
  });

  it("Rueckweg OLY_KAPITAENS_PROFIL=alt: neue Saisons rechnen alt, die laufende behaelt ihren Stempel", () => {
    process.env.OLY_KAPITAENS_PROFIL = "alt";
    expect(kapitaensProfilFuerNeueSaison("s2", "battle").regel).toBe("alt");
    expect(kapitaensProfilAktiv(stand("battle", { seasonId: "s1", regel: "profil" }))).toBe(true);
  });

  it("Notbremse alt-sofort: auch die laufende Saison sofort alt", () => {
    process.env.OLY_KAPITAENS_PROFIL = "alt-sofort";
    expect(kapitaensProfilAktiv(stand("battle", { seasonId: "s1", regel: "profil" }))).toBe(false);
    expect(kapitaensProfilFuerNeueSaison("s2", "battle").regel).toBe("alt");
  });
});
