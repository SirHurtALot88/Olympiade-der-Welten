/**
 * FORM-REGEL v1 GEGEN v2 AM SPIELSTAND-ABBILD (28.11., docs/design/form-last-kadergroesse-28-11.md Teil A, lib/resolve/form-regel.ts).
 *
 * Spielt die Form-Fortschreibung einer gespielten Saison NACH: dieselben gebuchten Leistungszeilen, dieselben Einsaetze, dieselben
 * Verletzungs-Spieltage, Erschoepfungs-Bremsen und Trainings-Ueberlastungen wie im gespeicherten Verlauf -- einmal mit Regel v1 (muss
 * den gespeicherten Verlauf treffen, Kontrolle) und einmal mit v2 (Regressions-Korrektur, Verletzungsabzug einmal je Verletzung).
 * Was v2 an der Wertung aendern wuerde (Form wirkt mit hoechstens +-2 % auf die Eignung), rechnet das Skript nicht nach; es zeigt
 * nur die Formzahlen.
 *
 * NUR LESEN:  OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/miss-form-regel-v2-am-abbild.ts [--save <id>] [--team D-P]
 */
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import type { GameState } from "@/lib/data/olyDataTypes";
import {
  FORM_ERSCHOEPFUNG_MAX,
  FORM_ERSCHOEPFUNG_SCHWELLE,
  FORM_MORAL_NEUTRAL,
  advancePlayerFormDetail,
  buildMatchdayLeistungDetails,
} from "@/lib/morale/form-moral-modifikator";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
const mittel = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const korr = (a: number[], b: number[]) => {
  const ma = mittel(a), mb = mittel(b);
  let n = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
  return n / Math.sqrt(da * db);
};
function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] ?? null : null;
}

async function main() {
  const persistence = createPersistenceService();
  const save = arg("--save") ? persistence.getSaveById(arg("--save") as string) : persistence.getActiveSave();
  if (!save) throw new Error("kein Spielstand");
  const g = save.gameState as GameState;
  const seasonId = g.season.id;
  const menschTeam = arg("--team") ?? g.teams.find((t) => (t as { humanControlled?: boolean }).humanControlled)?.teamId ?? null;
  const ergebnisse = (g.seasonState.matchdayResults ?? []).filter((e) => e.seasonId === seasonId);
  const tagVon = new Map(ergebnisse.map((e) => [e.id, e.matchdayId]));
  const zeilenJeTag = new Map<string, NonNullable<GameState["seasonState"]["playerDisciplinePerformances"]>>();
  for (const z of g.seasonState.playerDisciplinePerformances ?? []) {
    const tag = tagVon.get(z.matchdayResultId);
    if (tag) zeilenJeTag.set(tag, [...(zeilenJeTag.get(tag) ?? []), z]);
  }
  const res = { v1: new Map<string, Map<string, number>>(), v2: new Map<string, Map<string, number>>() };
  const erwJeTag = new Map<string, Map<string, number>>();
  for (const [tag, zeilen] of zeilenJeTag) {
    res.v1.set(tag, new Map([...buildMatchdayLeistungDetails(zeilen)].map(([id, d]) => [id, d.residuum])));
    res.v2.set(tag, new Map([...buildMatchdayLeistungDetails(zeilen, { regressionsKorrektur: true })].map(([id, d]) => [id, d.residuum])));
    erwJeTag.set(tag, new Map([...buildMatchdayLeistungDetails(zeilen)].map(([id, d]) => [id, d.erwartungPerz])));
  }

  // v1 = heute, v2 = beide Korrekturen; nurReg / nurVerl = je eine allein (welcher Fehler wie viel ausmacht).
  type Spur = { id: string; teamId: string; einsaetze: number; erwartung: number[]; v1: number[]; v2: number[]; nurReg: number[]; nurVerl: number[]; gespeichert: number[] };
  const spuren: Spur[] = [];
  let abwSumme = 0, abwN = 0;
  for (const zeile of g.playerFormState ?? []) {
    if (zeile.lastSeasonId !== seasonId || !zeile.verlauf?.length) continue;
    const s: Spur = { id: zeile.playerId, teamId: zeile.teamId, einsaetze: 0, erwartung: [], v1: [], v2: [], nurReg: [], nurVerl: [], gespeichert: [] };
    let f1 = zeile.verlauf[0].v ?? FORM_MORAL_NEUTRAL;
    let f2 = f1;
    let f3 = f1;
    let f4 = f1;
    let vorherVerletzt = false;
    for (const e of zeile.verlauf) {
      const spielte = e.e === 1;
      if (spielte) s.einsaetze++;
      const verletzt = e.b?.a === "v" || e.w === 1;
      // Erschoepfung aus der gespeicherten Bremse zurueckrechnen (nur bei Einsatz ohne Verletzung gespeichert).
      const erschoepfung = e.b?.a === "e" ? FORM_ERSCHOEPFUNG_SCHWELLE + (e.b.p / FORM_ERSCHOEPFUNG_MAX) * (100 - FORM_ERSCHOEPFUNG_SCHWELLE) : 0;
      const u = e.u ?? 0;
      const schritt = (form: number, residuum: number, abzugVerletzung: boolean) => {
        const roh = advancePlayerFormDetail({ form, eingesetzt: spielte, residuum, erschoepfung, verletzt: abzugVerletzung }).form;
        return u > 0 ? Math.round(Math.max(0, Math.min(100, roh - u)) * 10) / 10 : roh;
      };
      f1 = schritt(f1, res.v1.get(e.m)?.get(zeile.playerId) ?? 0, verletzt);
      // v2: Abzug nur am ersten Tag einer Verletzungsserie; Folgetage (gesperrt bzw. "recovering") ohne Abzug.
      f2 = schritt(f2, res.v2.get(e.m)?.get(zeile.playerId) ?? 0, verletzt && !vorherVerletzt);
      f3 = schritt(f3, res.v2.get(e.m)?.get(zeile.playerId) ?? 0, verletzt);
      f4 = schritt(f4, res.v1.get(e.m)?.get(zeile.playerId) ?? 0, verletzt && !vorherVerletzt);
      s.nurReg.push(f3);
      s.nurVerl.push(f4);
      vorherVerletzt = verletzt;
      s.v1.push(f1);
      s.v2.push(f2);
      s.gespeichert.push(e.f);
      if (spielte) {
        const x = erwJeTag.get(e.m)?.get(zeile.playerId);
        if (x != null) s.erwartung.push(x);
      }
      abwSumme += Math.abs(f1 - e.f);
      abwN++;
    }
    spuren.push(s);
  }
  console.log(`Spielstand ${save.saveId} ${seasonId}: ${spuren.length} Spieler; Kontrolle v1-Nachspiel gegen gespeicherten Verlauf: mittlere |Abweichung| ${r2(abwSumme / Math.max(1, abwN))} Formpunkte`);
  type Regel = "v1" | "v2" | "nurReg" | "nurVerl";
  const zeige = (titel: string, auswahl: Spur[]) => {
    const alle = (k: Regel) => auswahl.flatMap((s) => s[k]);
    const z = (k: Regel) => {
      const w = alle(k);
      const ende = auswahl.map((s) => s[k][s[k].length - 1]);
      return `Ø ${r1(mittel(w))}, Ende ${r1(mittel(ende))}, schlecht (<=42,5) ${Math.round((w.filter((x) => x <= 42.5).length / w.length) * 100)} %, gut (>=57,5) ${Math.round((w.filter((x) => x >= 57.5).length / w.length) * 100)} %`;
    };
    console.log(`  ${titel.padEnd(28)} v1:      ${z("v1")}\n  ${"".padEnd(28)} nurReg:  ${z("nurReg")}\n  ${"".padEnd(28)} nurVerl: ${z("nurVerl")}\n  ${"".padEnd(28)} v2:      ${z("v2")}`);
  };
  console.log("\nLiga gesamt:");
  zeige("alle Spieler", spuren);
  if (menschTeam) zeige(`Team ${menschTeam}`, spuren.filter((s) => s.teamId === menschTeam));
  console.log("\nNach Erwartungs-Fuenftel (mittleres Erwartungs-Perzentil der Einsaetze):");
  const mitX = spuren.filter((s) => s.erwartung.length >= 3);
  for (let q = 0; q < 5; q++) {
    zeige(`Erwartung ${q * 20}-${q * 20 + 20} %`, mitX.filter((s) => Math.min(4, Math.floor(mittel(s.erwartung) / 20)) === q));
  }
  for (const k of ["v1", "nurReg", "nurVerl", "v2"] as const) {
    console.log(`Korrelation Form-Mittel ~ Erwartung (${k}): ${r2(korr(mitX.map((s) => mittel(s[k])), mitX.map((s) => mittel(s.erwartung))))};  ~ Einsaetze: ${r2(korr(spuren.map((s) => mittel(s[k])), spuren.map((s) => s.einsaetze)))}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
