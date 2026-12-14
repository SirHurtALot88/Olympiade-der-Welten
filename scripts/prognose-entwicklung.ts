/**
 * PROGNOSE DER SPIELERENTWICKLUNG OHNE SAISONLAUF (Rechenmodell, Sekunden statt 12 Minuten).
 *
 * Bedienung und Grenzen: `docs/design/prognose-entwicklung.md`. Das Modell selbst steht in `scripts/prognose-entwicklung-modell.ts`.
 *
 *   npx tsx scripts/prognose-entwicklung.ts --messung lauf1.json [lauf2.json ...] [--saison 1] [--gemessen-unter neu4] [--regel neu4 --regel neu5]
 *   OLY_APP_SQLITE_PATH=abbild.sqlite npx tsx scripts/prognose-entwicklung.ts --abbild [--saveId <id>]
 *
 * Eingabe A `--messung`: Ausgabedateien von `scripts/miss-entwicklung.ts` (`saisons[].zeilen`); mehrere Dateien werden zusammengelegt.
 * Eingabe B `--abbild`: ein Spielstand (immer eine KOPIE, nie der Live-Store): die bisher gebuchten Spieltage der laufenden Saison
 *   (`seasonTrainingAccumulator.verlauf`) werden linear auf die ganze Saison hochgerechnet.
 *
 * Regeln: `--regel <name>` (mehrfach; Standard neu4 und neu5) mit den Voreinstellungen unten, oder eine eigene Regel:
 *   --eigene "Name:smax=0.5,start=8,ende=14,staerke=2.4,summe=14.82,exponent=2.75,abbau=1"
 * Ausgabe der Tabelle auf der Konsole, mit `--json <datei>` zusätzlich maschinenlesbar.
 */
import fs from "node:fs";

import { entwicklungsRegelFuer } from "@/lib/resolve/entwicklung-regel";

import {
  REGELN,
  SPIELTAGE_STANDARD,
  eigeneRegel,
  kennzahlenGemessen,
  prognostiziere,
  type Kennzahlen,
  type MessZeile,
  type RegelModell,
} from "./prognose-entwicklung-modell";

function argAlle(name: string): string[] {
  const out: string[] = [];
  process.argv.forEach((a, i) => {
    if (a === `--${name}` && process.argv[i + 1]) out.push(process.argv[i + 1]!);
  });
  return out;
}
const arg = (name: string, fallback: string) => argAlle(name)[0] ?? fallback;
const flag = (name: string) => process.argv.includes(`--${name}`);

/** Argumente, die auf `--messung` folgen und keine Schalter sind, gehören zu den Dateien. */
function messDateien(): string[] {
  const i = process.argv.indexOf("--messung");
  if (i < 0) return [];
  const out: string[] = [];
  for (let k = i + 1; k < process.argv.length && !process.argv[k]!.startsWith("--"); k += 1) out.push(process.argv[k]!);
  return out;
}

function zeilenAusMessung(dateien: string[], saisonIndex: number): MessZeile[] {
  const zeilen: MessZeile[] = [];
  for (const datei of dateien) {
    const json = JSON.parse(fs.readFileSync(datei, "utf8")) as { saisons?: Array<{ zeilen?: MessZeile[] }> };
    const saison = json.saisons?.[saisonIndex];
    if (!saison?.zeilen) throw new Error(`${datei}: Saison ${saisonIndex + 1} nicht vorhanden`);
    // Zeilen ohne die Summen (Alt-Messungen vor Runde 2) tragen nichts zum Modell bei.
    zeilen.push(...saison.zeilen.filter((z) => typeof z.sumZ === "number" && typeof z.sumA === "number"));
  }
  return zeilen;
}

async function zeilenAusAbbild(saveId: string): Promise<{ zeilen: MessZeile[]; tage: number; regelStempel: string | null; hinweis: string }> {
  const { createPersistenceService } = await import("@/lib/persistence/persistence-service");
  const persistence = createPersistenceService();
  const saves = persistence.listSaves();
  const save = saveId ? saves.find((s) => s.saveId === saveId) : saves[saves.length - 1];
  if (!save) throw new Error("kein Spielstand in der Datei");
  const gs = persistence.getSaveById(save.saveId)!.gameState;
  const tage = gs.season.matchdayIds?.length || SPIELTAGE_STANDARD;
  const imKader = new Set(gs.rosters.map((r) => r.playerId));
  const verlaeufe = gs.players
    .filter((p) => imKader.has(p.id) && p.seasonTrainingAccumulator?.seasonId === gs.season.id)
    .map((p) => p.seasonTrainingAccumulator!.verlauf ?? []);
  const gebucht = Math.max(0, ...verlaeufe.map((v) => v.length));
  if (gebucht < 1) throw new Error("keine gebuchten Spieltage mit Trainingsverlauf in der laufenden Saison");
  const faktor = tage / gebucht;
  const zeilen: MessZeile[] = [];
  for (const verlauf of verlaeufe) {
    let z = 0, pPlus = 0, pMinus = 0, a = 0;
    for (const e of verlauf) {
      if (e.s !== "t") continue;
      for (const w of Object.values(e.z ?? {})) z += w as number;
      for (const w of Object.values(e.p ?? {})) { if ((w as number) > 0) pPlus += w as number; else pMinus += w as number; }
      for (const w of Object.values(e.a ?? {})) a += w as number;
    }
    zeilen.push({ sumZ: z * faktor, sumPPlus: pPlus * faktor, sumPMinus: pMinus * faktor, sumA: a * faktor, netto: (z + pPlus + pMinus - a) * faktor });
  }
  const stempel = String(entwicklungsRegelFuer(gs));
  return {
    zeilen,
    tage,
    regelStempel: stempel,
    hinweis: `Spielstand ${save.saveId}, Saison ${gs.season.id}: ${gebucht} von ${tage} Spieltagen gebucht, linear auf ${tage} hochgerechnet (Faktor ${faktor.toFixed(2)}).`,
  };
}

const f = (v: number, st = 2, vorzeichen = true) => (vorzeichen && v >= 0 ? "+" : "") + v.toFixed(st);

function zeigeTabelle(titel: string, zeilen: Array<[string, Kennzahlen]>) {
  console.log(`\n=== ${titel} ===`);
  console.log(
    ["Regel".padEnd(22), "n".padStart(4), "Mittel".padStart(7), "p10".padStart(7), "p90".padStart(7), "Min".padStart(7), "Max".padStart(7), "<-15".padStart(6), ">+15".padStart(6), ">+20".padStart(6), "Train".padStart(7), "L+".padStart(7), "L-".padStart(7), "Abbau".padStart(7)].join(" "),
  );
  for (const [name, k] of zeilen) {
    console.log(
      [
        name.padEnd(22),
        String(k.n).padStart(4),
        f(k.mittel).padStart(7),
        f(k.p10, 1).padStart(7),
        f(k.p90, 1).padStart(7),
        f(k.minimum, 1).padStart(7),
        f(k.maximum, 1).padStart(7),
        `${k.anteilUnterMinus15.toFixed(1)}%`.padStart(6),
        `${k.anteilUeberPlus15.toFixed(1)}%`.padStart(6),
        `${k.anteilUeberPlus20.toFixed(1)}%`.padStart(6),
        f(k.training).padStart(7),
        f(k.leistungPlus).padStart(7),
        f(k.leistungMinus).padStart(7),
        f(-k.abbau).padStart(7),
      ].join(" "),
    );
  }
}

async function main() {
  const regelNamen = argAlle("regel");
  const regeln: RegelModell[] = [];
  for (const n of regelNamen.length ? regelNamen : ["neu4", "neu5"]) {
    const r = REGELN[n];
    if (!r) throw new Error(`Regel "${n}" unbekannt (${Object.keys(REGELN).join(", ")}); eigene Regeln mit --eigene`);
    regeln.push(r);
  }
  for (const t of argAlle("eigene")) regeln.push(eigeneRegel(t));

  let zeilen: MessZeile[];
  let tage = Number(arg("tage", "0")) || 0;
  let quelle: string;
  let stempel: string | null = null;
  if (flag("abbild")) {
    const a = await zeilenAusAbbild(arg("saveId", ""));
    zeilen = a.zeilen;
    tage = tage || a.tage;
    stempel = a.regelStempel;
    quelle = a.hinweis;
  } else {
    const dateien = messDateien();
    if (!dateien.length) {
      console.error("Aufruf: --messung <datei.json ...> oder --abbild (Kopf der Datei: Bedienung)");
      process.exit(2);
    }
    zeilen = zeilenAusMessung(dateien, (Number(arg("saison", "1")) || 1) - 1);
    quelle = `${dateien.length} Messdatei(en), Saison ${arg("saison", "1")}`;
  }
  tage = tage || SPIELTAGE_STANDARD;

  const messName = arg("gemessen-unter", stempel && REGELN[stempel] ? stempel : "neu4");
  const messRegel = REGELN[messName];
  if (!messRegel) throw new Error(`--gemessen-unter "${messName}" unbekannt`);
  console.log(`Quelle: ${quelle}; ${zeilen.length} Spieler, ${tage} Spieltage; Messregel für die Eichung: ${messName}${stempel ? ` (Stempel im Spielstand: ${stempel})` : ""}.`);
  if (flag("abbild")) {
    console.log("ACHTUNG Abbild: Hochrechnung aus wenigen Spieltagen, ohne Bremse und Deckel auf der Plus-Seite; gebuchte Tage können unter einer anderen Regel gelaufen sein. Nur als grobe Lage lesen, nicht als Messung.");
  }

  const tabelle: Array<[string, Kennzahlen]> = [];
  const gemessen = kennzahlenGemessen(zeilen);
  if (gemessen) tabelle.push([`gemessen (${messName})`, gemessen]);
  tabelle.push([`Modell unter ${messName}`, prognostiziere(zeilen, messRegel, messRegel, tage)]);
  for (const r of regeln) tabelle.push([`Prognose ${r.name}`, prognostiziere(zeilen, messRegel, r, tage)]);
  zeigeTabelle("Netto je Spieler und Saison (Summe der zwölf Attribute)", tabelle);

  if (gemessen) {
    const modell = tabelle[1]![1];
    console.log(`\nProbe: Modell unter der Messregel ${f(modell.mittel)} gegen gemessen ${f(gemessen.mittel)} (Abweichung ${f(modell.mittel - gemessen.mittel)}); ">+20" und L+ gelten nur, solange die Regel die Zuwächse nicht ändert.`);
  }
  const out = arg("json", "");
  if (out) fs.writeFileSync(out, JSON.stringify({ quelle, n: zeilen.length, tage, messRegel: messName, tabelle: Object.fromEntries(tabelle) }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
