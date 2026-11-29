/**
 * FORM-URSACHEN AM SPIELSTAND-ABBILD (28.11., docs/design/form-last-kadergroesse-28-11.md Teil A).
 *
 * Chris am 27.11.: „ich habe das gefühl dass in meinem team die form größtenteils einfach schlecht war … da steige ich
 * also noch nicht so durch wann gute oder wann schlechte form". Dieses Skript zerlegt jeden Schritt im gespeicherten
 * Form-Verlauf (`playerFormState[].verlauf`) in seine Ursachen, so wie `advancePlayerFormDetail` rechnet:
 *
 *   gespielt:  neu = alt + 0,3 x (Ziel − alt) − Verletzung − Trainings-Ueberlastung
 *              Ziel = 50 + 50 x clamp(Residuum / 0,22) − Erschoepfungsabzug
 *   → zerlegt in  Leistung (15 x clamp(R/0,22)),  Zug zur Mitte (0,3 x (50 − alt)),  Erschoepfung (−0,3 x Abzug),
 *                 Verletzung (−10),  Ueberlastung (−u)
 *   nicht gespielt: Ruhe = 0,15 x (50 − alt) (− Verletzung, − Ueberlastung)
 *
 * Das Residuum wird aus den gebuchten `playerDisciplinePerformances` NEU gerechnet (exakt dieselbe Funktion
 * `buildMatchdayLeistungDetails`), weil der Verlauf nur die Disziplin mit dem groessten Abstand speichert.
 *
 * NUR LESEN: das Skript speichert nichts. Trotzdem nur auf eine KOPIE zeigen lassen:
 *   OLY_APP_SQLITE_PATH=/tmp/kopie.sqlite npx tsx scripts/miss-form-ursachen-am-abbild.ts [--save <id>] [--team D-P] [--out datei.json]
 */
import fs from "node:fs";

import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

import type { GameState } from "@/lib/data/olyDataTypes";
import {
  FORM_LERN_RATE,
  FORM_MORAL_NEUTRAL,
  FORM_RESIDUUM_SAETTIGUNG,
  FORM_RUHE_RUECKFALL,
  FORM_VERLETZUNG_ABZUG,
  buildMatchdayLeistungDetails,
} from "@/lib/morale/form-moral-modifikator";
import { createPersistenceService } from "@/lib/persistence/persistence-service";

type Teile = { leistung: number; mitte: number; erschoepfung: number; verletzung: number; ueberlastung: number; ruhe: number; rest: number };
const leer = (): Teile => ({ leistung: 0, mitte: 0, erschoepfung: 0, verletzung: 0, ueberlastung: 0, ruhe: 0, rest: 0 });
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;
const mittel = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

function arg(name: string): string | null {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] ?? null : null;
}

async function main() {
  const persistence = createPersistenceService();
  const gewaehlt = arg("--save");
  const save = gewaehlt ? persistence.getSaveById(gewaehlt) : persistence.getActiveSave();
  if (!save) throw new Error("kein Spielstand");
  const g = save.gameState as GameState;
  const seasonId = g.season.id;
  const menschTeams = new Set(
    arg("--team") ? [arg("--team") as string] : g.teams.filter((t) => (t as { humanControlled?: boolean }).humanControlled).map((t) => t.teamId),
  );
  const reihenfolge = g.season.matchdayIds ?? [];
  const ergebnisse = (g.seasonState.matchdayResults ?? []).filter((e) => e.seasonId === seasonId);
  const tagVonErgebnis = new Map(ergebnisse.map((e) => [e.id, e.matchdayId]));
  const leistungen = g.seasonState.playerDisciplinePerformances ?? [];
  const residuumJeTag = new Map<string, Map<string, number>>();
  const zeilenJeTag = new Map<string, typeof leistungen>();
  for (const z of leistungen) {
    const tag = tagVonErgebnis.get(z.matchdayResultId);
    if (!tag) continue;
    const liste = zeilenJeTag.get(tag) ?? [];
    liste.push(z);
    zeilenJeTag.set(tag, liste);
  }
  for (const [tag, zeilen] of zeilenJeTag) {
    residuumJeTag.set(tag, new Map([...buildMatchdayLeistungDetails(zeilen)].map(([id, d]) => [id, d.residuum])));
  }

  // Erwartungs-Perzentil je Einsatz neu (fuer die Regression-zur-Mitte-Pruefung): je Tag+Disziplin Rang von baseValue.
  const binR: Record<string, number[]> = {};
  const binZiel: Record<string, number[]> = {};
  for (const [tag, zeilen] of zeilenJeTag) {
    const jeD = new Map<string, typeof zeilen>();
    for (const z of zeilen) jeD.set(z.disciplineId, [...(jeD.get(z.disciplineId) ?? []), z]);
    for (const [, zs] of jeD) {
      if (zs.length < 3) continue;
      const n = zs.length;
      const perz = (werte: number[]) => {
        const s = werte.map((w, i) => ({ w, i })).sort((a, b) => a.w - b.w);
        const out = new Array<number>(n);
        let i = 0;
        while (i < n) {
          let j = i;
          while (j + 1 < n && s[j + 1].w === s[i].w) j++;
          for (let k = i; k <= j; k++) out[s[k].i] = (i + j) / 2 / (n - 1);
          i = j + 1;
        }
        return out;
      };
      const x = perz(zs.map((z) => z.baseValue ?? 0));
      const l = perz(zs.map((z) => (z.finalPlayerScore ?? 0) - (z.formSystematisch ?? 0)));
      zs.forEach((_, i) => {
        const bin = String(Math.min(4, Math.floor(x[i] * 5)));
        (binR[bin] ??= []).push(l[i] - x[i]);
        (binZiel[bin] ??= []).push(FORM_MORAL_NEUTRAL + FORM_MORAL_NEUTRAL * clamp((l[i] - x[i]) / FORM_RESIDUUM_SAETTIGUNG, -1, 1));
      });
    }
    void tag;
  }

  const kaderGroesse = new Map<string, number>();
  for (const r of g.rosters) kaderGroesse.set(r.teamId, (kaderGroesse.get(r.teamId) ?? 0) + 1);
  const moral = new Map((g.playerMoraleState ?? []).map((m) => [m.playerId, m.morale]));

  type Spieler = {
    id: string; name: string; teamId: string; formEnde: number; formMittel: number; einsaetze: number; tage: number;
    anteilSchlecht: number; erschoepfungsBremsen: number; verletzungen: number; ueberlastungen: number; teile: Teile;
    erwartungPerzMittel: number | null; leistungPerzMittel: number | null; moral: number | null; abweichung: number;
  };
  const spielerName = new Map(g.players.map((p) => [p.id, p.name]));
  const alle: Spieler[] = [];
  let pruefAbw = 0;
  let pruefN = 0;
  for (const zeile of g.playerFormState ?? []) {
    const verlauf = zeile.verlauf ?? [];
    if (!verlauf.length || zeile.lastSeasonId !== seasonId) continue;
    const t = leer();
    let alt = verlauf[0].v ?? FORM_MORAL_NEUTRAL;
    const formen: number[] = [];
    let einsaetze = 0, eB = 0, vB = 0, uB = 0, maxAbw = 0;
    const xs: number[] = [], ls: number[] = [];
    for (const e of verlauf) {
      const verletzt = e.b?.a === "v";
      const u = e.u ?? 0;
      let erwartet: number;
      if (e.e === 1) {
        einsaetze++;
        if (e.x != null) xs.push(e.x);
        if (e.l != null) ls.push(e.l);
        const R = residuumJeTag.get(e.m)?.get(zeile.playerId) ?? 0;
        const c = clamp(R / FORM_RESIDUUM_SAETTIGUNG, -1, 1);
        const leistung = FORM_LERN_RATE * FORM_MORAL_NEUTRAL * c;
        const mitte = FORM_LERN_RATE * (FORM_MORAL_NEUTRAL - alt);
        const ohneErsch = alt + leistung + mitte - (verletzt ? FORM_VERLETZUNG_ABZUG : 0) - u;
        // Erschoepfung = was bleibt (exakt -0,3 x Abzug, solange keine Kappe greift); bei Verletzung ist b ueberschrieben.
        const ersch = e.b?.a === "e" ? -FORM_LERN_RATE * e.b.p : verletzt ? Math.min(0, e.f - ohneErsch) : 0;
        if (e.b?.a === "e") eB++;
        t.leistung += leistung;
        t.mitte += mitte;
        t.erschoepfung += ersch;
        erwartet = ohneErsch + ersch;
      } else {
        const ruhe = FORM_RUHE_RUECKFALL * (FORM_MORAL_NEUTRAL - alt);
        t.ruhe += ruhe;
        erwartet = alt + ruhe - (verletzt ? FORM_VERLETZUNG_ABZUG : 0) - u;
      }
      if (verletzt) { t.verletzung -= FORM_VERLETZUNG_ABZUG; vB++; }
      if (u > 0) { t.ueberlastung -= u; uB++; }
      const abw = e.f - erwartet;
      t.rest += abw;
      maxAbw = Math.max(maxAbw, Math.abs(abw));
      pruefAbw += Math.abs(abw);
      pruefN++;
      formen.push(e.f);
      alt = e.f;
    }
    alle.push({
      id: zeile.playerId, name: spielerName.get(zeile.playerId) ?? zeile.playerId, teamId: zeile.teamId,
      formEnde: zeile.form, formMittel: mittel(formen), einsaetze, tage: verlauf.length,
      anteilSchlecht: formen.filter((f) => f <= 42.5).length / formen.length,
      erschoepfungsBremsen: eB, verletzungen: vB, ueberlastungen: uB, teile: t,
      erwartungPerzMittel: xs.length ? mittel(xs) : null, leistungPerzMittel: ls.length ? mittel(ls) : null,
      moral: moral.get(zeile.playerId) ?? null, abweichung: maxAbw,
    });
  }

  const teamIds = [...new Set(alle.map((s) => s.teamId))];
  const teamZeilen = teamIds.map((teamId) => {
    const s = alle.filter((x) => x.teamId === teamId);
    const summe = leer();
    for (const x of s) for (const k of Object.keys(summe) as (keyof Teile)[]) summe[k] += x.teile[k];
    const std = g.seasonState.standings?.[teamId] as { points?: number; rank?: number } | undefined;
    return {
      teamId, mensch: menschTeams.has(teamId), kader: kaderGroesse.get(teamId) ?? 0, spieler: s.length,
      punkte: std?.points ?? null,
      formMittel: mittel(s.map((x) => x.formMittel)), formEnde: mittel(s.map((x) => x.formEnde)),
      anteilSchlecht: mittel(s.map((x) => x.anteilSchlecht)),
      einsaetzeJeSpieler: mittel(s.map((x) => x.einsaetze)),
      erschoepfungsBremsenJeSpieler: mittel(s.map((x) => x.erschoepfungsBremsen)),
      verletzungen: s.reduce((a, x) => a + x.verletzungen, 0),
      ueberlastungenJeSpieler: mittel(s.map((x) => x.ueberlastungen)),
      erwartungPerz: mittel(s.filter((x) => x.erwartungPerzMittel != null).map((x) => x.erwartungPerzMittel as number)),
      leistungPerz: mittel(s.filter((x) => x.leistungPerzMittel != null).map((x) => x.leistungPerzMittel as number)),
      moral: mittel(s.filter((x) => x.moral != null).map((x) => x.moral as number)),
      teileJeSpieler: Object.fromEntries(Object.entries(summe).map(([k, v]) => [k, r1(v / Math.max(1, s.length))])),
    };
  });
  // Punkte-Rang (1 = beste).
  const nachPunkten = [...teamZeilen].filter((z) => z.punkte != null).sort((a, b) => (b.punkte as number) - (a.punkte as number));
  const rangVon = new Map(nachPunkten.map((z, i) => [z.teamId, i + 1]));
  const liga = teamZeilen.filter((z) => !z.mensch);

  console.log(`Spielstand ${save.saveId}, ${seasonId}, ${reihenfolge.length} Spieltage, ${alle.length} Spieler mit Verlauf; mittlere |Abweichung| der Zerlegung ${r2(pruefAbw / Math.max(1, pruefN))}`);
  console.log("\nRegression zur Mitte: mittleres Residuum und Form-Ziel je Erwartungs-Quintil (alle Einsaetze der Saison)");
  for (const bin of ["0", "1", "2", "3", "4"]) {
    console.log(`  Erwartung ${Number(bin) * 20}-${Number(bin) * 20 + 20} %: n=${binR[bin]?.length ?? 0}, Residuum ${r2(mittel(binR[bin] ?? []))}, Ziel ${r1(mittel(binZiel[bin] ?? []))}`);
  }
  const zeige = (z: (typeof teamZeilen)[number]) =>
    `${z.teamId.padEnd(5)} ${z.mensch ? "MENSCH" : "KI    "} Kader ${String(z.kader).padStart(2)} Rang ${String(rangVon.get(z.teamId) ?? "-").padStart(2)} | Form Ø ${r1(z.formMittel)} Ende ${r1(z.formEnde)} schlecht ${Math.round(z.anteilSchlecht * 100)} % | Einsaetze/Sp ${r1(z.einsaetzeJeSpieler)} Bremsen/Sp ${r1(z.erschoepfungsBremsenJeSpieler)} Verl ${z.verletzungen} Ueberl/Sp ${r1(z.ueberlastungenJeSpieler)} | Erw ${r1(z.erwartungPerz)} Leist ${r1(z.leistungPerz)} Moral ${r1(z.moral)} | Teile ${JSON.stringify(z.teileJeSpieler)}`;
  console.log("\nTeams nach Form-Mittel:");
  for (const z of [...teamZeilen].sort((a, b) => a.formMittel - b.formMittel)) console.log("  " + zeige(z));
  console.log(`\nKI-Liga Mittel: Form ${r1(mittel(liga.map((z) => z.formMittel)))}, schlecht ${Math.round(mittel(liga.map((z) => z.anteilSchlecht)) * 100)} %, Einsaetze/Sp ${r1(mittel(liga.map((z) => z.einsaetzeJeSpieler)))}, Kader ${r1(mittel(liga.map((z) => z.kader)))}`);
  const kiTeile = leer();
  for (const z of liga) for (const k of Object.keys(kiTeile) as (keyof Teile)[]) kiTeile[k] += (z.teileJeSpieler as Record<string, number>)[k] / liga.length;
  console.log("  Teile je Spieler (KI-Mittel):", JSON.stringify(Object.fromEntries(Object.entries(kiTeile).map(([k, v]) => [k, r1(v)]))));

  for (const teamId of menschTeams) {
    console.log(`\nSpieler ${teamId}:`);
    for (const s of alle.filter((x) => x.teamId === teamId).sort((a, b) => a.formMittel - b.formMittel)) {
      console.log(`  ${s.name.padEnd(22)} Form Ø ${r1(s.formMittel)} Ende ${s.formEnde} schlecht ${Math.round(s.anteilSchlecht * 100)} % Eins ${s.einsaetze}/${s.tage} Brems ${s.erschoepfungsBremsen} Verl ${s.verletzungen} Ueb ${s.ueberlastungen} Erw ${s.erwartungPerzMittel == null ? "-" : r1(s.erwartungPerzMittel)} Leist ${s.leistungPerzMittel == null ? "-" : r1(s.leistungPerzMittel)} Moral ${s.moral ?? "-"} | ${JSON.stringify(Object.fromEntries(Object.entries(s.teile).map(([k, v]) => [k, r1(v)])))}`);
    }
  }
  // Korrelation Form-Mittel ~ Erwartung je Spieler (Liga): wird Staerke bestraft?
  const mitX = alle.filter((s) => s.erwartungPerzMittel != null && s.einsaetze >= 5);
  const korr = (a: number[], b: number[]) => {
    const ma = mittel(a), mb = mittel(b);
    let num = 0, da = 0, db = 0;
    for (let i = 0; i < a.length; i++) { num += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; }
    return num / Math.sqrt(da * db);
  };
  console.log(`\nKorrelation Form-Mittel ~ mittleres Erwartungs-Perzentil (Spieler mit >= 5 Einsaetzen, n=${mitX.length}): ${r2(korr(mitX.map((s) => s.formMittel), mitX.map((s) => s.erwartungPerzMittel as number)))}`);
  console.log(`Korrelation Form-Mittel ~ Einsaetze (alle Spieler, n=${alle.length}): ${r2(korr(alle.map((s) => s.formMittel), alle.map((s) => s.einsaetze)))}`);
  console.log(`Korrelation Team-Form ~ Team-Punkte (n=${nachPunkten.length}): ${r2(korr(nachPunkten.map((z) => z.formMittel), nachPunkten.map((z) => z.punkte as number)))}`);

  const out = arg("--out");
  if (out) fs.writeFileSync(out, JSON.stringify({ saveId: save.saveId, seasonId, binR: Object.fromEntries(Object.entries(binR).map(([k, v]) => [k, mittel(v)])), teams: teamZeilen.map((z) => ({ ...z, rang: rangVon.get(z.teamId) ?? null })), spieler: alle }, null, 1));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
