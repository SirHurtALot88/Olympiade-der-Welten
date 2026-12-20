import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSingleplayerGameState } from "@/lib/game-state/singleplayer-state";
import { abloeseFuer, abloeseKern } from "@/lib/market/abloese-modell";
import { abloeseBracketAktivFuer, abloeseBracketFuer, abloeseBracketSchalter, stempleAbloeseBracket } from "@/lib/resolve/abloese-bracket";
import { stempleAbloeseModell } from "@/lib/resolve/abloese-modell";
import { stempleVerhandlungRegel } from "@/lib/resolve/verhandlung-regel";

const ENV = ["OLY_ABLOESE_BRACKET", "NEXT_PUBLIC_OLY_ABLOESE_BRACKET"] as const;
const gemerkt: Record<string, string | undefined> = {};

function spielstand(gewertet: string[] = []) {
  return {
    scenarioMeta: { gameMode: "battle" },
    season: { id: "season-1", matchdayIds: ["md-1", "md-2", "md-3"] },
    seasonState: {
      seasonId: "season-1",
      matchdayResults: gewertet.map((matchdayId) => ({ seasonId: "season-1", matchdayId })),
    },
  } as never;
}

describe("abloese-bracket: Stempel und Rueckweg", () => {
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

  it("Schalter: leer = neu, alt/aus = alt", () => {
    expect(abloeseBracketSchalter()).toBe("neu");
    process.env.OLY_ABLOESE_BRACKET = "alt";
    expect(abloeseBracketSchalter()).toBe("alt");
    process.env.OLY_ABLOESE_BRACKET = "irgendwas";
    expect(abloeseBracketSchalter()).toBe("neu");
  });

  it("neues Spiel: Stempel ab Saisonbeginn, idempotent", () => {
    const gs = stempleAbloeseBracket(spielstand());
    expect(gs.seasonState.abloeseBracket).toEqual({ seasonId: "season-1", wechsel: [{ ab: null, format: "neu" }] });
    expect(stempleAbloeseBracket(gs)).toBe(gs);
  });

  it("laufender Spielstand: gebuchte Spieltage bleiben alt, der naechste wechselt", () => {
    const gs = stempleAbloeseBracket(spielstand(["md-1"]));
    expect(abloeseBracketFuer(gs, "md-1")).toBe("alt");
    expect(abloeseBracketFuer(gs, "md-2")).toBe("neu");
  });

  it("Rueckweg: Schalter alt wirkt ab dem naechsten gewerteten Spieltag, Gebuchtes bleibt", () => {
    const gs = stempleAbloeseBracket(spielstand());
    process.env.OLY_ABLOESE_BRACKET = "alt";
    const mitRueckweg = stempleAbloeseBracket({ ...gs, seasonState: { ...gs.seasonState, matchdayResults: [{ seasonId: "season-1", matchdayId: "md-1" }] } } as never);
    expect(abloeseBracketFuer(mitRueckweg, "md-1")).toBe("neu");
    expect(abloeseBracketFuer(mitRueckweg, "md-2")).toBe("alt");
  });
});

describe("Ablöse ohne Bracket (Unterstempel unter verhandlungRegel)", () => {
  const NAMEN = ["OLY_VERHANDLUNG", "NEXT_PUBLIC_OLY_VERHANDLUNG", "OLY_ABLOESE_MODELL", "OLY_ABLOESE_BRACKET", "NEXT_PUBLIC_OLY_ABLOESE_BRACKET"] as const;
  const alt: Record<string, string | undefined> = {};
  beforeEach(() => { for (const n of NAMEN) { alt[n] = process.env[n]; delete process.env[n]; } });
  afterEach(() => { for (const n of NAMEN) { if (alt[n] === undefined) delete process.env[n]; else process.env[n] = alt[n]; } });

  it("Kern: Stärke 0 lässt den Bracket-Faktor weg, ohne Angabe bleibt die halbe Spreizung", () => {
    expect(abloeseKern({ marktwert: 40, bracketFaktor: 1.65, restSaisons: 3, bracketStaerke: 0 }).richtpreis).toBe(40);
    expect(abloeseKern({ marktwert: 40, bracketFaktor: 0.65, restSaisons: 3, bracketStaerke: 0 }).faktoren.bracket).toBe(1);
    expect(abloeseKern({ marktwert: 40, bracketFaktor: 1.65, restSaisons: 3 }).faktoren.bracket).toBeCloseTo(1.325, 3);
  });

  it("Spielstand: neu rechnet ohne Bracket, Rückweg alt und Oberschalter alt bringen ihn zurück", () => {
    process.env.OLY_VERHANDLUNG = "neu";
    const gs = stempleAbloeseBracket(stempleAbloeseModell(stempleVerhandlungRegel(structuredClone(createSingleplayerGameState()))));
    const eintrag = gs.rosters[0]!;
    const spieler = gs.players.find((p) => p.id === eintrag.playerId)!;
    expect(abloeseBracketAktivFuer(gs)).toBe(true);
    const neu = abloeseFuer(gs, spieler, eintrag)!;
    expect(neu.faktoren.bracket).toBe(1);
    // Rückweg: ein Spielstand mit altem Stempel rechnet die halbe Spreizung wie bisher
    process.env.OLY_ABLOESE_BRACKET = "alt";
    const gsAlt = stempleAbloeseBracket(stempleAbloeseModell(stempleVerhandlungRegel(structuredClone(createSingleplayerGameState()))));
    expect(abloeseBracketAktivFuer(gsAlt)).toBe(false);
    const alt2 = abloeseFuer(gsAlt, spieler, eintrag)!;
    expect(alt2.faktoren.bracket).toBeCloseTo(1 + 0.5 * (alt2.bracketVoll - 1), 3);
    // Oberschalter alt: der Unterstempel allein schaltet nichts
    delete process.env.OLY_ABLOESE_BRACKET;
    process.env.OLY_VERHANDLUNG = "alt-sofort";
    expect(abloeseBracketAktivFuer(gs)).toBe(false);
  });
});
