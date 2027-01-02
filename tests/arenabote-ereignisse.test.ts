import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import type { Lage } from "@/lib/zeitung/baustein";
import { ereignisKandidaten } from "@/lib/zeitung/bausteine-ereignisse";
import { doppelte, wendungen } from "@/lib/zeitung/doppelt";
import { klartext, klubSatz, spielerSatz } from "@/lib/zeitung/sprache";
import type { Meldung } from "@/lib/zeitung/typen";

/** Die Ereignis-Bausteine des Arenaboten (26.12., P9): wann etwas gemeldet wird und was nie drinstehen darf. */

const KLUBS = ["P-C", "Hostile Takeover", "Zero Heroes", "Royal Court"];
const klubDaten = (id: string, mensch = false) => ({ ...klubSatz(id, id === "P-C" ? "Pirate Crew" : id), id, mensch, bild: { art: "klub", id } });

type Auftritt = { spielerId: string; klubId: string; disziplinId: string; platz: number; pp: number };

function lage(opt: {
  auftritte?: Auftritt[];
  /** Climbing-Feld mit 240 Startern, in dem der erste Eintrag die Sensation ist. */
  sensation?: { spielerId: string; platz: number; rang: number };
  geschlecht?: "f" | null;
  eintraege?: unknown[];
  punkte?: Record<string, number>;
  wishlist?: Array<{ teamId: string; playerId: string }>;
  ausgaben?: Array<{ nr: number; meldungen: Meldung[] }>;
  menschen?: string[];
  nr?: number;
}): Lage {
  const nr = opt.nr ?? 12;
  const s = opt.sensation;
  const feld = s
    ? Array.from({ length: 240 }, (_, i) => {
        const platz = i + 1;
        return platz === s.platz
          ? { spielerId: s.spielerId, baseValue: 241 - s.rang }
          : { spielerId: `rest-${platz}`, baseValue: 241 - platz + (platz === s.rang ? s.rang - s.platz : 0) };
      })
    : [];
  const gameState = {
    season: { id: "season-1", matchdayIds: Array.from({ length: 20 }, (_, i) => `matchday-${i + 1}`) },
    seasonState: {
      matchdayResults: [10, 12].map((n) => ({ id: `r${n}`, seasonId: "season-1", matchdayId: `matchday-${n}`, status: "preview_applied" })),
      playerDisciplinePerformances: feld.map((p, i) => ({
        matchdayResultId: `r${nr}`,
        disciplineId: "climbing",
        playerId: p.spielerId,
        teamId: "P-C",
        baseValue: p.baseValue,
        rankInDiscipline: i + 1,
      })),
      ereignisBuch: { eintraege: opt.eintraege ?? [] },
      transferWishlist: (opt.wishlist ?? []).map((w) => ({ ...w, seasonId: "season-1" })),
    },
  } as unknown as GameState;
  const klubs = new Map(KLUBS.map((id) => [id, klubDaten(id, (opt.menschen ?? []).includes(id))]));
  const alleAuftritte = [
    ...feld.map((p, i) => ({ spielerId: p.spielerId, klubId: "P-C", disziplinId: "climbing", platz: i + 1, pp: i < 20 ? 4.6 : 1, wert: 0, support: 0 })),
    ...(opt.auftritte ?? []).map((a) => ({ ...a, wert: 0, support: 0 })),
  ];
  const tag = { nr, matchdayId: `matchday-${nr}`, alleAuftritte, auftritte: alleAuftritte, paarungen: [], verletzte: [], punkte: new Map(Object.entries(opt.punkte ?? {})) };
  return {
    nr,
    tag,
    saison: {
      saveId: "s",
      liga: 2,
      gameState,
      klubs,
      andere: new Map(),
      tage: [{ nr: 10, matchdayId: "matchday-10", alleAuftritte: [], auftritte: [], paarungen: [], verletzte: [] }, tag],
      wechsel: [],
      spieler: (id: string) => ({ ...spielerSatz(id, id, opt.geschlecht === undefined ? "f" : opt.geschlecht), id, klubId: "P-C", bild: { art: "spieler", id }, roh: { id, traitsPositive: [], traitsNegative: [] } }),
      disziplinName: (id: string) => ({ id, das: "das Climbing", im: "im Climbing", name: "Climbing" }),
    },
    vorher8: { texte: [], geruechte: [], ausgaben: opt.ausgaben ?? [] },
    // Die Papier-Fassungen 2 bis 4 gelten als gelesen: gedruckt wird die erste, die den Rang nach Werten nennt.
    gedaechtnis: { nr: 0, oft: { "K01s#1": 1, "K01s#2": 1, "K01s#3": 1 }, zuletzt: {} },
    w: <T,>(_z: string, fassungen: readonly T[]) => fassungen[0]!,
  } as unknown as Lage;
}

const lies = (l: Lage) =>
  ereignisKandidaten(l, false).map((k) => {
    const inhalt = k.baue(k.plaetze[0]!);
    return { z: k.z, titel: klartext(inhalt.titel), text: inhalt.text.map(klartext).join(" ") };
  });

describe("Arenabote: Sensation", () => {
  it("meldet den Prueffall ohne die Rangzahl nach Werten", () => {
    const [m] = lies(lage({ sensation: { spielerId: "Bittersweet", platz: 20, rang: 192 } }));
    expect(m!.z).toBe("K01");
    expect(m!.text).toContain("zum letzten Viertel des Feldes");
    expect(m!.text).toContain("Platz 20 von 240");
    expect(m!.text).not.toContain("192");
    // Zwanzig Starter teilen sich die höchste PP-Zahl: dann ist „für niemanden mehr“ keine Nachricht.
    expect(m!.text).not.toContain("für niemanden");
  });

  it("nennt die wirklich Letzten auf dem Papier beim Namen", () => {
    const [m] = lies(lage({ sensation: { spielerId: "Bittersweet", platz: 20, rang: 235 } }));
    expect(m!.text).toContain("zu den Allerletzten im Feld");
  });

  it("nennt ohne bekanntes Geschlecht den Namen im Text nur einmal", () => {
    const [m] = lies(lage({ sensation: { spielerId: "Tidalwave", platz: 10, rang: 150 }, geschlecht: null }));
    expect(m!.text.match(/Tidalwave/g)).toHaveLength(1);
  });
});

const stichelt = (teamId: string, gegnerId: string) => ({
  seasonId: "season-1",
  teamId,
  katalogNr: "L19",
  antwort: { optionId: "sticheln", spieltag: 12, wirkung: [{ art: "duellwette", spieltag: 12, gegnerId }] },
});

describe("Arenabote: Antworten auf Briefe", () => {
  it("nennt jeden Klub, der zurueckgestichelt hat", () => {
    const m = lies(
      lage({
        eintraege: [stichelt("P-C", "Royal Court"), stichelt("Zero Heroes", "Hostile Takeover"), stichelt("Hostile Takeover", "Zero Heroes")],
        punkte: { "P-C": 1, "Royal Court": 5, "Zero Heroes": 4, "Hostile Takeover": 2 },
      }),
    ).filter((x) => x.z.startsWith("K04"));
    expect(m).toHaveLength(1);
    expect(ereignisKandidaten(lage({ eintraege: [stichelt("P-C", "Royal Court")] }), false).find((k) => k.z === "K04")?.pflicht).toBe(true);
    for (const name of ["Pirate Crew", "Zero Heroes", "Hostile Takeover"]) expect(`${m[0]!.titel} ${m[0]!.text}`).toContain(name);
  });

  it("druckt nur Antworten, die der Brief als oeffentlich beschreibt", () => {
    const privat = { seasonId: "season-1", teamId: "P-C", katalogNr: "L19", antwort: { optionId: "ruhe", spieltag: 12, wirkung: [] } };
    const anderes = { seasonId: "season-1", teamId: "P-C", katalogNr: "T01", spielerId: "x", antwort: { optionId: "stuetzen", spieltag: 12, wirkung: [] } };
    expect(lies(lage({ eintraege: [privat, anderes] }))).toEqual([]);
  });
});

describe("Arenabote: Fortsetzung", () => {
  const sensationDamals: Meldung = { z: "K01", spieler: ["Arogur"] } as unknown as Meldung;
  const zettel = (teams: string[]) => teams.map((teamId) => ({ teamId, playerId: "Arogur" }));
  const damals = (opt: Parameters<typeof lage>[0]) => {
    const l = lage(opt);
    // Am 10. Spieltag war Arogur die Sensation: Rang 192, Platz 20 im Takeshi-Feld.
    const gs = l.saison.gameState;
    (gs.seasonState.playerDisciplinePerformances as unknown[]).push(
      ...Array.from({ length: 240 }, (_, i) => ({
        matchdayResultId: "r10",
        disciplineId: "takeshi",
        playerId: i + 1 === 20 ? "Arogur" : `alt-${i + 1}`,
        teamId: "P-C",
        baseValue: i + 1 === 20 ? 49 : 240 - i,
        rankInDiscipline: i + 1,
      })),
    );
    return lies(l).filter((x) => x.z === "K03");
  };
  const ausgaben = [{ nr: 10, meldungen: [sensationDamals] }];

  it("greift eine fruehere Sensation auf, wenn jetzt zwei KI-Klubs den Spieler wollen", () => {
    const [m] = damals({ ausgaben, wishlist: zettel(["Hostile Takeover", "Zero Heroes"]) });
    expect(m!.text).toContain("Vor zwei Spieltagen");
    expect(m!.text).toContain("Zero Heroes");
  });

  it("liest nie die Merkliste eines Menschen", () => {
    expect(damals({ ausgaben, wishlist: zettel(["Hostile Takeover", "Zero Heroes"]), menschen: ["Zero Heroes"] })).toEqual([]);
  });

  it("erzaehlt dieselbe Geschichte nur einmal weiter", () => {
    const schon = [...ausgaben, { nr: 11, meldungen: [{ z: "K03", spieler: ["Arogur"] } as unknown as Meldung] }];
    expect(damals({ ausgaben: schon, wishlist: zettel(["Hostile Takeover", "Zero Heroes"]) })).toEqual([]);
  });

  it("wartet mit dem Interesse mindestens zwei Spieltage", () => {
    expect(damals({ nr: 11, ausgaben, wishlist: zettel(["Hostile Takeover", "Zero Heroes"]) })).toEqual([]);
  });
});

describe("Arenabote: nichts doppelt auf einer Seite", () => {
  const n = (name: string) => ({ art: "spieler" as const, id: name, name });
  it("erkennt denselben Witz und denselben Satz, auch mit anderem Namen", () => {
    const erste = { titel: ["Eins."], text: [["Auf dem Papier gehörte er zum letzten Viertel des Feldes."], ["In der Kabine wird seitdem sehr laut nachgerechnet."]] };
    const seite = new Set(wendungen(erste));
    expect(doppelte({ titel: ["Zwei."], text: [["In der Kabine des Siegers wird seitdem sehr laut nachgerechnet."]] }, seite)).toBeGreaterThan(0);
    expect(doppelte({ titel: ["Drei."], text: [["Auf dem Papier gehörte sie zum letzten Viertel des Feldes."]] }, seite)).toBeGreaterThan(0);
    expect(doppelte({ titel: ["Vier."], text: [["Die Werte sprachen klar gegen ", n("Burster"), "."]] }, seite)).toBe(0);
  });
});

describe("Arenabote: eigene Verletzte (W9)", () => {
  const verletzte = [{ klubId: "Zero Heroes", spielerId: "x1", spieltage: 3, dauer: { min: 3, max: 3 }, diagnose: null }];
  const mitVerletzten = (menschen: string[]) => {
    const l = lage({ menschen });
    // K12 ordnet den Verletzten ein (02.01.: Folge des Ausfalls) und schaut dafür in den Kader.
    (l.saison.gameState as unknown as { rosters: unknown[] }).rosters = [];
    (l.tag as unknown as { verletzte: typeof verletzte }).verletzte = verletzte;
    return lies(l).filter((k) => k.z === "K12");
  };

  it("meldet Ausfaelle nur fuer Klubs von Menschen", () => {
    expect(mitVerletzten(["Zero Heroes"])[0]!.text).toContain("drei Spieltagen");
    expect(mitVerletzten([])).toEqual([]);
  });
});
