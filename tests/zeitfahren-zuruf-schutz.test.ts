/**
 * ECHTER SCHUTZ FUER DEN KAPITAEN (02.01., Stempel zurufSchutz, docs/regeln/eingriffe-zurufe.md): "Schützt den Kapitän!" wirkt wirklich und nachpruefbar.
 * Faehrt den Arena-Motor im Node-Kontext. Saat 7, Team 0, Ruf kurz nach dem Start der ersten Feld-Etappe.
 */
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { oeffneSichtSeite } from "../scripts/lib/sicht-waechter-lauf.mjs";

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");
const SATZ = [
  { art: "feld", typ: "flach", gebiet: "frostpass", modus: "team" },
  { art: "zeitfahren", typ: "flach", gebiet: "wuestenpfad", modus: "team" },
  { art: "feld", typ: "kopfstein", gebiet: "moorwald", modus: "team" },
];
const SAAT = 7;

type Fahrer = { zeit: number | null; spar: number; puste: number; schatten: number; nahMin?: number; nahMax?: number; seitMax?: number };
type Lauf = { fahrer: Record<string, Fahrer>; team: number[] };

let seite: Awaited<ReturnType<typeof oeffneSichtSeite>>;
let A: any; // eslint-disable-line @typescript-eslint/no-explicit-any
let kap = "";

beforeAll(async () => {
  seite = await oeffneSichtSeite(MOCKUPS);
  A = seite.arena();
  A.setDisc("time-trial");
  A.kulisseQa("bergzeitfahren-alpen");
  A.bahnKontakt("neu");
  A.streckenAbschnitte(true);
  A.zeitfahrenKarte(true);
  A.zeitfahrenEtappenProfil(true);
  A.zeitfahrenKontaktNaehe(true);
  A.zeitfahrenEtappenLaenge(true);
  A.zeitfahrenRundfahrt(SATZ);
  A.zurufWirkungQa(true);
  A.zurufSchutzQa(true);
  A.zurufeQa({ an: true, cotrainer: false, liste: [] });
  A.zurufSpielEnde(SAAT);
  kap = A.zurufStand().seiten[0].figuren[0].n;
}, 60000);
afterAll(() => seite?.schliessen());

const ruf = () => ({ seite: 0, e: 0, t: 3.1, art: "zuruf", befehl: "schutz", n: kap });
function lauf(liste: unknown[]): Lauf {
  A.zurufeQa({ cotrainer: false, liste });
  return JSON.parse(JSON.stringify(A.zurufLauf(SAAT))) as Lauf;
}

describe("Zuruf Schutz", () => {
  it("der Helfer fährt wirklich direkt vor dem Kapitän, solange gespart wird, und der Kapitän verbraucht weniger", () => {
    const ohne = lauf([]).fahrer[`0|${kap}`];
    const mit = lauf([ruf()]).fahrer[`0|${kap}`];
    expect(mit.nahMin!).toBeGreaterThanOrEqual(0.3);
    expect(mit.nahMax!).toBeLessThanOrEqual(1.5);
    expect(mit.seitMax!).toBeLessThanOrEqual(0.5);
    // mindestens 10 % eines Tanks mehr im Windschatten gespart als ohne den Ruf
    expect(mit.spar - ohne.spar).toBeGreaterThan(0.1);
    expect(mit.schatten).toBeGreaterThan(ohne.schatten + 5);
  }, 30000);

  it("die Bilanz rechnet höchstens einen Lauf je Aufruf, ändert den Stand nicht und der Mit-Lauf gleicht einem späteren Lauf", () => {
    A.zurufeQa({ cotrainer: false, liste: [ruf()] });
    A.zurufSpielEnde(SAAT);
    const vorher = JSON.stringify(A.zurufStand());
    let stand = A.zurufBilanz(0);
    let aufrufe = 1;
    while (stand && stand.stand === "rechnet" && aufrufe < 10) {
      expect(stand.fertig).toBe(aufrufe);
      stand = A.zurufBilanz(0);
      aufrufe += 1;
    }
    expect(stand.stand).toBe("da");
    expect(aufrufe).toBe(2);
    expect(JSON.stringify(A.zurufStand())).toBe(vorher);
    const r = stand.rufe[0];
    expect(r.wirkt).toBe(true);
    expect(r.betroffen.n).toBe(kap);
    expect(r.betroffen.pusteProzent).toBeGreaterThan(10);
    expect(r.hoerer.length).toBeGreaterThan(0);
    const spaeter = lauf([ruf()]);
    expect(stand.team.zeitS).toBeCloseTo(spaeter.team[0], 1);
  }, 60000);

  it("taube Fahrer tun nichts und haben einen Grund", () => {
    A.zurufeQa({ cotrainer: false, liste: [ruf()] });
    A.zurufSpielEnde(SAAT);
    const eintrag = A.zurufStand().log[0];
    const taub = eintrag.hoerer.filter((h: { hoert: boolean }) => !h.hoert);
    expect(taub.length).toBeGreaterThan(0);
    for (const h of eintrag.hoerer) expect(h.warum.length).toBeGreaterThan(3);
    // wer nicht hoert, ist auch nicht im Schutz
    const schutz = A.zurufStand().seiten[0].schutz;
    for (const h of taub) expect(schutz?.helfer ?? []).not.toContain(h.n);
  }, 30000);

  it("ohne Stempel gibt es keinen Team-Ruf und alles rechnet wie bisher", () => {
    A.zurufSchutzQa(false);
    const aus = lauf([{ seite: 0, e: 0, t: 3.1, art: "zuruf", befehl: "schutz", n: kap }]);
    const leer = lauf([]);
    expect(aus.fahrer).toEqual(leer.fahrer);
    A.zurufSchutzQa(null);
    A.zurufeQa({ cotrainer: false, liste: [] });
    A.zurufSpielEnde(SAAT);
    const stand = A.zurufStand();
    expect(stand.teamBefehle).toEqual([]);
    expect(stand.befehle.schutz).toBeUndefined();
    expect(stand.seiten[0].schutz).toBeNull();
    A.zurufSchutzQa(true);
  }, 30000);
});
