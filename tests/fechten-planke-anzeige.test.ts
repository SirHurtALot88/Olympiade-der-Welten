/**
 * FECHTEN PLANKE, ANZEIGE (22.12.): Tafel auf der Leinwand, Kopfzeile und Karten der App zeigen im selben Moment dieselbe Zahl. Die App liest `hudErlebnis()` nur alle 250 ms,
 * die Leinwand zeichnet jeden Takt: die Tafel nimmt deshalb in der App den zuletzt gelesenen Stand (`fiTafelStand`, arena-engine/46-10), sonst läuft sie den Karten voraus.
 */
import path from "node:path";
import vm from "node:vm";

import { describe, expect, it } from "vitest";

import { baueMotorKontext, ladeMotorSkripte } from "@/lib/battle/arena-node-motor.mjs";

type Tafel = { brett: number; stand: [number, number] } | null;
type Arena = {
  setDisc: (d: string) => void;
  hudErlebnis: () => { duelle?: Array<{ brett: number; stand: [number, number] | null }> } | null;
  fechtIsoSchritt: (takte: number) => boolean;
  fechtIsoTafel: (imHud: boolean) => Tafel;
};

const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");

async function oeffne(umschlag: Record<string, unknown>): Promise<Arena> {
  const skripte = ladeMotorSkripte(MOCKUPS);
  const kontext = baueMotorKontext();
  kontext.fenster.__olyNodeUebergabe = JSON.stringify({ formatByDisciplineId: umschlag });
  vm.runInContext("window.__olyArenaKader = JSON.parse(window.__olyNodeUebergabe); delete window.__olyNodeUebergabe;", kontext.fenster);
  skripte.rezepte.runInContext(kontext.fenster);
  skripte.engine.runInContext(kontext.fenster);
  for (let i = 0; i < 400 && !kontext.fenster.__arena; i += 1) await new Promise((resolve) => setImmediate(resolve));
  return kontext.fenster.__arena as Arena;
}

const alsText = (s: [number, number] | null) => (s ? `${s[0]} : ${s[1]}` : "0 : 0");   // noch nicht begonnen: keine Zahl auf der Karte

describe("Fechten Planke: Tafel und Karten", () => {
  for (const format of ["planke", "alt"]) {
    it(`zeigen in der App auch zwischen zwei Lesetakten dieselbe Zahl (${format})`, async () => {
      const arena = await oeffne({ fechtenPlanke: format });
      arena.setDisc("fechten");
      let gelesen: Array<{ brett: number; stand: [number, number] | null }> = [];
      let vergleiche = 0, voraus = 0, fertig = false;
      // Gelesen wird alle 15 Takte (250 ms), dazwischen vergleichen wir jeden dritten Takt: genau dort lief die Leinwand vorher voraus.
      for (let takt = 0; takt < 60 * 400 && !fertig; takt += 3) {
        if (takt % 15 === 0) gelesen = arena.hudErlebnis()?.duelle ?? [];
        const tafel = arena.fechtIsoTafel(true);
        if (tafel) {
          const karte = gelesen.find((d) => d.brett === tafel.brett);
          if (karte) {
            expect(alsText(tafel.stand)).toBe(alsText(karte.stand));
            vergleiche += 1;
            const frisch = arena.fechtIsoTafel(false)!;
            if (alsText(frisch.stand) !== alsText(karte.stand)) voraus += 1;
          }
        }
        fertig = arena.fechtIsoSchritt(3);
      }
      expect(fertig).toBe(true);
      expect(vergleiche).toBeGreaterThan(500);
      expect(voraus, "die Prüfung muss Momente treffen, in denen das frische Bild schon weiter wäre").toBeGreaterThan(0);
    }, 240000);
  }
});
