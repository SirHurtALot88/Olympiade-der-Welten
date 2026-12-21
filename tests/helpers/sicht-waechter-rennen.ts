/**
 * Gemeinsamer Kern der Sicht-Waechter-Laeufe auf echten Rennen (Aufteilung 21.12., CI-Fund: die EINE Datei tests/arena-sicht-waechter.test.ts
 * baute alle Spuren in einem einzigen beforeAll -- lokal rund 120 s, auf der CI unter Worker-Last ueber die Frist von 240 s,
 * "Hook timed out in 240000ms" auf #2824, #2827, #2831). Jede Disziplin-Gruppe steht jetzt in einer eigenen Datei
 * (arena-sicht-waechter-zeitfahren / -feld-etappe1 / -feld-etappe23 / -staffel .test.ts), damit vitest sie auf getrennte Worker verteilt und jede
 * Frist nur ihr eigenes Rennen-Paket decken muss. Geprueft wird genau dasselbe wie vorher; keine Pruefung ist schwaecher.
 */
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  ERWARTET_ROT, KONTAKT_ARTEN, PRUEFUNGEN,
  type Befund, type PruefName, type SichtSpur,
} from "@/lib/battle/sicht-waechter";

import { oeffneSichtSeite } from "../../scripts/lib/sicht-waechter-lauf.mjs";

export const MOCKUPS = path.resolve(process.cwd(), "public", "mockups");

export type Lauf = { id: string; titel: string; spuren: () => SichtSpur[]; pruefungen: PruefName[]; mindestEreignisse?: number };
export type Disziplin = { id: string; titel: string; laeufe: Lauf[] };
export const ZF: { seite: Awaited<ReturnType<typeof oeffneSichtSeite>> | null; spuren: Map<string, SichtSpur> } = { seite: null, spuren: new Map() };

function bewerte(schluessel: string, befunde: Befund[]) {
  const grund = ERWARTET_ROT[schluessel];
  const zeilen = befunde.slice(0, 5).map((b) => `Saat ${b.saat}, t=${b.t} s: ${b.text}`);
  if (grund) {
    if (befunde.length === 0) throw new Error(`ERWARTET ROT, IST ABER GRUEN: "${schluessel}" ist behoben. Eintrag in ERWARTET_ROT (lib/battle/sicht-waechter.ts) und in docs/regeln/sicht-waechter.md streichen. Bekannt war: ${grund}`);
    return; // erwartet rot und rot: die Pruefung schlaegt an, wie vorgesehen
  }
  expect(zeilen, `Sicht-Waechter ${schluessel}: ${befunde.length} Befunde`).toEqual([]);
}

/**
 * Fahrt eine Gruppe von Disziplinen: die Spuren (volle Rennen) entstehen EINMAL im beforeAll mit eigener grosszuegiger Frist
 * (nicht im ersten Test: dort riss sie die allgemeine 20-s-Grenze, Rundfahrt-Stand ab #2288), geprueft wird danach je Lauf.
 * `extra` haengt im selben describe weitere Tests an (Gegenproben), sie sehen `ZF.seite`.
 */
export function echteRennen(titel: string, disziplinen: Disziplin[], extra?: () => void) {
  describe(`Sicht-Waechter, echte Rennen: ${titel}`, () => {
    beforeAll(async () => {
      ZF.seite = await oeffneSichtSeite(MOCKUPS);
      for (const d of disziplinen) for (const lauf of d.laeufe) lauf.spuren();
    }, 240_000);
    afterAll(() => { ZF.seite?.schliessen(); });

    extra?.();

    for (const d of disziplinen) {
      describe(d.titel, () => {
        for (const lauf of d.laeufe) {
          describe(lauf.titel, () => {
            it("die Spur ist brauchbar (Iso-Welt aktiv, gezeichnet, Ereignisse und Bilder da)", () => {
              for (const s of lauf.spuren()) {
                expect(s.iso, `Saat ${s.saat}: Iso-Welt aktiv`).toBe(true);
                expect(s.bilder.length, `Saat ${s.saat}: Messbilder`).toBeGreaterThan(lauf.id.includes("-etappe") ? 200 : 300);   // Rundfahrt-Etappen 2 und 3 sind kuerzer
                expect(s.bilder.some((b) => b.laeufer.some((l) => l.blick != null)), `Saat ${s.saat}: Blick gezeichnet`).toBe(true);
              }
              if (lauf.pruefungen.includes("karte")) {
                const sp = lauf.spuren();
                for (const s of sp) expect(Array.isArray(s.karten), `Saat ${s.saat}: Spur traegt die Support-Karten`).toBe(true);
                const support = sp.reduce((a, s) => a + s.ereignisse.filter((e) => e.art === "anschieben" || e.art === "hilfe").length, 0);
                const karten = sp.reduce((a, s) => a + (s.karten?.length ?? 0), 0);
                if (support >= 3) expect(karten, `${support} Support-Ereignisse, aber keine einzige Karte (die Karten-Pruefung wuerde nichts sehen)`).toBeGreaterThan(0);
                // Paar-Marke (20.12.): zu jeder gezeigten Support-Karte liegt Ring und Band um das Paar, solange beide nah genug im Bild stehen (hoechstens 2,0 Figurenhoehen)
                for (const s of sp) expect(Array.isArray(s.marken), `Saat ${s.saat}: Spur traegt die Paar-Marken`).toBe(true);
                const gezeichnet = sp.reduce((a, s) => a + (s.marken ?? []).filter((m) => m.gezeichnet > 0).length, 0);
                if (karten >= 3) expect(gezeichnet, `${karten} Support-Karten, aber keine einzige Paar-Marke gezeichnet`).toBeGreaterThan(0);
              }
              if (lauf.mindestEreignisse) {
                const n = lauf.spuren().reduce((a, s) => a + s.ereignisse.filter((e) => KONTAKT_ARTEN[e.art]).length, 0);
                expect(n, "Koerperkontakte ueber alle Saaten (sonst prueft die Kamera nichts)").toBeGreaterThanOrEqual(lauf.mindestEreignisse);
              }
            });
            for (const p of lauf.pruefungen) {
              const schluessel = `${d.id}/${lauf.id}/${p}`;
              it(`${p}${ERWARTET_ROT[schluessel] ? " (ERWARTET ROT, bekannter Fehler)" : ""}`, () => {
                const befunde = lauf.spuren().flatMap((s) => PRUEFUNGEN[p](s));
                bewerte(schluessel, befunde);
              });
            }
          });
        }
      });
    }
  });
}
