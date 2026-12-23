// Altregel-Test: Notreserve (Stempel notReserve) ist hier bewusst aus; die neue Regel prüft tests/not-reserve-wirkung.test.ts.
process.env.OLY_NOT_RESERVE = "alt";
/**
 * Transfermarkt: Geld & Freigabe (Chris, 28.11., Auftrag 0g).
 * Wächter für: Kaufvorschau nach Töpfen (Ablöse aus dem Transfertopf, Gehalt aus dem Gehaltstopf), „Budget angleichen“ (Plan stimmt
 * mit dem Server-Weg überein), Filter „bezahlbar“ (Topf-Logik statt Kasse), Klartext statt rohem Schlüssel, Gender-Filter und
 * Nachkommastellen im Wertfilter. Gebaut auf einem kleinen Spielstand ohne Datenbank; die Prüfung läuft über dieselben Funktionen wie im Spiel.
 */
import { afterEach, describe, expect, it } from "vitest";

import type { GameState } from "@/lib/data/olyDataTypes";
import { setzeUmschichtung } from "@/lib/finance/vorstand-budget-aktionen";
import { berechneVorstandBudgetStand, pruefeKaufGegenVorstandFreigabe } from "@/lib/finance/vorstand-budgetfreigabe";
import { baueGeldFreigabe } from "@/lib/market/transfermarkt-geld-freigabe";
import { marktGrundText, siehtAusWieSchluessel } from "@/lib/market/transfermarkt-gruende";
import {
  erfuelltFilter,
  geschlechtSchluessel,
  LEERE_FILTER,
  zaehleAktiveFilter,
  type WeitereFilter,
} from "@/lib/market/transfermarkt-weitere-filter";
import { baueSpielerSicht } from "@/lib/market/transfermarkt-sicht";
import type { TransfermarktFreeAgentItem } from "@/lib/market/transfermarkt-read-service";
import { parseZahlEingabe } from "@/app/foundation/transfermarkt-modern/WeitereFilterPanel";

afterEach(() => {
  delete process.env.OLY_VORSTAND_BUDGET;
});

function spielstand(o: { cash?: number; vertrauen?: number; saison?: string; gehaelter?: number[] } = {}): GameState {
  const gehaelter = o.gehaelter ?? [8, 8, 8, 8, 8, 8, 8, 8, 8];
  const rosters = gehaelter.map((g, i) => ({ id: `r${i}`, teamId: "A", playerId: `pA${i}`, salary: g }));
  const players = gehaelter.map((_, i) => ({ id: `pA${i}`, marketValue: 10 / gehaelter.length }));
  return {
    season: { id: o.saison ?? "season-2", currentMatchday: 1, matchdayIds: [], totalMatchdays: 20 },
    gamePhase: "season_active",
    matchdayState: { status: "open" },
    teams: [{ teamId: "A", name: "A", cash: o.cash ?? 100 }],
    teamIdentities: [{ teamId: "A", finances: 5, ambition: 5, playerOpt: 11 }],
    rosters,
    players,
    transferHistory: [],
    seasonState: {
      boardConfidence: { A: { teamId: "A", value: o.vertrauen ?? 8, pressure: 5, warnings: [] } },
      facilityEvents: [],
      teamStrategyProfiles: { A: { bias: { riskTolerance: 5 } } },
    },
  } as unknown as GameState;
}

describe("Geld & Freigabe: Zahlen und Kaufvorschau nach Töpfen", () => {
  it("die Tafel zeigt genau die Töpfe des Vorstands-Budgetstands", () => {
    const gs = spielstand();
    const geld = baueGeldFreigabe(gs, "A");
    const stand = berechneVorstandBudgetStand(gs, "A");
    expect(geld.daten.gedeckelt).toBe(true);
    expect(geld.daten.transfer.frei).toBe(stand.investition.frei);
    expect(geld.daten.gehalt.frei).toBe(stand.gehalt.frei);
    expect(geld.daten.transferQuote).toBe(stand.investition.quote);
    expect(geld.daten.umschichtung.bis).toBe(stand.umschichten.moeglichBis);
  });

  it("Prüfung = Kaufweg: dieselbe Antwort wie `pruefeKaufGegenVorstandFreigabe` für Ablöse und Gehalt, quer über Werte", () => {
    const gs = spielstand({ vertrauen: 3 });
    const geld = baueGeldFreigabe(gs, "A");
    const t = geld.daten.transfer.frei;
    const g = geld.daten.gehalt.frei;
    for (const [fee, salary] of [[1, 1], [t - 0.5, 0.5], [t + 0.5, 0.5], [1, g + 0.5], [t + 2, g + 2], [t, g]] as const) {
      const server = pruefeKaufGegenVorstandFreigabe(gs, "A", { fee, salary, rosterBefore: 9, playerMin: 8 });
      const p = geld.pruefe({ fee, salary });
      // Die Kasse ist hier großzügig (100 C): die Topf-Grenze entscheidet allein.
      expect(p.passt, `fee ${fee} salary ${salary}`).toBe(server.ok);
      expect(p.grundSchluessel).toBe(server.reason);
    }
  });

  it("Chris' Fall: Kasse reicht, aber der Gehaltstopf nicht — Vorschau nennt den Topf, nie den rohen Schlüssel", () => {
    const gs = spielstand({ cash: 120, vertrauen: 3 });
    const geld = baueGeldFreigabe(gs, "A");
    const p = geld.pruefe({ fee: 5, salary: geld.daten.gehalt.frei + 1.5 });
    expect(p.passt).toBe(false);
    expect(p.art).toBe("gehalt");
    // Der Kader liegt hier schon 1,6 über dem Budget (72 gebunden, 70,4 frei gegeben): freizumachen sind 1,5 + 1,6.
    expect(p.fehltGehalt).toBeCloseTo(3.1, 1);
    expect(p.text).toContain("Gehaltstopf");
    expect(p.text).not.toMatch(/vorstand_/);
  });

  it("passende Vorschau sagt, aus welchem Topf was bezahlt wird", () => {
    const geld = baueGeldFreigabe(spielstand(), "A");
    const p = geld.pruefe({ fee: 4, salary: 1 });
    expect(p.passt).toBe(true);
    expect(p.text).toContain("Transfertopf");
    expect(p.text).toContain("Gehaltstopf");
  });

  it("Kasse zu klein: eigener Grund mit Lösung (erst verkaufen), Verschieben hilft nicht", () => {
    const gs = spielstand({ cash: 3 });
    const geld = baueGeldFreigabe(gs, "A");
    const p = geld.pruefe({ fee: 10, salary: 1 });
    expect(p.art).toBe("kasse");
    expect(p.text).toContain("verkaufen");
    const plan = geld.plane({ fee: 10, salary: 1 });
    expect(plan?.moeglich).toBe(false);
    expect(plan?.text).toContain("verkaufen");
  });

  it("Saison 1: alles frei, nichts anzugleichen", () => {
    const geld = baueGeldFreigabe(spielstand({ saison: "season-1", vertrauen: 1 }), "A");
    expect(geld.daten.gedeckelt).toBe(false);
    expect(geld.pruefe({ fee: 50, salary: 50 }).passt).toBe(true);
    expect(geld.plane({ fee: 50, salary: 50 })).toBeNull();
    expect(geld.ausgleich()).toBeNull();
  });
});

describe("Budget angleichen: der Plan hält, was er verspricht (derselbe Weg wie POST /api/finance/vorstand)", () => {
  it("Gehalt reicht nicht: Plan schiebt Transfer -> Gehalt, danach passt der Kauf", () => {
    const gs = spielstand({ cash: 120, vertrauen: 8 });
    const geld = baueGeldFreigabe(gs, "A");
    const eingabe = { fee: 5, salary: geld.daten.gehalt.frei + 1.5 };
    const plan = geld.plane(eingabe);
    expect(plan?.moeglich).toBe(true);
    expect(plan?.art).toBe("zum_gehalt");
    expect(plan!.betrag).toBeGreaterThanOrEqual(1.5);
    const nachher = setzeUmschichtung(gs, "A", plan!.betrag);
    expect(nachher.ok).toBe(true);
    expect(pruefeKaufGegenVorstandFreigabe(nachher.gameState, "A", { ...eingabe, rosterBefore: 9, playerMin: 8 }).ok).toBe(true);
  });

  it("Ablöse reicht nicht: Plan schiebt Gehalt -> Transfer (nur im Transferfenster), danach passt der Kauf", () => {
    const gs = spielstand({ cash: 200, vertrauen: 3, gehaelter: [3, 3, 3, 3, 3, 3, 3, 3, 3] });
    const geld = baueGeldFreigabe(gs, "A");
    const eingabe = { fee: geld.daten.transfer.frei + 1, salary: 0.5 };
    const p = geld.pruefe(eingabe);
    expect(p.passt).toBe(false);
    expect(p.art).toBe("transfer");
    const plan = geld.plane(eingabe);
    expect(plan?.moeglich).toBe(true);
    expect(plan?.art).toBe("zum_transfer");
    expect(plan!.betrag).toBeLessThanOrEqual(-1);
    const nachher = setzeUmschichtung(gs, "A", plan!.betrag);
    expect(nachher.ok).toBe(true);
    expect(pruefeKaufGegenVorstandFreigabe(nachher.gameState, "A", { ...eingabe, rosterBefore: 9, playerMin: 8 }).ok).toBe(true);
  });

  it("liegt der Gehaltstopf schon über seinem Budget, legt der Plan den Rest nach (frei 0 verdeckt die Überziehung)", () => {
    const gs = spielstand({ cash: 120, vertrauen: 3 });
    const geld = baueGeldFreigabe(gs, "A");
    expect(geld.daten.gehalt.frei).toBe(0);
    const eingabe = { fee: 5, salary: 1.5 };
    const plan = geld.plane(eingabe);
    expect(plan?.moeglich).toBe(true);
    // 72 C Gehälter gegen 70,4 C Gehaltsbudget: allein die 1,5 C des neuen Vertrags zu schieben reichte nicht
    expect(plan!.betrag).toBeGreaterThan(1.5);
    const nachher = setzeUmschichtung(gs, "A", plan!.betrag);
    expect(pruefeKaufGegenVorstandFreigabe(nachher.gameState, "A", { ...eingabe, rosterBefore: 9, playerMin: 8 }).ok).toBe(true);
  });

  it("beide Töpfe zu klein: kein Plan, Klartext mit Lösung", () => {
    const gs = spielstand({ cash: 200, vertrauen: 8 });
    const geld = baueGeldFreigabe(gs, "A");
    const plan = geld.plane({ fee: geld.daten.transfer.frei + 5, salary: geld.daten.gehalt.frei + 5 });
    expect(plan?.moeglich).toBe(false);
    expect(plan?.text).toMatch(/verkaufen|günstiger/);
  });

  it("ohne Ziel nimmt „Angleichen“ die Verschiebung zurück", () => {
    const gs = spielstand({ cash: 120, vertrauen: 8 });
    expect(baueGeldFreigabe(gs, "A").ausgleich()).toBeNull();
    const verschoben = setzeUmschichtung(gs, "A", 2);
    expect(verschoben.ok).toBe(true);
    const geld = baueGeldFreigabe(verschoben.gameState, "A");
    const rueck = geld.ausgleich();
    expect(rueck?.moeglich).toBe(true);
    expect(rueck?.betrag).toBe(0);
    expect(rueck?.art).toBe("zurueck");
  });

  it("Filter „bezahlbar“ (Topf-Logik): zu hohes Gehalt fliegt raus, obwohl die Kasse reicht", () => {
    const gs = spielstand({ cash: 120, vertrauen: 8 });
    const geld = baueGeldFreigabe(gs, "A");
    const zeilen = [
      { id: "billig", fee: 3, salary: 1 },
      { id: "gehaltsfresser", fee: 3, salary: geld.daten.gehalt.frei + 3 },
      { id: "ablösefresser", fee: geld.daten.transfer.frei + 3, salary: 1 },
    ];
    const bezahlbar = zeilen.filter((z) => geld.pruefe({ fee: z.fee, salary: z.salary }).passt).map((z) => z.id);
    expect(bezahlbar).toContain("billig");
    expect(bezahlbar).not.toContain("gehaltsfresser");
    // die alte Kassen-Logik hätte alle drei durchgelassen
    expect(zeilen.filter((z) => z.fee <= 120).length).toBe(3);
  });
});

describe("Klartext statt roher Schlüssel", () => {
  it("die Vorstands-Schlüssel kommen als deutscher Satz mit Lösungsweg", () => {
    for (const code of ["vorstand_transferbudget_nicht_freigegeben", "vorstand_gehaltsbudget_nicht_freigegeben"]) {
      const text = marktGrundText(code)!;
      expect(siehtAusWieSchluessel(text)).toBe(false);
      expect(text).not.toContain("vorstand_");
      expect(text).toContain("Budget angleichen");
    }
  });

  it("auch unbekannte Schlüssel erscheinen nie roh", () => {
    const text = marktGrundText("irgendein_neuer_blocker")!;
    expect(text).not.toContain("irgendein_neuer_blocker");
    expect(marktGrundText("insufficient_cash")).toContain("Kasse");
    expect(marktGrundText("Der Kauf ist nicht möglich.")).toBe("Der Kauf ist nicht möglich.");
    expect(marktGrundText(null)).toBeNull();
  });
});

describe("Gender-Filter und Wertfilter mit Nachkommastelle", () => {
  const item = (gender: string, ratio: number | null): TransfermarktFreeAgentItem =>
    ({ playerId: "p", name: "X", className: "Brawler", race: "Mensch", gender, marketValue: 10, salary: 4, marketValueSalaryRatio: ratio, subclasses: [], traitsPositive: [], traitsNegative: [] }) as unknown as TransfermarktFreeAgentItem;
  const passt = (i: TransfermarktFreeAgentItem, f: Partial<WeitereFilter>) => erfuelltFilter(i, baueSpielerSicht(i, { nebelAus: true }), { ...LEERE_FILTER, ...f });

  it("Geschlecht: m/f/n, mehrere wählbar, leer = alle; x zählt zu neutral", () => {
    expect(geschlechtSchluessel("m")).toBe("m");
    expect(geschlechtSchluessel("f")).toBe("f");
    expect(geschlechtSchluessel("n")).toBe("n");
    expect(geschlechtSchluessel("x")).toBe("n");
    expect(passt(item("f", 2), { geschlecht: ["f"] })).toBe(true);
    expect(passt(item("m", 2), { geschlecht: ["f"] })).toBe(false);
    expect(passt(item("m", 2), { geschlecht: ["f", "m"] })).toBe(true);
    expect(passt(item("n", 2), { geschlecht: [] })).toBe(true);
    // ältere gemerkte Filter ohne das Feld stürzen nicht ab
    const alt = { ...LEERE_FILTER } as Partial<WeitereFilter>;
    delete alt.geschlecht;
    expect(erfuelltFilter(item("m", 2), baueSpielerSicht(item("m", 2), { nebelAus: true }), alt as WeitereFilter)).toBe(true);
    expect(zaehleAktiveFilter({ ...LEERE_FILTER, geschlecht: ["f"] })).toBe(1);
  });

  it("Value-Eingabe mit Komma und halb getipptem Komma", () => {
    expect(parseZahlEingabe("1,5")).toBe(1.5);
    expect(parseZahlEingabe("1.5")).toBe(1.5);
    expect(parseZahlEingabe("2,")).toBe(2);
    expect(parseZahlEingabe("")).toBeNull();
    expect(parseZahlEingabe(",")).toBeNull();
    expect(parseZahlEingabe("abc")).toBeNull();
    expect(passt(item("m", 2.4), { valueMin: 2.5 })).toBe(false);
    expect(passt(item("m", 2.5), { valueMin: 2.5 })).toBe(true);
  });
});

describe("Geld & Freigabe: Kader voll sperrt wie der Kaufweg", () => {
  const voll = (n: number) => spielstand({ gehaelter: Array.from({ length: n }, () => 1) });

  it("unter der Grenze keine Sperre", () => {
    expect(baueGeldFreigabe(voll(9), "A").kaderSperre("neu")).toBeNull();
  });

  it("an der Grenze ein Satz mit Belegung und Weg", () => {
    const text = baueGeldFreigabe(voll(14), "A").kaderSperre("neu");
    expect(text).toContain("Kader voll: 14 von 14 Plätzen belegt");
    expect(text).toContain("Erst einen Spieler verkaufen");
  });
});
