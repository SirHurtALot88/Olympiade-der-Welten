import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { DELEGATION_BEREICHE } from "@/lib/foundation/team-delegation";
import { FOUNDATION_VIEW_IDS } from "@/lib/foundation/foundation-view-routing";
import {
  findeSeitenTour,
  istSchrittGeeignet,
  naechsterGeeigneterSchritt,
  waehleErsteSaisonSchritt,
  zaehleErsteSaisonSchritte,
} from "@/lib/tutorial/tutorial-logik";
import { alleZielKennungen, EIGENE_SCHRITTE, findeSchritt, KAPITEL, SEITEN_TOUREN, schritteDerSeitenTour } from "@/lib/tutorial/touren";

/**
 * WAECHTER (13.12.): Jedes Ziel der Touren muss im Quelltext der Seiten vorkommen. Wer beim Umbau einer Seite einen Anker loescht, bekommt hier einen
 * roten Test statt einer stillen, ins Leere zeigenden Tour.
 */
function quelltexte(): string {
  const wurzel = process.cwd();
  const teile: string[] = [];
  const gehe = (dir: string) => {
    for (const name of readdirSync(dir)) {
      if (name === "node_modules" || name.startsWith(".")) continue;
      const voll = path.join(dir, name);
      const s = statSync(voll);
      if (s.isDirectory()) gehe(voll);
      else if (/\.(tsx|ts)$/.test(name)) teile.push(readFileSync(voll, "utf8"));
    }
  };
  for (const ordner of ["app", "components", "lib"]) gehe(path.join(wurzel, ordner));
  return teile.join("\n");
}

describe("Tutorial-Touren: Waechter", () => {
  const alle = [...KAPITEL.flatMap((k) => k.schritte), ...EIGENE_SCHRITTE];

  it("jedes Ziel (data-testid) steht im Quelltext der Seiten", () => {
    const text = quelltexte();
    const fehlend = alleZielKennungen().filter((id) => !text.includes(`"${id}"`) && !text.includes(`'${id}'`) && !text.includes(`\`${id}`));
    expect(fehlend).toEqual([]);
  });

  it("Schritt-IDs sind eindeutig, jede Tour-Schritt-ID gibt es, Bereiche und Ansichten sind gueltig", () => {
    const ids = alle.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const tour of SEITEN_TOUREN) {
      expect(schritteDerSeitenTour(tour).length, tour.id).toBe(tour.schritte.length);
      for (const ansicht of tour.ansichten) expect(FOUNDATION_VIEW_IDS as readonly string[], tour.id).toContain(ansicht);
    }
    for (const s of alle) {
      if (s.bereich) expect(DELEGATION_BEREICHE).toContain(s.bereich);
      for (const a of s.ansichten ?? []) expect(FOUNDATION_VIEW_IDS as readonly string[], s.id).toContain(a);
      expect(["P", "K", "I"]).toContain(s.art);
      if (s.was !== undefined) expect(s.was.length).toBeGreaterThan(10);
      expect(s.tust.length).toBeGreaterThan(5);
      expect(s.wirkt.length).toBeGreaterThan(5);
      // Kurzform (ohne `was`): hoechstens zwei Saetze, einer was man tut, einer warum es sich lohnt.
      if (s.was === undefined) {
        for (const satz of [s.tust, s.wirkt]) expect(satz.split(/[.!?](?:\s|$)/).filter((x) => x.trim()).length, `${s.id}: ${satz}`).toBe(1);
      }
      expect(s.ziel).toMatch(/^\[data-testid="[^"]+"\]$/);
    }
    expect(findeSchritt("budget.unterschreiben")?.art).toBe("P");
  });
});

/** Chris (voll selbst) ohne Delegation; mit Angabe: dieselbe Person mit abgegebenen Bereichen. */
function gs(delegation?: Record<string, "ki" | "selbst">): GameState {
  return {
    season: { id: "season-1", currentMatchday: 1, year: 1 },
    matchdayState: { matchdayId: "matchday-1" },
    teams: [{ teamId: "t1" }],
    seasonState: {
      matchdayResults: [],
      teamControlSettings: { t1: { teamId: "t1", controlMode: "manual", ownerId: "user_local", ...(delegation ? { delegation: { stufe: "voll_selbst", bereiche: delegation } } : {}) } },
    },
  } as unknown as GameState;
}

const umfeld = (activeView: string, da: string[], g = gs()) => ({ activeView, zielDa: (a: string) => da.includes(a), gameState: g, teamId: "t1" });
const z = (id: string) => `[data-testid="${id}"]`;

describe("Tutorial-Logik", () => {
  it("ein Ziel, das nicht da ist, wird nie gezeigt", () => {
    const u = umfeld("homeV2", []);
    expect(waehleErsteSaisonSchritt(new Set(), new Set(), u)).toBeNull();
    expect(naechsterGeeigneterSchritt(KAPITEL[0]!.schritte, new Set(), u)).toBeNull();
  });

  it("Kapitel folgt der Seite: auf dem Transfermarkt kommt Kapitel Markt, auch wenn Budget noch offen ist", () => {
    const u = umfeld("marketV2", [z("tm-geld"), z("tm-suche")]);
    const w = waehleErsteSaisonSchritt(new Set(), new Set(), u);
    expect(w?.kapitel.id).toBe("markt");
    expect(w?.schritt.id).toBe("markt.geld");
    const danach = waehleErsteSaisonSchritt(new Set(), new Set(["markt.geld"]), u);
    expect(danach?.schritt.id).toBe("markt.filter");
  });

  it("gesehene und fertige Kapitel kommen nicht wieder; das Fragezeichen-Kapitel erst, wenn alle anderen fertig sind", () => {
    const u = umfeld("homeV2", [z("tutorial-hilfe-knopf"), z("foundation-global-next-button")]);
    const ohneHilfe = KAPITEL.filter((k) => !k.zuletzt).map((k) => k.id);
    expect(waehleErsteSaisonSchritt(new Set(ohneHilfe.slice(1)), new Set(), u)?.kapitel.id).toBe("faden");
    expect(waehleErsteSaisonSchritt(new Set(ohneHilfe), new Set(), u)?.schritt.id).toBe("hilfe.knopf");
    expect(waehleErsteSaisonSchritt(new Set(ohneHilfe), new Set(["hilfe.knopf"]), u)).toBeNull();
  });

  it("ein Anker auf jeder Seite (gelber Knopf) zeigt Pflicht-Schritte nur in ihrer Ansicht", () => {
    const abgeben = findeSchritt("taktik.abgeben")!;
    const da = [abgeben.ziel];
    expect(istSchrittGeeignet(abgeben, umfeld("homeV2", da))).toBe(false);
    expect(istSchrittGeeignet(abgeben, umfeld("lineup", da))).toBe(true);
  });

  it("delegierte Bereiche fallen aus der Tour: wer Bereiche an die KI gibt, hat weniger Schritte, ihr Training-Kapitel zeigt nichts", () => {
    const halb = gs({ draft: "selbst", transfers: "selbst", training: "ki", einsatzliste: "ki", gebaeude: "ki", sponsor: "ki", vorstand: "ki" });
    const voll = zaehleErsteSaisonSchritte(gs(), "t1");
    const wenig = zaehleErsteSaisonSchritte(halb, "t1");
    expect(wenig.schritte).toBeLessThan(voll.schritte);
    expect(wenig.kapitel).toBeLessThan(voll.kapitel);
    const u = umfeld("trainingCompact", [z("training-halle"), z("training-kader-tabelle")], halb);
    expect(waehleErsteSaisonSchritt(new Set(), new Set(), u)).toBeNull();
    const selbst = umfeld("trainingCompact", [z("training-halle"), z("training-kader-tabelle")], gs());
    expect(waehleErsteSaisonSchritt(new Set(), new Set(), selbst)?.kapitel.id).toBe("training");
  });

  it("Pflicht laut Spielstand erledigt: Sponsor-Schritt entfaellt, wenn schon ein Vertrag laeuft", () => {
    const g = gs();
    (g.seasonState as unknown as Record<string, unknown>).sponsorContractsByTeamId = { t1: { seasonId: "season-1", status: "active", sponsorId: "s", durationSeasons: 2, startSeasonId: "season-1" } };
    const schritt = findeSchritt("sponsor.wahl")!;
    expect(istSchrittGeeignet(schritt, umfeld("prize", [schritt.ziel], gs()))).toBe(true);
    expect(istSchrittGeeignet(schritt, umfeld("prize", [schritt.ziel], g))).toBe(false);
  });

  it("Kapitel Geld: auf der Finanzen-Seite kommt Geld, im Markt erst Markt, dann der Vereinslosen-Schritt", () => {
    const fin = umfeld("finances", [z("fin-tab-sponsor"), z("fin-tab-guv"), z("fin-reiter-kredite")]);
    const w = waehleErsteSaisonSchritt(new Set(), new Set(), fin);
    expect(w?.kapitel.id).toBe("geld");
    expect(w?.schritt.id).toBe("geld.quellen");
    expect(waehleErsteSaisonSchritt(new Set(), new Set(["geld.quellen", "geld.welt"]), fin)?.schritt.id).toBe("geld.kredite");
    const markt = umfeld("marketV2", [z("tm-geld"), z("tm-reiter-vertraege")]);
    expect(waehleErsteSaisonSchritt(new Set(), new Set(), markt)?.schritt.id).toBe("markt.geld");
    expect(waehleErsteSaisonSchritt(new Set(["markt"]), new Set(), markt)?.schritt.id).toBe("geld.vereinslose");
  });

  it("Seiten-Tour Finanzen steht auf Finanzen und Kredite und zeigt die acht Finanz-Schritte", () => {
    const da = (a: string) => a === z("finanzen-modern");
    expect(findeSeitenTour({ activeView: "finances", zielDa: da })?.id).toBe("finanzen");
    expect(findeSeitenTour({ activeView: "credits", zielDa: da })?.id).toBe("finanzen");
    expect(SEITEN_TOUREN.find((t) => t.id === "finanzen")?.schritte).toHaveLength(8);
  });

  it("Seiten-Tour: Office gewinnt vor der Uebersicht, wenn beide Anker stehen", () => {
    const tour = findeSeitenTour({ activeView: "homeV2", zielDa: (a) => [z("hm-hero"), z("office-modern")].includes(a) });
    expect(tour?.id).toBe("office");
    expect(findeSeitenTour({ activeView: "homeV2", zielDa: (a) => a === z("hm-hero") })?.id).toBe("start");
    expect(findeSeitenTour({ activeView: "marketV2", zielDa: () => false })).toBeNull();
  });
});

import { ansichtKanonisch, istKapitelVerlassen } from "@/lib/tutorial/tutorial-logik";

describe("Ansichts-Alias", () => {
  it("home zaehlt als homeV2 (neue Spiele oeffnen view=home)", () => {
    expect(ansichtKanonisch("home")).toBe("homeV2");
    expect(ansichtKanonisch("lineup")).toBe("lineup");
  });

  it("T3: Team, Spieler, Spielerprofil und Ausruestung haben je eine Seiten-Tour mit 3 bis 4 Schritten, nur in der eigenen Ansicht", () => {
    const erwartet: Array<[string, string, string]> = [
      ["team", "teams", "team-modern"],
      ["spieler", "players", "spieler-modern"],
      ["spielerprofil", "playerProfile", "spielerprofil-seite"],
      ["ausruestung", "ausruestung", "ausruestung-modern"],
    ];
    for (const [id, ansicht, anker] of erwartet) {
      const tour = SEITEN_TOUREN.find((x) => x.id === id)!;
      expect(tour, id).toBeDefined();
      expect(tour.schritte.length, id).toBeGreaterThanOrEqual(3);
      expect(tour.schritte.length, id).toBeLessThanOrEqual(5);
      expect(findeSeitenTour({ activeView: ansicht, zielDa: (a) => a === z(anker) })?.id).toBe(id);
      for (const schritt of schritteDerSeitenTour(tour)) {
        expect(schritt.ansichten, schritt.id).toEqual([ansicht]);
        expect(istSchrittGeeignet(schritt, umfeld("homeV2", [schritt.ziel])), schritt.id).toBe(false);
        expect(istSchrittGeeignet(schritt, umfeld(ansicht, [schritt.ziel])), schritt.id).toBe(true);
      }
    }
  });
});

describe("Liegengelassene Kapitel", () => {
  const geld = KAPITEL.find((k) => k.id === "geld")!;
  const z = (id: string) => `[data-testid="${id}"]`;
  const gezeigt = new Set(["geld.vereinslose"]);

  it("bleibt offen, wenn die fehlenden Schritte zur Zielseite gehoeren, auch bevor deren Ziele stehen", () => {
    expect(istKapitelVerlassen(geld, gezeigt, "marketV2", umfeld("finances", []))).toBe(false);
  });

  it("bleibt offen, wenn man den Markt verlaesst und die Finanzen noch nie gesehen hat", () => {
    expect(istKapitelVerlassen(geld, gezeigt, "marketV2", umfeld("homeV2", [z("fin-tab-sponsor")]))).toBe(false);
  });

  it("gilt als liegengelassen, wenn nur noch Schritte der verlassenen Seite fehlen", () => {
    const alleAusserEinem = new Set(geld.schritte.map((s) => s.id).filter((id) => id !== "geld.kredite"));
    expect(istKapitelVerlassen(geld, alleAusserEinem, "finances", umfeld("homeV2", []))).toBe(true);
  });
});
