/**
 * SPIELPLAN-MODELL (29.11.) — Wächter der Rechenstelle der neuen Spielplan-Seite (`lib/foundation/spielplan-modell.ts`).
 * Reine Funktionen auf handgebauten Modellen (Medaillen-Kurs, Top-Spieler mit Scouting-Nebel, Disziplin-Zeilen, Ergebnis-Texte, Tickets) und
 * ein Durchlauf über einen echten Battle-Save mit 2 × 16 Teams (20 Spieltage, Heim/Auswärts, Vierergruppen vorab, Wertungsmodus-Marken).
 */
import { rmSync } from "node:fs";

import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { LeadersEinsatz, LeadersModell } from "@/lib/foundation/leaders-modern";
import type { RanksSpieler } from "@/lib/foundation/ranks-modern";
import {
  baueDiszZeilen,
  baueSpielplanModell,
  e1Text,
  medaillenKurs,
  rohText,
  ticketFuer,
  topSpieler,
  type SpielplanModell,
} from "@/lib/foundation/spielplan-modell";
import { WERTUNGS_MODUS_MARKE, wertungsModusFuer } from "@/lib/resolve/wertungs-modus";
import { formatAnzeigeFuer } from "@/lib/resolve/format-varianten-anzeige";
import { FORMAT_VARIANTEN } from "@/lib/resolve/format-varianten";
import { buildBattleModeLeagueSplitSave } from "@/tests/helpers/build-battle-mode-league-split-save";

const team = (id: string, liga: 1 | 2) => ({ teamId: id, name: `Team ${id}`, kuerzel: id, logoSrc: null, initials: id, liga, mensch: false });
const einsatz = (spieltag: number, teamId: string, disziplinId: string, punkte: number, eigene: number, gegnerZahl: number): LeadersEinsatz => ({
  spieltag, teamId, disziplinId, punkte, eigene, gegnerZahl, gegner: ["X"], platz: null, verhaeltnis: eigene - gegnerZahl, wertung: eigene,
});

function leaders(): LeadersModell {
  return {
    gebuchteSpieltage: 2, spieltageGesamt: 20, gespielteSpieltage: [1, 2], tagesanker: {}, ownTeamId: "A",
    disziplinen: [{ id: "hockey", name: "Hockey", achse: "pow", spielerJeTeam: 5, pod: false }],
    disziplinenJeSpieltag: { 1: ["hockey"] },
    teams: [team("A", 1), team("B", 1), team("C", 1), team("D", 1), team("E", 2)],
    spieler: [
      { id: "s1", name: "Anna", teamId: "A", klasse: "Bard", klasseAchse: "soc", portraitSrc: null, initials: "An", verletzt: false },
      { id: "s2", name: "Ben", teamId: "A", klasse: "Bard", klasseAchse: "soc", portraitSrc: null, initials: "Be", verletzt: false },
      { id: "s3", name: "Cem", teamId: "B", klasse: "Bard", klasseAchse: "soc", portraitSrc: null, initials: "Ce", verletzt: false },
    ],
    buchungen: [
      { spieltag: 1, playerId: "s1", disziplinId: "hockey", pp: 2.5, platz: 2, mvp: false },
      { spieltag: 1, playerId: "s2", disziplinId: "hockey", pp: 4.1, platz: 1, mvp: true },
      { spieltag: 1, playerId: "s3", disziplinId: "hockey", pp: 5, platz: 1, mvp: false },
      { spieltag: 2, playerId: "s1", disziplinId: "hockey", pp: 3, platz: 1, mvp: false },
    ],
    einsaetze: [
      einsatz(1, "A", "hockey", 2, 8, 2), einsatz(1, "B", "hockey", 0, 2, 8), einsatz(1, "C", "hockey", 2, 6, 4), einsatz(1, "D", "hockey", 0, 4, 6),
      einsatz(2, "A", "hockey", 0, 3, 7), einsatz(2, "B", "hockey", 2, 7, 3),
    ],
  };
}

describe("Medaillen-Kurs: Platz heute in der Disziplin-Wertung der Liga, Rang 1 ist der beste", () => {
  it("rechnet mit derselben Reihenfolge wie die Buchung (Summe E1, dann Verhältnis, dann PP)", () => {
    const m = leaders();
    // A: 8+3 = 11, B: 2+7 = 9, C: 6, D: 4 -> A 1., B 2., C 3., D 4.
    expect(medaillenKurs(m, "hockey", 1, "A")).toEqual({ rang: 1, von: 4 });
    expect(medaillenKurs(m, "hockey", 1, "B")).toEqual({ rang: 2, von: 4 });
    expect(medaillenKurs(m, "hockey", 1, "D")).toEqual({ rang: 4, von: 4 });
  });
  it("Gleichstand teilt den Rang, eine nicht gespielte Disziplin gibt keinen Kurs", () => {
    const m = leaders();
    m.einsaetze = [einsatz(1, "A", "hockey", 2, 5, 5), einsatz(1, "B", "hockey", 2, 5, 5)];
    m.buchungen = [];
    expect(medaillenKurs(m, "hockey", 1, "A")?.rang).toBe(1);
    expect(medaillenKurs(m, "hockey", 1, "B")?.rang).toBe(1);
    expect(medaillenKurs(m, "tdm", 1, "A")).toBeNull();
  });
});

function ranksSpieler(id: string, name: string, teamId: string, breite: 1 | 5 | 10, eig: number, verletzt = false): RanksSpieler {
  return {
    id, name, teamId, klasse: "Bard", klasseAchse: "soc", rasse: "Human", portraitSrc: null, initials: name.slice(0, 2), verletzt, pp: null, ppJe: {}, breite,
    roh: { ges: 60, achsen: { pow: 60, spe: 60, men: 60, soc: 60 }, eignung: { hockey: eig } },
  };
}
function modellMit(spieler: RanksSpieler[]): SpielplanModell {
  return { leaders: leaders(), ranks: { spieler } } as unknown as SpielplanModell;
}

describe("Top-Spieler: gewertet die PP des Spieltags, vorab die Eignung nur in der sichtbaren Stufe", () => {
  it("gewertet: nur das eigene Team, nach PP absteigend, mit Begrenzung", () => {
    const m = modellMit([]);
    const top = topSpieler(m, "A", "hockey", 1, true, 5);
    expect(top.map((t) => t.name)).toEqual(["Ben", "Anna"]);
    expect(top[0]!.text).toBe("4,1 PP");
    expect(topSpieler(m, "A", "hockey", 1, true, 1)).toHaveLength(1);
    expect(topSpieler(m, "B", "hockey", 1, true, 5).map((t) => t.name)).toEqual(["Cem"]);
  });
  it("Nebel: Rohwerte innerhalb derselben Stufe ändern Reihenfolge und Text nicht, verdeckte Werte gehen nie in die Anzeige", () => {
    const a = topSpieler(modellMit([ranksSpieler("p1", "Zora", "Z", 10, 72), ranksSpieler("p2", "Maru", "Z", 10, 78), ranksSpieler("p3", "Alma", "Z", 10, 75)]), "Z", "hockey", 5, false, 3);
    const b = topSpieler(modellMit([ranksSpieler("p1", "Zora", "Z", 10, 79), ranksSpieler("p2", "Maru", "Z", 10, 70), ranksSpieler("p3", "Alma", "Z", 10, 71)]), "Z", "hockey", 5, false, 3);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect(a.map((t) => t.name)).toEqual(["Alma", "Maru", "Zora"]);
    expect(a[0]!.text).toBe("Eignung 70–80");
  });
  it("eigenes Team (exakt) sortiert nach dem echten Wert; Verletzte spielen nicht", () => {
    const top = topSpieler(modellMit([ranksSpieler("p1", "Zora", "A", 1, 61), ranksSpieler("p2", "Maru", "A", 1, 78, true), ranksSpieler("p3", "Alma", "A", 1, 75)]), "A", "hockey", 5, false, 3);
    expect(top.map((t) => t.name)).toEqual(["Alma", "Zora"]);
    expect(top[0]!.text).toBe("Eignung 75");
  });
});

describe("Ergebnis: nur E1 groß, der Rohwert nur als Hover-Text", () => {
  it("e1Text und rohText", () => {
    expect(e1Text([8, 5])).toBe("8 : 5");
    expect(e1Text(null)).toBe("–");
    expect(rohText([6019, 4871])).toBe("6019 : 4871 Rohwert");
    expect(rohText(null)).toBeNull();
  });
});

describe("Disziplin-Zeilen: Rang, Punkte und Kurs des gewählten Teams", () => {
  it("Punkte aus den gebuchten Einsätzen, Kurs aus der Medaillen-Wertung, Termine aus den Spieltagen", () => {
    const modell = {
      leaders: leaders(),
      teamVon: new Map([["A", { ...team("A", 1), tabellenRang: 1, tabellenPunkte: 4 }]]),
      rangStaerke: { hockey: { A: 3 } },
      disziplinen: [{ id: "hockey", name: "Hockey", achse: "pow", pod: false, orig: 7 }],
      tage: [
        { nr: 1, gewertet: true, aktuell: false, slots: [{ slot: 0, disziplinId: "hockey", spieler: 5, modus: "team", mutatoren: ["Lazy", ""], mutatorTreffer: [1, 0], mutatorSpieler: [["Anna (A)"], []] }, { slot: 1, disziplinId: "tdm" }] },
        { nr: 9, gewertet: false, aktuell: false, slots: [{ slot: 0, disziplinId: "tdm" }, { slot: 1, disziplinId: "hockey", spieler: 3, modus: "team", mutatoren: ["", ""], mutatorTreffer: [null, null], mutatorSpieler: [[], []] }] },
      ],
    } as unknown as SpielplanModell;
    const [z] = baueDiszZeilen(modell, "A");
    expect(z!.rang).toBe(3);
    expect(z!.punkte).toBe(2);
    expect(z!.einsaetze).toBe(2);
    expect(z!.medaille).toBe(1);
    expect(z!.termine.map((t) => [t.nr, t.slot, t.spieler])).toEqual([[1, 0, 5], [9, 1, 3]]);
    expect(z!.reihenfolge).toBe(1);
  });
});

describe("Tickets: ohne eingeschaltete Arena-Regel keine Tageskasse", () => {
  it("art 'aus' ohne gültigen Stempel", () => {
    const gs = { season: { id: "season-1" }, seasonState: { seasonId: "season-1" } } as unknown as GameState;
    expect(ticketFuer(gs, "A", "season-1-matchday-1", true)).toEqual({ art: "aus" });
    expect(ticketFuer(gs, "A", "season-1-matchday-1", false)).toEqual({ art: "aus" });
  });
});

describe("Durchlauf über einen echten Battle-Save (2 × 16 Teams, 20 Spieltage)", () => {
  it(
    "alle Paarungen und Vierergruppen stehen vorab fest, Heim/Auswärts ist gegenseitig, die Wertungsmodus-Marken sind die der Saison",
    async () => {
      const save = await buildBattleModeLeagueSplitSave({ logPrefix: "[spielplan-modell]" });
      try {
        const gs = save.gameState;
        const ownTeamId = gs.teams.find((t) => t.humanControlled)?.teamId ?? gs.teams[0]!.teamId;
        const m = baueSpielplanModell({ gameState: gs, saveId: save.saveId, ownTeamId });

        expect(m.anzahlTage).toBe(20);
        expect(m.tage).toHaveLength(20);
        expect(m.hatPaarungen).toBe(true);
        // Je Liga 8 Paarungen an jedem Spieltag, vorab sichtbar (Chris 24.11. Nr. 10)
        for (const tag of m.tage) {
          expect(tag.paarungen.filter((p) => p.liga === 1)).toHaveLength(8);
          expect(tag.paarungen.filter((p) => p.liga === 2)).toHaveLength(8);
          for (const slot of tag.slots) {
            if (slot.pod) {
              // Vierergruppen: je Liga vier Gruppen à vier Teams, schon vor dem Spieltag
              expect(tag.pods.filter((p) => p.slot === slot.slot && p.liga === 1)).toHaveLength(4);
              expect(tag.pods.filter((p) => p.slot === slot.slot && p.liga === 2)).toHaveLength(4);
              expect(tag.pods.filter((p) => p.slot === slot.slot).every((p) => p.mitglieder.length === 4)).toBe(true);
              expect(slot.modus).toBeNull();
              expect(slot.modusMarke).toBeNull();
            } else {
              // Die Marke heißt genau so, wie die Saison die Disziplin wertet
              // Je Spiel (Format-Varianten 29.11.: der Hockey-Shootout bringt seinen Modus je Spiel mit).
              const erwartet = wertungsModusFuer(gs, slot.disziplinId, tag.matchdayId);
              expect(slot.modus).toBe(erwartet);
              // FORMAT JE SPIEL (29.11.): die Marke kommt aus derselben Abfrage wie der Umschlag.
              const format = formatAnzeigeFuer(gs, slot.disziplinId, tag.matchdayId, slot.name);
              expect(slot.formatMarke).toBe(format?.marke ?? null);
              if (FORMAT_VARIANTEN[slot.disziplinId]?.freigegeben) expect(slot.formatMarke).toMatch(new RegExp(`^${slot.name} · `));
              expect(slot.modusMarke).toBe(erwartet ? WERTUNGS_MODUS_MARKE[erwartet] : null);
              expect(["Team-Score", "Solo-Duelle"]).toContain(slot.modusMarke);
            }
          }
        }
        // Heim/Auswärts: jede Paarung ist bei beiden Teams gespiegelt eingetragen; 320 Heimspiele insgesamt
        let heimSumme = 0;
        for (const tag of m.tage) {
          for (const p of tag.paarungen) {
            const h = m.wege.get(p.heim)![tag.nr - 1]!;
            const g = m.wege.get(p.gast)![tag.nr - 1]!;
            expect(h.heim).toBe(true);
            expect(g.heim).toBe(false);
            if (!h.nurGruppen) {
              expect(h.gegnerId).toBe(p.gast);
              expect(g.gegnerId).toBe(p.heim);
            }
            heimSumme += 1;
          }
        }
        expect(heimSumme).toBe(320);
        for (const t of m.teams) expect(m.wege.get(t.teamId)).toHaveLength(20);
        // Kaderstärke-Rang: Rang 1 ist der beste, in der eigenen Liga höchstens 16
        for (const liga of [1, 2] as const) {
          const raenge = m.teams.filter((t) => t.liga === liga).map((t) => m.rangGesamt[t.teamId]!);
          expect(Math.min(...raenge)).toBe(1);
          expect(Math.max(...raenge)).toBeLessThanOrEqual(16);
        }
        // Disziplinen: jede kommt genau zweimal vor (zwei Durchgänge), Plätze je Termin 2 bis 6
        const zeilen = baueDiszZeilen(m, ownTeamId);
        expect(zeilen).toHaveLength(20);
        for (const z of zeilen) {
          expect(z.termine).toHaveLength(2);
          for (const t of z.termine) expect(t.spieler).toBeGreaterThanOrEqual(2);
        }
        // noch kein gewerteter Spieltag: keine erfundenen Ergebnisse
        expect(m.gewertetAnzahl).toBe(0);
        expect(m.tage.every((t) => t.paarungen.every((p) => p.slots.every((s) => !s || !s.gewertet)))).toBe(true);
      } finally {
        rmSync(save.sqlitePath, { force: true });
      }
    },
    600_000,
  );
});
