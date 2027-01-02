/**
 * SOLO-WERTUNG DER ZEITFAHR-RUNDFAHRT (02.01., Stempel zeitfahrenSoloRang): jede Etappe zaehlt nach ETAPPENZEIT, auch die letzte mit versetztem Start;
 * Gesamtrang nach Summe der Etappenpunkte, Gleichstand nach Gesamtzeit. Faehrt den Arena-Motor im Node-Kontext.
 */
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneSichtSeite } from "../scripts/lib/sicht-waechter-lauf.mjs";

const satz = (modus: "solo" | "team") => [
  { art: "feld", typ: "kopfstein", gebiet: "hoellenschlund", modus },
  { art: "feld", typ: "flach", gebiet: "moorwald", modus },
  { art: "zeitfahren", typ: "flach", gebiet: "frostpass", modus },
];
const SAATEN = [7, 8, 9];

type Zeile = { n: string; seite: number; platz: number; punkte: number; zeit: number; etappen: number[]; etPunkte?: number[]; rfPunkte?: number };

let seite: Awaited<ReturnType<typeof oeffneSichtSeite>>;
let A: any; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(async () => {
  seite = await oeffneSichtSeite(path.resolve(process.cwd(), "public", "mockups"));
  A = seite.arena();
  A.setDisc("time-trial");
  A.kulisseQa("bergzeitfahren-alpen");
  A.bahnKontakt("neu");
  A.streckenAbschnitte(true);
  A.zeitfahrenKarte(true);
  A.zeitfahrenEtappenProfil(true);
  A.zeitfahrenKontaktNaehe(true);
  A.zeitfahrenEtappenLaenge(true);
}, 60000);
afterAll(() => seite?.schliessen());

function fahre(modus: "solo" | "team", neu: boolean, saat: number) {
  A.zeitfahrenRundfahrt(satz(modus));
  A.zeitfahrenSoloRangQa(neu);
  A.zurufWirkungQa(true);
  A.zurufeQa({ an: true, cotrainer: false, liste: [] });
  A.zurufSpielEnde(saat);
  const zf = A.hudErlebnis().zf;
  return { reihe: JSON.parse(JSON.stringify(zf.reihe)) as Zeile[], rf: zf.rundfahrt, seiten: zf.seiten as number[] };
}

/** Punkte je Etappe, wie sie nach der Etappenzeit sein muessen (Platz 1 = N). */
const nachZeit = (reihe: Zeile[], k: number) => new Map([...reihe].sort((a, b) => a.etappen[k]! - b.etappen[k]!).map((x, i) => [x.n, reihe.length - i]));

describe("Zeitfahren Solo-Rang", () => {
  it("neu: jede Etappe nach Etappenzeit, Gesamtrang nach Punktsumme, Gleichstand nach Gesamtzeit", () => {
    for (const saat of SAATEN) {
      const { reihe, rf } = fahre("solo", true, saat);
      expect(rf.gleichNachZeit).toBe(true);
      expect(rf.punkteNachZieleinlauf).toBeUndefined();
      const soll = [0, 1, 2].map((k) => nachZeit(reihe, k));
      for (const z of reihe) {
        expect(z.etPunkte).toEqual(soll.map((m) => m.get(z.n)));
        expect(z.rfPunkte).toBe(z.etPunkte!.reduce((a, b) => a + b, 0));
      }
      const folge = [...reihe].sort((a, b) => b.rfPunkte! - a.rfPunkte! || a.zeit - b.zeit).map((z) => z.n);
      expect([...reihe].sort((a, b) => a.platz - b.platz).map((z) => z.n)).toEqual(folge);
    }
  }, 120000);

  it("alt (laufende Spiele): letzte Etappe nach Zieleinlauf, der Endstand zeigt genau die Punkte, nach denen er sortiert", () => {
    let abweichung = false;
    for (let saat = 1; saat <= 30 && !abweichung; saat++) {
      const { reihe, rf } = fahre("solo", false, saat);
      expect(rf.punkteNachZieleinlauf).toBe(true);
      const sortiert = [...reihe].sort((a, b) => a.platz - b.platz);
      for (const z of sortiert) expect(z.rfPunkte).toBe(z.etPunkte!.reduce((a, b) => a + b, 0));
      for (let i = 1; i < sortiert.length; i++) expect(sortiert[i - 1]!.rfPunkte!).toBeGreaterThanOrEqual(sortiert[i]!.rfPunkte!);
      const soll = nachZeit(reihe, 2);
      abweichung = reihe.some((z) => z.etPunkte![2] !== soll.get(z.n));
    }
    expect(abweichung).toBe(true);
  }, 600000);

  it("Team-Wertung bleibt gleich: Gesamtzeit entscheidet, mit und ohne Stempel", () => {
    const alt = fahre("team", false, 7);
    const neu = fahre("team", true, 7);
    expect(neu.reihe).toEqual(alt.reihe);
    expect(neu.seiten).toEqual(alt.seiten);
    const nachGesamt = [...neu.reihe].sort((a, b) => a.zeit - b.zeit).map((z) => z.n);
    expect([...neu.reihe].sort((a, b) => a.platz - b.platz).map((z) => z.n)).toEqual(nachGesamt);
  }, 120000);
});
