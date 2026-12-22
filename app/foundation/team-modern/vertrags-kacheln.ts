import type { SeitenKachel } from "@/app/foundation/shell/FoundationSeitenKennzahlen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { berechneVorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { auslaufStand } from "@/lib/foundation/team-seiten-ansichten";
import { de } from "../transfermarkt-modern/tm-format";
import type { VertragsZeile } from "./TeamVertraege";

/** Kacheln des Reiters Verträge: Auslauf, Bindung nächste Saison, Forderungen, Vorstand. Fremde Teams sehen nur den Auslauf. */
export function baueVertragsKacheln({
  gameState,
  teamId,
  zeilen,
  eigenesTeam,
  forderungen,
}: {
  gameState: GameState;
  teamId: string;
  zeilen: ReadonlyArray<VertragsZeile>;
  eigenesTeam: boolean;
  forderungen: ReadonlyMap<string, unknown>;
}): SeitenKachel[] {
  const stand = auslaufStand(zeilen.map((z) => ({ restSaisons: z.rest, gehalt: z.gehaltRoh, plan: z.plan })));
  const auslaufend = zeilen.filter((z) => z.rest <= 1);
  const laufenAus: SeitenKachel = {
    id: "auslauf",
    label: "Laufen aus",
    gross: stand.nach[0],
    klein: `von ${stand.gesamt} Verträgen`,
    titel: "Verträge, die nach dieser Saison enden. Ohne Verlängerung gehen die Spieler ablösefrei.",
    warnt: stand.nach[0] > 0,
    karte:
      eigenesTeam && auslaufend.length > 0
        ? {
            titel: "Laufen aus · Gehalt je Saison",
            zeilen: [...auslaufend]
              .sort((a, b) => (b.gehalt ?? 0) - (a.gehalt ?? 0))
              .map((z) => ({ id: z.id, name: z.name, wert: z.gehalt, text: z.gehalt != null ? de(z.gehalt) : "?", verletzt: z.verletzt })),
            fuss: "Ohne Verlängerung gehen die Spieler ablösefrei.",
          }
        : null,
    testId: "team-kachel-auslauf",
  };
  if (!eigenesTeam) return [laufenAus];

  const budget = berechneVorstandBudgetStand(gameState, teamId);
  const namen = zeilen.filter((z) => forderungen.has(z.playerId)).map((z) => z.name);
  return [
    laufenAus,
    {
      id: "gebunden",
      label: "Nächste Saison",
      gross: de(stand.gebunden[1]),
      klein: "C Gehalt gebunden",
      titel: "Gehälter, die für die nächste Saison schon vertraglich gebunden sind.",
      testId: "team-kachel-gebunden",
    },
    {
      id: "forderungen",
      label: "Forderungen",
      gross: namen.length,
      klein: namen.length === 1 ? "offen von 1 Spieler" : "offene Spieler",
      titel: namen.length > 0 ? `Offene Spielerforderungen: ${namen.join(", ")}` : "Keine offene Spielerforderung.",
      warnt: namen.length > 0,
      testId: "team-kachel-forderungen",
    },
    {
      id: "vorstand",
      label: "Vorstand gibt frei",
      gross: `${Math.round(budget.wirksamerAnteil * 100)} %`,
      klein: budget.vertrauen != null ? `Vertrauen ${de(budget.vertrauen)} von 10` : "Vertrauen —",
      titel: budget.grund,
      testId: "team-kachel-vorstand",
    },
  ];
}
