/** SICHT-WAECHTER, echte Rennen: Grosse Staffel (Aufteilung 21.12., s. tests/helpers/sicht-waechter-rennen.ts). Selbsttest und Sonde: tests/arena-sicht-waechter.test.ts. */
import { readFileSync } from "node:fs";
import path from "node:path";

import type { SichtSpur } from "@/lib/battle/sicht-waechter";

import { ZF, echteRennen, type Disziplin } from "./helpers/sicht-waechter-rennen";

const DISZIPLINEN: Disziplin[] = [];
// GROSSE STAFFEL (Anschluss B1, 18.12.): ein ganzes Liga-Rennen (16 Teams, k=6) im Node-Motor mit der Regie-Kamera der Arena-Leinwand (1240 x 470, Zoomfaktor 1,5,
// Rangturm links; arena-engine/84-03 sgzSichtLauf). Geprueft: Uebergabe-Naehe (hoechstens 1,4 m), Kontakt-Naehe (Ellbogen, Verhaken, Abprall), Blickrichtung in Laufrichtung,
// gefilmte Figuren im Bild, Fuesse auf dem Weg. Die Kader sind die der Kaderfamilie des Live-Stands (wie tests/staffel-gross-regie.test.ts).
const STAFFEL_SAATEN = [11, 12, 13];
const SG_SPUREN = new Map<number, SichtSpur>();
function staffelTeams16(): unknown[][] {
  const familie = JSON.parse(readFileSync(path.resolve(process.cwd(), "data/generated/kaderfamilie-live-save.json"), "utf8"));
  const m = new Map<string, unknown[]>();
  for (const v of familie.varianten) { if (!m.has(v.heimName)) m.set(v.heimName, v.heim); if (!m.has(v.gastName)) m.set(v.gastName, v.gast); }
  const basis = [...m.values()] as Array<Array<Record<string, unknown>>>;
  const aus: unknown[][] = [];
  for (let i = 0; i < 16; i++) {
    const b = basis[i % basis.length]!;
    const suf = i >= basis.length ? " " + "I".repeat(Math.floor(i / basis.length)) : "";
    aus.push(b.map((p) => ({ ...p, n: `${p.n}${suf}`, id: `${p.id}${suf}` })).slice(0, 6));
  }
  return aus;
}
const sgSpuren = (saaten: number[]) => () => saaten.map((saat) => {
  if (!SG_SPUREN.has(saat)) SG_SPUREN.set(saat, ZF.seite!.staffelSpur({ teams: staffelTeams16(), saat, k: 6, spurDt: 0.05 }));
  return SG_SPUREN.get(saat)!;
});
DISZIPLINEN.push({
  id: "staffel-gross", titel: "Grosse Staffel (16 Teams, Kamera der Arena)",
  laeufe: [{ id: "liga", titel: "Liga-Rennen, 3 Saaten", spuren: sgSpuren(STAFFEL_SAATEN), pruefungen: ["naehe", "blick", "kamera", "weg"], mindestEreignisse: 100 }],
});

echteRennen("Grosse Staffel", DISZIPLINEN);
