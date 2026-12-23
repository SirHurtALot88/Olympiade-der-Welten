/**
 * Spielerbezogene Texte folgen dem Geschlecht des Spielers (Chris, 07.12.: „sein/ihr korrekt nutzen“).
 * Hier an echten Textfunktionen, nicht nur am Helfer (`tests/pronomen.test.ts`).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { pronomen } from "@/lib/text/pronomen";

import { formatNegotiationSignalLabel } from "@/lib/foundation/tabs/foundation-format-render-helpers";
import { buildScoutVerdict } from "@/lib/scouting/scout-verdict-service";
import type { GameState, Player } from "@/lib/data/olyDataTypes";

function spieler(gender: string): Player {
  return {
    id: "p1",
    name: "Testfigur",
    rating: 60,
    marketValue: 10,
    salaryDemand: 2,
    className: "Hero",
    race: "Human",
    alignment: "N",
    gender,
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 50, spe: 50, men: 50, soc: 50 },
    preferredDisciplineIds: [],
    disciplineRatings: {},
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: "",
    fatigue: 0,
    form: 0,
    potential: 70,
    trainingMode: null,
  } as unknown as Player;
}

function zustand(p: Player): GameState {
  return {
    gamePhase: "season_active",
    season: { id: "season-2", name: "Season 2", year: 2, currentMatchday: 1, matchdayIds: ["md-1"] },
    seasonState: { seasonId: "season-2", schedule: [], standings: {}, transferWishlist: [], scoutIntelByTeamId: {} },
    teams: [{ teamId: "M-M", name: "Mayhem", shortCode: "M-M", budget: 100, cash: 500, identityId: "M-M", humanControlled: true, rosterLimit: 14 }],
    teamIdentities: [{ teamId: "M-M", playerMin: 7, playerOpt: 10 }],
    players: [p],
    rosters: [],
    disciplines: [],
    playerPotential: [],
  } as unknown as GameState;
}

describe("Spielertexte nach Geschlecht", () => {
  it("Scout-Urteil: Zusammenfassung und Lückensatz nennen sie/er/es", () => {
    const text = (g: string) => {
      const p = spieler(g);
      const v = buildScoutVerdict({ gameState: zustand(p), teamId: "M-M", playerId: p.id });
      return `${v?.summary ?? ""} ${v?.criteria.map((c) => c.text).join(" ") ?? ""}`;
    };
    const weiblich = text("f");
    const maennlich = text("m");
    const neutral = text("n");
    expect(weiblich).not.toMatch(/\b(er|ihn|sein|seine)\b/);
    expect(maennlich).not.toMatch(/\b(sie|ihr|ihre)\b/);
    expect(neutral).not.toMatch(/\b(er|sie)\b/);
    expect(weiblich).toMatch(/\bsie\b|\bihr/);
    expect(maennlich).toMatch(/\ber\b|\bihn\b|\bsein/);
  });

  it("Verhandlungs-Signale ohne Code-Kontext sind geschlechtsneutral formuliert", () => {
    for (const code of [
      "morale_refuses_former_team",
      "laufzeit_unter_mindestlaufzeit",
      "laufzeit_unter_mindest_aufschlag",
      "laufzeit_ueber_hoechst_aufschlag",
    ]) {
      expect(formatNegotiationSignalLabel(code)).not.toMatch(/\b(er|ihn|ihm|sein|seine|seinen|seinem|seiner)\b/i);
    }
  });

  it("Fundstellen aus der Sichtung 20.12. (Klasse 11): Weiblich ergibt ihr/ihre/ihren/sie, männlich bleibt sein/er", () => {
    const f = pronomen("f");
    const m = pronomen("m");
    expect(`Meisterschalen in ${f.sein("en")} Vertragsjahren`).toBe("Meisterschalen in ihren Vertragsjahren");
    expect(`Meisterschalen in ${m.sein("en")} Vertragsjahren`).toBe("Meisterschalen in seinen Vertragsjahren");
    expect(`Trainiert ${f.sein("e")} Lieblingsdisziplin`).toBe("Trainiert ihre Lieblingsdisziplin");
    expect(`Trainiert ${m.sein("e")} Lieblingsdisziplin`).toBe("Trainiert seine Lieblingsdisziplin");
    expect(`Hier ist ${f.er} stark`).toBe("Hier ist sie stark");
    expect(`Hier ist ${m.er} stark`).toBe("Hier ist er stark");
    expect(`${f.Er} trägt die Binde`).toBe("Sie trägt die Binde");
    expect(`${f.Sein()} Abgang`).toBe("Ihr Abgang");
    expect(`${f.sein("es")} Vertrags`).toBe("ihres Vertrags");
  });

  it("Quelltext: die gefundenen Stellen schreiben kein festes sein/er mehr (Wächter gegen Rückfall)", () => {
    const lies = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");
    const verboten: Array<[string, RegExp]> = [
      ["app/foundation/spielerprofil/TabAchievements.tsx", /in seinen Vertragsjahren/],
      ["app/foundation/spielerprofil/TabAchievements.tsx", /an denen er die meisten PP/],
      ["app/foundation/spielerprofil/awards/RechteTafeln.tsx", /meiste PP seines Teams/],
      ["app/foundation/spielerprofil/awards/kacheln.tsx", /hält er gerade/],
      ["app/foundation/training-modern/PlanR2.tsx", /Trainiert seine Lieblingsdisziplin/],
      ["app/foundation/training-modern/PlanR2.tsx", /was er nicht mag/],
      ["app/foundation/spielerprofil/TabUeberblick.tsx", /titel="Hier ist er stark"/],
      ["app/foundation/spielerprofil/SpielerKurzprofilTabs.tsx", /titel="Hier ist er stark"/],
      ["app/foundation/spielerprofil/TabUeberblick.tsx", /über seine Stärken/],
      ["app/foundation/spielerprofil/TabKarriere.tsx", /title="Wie oft ihm selbst/],
      ["app/foundation/transfermarkt-modern/PassungsKacheln.tsx", /Einziger seines Niveaus<\/span>/],
      ["app/foundation/transfermarkt-modern/PassungsKacheln.tsx", /Ränge ohne ihn</],
      ["app/foundation/transfermarkt-modern/verkaufs-kontext.tsx", /<h4>Kaderränge, wenn er geht<\/h4>/],
      ["app/foundation/transfermarkt-modern/VerhandlungsTisch.tsx", /<h4>Kaderränge, wenn er geht<\/h4>/],
      ["app/foundation/transfermarkt-modern/KaderAnsichten.tsx", /<h4>Kaderränge, wenn er geht<\/h4>/],
    ];
    for (const [datei, muster] of verboten) {
      expect(lies(datei), `${datei} enthält noch ${muster}`).not.toMatch(muster);
    }
  });
});
