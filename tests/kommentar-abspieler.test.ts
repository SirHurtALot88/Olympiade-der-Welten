/**
 * Waechter fuer den Kommentar-Abspieler (13.12., arena-engine/70-02-kommentar-abspieler.js).
 *
 * Der Abspieler ist reine Anzeige und Ton. Dieser Test prueft, was ohne Browser pruefbar ist:
 *  - jede Ereignis-Art der Tabelle KOM_EV hat im Satz-Index mindestens zwei sprechbare Saetze (ohne {team}/{zeit}),
 *    und jede Satz-Datei, jeder `nur`-Eintrag liegt wirklich vor;
 *  - der Abspieler zieht nie rr(), nie Math.random (Wertung unberuehrt, gleiche Saat = gleicher Text) und schreibt nicht auf Laeufer;
 *  - die Anschluesse (Lautstaerke-Regler, Reset, Pause, Stopp, Zeitfahren-Beobachter) sind verdrahtet.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const WURZEL = path.resolve(__dirname, "..");
const lies = (p: string) => readFileSync(path.join(WURZEL, p), "utf8");
const modul = lies("arena-engine/70-02-kommentar-abspieler.js");

type Satz = {
  id: string; sprecher: string; datei: string; ereignis: string; platzhalter?: string | null;
  text: string; paar?: string; folge?: number; dauer_ms?: number;
};
const index = JSON.parse(lies("public/audio/kommentar/saetze/index.json")) as { saetze: Satz[] };

function ereignisTabelle(): Record<string, { prio: number; nur?: string[]; halle?: boolean; art?: string }> {
  const m = /const KOM_EV=Object\.freeze\((\{[\s\S]*?\n {2}\})\);/.exec(modul);
  if (!m) throw new Error("KOM_EV nicht gefunden");
  // die Tabelle ist gueltiges JS-Objektliteral; Schluessel ohne Anfuehrungszeichen -> Function
  return new Function(`return ${m[1]};`)();
}

describe("Kommentar-Abspieler", () => {
  const tabelle = ereignisTabelle();

  it("jede Ereignis-Art hat sprechbare Saetze, alle Dateien liegen vor", () => {
    for (const [key, def] of Object.entries(tabelle)) {
      const alle = index.saetze.filter((s) => s.ereignis === (def.art ?? key));
      const sprechbar = alle.filter((s) => s.platzhalter !== "team" && s.platzhalter !== "zeit" && (!def.nur || def.nur.includes(s.id)));
      expect(sprechbar.length, `${key}: zu wenige sprechbare Saetze`).toBeGreaterThanOrEqual(2);
      for (const s of alle) expect(existsSync(path.join(WURZEL, "public/audio/kommentar/saetze", s.datei)), s.datei).toBe(true);
      for (const id of def.nur ?? []) expect(alle.some((s) => s.id === id), `${key}: nur-Id ${id} fehlt im Index`).toBe(true);
      expect([1, 2, 3]).toContain(def.prio);
    }
  });

  it("beide Sprecher kommen vor (Wechsel moeglich), ausser bei Hallensprechern", () => {
    for (const [key, def] of Object.entries(tabelle)) {
      const sprecher = new Set(index.saetze.filter((s) => s.ereignis === (def.art ?? key)).map((s) => s.sprecher));
      expect(sprecher.size, key).toBe(def.halle ? 1 : 2);
    }
  });

  it("Wertung unberuehrt: kein rr(), kein Math.random, keine Laeufer-Felder", () => {
    const code = modul.replace(/^\s*\/\/.*$/gm, "");
    expect(code).not.toMatch(/\brr\(/);
    expect(code).not.toMatch(/Math\.random/);
    expect(code).not.toMatch(/\bu\.[A-Za-z_]+\s*=[^=]/);
    expect(code).not.toMatch(/rennFertig|TEILNEHMER/);
  });

  it("Anschluesse sind verdrahtet", () => {
    expect(lies("arena-engine/61-01-kern-boden-kulisse-ton.js")).toMatch(/kommentarLautstaerkeAnwenden\(\)/);
    expect(lies("arena-engine/80-02-kern-reset-steuerung-serie.js")).toMatch(/kommentarZuruecksetzen\(\)/);
    expect(lies("arena-engine/80-02-kern-reset-steuerung-serie.js")).toMatch(/kommentarSpielLaeuft\(an\)/);
    expect(lies("arena-engine/70-01-ui-effekte-zeit-livestand.js")).toMatch(/kommentarStopp\(\)/);
    const zf = lies("arena-engine/64-06-zeitfahren-schritt.js");
    expect(zf).toMatch(/kommentarZeitfahrenBeobachten\(\)/);
    expect(zf).toMatch(/kommentarEreignis\("zf_sturz"/);
    expect(zf).toMatch(/kommentarEreignis\("allg_foul"/);
    // TDM (16.12.): Beginn, Ereignisse und Ende kommen aus dem Replay (82-02)
    const tdm = lies("arena-engine/82-02-tdm-best-of-3-verdrahtung.js");
    expect(tdm).toMatch(/kommentarTdmBeobachten\(\)/);
    expect(tdm).toMatch(/kommentarTdmMelden\(e,still,takt\)/);
    expect(tdm).toMatch(/kommentarTdmEnde\(\)/);
    // Spurt (20.12.): Huelle um den Rumpf, nach jedem Tick; Sturz, Rempler und Ziel nur im Bild
    expect(lies("arena-engine/64-02-bahn-schritt.js")).toMatch(/stepSpurtRumpf\(dt\); kommentarSpurtBeobachten\(\);/);
    expect(modul).toMatch(/function komSpurtImBild\(u\)/);
    expect(modul).toMatch(/kommentarEreignis\("spurt_sturz",\{name:u\.n\}\)/);
    expect(modul).toMatch(/KOM_DISZIPLINEN=Object\.freeze\(\["time-trial","tdm","staffel","spurt"\]\)/);
    // und in der zusammengesetzten Engine
    expect(lies("public/mockups/battle-mode.engine.js")).toContain("function kommentarEreignis(key,ctx)");
  });

  it("Fueller (13.12.): Tabellen, Paare und Dateien stimmen mit dem Index ueberein", () => {
    const fueller = /const KOM_FUELLER=Object\.freeze\((\{[\s\S]*?\n {2}\})\);/.exec(modul);
    const halle = /const KOM_HALLE=Object\.freeze\((\[[^\]]*\])\);/.exec(modul);
    const paare = /const KOM_PAARE_ZF=Object\.freeze\((\{[\s\S]*?\})\);/.exec(modul);
    expect(fueller && halle && paare).toBeTruthy();
    const tab = new Function(`return ${fueller![1]};`)() as Record<string, { paar?: boolean; wann: string; kuehlS: number; gew: number }>;
    const hs = new Function(`return ${halle![1]};`)() as string[];
    const zfPaare = new Function(`return ${paare![1]};`)() as Record<string, string>;
    for (const [key, d] of Object.entries(tab)) {
      expect(["immer", "mitte", "platz", "fuehrung", "sturz", "foul"]).toContain(d.wann);
      expect(d.kuehlS).toBeGreaterThan(0);
      if (d.paar) continue;
      const saetze = index.saetze.filter((s) => s.ereignis === key);
      expect(saetze.length, `${key}: zu wenige Saetze`).toBeGreaterThanOrEqual(4);
      expect(new Set(saetze.map((s) => s.sprecher)).size, key).toBe(2);
      for (const s of saetze) expect(existsSync(path.join(WURZEL, "public/audio/kommentar/saetze", s.datei)), s.datei).toBe(true);
    }
    for (const key of hs) {
      const saetze = index.saetze.filter((s) => s.ereignis === key);
      expect(saetze.length, key).toBeGreaterThanOrEqual(4);
      expect(saetze.every((s) => ["silas", "dj"].includes(s.sprecher)), key).toBe(true);
      for (const s of saetze) expect(existsSync(path.join(WURZEL, "public/audio/kommentar/saetze", s.datei)), s.datei).toBe(true);
    }
    // jedes Paar hat genau zwei Zeilen (Folge 1 und 2, zwei Sprecher), beide Dateien liegen vor
    const nachPaar = new Map<string, Satz[]>();
    for (const s of index.saetze.filter((x) => /wechselrede$/.test(x.ereignis))) {
      expect(s.paar, s.id).toBeTruthy();
      nachPaar.set(s.paar!, [...(nachPaar.get(s.paar!) ?? []), s]);
    }
    for (const [id, z] of nachPaar) {
      expect(z.map((s) => s.folge).sort(), id).toEqual([1, 2]);
      expect(new Set(z.map((s) => s.sprecher)).size, id).toBe(2);
      for (const s of z) expect(existsSync(path.join(WURZEL, "public/audio/kommentar/saetze", s.datei)), s.datei).toBe(true);
    }
    expect([...nachPaar.keys()].filter((id) => id.startsWith("allg_")).length).toBeGreaterThanOrEqual(8);
    for (const [id, wann] of Object.entries(zfPaare)) {
      expect(nachPaar.has(id), `Zeitfahren-Paar ${id} fehlt im Index`).toBe(true);
      expect(["immer", "gut", "ziel"]).toContain(wann);
    }
  });

  it("Fueller-Texte: kurz, Ruf nur am Rand, keine Doppelungen, Zeile je Datei", () => {
    const d = JSON.parse(lies("data/kommentar/bausteine-fueller.json")) as { bausteine: Satz[]; wechselreden: Satz[] };
    const zeilen = [...d.bausteine, ...d.wechselreden];
    const alle = new Set<string>();
    for (const z of zeilen) {
      expect(z.text.split(/\s+/).length, z.id).toBeLessThanOrEqual(14);
      if (/\{/.test(z.text)) expect(z.text, z.id).toMatch(/^\{\w+\}[.!]|[^{}]\s\{\w+\}[.!]$/);
      expect(alle.has(z.text), `doppelt: ${z.id}`).toBe(false);
      alle.add(z.text);
      const i = index.saetze.find((s) => s.id === z.id);
      expect(i, `${z.id} fehlt im Index`).toBeTruthy();
      expect(i!.text).toBe(z.text);
      expect(existsSync(path.join(WURZEL, "public/audio/kommentar/saetze", i!.datei)), i!.datei).toBe(true);
      expect(i!.dauer_ms ?? 0, z.id).toBeGreaterThan(500);
    }
    // nichts aus der neuen Bibliothek wiederholt eine Zeile der alten
    for (const s of index.saetze.filter((x) => (x as { quelle?: string }).quelle !== "fueller")) {
      expect(alle.has(s.text), `Wiederholung: ${s.id}`).toBe(false);
    }
  });

  it("Fueller reden nur in Luecken: Stufe 4, Abstaende, Abbruch durch Meldungen", () => {
    const code = modul.replace(/^\s*\/\/.*$/gm, "");
    expect(code).toMatch(/komSatzSpielen\(w,art\.key,ctx,4,jetzt\)/);
    expect(code).toMatch(/komAktuell\.prio===4&&m\.prio<=3/);
    expect(code).toMatch(/komFuellerPruefen\(jetzt\)/);
    expect(code).toMatch(/if\(komPausiert\|\|komAktuell\|\|komQueue\.length/);
    expect(code).toMatch(/jetzt-komLetzteAny<KOM_FUELLER_RUHE_MS/);
    expect(code).toMatch(/jetzt-komFuellerEnde<KOM_FUELLER_ABSTAND_MS/);
    expect(code).toMatch(/kommentarEreignis\("hs_silas_ende"/);
  });

  it("TDM (16.12.): jede Meldung hat eine Art im Index und nur Saetze, die zur Lage passen", () => {
    const tdmKeys = Object.entries(tabelle).filter(([k]) => k.startsWith("tdm_"));
    expect(tdmKeys.length).toBeGreaterThanOrEqual(14);
    for (const [key, def] of tdmKeys) {
      expect(def.art, `${key}: art fehlt`).toBeTruthy();
      for (const id of def.nur ?? []) {
        const satz = index.saetze.find((s) => s.id === id);
        expect(satz, `${key}: ${id} fehlt`).toBeTruthy();
        expect(satz!.ereignis, `${key}: ${id} gehoert nicht zur Art ${def.art}`).toBe(def.art);
      }
    }
    // Ende knapp und klar teilen sich keinen Satz
    expect(tabelle.tdm_ende.nur!.some((id) => tabelle.tdm_ende_knapp.nur!.includes(id))).toBe(false);
  });
});
