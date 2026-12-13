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

type Satz = { id: string; sprecher: string; datei: string; ereignis: string; platzhalter?: string | null };
const index = JSON.parse(lies("public/audio/kommentar/saetze/index.json")) as { saetze: Satz[] };

function ereignisTabelle(): Record<string, { prio: number; nur?: string[] }> {
  const m = /const KOM_EV=Object\.freeze\((\{[\s\S]*?\n {2}\})\);/.exec(modul);
  if (!m) throw new Error("KOM_EV nicht gefunden");
  // die Tabelle ist gueltiges JS-Objektliteral; Schluessel ohne Anfuehrungszeichen -> Function
  return new Function(`return ${m[1]};`)();
}

describe("Kommentar-Abspieler", () => {
  const tabelle = ereignisTabelle();

  it("jede Ereignis-Art hat sprechbare Saetze, alle Dateien liegen vor", () => {
    for (const [key, def] of Object.entries(tabelle)) {
      const alle = index.saetze.filter((s) => s.ereignis === key);
      const sprechbar = alle.filter((s) => s.platzhalter !== "team" && s.platzhalter !== "zeit" && (!def.nur || def.nur.includes(s.id)));
      expect(sprechbar.length, `${key}: zu wenige sprechbare Saetze`).toBeGreaterThanOrEqual(2);
      for (const s of alle) expect(existsSync(path.join(WURZEL, "public/audio/kommentar/saetze", s.datei)), s.datei).toBe(true);
      for (const id of def.nur ?? []) expect(alle.some((s) => s.id === id), `${key}: nur-Id ${id} fehlt im Index`).toBe(true);
      expect([1, 2, 3]).toContain(def.prio);
    }
  });

  it("beide Sprecher kommen vor (Wechsel moeglich)", () => {
    for (const key of Object.keys(tabelle)) {
      const sprecher = new Set(index.saetze.filter((s) => s.ereignis === key).map((s) => s.sprecher));
      expect(sprecher.size, key).toBe(2);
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
    // und in der zusammengesetzten Engine
    expect(lies("public/mockups/battle-mode.engine.js")).toContain("function kommentarEreignis(key,ctx)");
  });
});
