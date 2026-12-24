import { describe, expect, it } from "vitest";
import {
  filtereVerlauf,
  namenListe,
  parseProtokollZeile,
  spielendeUrteil,
  spielerDesSpiels,
  teamHilfeText,
  teamplayerDesSpiels,
  weiterAnsicht,
  zeitDerSzene,
  nochmalBuchenEingabe,
} from "@/lib/foundation/battle-arena/arena-spielende";

// Spielende der Arena (13.12.): reine Hilfsfunktionen. Urteil immer aus Sicht des GESTEUERTEN Teams, nie ein festes Team.
describe("Urteil aus Sicht des gesteuerten Teams", () => {
  const basis = { heimTeamId: "A", gastTeamId: "B", gruppe: null, punkteEigen: 2 };
  it("Gast gewinnt: fuer den Gast ein Sieg, fuer den Heim-Manager eine Niederlage", () => {
    const gast = spielendeUrteil({ ...basis, ownTeamId: "B", zahlen: [3, 5] });
    expect(gast.art).toBe("sieg");
    expect(gast.wort).toBe("Sieg");
    expect(gast.punkteText).toBe("+2 Punkte");
    const heim = spielendeUrteil({ ...basis, ownTeamId: "A", zahlen: [3, 5], punkteEigen: 0 });
    expect(heim.art).toBe("niederlage");
    expect(heim.klasse).toBe("nd");
    expect(heim.punkteText).toBe("0 Punkte");
  });
  it("Gleichstand heisst Unentschieden mit +1 Punkt", () => {
    const u = spielendeUrteil({ ...basis, ownTeamId: "A", zahlen: [4, 4], punkteEigen: 1 });
    expect(u.art).toBe("remis");
    expect(u.punkteText).toBe("+1 Punkt");
  });
  it("Vierergruppe: Platz n von 4, Farbe nach Platz", () => {
    const gruppe = [
      { teamId: "A", platz: 1 },
      { teamId: "B", platz: 2 },
      { teamId: "C", platz: 3 },
      { teamId: "D", platz: 4 },
    ];
    expect(spielendeUrteil({ ...basis, ownTeamId: "B", zahlen: null, gruppe, punkteEigen: 1 })).toMatchObject({ wort: "Platz 2 von 4", klasse: "un", punkteText: "+1 Punkt" });
    expect(spielendeUrteil({ ...basis, ownTeamId: "A", zahlen: null, gruppe }).klasse).toBe("");
    expect(spielendeUrteil({ ...basis, ownTeamId: "D", zahlen: null, gruppe }).klasse).toBe("nd");
  });
  it("ohne gesteuertes Team oder ohne Beteiligung steht nur der Endstand, ohne Punkte keine Punktezeile", () => {
    expect(spielendeUrteil({ ...basis, ownTeamId: null, zahlen: [1, 0] }).art).toBe("endstand");
    expect(spielendeUrteil({ ...basis, ownTeamId: "Z", zahlen: [1, 0] }).art).toBe("endstand");
    expect(spielendeUrteil({ ...basis, ownTeamId: "A", zahlen: [1, 0], punkteEigen: null }).punkteText).toBeNull();
  });
});

describe("Spieler des Spiels", () => {
  it("hoechster Impact, bei Gleichstand der groessere Abstand zur Erwartung", () => {
    const l = [
      { n: "Vision", impact: 36.1, delta: 5.4 },
      { n: "Seraphene", impact: 39.2, delta: 2.7 },
      { n: "Neyrissa", impact: 35.2, delta: 3.8 },
    ];
    expect(spielerDesSpiels(l)?.n).toBe("Seraphene");
    expect(spielerDesSpiels([{ n: "A", impact: 1, delta: 0.2 }, { n: "B", impact: 1, delta: 0.9 }])?.n).toBe("B");
    expect(spielerDesSpiels([])).toBeNull();
  });
});

describe("Hauptknopf Weiter", () => {
  it("solo mit Disziplin 2: Weiter mit dem Namen, sonst Spieltagswertung", () => {
    const a = weiterAnsicht({ label: "Disziplin 2 · Basketball", gesperrt: false });
    expect(a).toMatchObject({ aktion: "weiter", text: "Weiter: Disziplin 2 · Basketball", marken: [], satz: null, gesperrt: false });
    expect(weiterAnsicht({ label: "x", gesperrt: true, mitspieler: [{ id: "1", name: "Chris", bereit: false, selbst: true }] }).aktion).toBe("weiter");
    expect(weiterAnsicht(null)).toMatchObject({ aktion: "wertung", text: "Weiter: Spieltagswertung" });
  });
  it("Mehrspieler: Bereit, danach Haken und Wartesatz; Klick nimmt zurueck", () => {
    const onBereit = () => undefined;
    const mit = (selbstBereit: boolean, ramonaBereit: boolean) => [
      { id: "c", name: "Chris", bereit: selbstBereit, selbst: true },
      { id: "f", name: "Franky", bereit: true, selbst: false },
      { id: "r", name: "Ramona", bereit: ramonaBereit, selbst: false },
    ];
    const noch = weiterAnsicht({ label: "Disziplin 2 · Fechten", gesperrt: false, mitspieler: mit(false, false), onBereit });
    expect(noch).toMatchObject({ aktion: "bereit", text: "Bereit", satz: "Wartet auf Ramona", bereitSelbst: false, gesperrt: false });
    expect(noch.unter).toBe("Danach: Disziplin 2 · Fechten");
    const bereit = weiterAnsicht({ label: "x", gesperrt: false, mitspieler: mit(true, false), onBereit });
    expect(bereit.text).toBe("Bereit ✓ · wartet auf Ramona");
    expect(bereit.bereitSelbst).toBe(true);
    expect(weiterAnsicht({ label: "x", gesperrt: false, mitspieler: mit(true, true), onBereit }).text).toBe("Bereit ✓ · alle bereit");
    // ohne Bereit-Klick gesperrt, damit der Knopf nichts Falsches ausloest
    expect(weiterAnsicht({ label: "x", gesperrt: false, mitspieler: mit(false, false) }).gesperrt).toBe(true);
  });
  it("Namenslisten", () => {
    expect(namenListe(["A"])).toBe("A");
    expect(namenListe(["A", "B"])).toBe("A und B");
    expect(namenListe(["A", "B", "C"])).toBe("A, B und C");
  });
});

describe("Spielverlauf aus dem Protokoll des Motors", () => {
  const z = [
    parseProtokollZeile("0:24", "h", "Goal-Line-Stand! Seraphene haelt die Linie."),
    parseProtokollZeile("0:47", "a big", "Amber taucht durch die Mitte — Touchdown!"),
    parseProtokollZeile("1:11", "h big", "Neyrissa sprintet aussen herum — Touchdown!"),
    parseProtokollZeile("1:36", "a", "Vision laeuft ein"),
  ].filter((e): e is NonNullable<typeof e> => e != null);
  it("parst Zeit, Seite und Hoehepunkt; leere Zeilen fallen weg", () => {
    expect(z[1]).toMatchObject({ sekunden: 47, seite: 1, hoch: true });
    expect(parseProtokollZeile("0:01", "h", "   ")).toBeNull();
    expect(parseProtokollZeile("0:01", "h", "x", true)?.seite).toBeNull();
  });
  it("Filter Hoehepunkte, Alles, Dein Team (Seite des gesteuerten Teams)", () => {
    expect(filtereVerlauf(z, "hoch", 0)).toHaveLength(2);
    expect(filtereVerlauf(z, "alles", 0)).toHaveLength(4);
    expect(filtereVerlauf(z, "ich", 0).map((e) => e.zeit)).toEqual(["1:11"]);
    expect(filtereVerlauf(z, "ich", 1).map((e) => e.zeit)).toEqual(["0:47"]);
    expect(filtereVerlauf(z, "ich", null)).toEqual([]);
  });
  it("Zeit der Szene: Eintrag, dessen Text den Satz enthaelt", () => {
    expect(zeitDerSzene(z, "Amber taucht durch die Mitte — Touchdown!")).toBe("0:47");
    expect(zeitDerSzene(z, "Camille — Neyrissa sprintet aussen herum — Touchdown!")).toBe("1:11");
    expect(zeitDerSzene(z, "etwas ganz anderes")).toBeNull();
  });
});

describe("Weiter-Knopf waehrend der Buchung", () => {
  it("solange Disziplin 1 gebucht wird, wartet er statt „Spieltagswertung“ anzubieten, auch mit Mitspielern", () => {
    const mitspieler = [
      { id: "1", name: "Chris", bereit: true, selbst: true },
      { id: "2", name: "Franky", bereit: true, selbst: false },
    ];
    for (const eingabe of [
      { label: "Disziplin 2 · Mini DM", gesperrt: true, wartet: true },
      { label: "Disziplin 2 · Mini DM", gesperrt: true, wartet: true, mitspieler },
    ]) {
      const a = weiterAnsicht(eingabe);
      expect(a).toMatchObject({ aktion: "weiter", text: "Wird gewertet …", unter: "Danach: Disziplin 2 · Mini DM", gesperrt: true });
    }
  });
});

describe("Teamplayer des Spiels (Teamhilfe)", () => {
  const t = (gegeben: number, opferSek = 0, gezogen = 0, geschoben = 0) => ({ gegeben, bekommen: 0, gezogen, geschoben, opferSek, gespartSek: 0 });
  it("niemand hat geholfen: kein Teamplayer", () => {
    expect(teamplayerDesSpiels([{ n: "A" }, { n: "B", team: null }, { n: "C", team: t(0) }])).toBeNull();
  });
  it("die meisten Hilfen gewinnen, bei Gleichstand die geopferte Zeit", () => {
    expect(teamplayerDesSpiels([{ n: "A", team: t(2, 1) }, { n: "B", team: t(3, 0.5) }, { n: "C", team: t(3, 1.5) }])?.n).toBe("C");
  });
  it("Text nennt nur, was zutrifft", () => {
    expect(teamHilfeText(t(1, 0, 0, 1))).toBe("1 Hilfe · 1× angeschoben");
    expect(teamHilfeText(t(3, 1, 2, 1))).toBe("3 Hilfen · 2× hochgezogen, 1× angeschoben · 1,0 s geopfert");
  });
});

describe("Weiter-Knopf nach gescheiterter Buchung (24.12.)", () => {
  it("heisst beim Host „Nochmal buchen“ und bucht selbst", () => {
    let gebucht = 0;
    const eingabe = nochmalBuchenEingabe({ commitState: "failed", nurZuschauer: false, onNochmal: () => (gebucht += 1) });
    expect(weiterAnsicht(eingabe)).toMatchObject({ aktion: "nochmal", text: "Nochmal buchen", gesperrt: false });
    eingabe!.onWeiter();
    expect(gebucht).toBe(1);
  });

  it("bietet bei unklarer Antwort, laufender oder gelungener Buchung nichts Neues an", () => {
    for (const commitState of ["unknown", "pending", "booked", null, undefined]) {
      expect(nochmalBuchenEingabe({ commitState, nurZuschauer: false, onNochmal: () => {} })).toBeNull();
    }
  });

  it("ist beim Gast gesperrt und bucht nichts", () => {
    let gebucht = 0;
    const eingabe = nochmalBuchenEingabe({ commitState: "failed", nurZuschauer: true, onNochmal: () => (gebucht += 1) });
    expect(weiterAnsicht(eingabe).gesperrt).toBe(true);
    eingabe!.onWeiter();
    expect(gebucht).toBe(0);
  });
});
