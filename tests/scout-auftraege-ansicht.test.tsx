import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import ScoutAuftraegeSeite from "@/app/foundation/scouting-auftraege/ScoutAuftraegeSeite";

import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { aendereScoutAuftrag, fuehreScoutAuftraegeAus, legeScoutAuftragAn, scoutAuftragStand, scoutSuchfeldGroesse } from "@/lib/scouting/scout-auftraege";
import {
  auftragKriterien,
  auftragTitel,
  auftragZuEntwurf,
  baueScoutAuftraegeAnsicht,
  entwurfZahl,
  entwurfZuEingabe,
  leererScoutEntwurf,
  scoutAuftragFundIds,
} from "@/lib/scouting/scout-auftraege-ansicht";

const TEAM = "M-M";
const ANDERES = "K-1";
const DISZ = "disc-a";

function spieler(nr: number, wert: number, extra: Partial<Player> = {}): Player {
  return {
    id: `p-${nr}`,
    name: `Spieler ${nr}`,
    rating: wert,
    marketValue: 10 + nr,
    salaryDemand: 2 + (nr % 5),
    className: nr % 2 === 0 ? "Krieger" : "Magier",
    race: "Mensch",
    alignment: "neutral",
    gender: "n/a",
    subclasses: [],
    traitsPositive: [],
    traitsNegative: [],
    coreStats: { pow: 40 + (nr % 30), spe: 50, men: 50, soc: 50 },
    preferredDisciplineIds: [],
    disciplineRatings: { [DISZ]: wert, "disc-b": 30 },
    disciplineTierCounts: { above20: 0, above40: 0, above60: 0, above80: 0 },
    flavorEn: "",
    flavorDe: "",
    ...extra,
  } as Player;
}

type Optionen = { buero?: number; cash?: number; nebelAus?: boolean; regel?: boolean | "alt"; werte?: number[] };

function spielstand(optionen: Optionen = {}): GameState {
  const werte = optionen.werte ?? Array.from({ length: 40 }, (_, i) => 30 + i);
  return {
    scenarioMeta: { gameMode: "battle", ...(optionen.nebelAus ? { scoutingNebelAus: true } : {}) },
    season: { id: "season-1", name: "S1", year: 1, currentMatchday: 1, matchdayIds: ["md-1", "md-2", "md-3", "md-4", "md-5", "md-6", "md-7", "md-8"] },
    seasonState: {
      seasonId: "season-1",
      schedule: [],
      standings: {},
      teamFacilities: {
        [TEAM]: { facilities: { scouting_office: { level: optionen.buero ?? 0, enabled: true } } },
        [ANDERES]: { facilities: { scouting_office: { level: 0, enabled: true } } },
      },
      ...(optionen.regel === false ? {} : { scoutAuftragRegel: { seasonId: "season-1", wechsel: [{ ab: null, format: optionen.regel === "alt" ? "alt" : "neu" }] } }),
    },
    matchdayState: { matchdayId: "md-1", status: "planning", pendingTeamIds: [], resolvedFixtureIds: [] },
    teams: [
      { teamId: TEAM, name: "Mayhem", shortCode: TEAM, budget: 100, cash: optionen.cash ?? 50, identityId: TEAM, humanControlled: true, rosterLimit: 14 },
      { teamId: ANDERES, name: "Konkurrenz", shortCode: ANDERES, budget: 100, cash: 50, identityId: ANDERES, humanControlled: false, rosterLimit: 14 },
    ],
    teamIdentities: [],
    players: werte.map((wert, i) => spieler(i + 1, wert)),
    // p-1 im eigenen Kader, p-2 bei der Konkurrenz, alle anderen frei.
    rosters: [
      { teamId: TEAM, playerId: "p-1" },
      { teamId: ANDERES, playerId: "p-2" },
    ],
    contracts: [],
    transferListings: [],
    transferHistory: [],
    logs: [],
    disciplines: [],
  } as unknown as GameState;
}


const mitDisziplinen = (gs: GameState): GameState => ({ ...gs, disciplines: [{ id: DISZ, name: "TDM" }, { id: "disc-b", name: "Wettessen" }] as unknown as GameState["disciplines"] });
const tag = (gs: GameState, nr: number) => fuehreScoutAuftraegeAus(gs, { matchdayId: `md-${nr}`, jetzt: "2026-12-13T00:00:00.000Z" });

function mitFunden(optionen: Optionen = {}) {
  const gs = mitDisziplinen(spielstand({ buero: 2, ...optionen }));
  const r = legeScoutAuftragAn(gs, TEAM, { bereich: { art: "disziplin", disziplinId: DISZ, stufe: "stark" }, filter: { marktwertBis: 60, gehaltBis: 9 } });
  if (!r.ok) throw new Error(r.fehler);
  let next = r.gameState;
  for (let i = 1; i <= 4; i += 1) next = tag(next, i);
  return { gs: next, id: r.auftragId };
}

describe("Scouting-Aufträge: Ansicht", () => {
  it("zeigt Plätze, Tempo, Gebühr und Kriterien aus derselben Tabelle wie die Buchung", () => {
    const { gs } = mitFunden();
    const m = baueScoutAuftraegeAnsicht(gs, TEAM);
    expect(m.aktiv).toBe(true);
    expect(m.plaetze).toBe(2);
    expect(m.tempo).toBe(2);
    expect(m.gebuehrJeSpieltag).toBe(0.16);
    expect(m.gebuehrHeute).toBe(0);
    expect(m.karten).toHaveLength(1);
    const karte = m.karten[0]!;
    expect(karte.titel).toBe("TDM stark");
    expect(karte.gratis).toBe(true);
    expect(karte.kriterien.map((k) => k.text)).toEqual(["TDM stark", "bis 60,0 C", "bis 9,0 C", "nur freie Spieler"]);
    expect(karte.gesichtet).toBe(8);
    expect(karte.funde.every((z) => /^ST \d+$/.test(z.seitAnzeige))).toBe(true);
    expect(karte.suchfeld).toBeGreaterThan(8);
  });

  it("verrät nie einen verdeckten Wert: Disziplinen erscheinen nur als Bereich, Achsen, Marktwert und Gehalt exakt", () => {
    const { gs } = mitFunden();
    const karte = baueScoutAuftraegeAnsicht(gs, TEAM).karten[0]!;
    expect(karte.funde.length).toBeGreaterThan(0);
    for (const z of [...karte.funde, ...karte.knapp]) {
      const wahr = gs.players.find((p) => p.id === z.playerId)!.disciplineRatings![DISZ]!;
      const ziel = z.ziele[0]!;
      expect(ziel.label).toBe("TDM");
      expect(ziel.text).not.toContain("~");
      if (!ziel.exakt) {
        const [von, bis] = ziel.text.split("–").map(Number);
        expect(bis! - von!).toBeGreaterThan(0);
        expect(wahr).toBeGreaterThanOrEqual(von!);
        expect(wahr).toBeLessThanOrEqual(bis!);
      }
      expect(z.marktwert).toBe(gs.players.find((p) => p.id === z.playerId)!.marketValue);
      // Achsen (Chris, 18.12.): nur als Bereich, bis der Scout den Spieler voll kennt; der wahre Wert liegt drin, die Mitte verrät ihn nicht
      const wahrPow = gs.players.find((p) => p.id === z.playerId)!.coreStats!.pow;
      expect(z.achsen.pow.von).toBeLessThanOrEqual(wahrPow);
      expect(z.achsen.pow.bis).toBeGreaterThanOrEqual(wahrPow);
      expect(z.achsen.pow.exakt).toBe(z.achsen.pow.von === z.achsen.pow.bis);
      if (!z.achsen.pow.exakt) expect(z.achsen.pow.text).toBe(`${z.achsen.pow.von}–${z.achsen.pow.bis}`);
    }
  });

  it("Stärke heute und Potenzial widersprechen sich nie: das Potenzial beginnt nicht unter der Stärke heute", () => {
    const { gs } = mitFunden();
    // wahres Potenzial absichtlich unter der Stärke heute (der Fehler, den Chris gesehen hat)
    gs.playerPotential = gs.players.map((p) => ({ playerId: p.id, hiddenPotentialScore: 20 })) as unknown as GameState["playerPotential"];
    const karte = baueScoutAuftraegeAnsicht(gs, TEAM).karten[0]!;
    for (const z of [...karte.funde, ...karte.knapp]) {
      const pot = z.potenzial!;
      expect(pot.von).toBeGreaterThanOrEqual(pot.heuteBis);
      expect(pot.bis).toBeGreaterThanOrEqual(pot.von);
    }
  });

  it("zeigt bei Nebel aus die genauen Werte", () => {
    const { gs } = mitFunden({ nebelAus: true });
    const karte = baueScoutAuftraegeAnsicht(gs, TEAM).karten[0]!;
    expect(karte.funde.every((z) => z.ziele[0]!.exakt)).toBe(true);
  });

  it("zählt neue Funde des letzten Spieltags und führt die Fund-Ids für die Marke im Markt", () => {
    const { gs } = mitFunden();
    const m = baueScoutAuftraegeAnsicht(gs, TEAM);
    expect(m.neueFundeGesamt).toBe(m.karten[0]!.funde.filter((z) => z.neu).length);
    expect(scoutAuftragFundIds(gs, TEAM).sort()).toEqual(m.karten[0]!.funde.map((z) => z.playerId).sort());
    // Mehrspieler: das andere Team sieht nichts davon, und ohne Stempel gibt es keine Marke.
    expect(scoutAuftragFundIds(gs, ANDERES)).toEqual([]);
    expect(scoutAuftragFundIds(gs, null)).toEqual([]);
    expect(scoutAuftragFundIds({ ...gs, seasonState: { ...gs.seasonState, scoutAuftragRegel: undefined } }, TEAM)).toEqual([]);
    expect(baueScoutAuftraegeAnsicht(gs, ANDERES).karten).toEqual([]);
  });

  it("markiert den ersten laufenden Auftrag als gratis, die übrigen kosten die Gebühr", () => {
    const { gs } = mitFunden();
    const zwei = legeScoutAuftragAn(gs, TEAM, { bereich: { art: "achse", achse: "pow", ab: 50 } });
    if (!zwei.ok) throw new Error(zwei.fehler);
    const m = baueScoutAuftraegeAnsicht(zwei.gameState, TEAM);
    expect(m.karten.map((k) => k.gratis)).toEqual([true, false]);
    expect(m.gebuehrHeute).toBe(0.16);
    expect(m.naechsteStufe?.stufe).toBe(3);
  });
});

describe("Scouting-Aufträge: Vergleich mit dem eigenen Kader", () => {
  it("rechnet Rang und Top-6-Veränderung auf der Leitachse aus öffentlichen Werten", () => {
    const { gs } = mitFunden();
    const auftrag = legeScoutAuftragAn(gs, TEAM, { bereich: { art: "achse", achse: "pow", ab: 40 } });
    if (!auftrag.ok) throw new Error(auftrag.fehler);
    let lauf = auftrag.gameState;
    for (let i = 5; i <= 8; i += 1) lauf = tag(lauf, i);
    const m = baueScoutAuftraegeAnsicht(lauf, TEAM);
    const karte = m.karten[1]!;
    expect(karte.funde.length).toBeGreaterThan(0);
    // Auftrag ohne Achse (TDM) hat keinen Vergleich, der mit Achse schon.
    expect(m.karten[0]!.funde.every((z) => z.vergleich === null)).toBe(true);
    for (const z of [...karte.funde, ...karte.knapp]) {
      expect(z.vergleich?.achse).toBe("pow");
      expect(z.vergleich!.top6Plus).toBeGreaterThanOrEqual(0);
      expect(z.vergleich!.rang).toBeGreaterThanOrEqual(1);
    }
    expect(m.kaderSchnitt.pow).toBeGreaterThan(0);
  });
});

describe("Scouting-Aufträge: Ändern", () => {
  it("setzt Sichtungen und Funde zurück, behält Platz, Nummer und „Passt nicht“ und gehört danach dem Menschen", () => {
    const { gs, id } = mitFunden();
    const vorher = scoutAuftragStand(gs, TEAM).auftraege[0]!;
    expect(vorher.funde.length).toBeGreaterThan(0);
    const r = aendereScoutAuftrag({ ...gs, seasonState: { ...gs.seasonState, scoutAuftraegeByTeamId: { [TEAM]: { ...scoutAuftragStand(gs, TEAM), auftraege: [{ ...vorher, quelle: "chefscout", abgelehnt: ["p-9"] }] } } } }, TEAM, id, { bereich: { art: "achse", achse: "pow", ab: 55 } });
    if (!r.ok) throw new Error(r.fehler);
    const nachher = scoutAuftragStand(r.gameState, TEAM).auftraege;
    expect(nachher).toHaveLength(1);
    expect(nachher[0]).toMatchObject({ id, quelle: "mensch", gesichtet: [], funde: [], knappDaneben: [], abgelehnt: ["p-9"] });
    expect(nachher[0]!.bereich).toEqual({ art: "achse", achse: "pow", ab: 55 });
    // Das Wissen der alten Funde (Quelle Auftrag) bleibt (14.12.), es verblasst nur langsam.
    const records = r.gameState.seasonState.scoutIntelByTeamId?.[TEAM] ?? [];
    expect(records.filter((x) => x.source === "auftrag").length).toBeGreaterThan(0);
  });

  it("lehnt Unsinn ab", () => {
    const { gs, id } = mitFunden();
    expect(aendereScoutAuftrag(gs, TEAM, "gibt-es-nicht", { bereich: { art: "offen" } })).toEqual({ ok: false, fehler: "unbekannter_auftrag" });
    expect(aendereScoutAuftrag(gs, TEAM, id, { bereich: { art: "achse", achse: "pow", ab: 500 } })).toEqual({ ok: false, fehler: "ungueltiger_bereich" });
    expect(aendereScoutAuftrag(gs, TEAM, id, { bereich: { art: "offen" }, filter: { marktwertVon: 9, marktwertBis: 3 } })).toEqual({ ok: false, fehler: "ungueltiger_filter" });
    expect(aendereScoutAuftrag({ ...gs, seasonState: { ...gs.seasonState, scoutAuftragRegel: undefined } }, TEAM, id, { bereich: { art: "offen" } })).toEqual({ ok: false, fehler: "regel_aus" });
  });
});

describe("Scouting-Aufträge: Formular-Entwurf", () => {
  it("rechnet Textfelder mit Komma, Leerfelder als „kein Filter“", () => {
    expect(entwurfZahl("10,5")).toBe(10.5);
    expect(entwurfZahl(" 7 ")).toBe(7);
    expect(entwurfZahl("")).toBeNull();
    expect(entwurfZahl("abc")).toBeNull();
    expect(entwurfZahl("-3")).toBeNull();
  });

  it("macht aus dem Entwurf eine gültige Eingabe und zurück", () => {
    const gs = mitDisziplinen(spielstand());
    const entwurf = { ...leererScoutEntwurf(gs), disziplinen: [DISZ], stufe: "spitze" as const, marktwertBis: "30,5", auchAndereTeams: true, staerken: [{ art: "attribut" as const, attribut: "speed" as const, stufe: "stark" as const }] };
    const eingabe = entwurfZuEingabe(entwurf);
    expect(eingabe).toEqual({ bereich: { art: "disziplin", disziplinId: DISZ, stufe: "spitze" }, staerken: eingabe.staerken, filter: { marktwertBis: 30.5, auchAndereTeams: true } });
    const r = legeScoutAuftragAn(gs, TEAM, eingabe);
    expect(r.ok).toBe(true);
    if (r.ok) {
      const auftrag = scoutAuftragStand(r.gameState, TEAM).auftraege[0]!;
      expect(entwurfZuEingabe(auftragZuEntwurf(gs, auftrag))).toEqual(eingabe);
    }
  });
});

describe("Scouting-Aufträge: kombinierbarer Suchbereich (19.12.)", () => {
  const frei = (gs: GameState) => gs.players.filter((p) => !["p-1", "p-2"].includes(p.id));

  it("„Alle“ ist der Standard: nichts gewählt heißt offener Bereich ohne Auswahl, das Suchfeld ist jeder freie Spieler", () => {
    const gs = mitDisziplinen(spielstand());
    const eingabe = entwurfZuEingabe(leererScoutEntwurf(gs));
    expect(eingabe.bereich).toEqual({ art: "offen" });
    expect(eingabe.filter.suche).toBeUndefined();
    expect(scoutSuchfeldGroesse(gs, TEAM, eingabe)).toBe(frei(gs).length);
  });

  it("Achse UND Klasse zugleich: das Suchfeld zählt nur, wer beides erfüllt", () => {
    const gs = mitDisziplinen(spielstand());
    const entwurf = { ...leererScoutEntwurf(gs), achsen: [{ achse: "pow" as const, ab: 60 }], klassen: ["Krieger"] };
    const eingabe = entwurfZuEingabe(entwurf);
    expect(eingabe.bereich).toEqual({ art: "offen" });
    expect(eingabe.filter.suche).toEqual({ achsen: [{ achse: "pow", ab: 60 }], klassen: ["Krieger"] });
    const erwartet = frei(gs).filter((p) => p.className === "Krieger" && (p.coreStats?.pow ?? 0) >= 60).length;
    expect(erwartet).toBeGreaterThan(0);
    expect(scoutSuchfeldGroesse(gs, TEAM, eingabe)).toBe(erwartet);
    expect(erwartet).toBeLessThan(frei(gs).filter((p) => p.className === "Krieger").length);
  });

  it("innerhalb einer Zeile gilt ODER: zwei Klassen zählen beide", () => {
    const gs = mitDisziplinen(spielstand());
    const eingabe = entwurfZuEingabe({ ...leererScoutEntwurf(gs), klassen: ["Krieger", "Magier"] });
    expect(scoutSuchfeldGroesse(gs, TEAM, eingabe)).toBe(frei(gs).length);
    expect(scoutSuchfeldGroesse(gs, TEAM, entwurfZuEingabe({ ...leererScoutEntwurf(gs), klassen: ["Krieger"], rassen: ["Elf"] }))).toBe(0);
  });

  it("ein einziges Kriterium bleibt der klassische Suchbereich (Titel, Gerüchte und alte Aufträge ändern sich nicht)", () => {
    const gs = mitDisziplinen(spielstand());
    expect(entwurfZuEingabe({ ...leererScoutEntwurf(gs), klassen: ["Krieger"] }).bereich).toEqual({ art: "klasse", className: "Krieger" });
    expect(entwurfZuEingabe({ ...leererScoutEntwurf(gs), achsen: [{ achse: "spe", ab: 55 }] }).bereich).toEqual({ art: "achse", achse: "spe", ab: 55 });
  });

  it("mehrere Disziplinen sind „eine davon“: der Scout findet, wer in einer der gewählten stark ist", () => {
    const gs = legeUndLaufe(mitDisziplinen(spielstand({ buero: 3, nebelAus: true })), { ...leererScoutEntwurf(spielstand()), disziplinen: [DISZ, "disc-b"], stufe: "stark" }, 8);
    const auftrag = scoutAuftragStand(gs, TEAM).auftraege[0]!;
    expect(auftrag.funde.length).toBeGreaterThan(0);
    for (const fund of auftrag.funde) expect(gs.players.find((p) => p.id === fund.playerId)?.disciplineRatings?.[DISZ] ?? 0).toBeGreaterThanOrEqual(65);
  });

  it("der Auftrag zeigt alle Kriterien im Titel und speichert verlustfrei (Entwurf, Auftrag, Entwurf)", () => {
    const gs = mitDisziplinen(spielstand());
    const entwurf = { ...leererScoutEntwurf(gs), achsen: [{ achse: "pow" as const, ab: 60 }], klassen: ["Krieger", "Magier"], disziplinen: [DISZ], stufe: "spitze" as const };
    const eingabe = entwurfZuEingabe(entwurf);
    const r = legeScoutAuftragAn(gs, TEAM, eingabe);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const auftrag = scoutAuftragStand(r.gameState, TEAM).auftraege[0]!;
    expect(auftragTitel(r.gameState, auftrag)).toBe("POW ab 60 · Krieger, Magier · TDM Spitze");
    expect(auftragKriterien(r.gameState, auftrag).filter((k) => k.art === "bereich").map((k) => k.text)).toEqual(["POW ab 60", "Krieger, Magier", "TDM Spitze"]);
    expect(entwurfZuEingabe(auftragZuEntwurf(gs, auftrag))).toEqual(eingabe);
  });

  it("ungültige Auswahl wird abgewiesen", () => {
    const gs = mitDisziplinen(spielstand());
    expect(legeScoutAuftragAn(gs, TEAM, { bereich: { art: "offen" }, filter: { suche: { klassen: [""] } } })).toEqual({ ok: false, fehler: "ungueltiger_filter" });
    expect(legeScoutAuftragAn(gs, TEAM, { bereich: { art: "offen" }, filter: { suche: { achsen: [{ achse: "pow", ab: 200 }] } } })).toEqual({ ok: false, fehler: "ungueltiger_filter" });
  });
});

function legeUndLaufe(gs: GameState, entwurf: ReturnType<typeof leererScoutEntwurf>, tage: number): GameState {
  const r = legeScoutAuftragAn(gs, TEAM, entwurfZuEingabe(entwurf));
  if (!r.ok) throw new Error(r.fehler);
  let next = r.gameState;
  for (let i = 1; i <= tage; i += 1) next = tag(next, i);
  return next;
}

describe("Scouting-Aufträge: Seite", () => {
  const rendere = (gs: GameState, team: string | null = TEAM, kannSchreiben = true) =>
    renderToStaticMarkup(<ScoutAuftraegeSeite gameState={gs} teamId={team} teamName="Mayhem" kannSchreiben={kannSchreiben} onAendern={() => undefined} onOpenMarket={() => undefined} />);

  it("zeigt Karten, Fundliste mit Bereichen statt „~Zahl“, Kurzbericht und die Kosten", () => {
    const { gs } = mitFunden();
    const html = rendere(gs);
    expect(html).toContain('data-testid="sau-auftrag"');
    expect(html).toContain('data-testid="sau-fund"');
    expect(html).toContain("TDM stark");
    expect(html).toContain("gratis");
    expect(html).toContain('data-testid="sau-passt-nicht"');
    expect(html).not.toContain("~");
  });

  it("sperrt die Knöpfe ohne Schreibrecht und zeigt ohne Stempel einen Hinweis", () => {
    const { gs } = mitFunden();
    expect(rendere(gs, TEAM, false)).toMatch(/data-testid="sau-beenden"[^>]*disabled|disabled=""[^>]*data-testid="sau-beenden"/);
    const ohne = { ...gs, seasonState: { ...gs.seasonState, scoutAuftragRegel: undefined } } as GameState;
    expect(rendere(ohne)).toContain("gelten hier noch nicht");
    expect(rendere(gs, null)).toContain("Kein Team gewählt");
  });

  it("zeigt für ein anderes Team nur dessen (leere) Aufträge", () => {
    const { gs } = mitFunden();
    const html = rendere(gs, ANDERES);
    expect(html).not.toContain('data-testid="sau-fund"');
    expect(html).toContain("Noch keine Aufträge");
  });
});

describe("Scouting-Aufträge: Fehler im Spieltagslauf sichtbar (19.12.)", () => {
  it("zeigt den vermerkten Fehler auf der Seite und sonst nichts", () => {
    const gs = mitDisziplinen(spielstand());
    const rendere = (g: GameState) => renderToStaticMarkup(<ScoutAuftraegeSeite gameState={g} teamId={TEAM} teamName="Mayhem" kannSchreiben onAendern={() => undefined} onOpenMarket={() => undefined} />);
    expect(rendere(gs)).not.toContain("sau-lauf-fehler");
    const mitFehler = { ...gs, seasonState: { ...gs.seasonState, scoutLetzterFehler: { matchdayId: "md-2", meldung: "kaputt", zeit: "2026-12-19T00:00:00.000Z" } } } as GameState;
    const html = rendere(mitFehler);
    expect(html).toContain("sau-lauf-fehler");
    expect(html).toContain("kaputt");
  });
});
