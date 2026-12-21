/* eslint-disable no-console */
/**
 * SPIELER-VERFOLGUNG fuer `scripts/marktwert-mehrsaisons.ts` (21.12.): haelt zu jedem Saisonstart fuer ALLE Spieler der Welt (eigene Kader, Auslandsklubs, freier Pool) fest,
 * wie sich Staerke, Eignungspunkte (Summe der zwoelf Attribute), Leistungswert, Marktwert und Gehalt aendern, gruppiert nach Alter (jung bis 23, mittel 24 bis 29, alt ab 30)
 * und Marktwert-Klasse; dazu Einsaetze und Player Points der Saison. Nur Lesen, aendert nichts am Spielstand.
 *
 * Wichtig fuer die Deutung:
 * - Ein Stand gilt nach dem ersten gewerteten Spieltag der Saison (Entwicklung des Saisonwechsels ist drin, ein Zwanzigstel Training der neuen Saison auch).
 * - Wiedergeburten (Alter faellt, Karriereende) sind neue Leben und zaehlen nicht in die Entwicklung; sie stehen getrennt.
 * - Verletzungsfolgen sind im Spiel noch nicht gebaut; der Bericht stellt die im Konzept erwartete Zusatzregression daneben.
 */
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { marktwertFuer, staerkeVon } from "@/lib/marktwert/marktwert-spielstand";
import type { GameState, PlayerGeneratorAttributeName } from "@/lib/data/olyDataTypes";

export type Ort = "Kader" | "Ausland" | "Pool";

export type SpielerStand = {
  id: string;
  name: string;
  ort: Ort;
  klub: string | null;
  alter: number | null;
  staerke: number | null;
  attr: number | null;
  lw: number;
  mw: number;
  gehalt: number | null;
};

export type SpielerSaison = { einsaetze: number; pp: number };

const ATTRIBUTE: PlayerGeneratorAttributeName[] = [
  "power", "health", "stamina", "speed", "dexterity", "awareness", "intelligence", "determination", "will", "charisma", "spirit", "torment",
];

function attributSumme(p: { attributeSheetStats?: unknown }): number | null {
  const s = p.attributeSheetStats as Partial<Record<PlayerGeneratorAttributeName, number>> | undefined | null;
  if (!s) return null;
  let summe = 0;
  for (const a of ATTRIBUTE) {
    const x = s[a];
    if (typeof x !== "number" || !Number.isFinite(x)) return null;
    summe += x;
  }
  return summe;
}

/** Alle Spieler des Spielstands zu einem Zeitpunkt. */
export function erfasseSpieler(gs: GameState): Map<string, SpielerStand> {
  const kader = new Map<string, { team: string; gehalt: number | null }>();
  for (const r of gs.rosters ?? []) kader.set(r.playerId, { team: r.teamId, gehalt: typeof r.salary === "number" ? r.salary : null });
  const ausland = new Map<string, { klub: string; gehalt: number }>();
  for (const t of gs.schattenWelt?.teams ?? []) for (const v of t.spieler) ausland.set(v.p, { klub: t.id, gehalt: v.g });
  const aus = new Map<string, SpielerStand>();
  for (const p of gs.players) {
    const k = kader.get(p.id);
    const a = ausland.get(p.id);
    aus.set(p.id, {
      id: p.id,
      name: p.name,
      ort: k ? "Kader" : a ? "Ausland" : "Pool",
      klub: k?.team ?? a?.klub ?? null,
      alter: alterVonSpieler(gs as never, p.id),
      staerke: staerkeVon(p),
      attr: attributSumme(p),
      lw: p.marketValue ?? 0,
      mw: marktwertFuer(gs, p),
      gehalt: k ? k.gehalt : a ? a.gehalt : null,
    });
  }
  return aus;
}

/** Saisonzahlen aus dem Saison-Schnappschuss (eigene Kader). */
export function saisonAusSchnappschuss(gs: GameState, seasonId: string): Map<string, SpielerSaison> {
  const snap = (gs.seasonState.seasonSnapshots ?? []).find((s) => s.seasonId === seasonId);
  const aus = new Map<string, SpielerSaison>();
  for (const r of snap?.playerPerformances ?? []) {
    const alt = aus.get(r.playerId);
    aus.set(r.playerId, { einsaetze: (alt?.einsaetze ?? 0) + (r.appearances ?? 0), pp: (alt?.pp ?? 0) + (r.pps ?? r.totalPoints ?? 0) });
  }
  return aus;
}

/** Saisonzahlen der Auslands-Schnellwertung (Kennung, Summe PP, Einsaetze, bester Einsatz). */
export function saisonAusAuslandWertung(spieler: Array<[string, number, number, number]> | undefined | null): Map<string, SpielerSaison> {
  const aus = new Map<string, SpielerSaison>();
  for (const z of spieler ?? []) aus.set(z[0], { einsaetze: z[2], pp: z[1] });
  return aus;
}

export function saisonNummer(gs: GameState): number | null {
  return getCurrentSeasonNumber(gs);
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------

type Uebergang = {
  von: number;
  id: string;
  name: string;
  ort: Ort;
  alterGruppe: "jung ≤23" | "mittel 24–29" | "alt 30+";
  klasse: string;
  alter: number;
  dStaerke: number;
  dAttr: number;
  dLw: number;
  dMw: number;
  lwProzent: number;
  mwProzent: number;
  vorher: SpielerStand;
  nachher: SpielerStand;
  saison: SpielerSaison | null;
};

const ALTER_GRUPPEN = ["jung ≤23", "mittel 24–29", "alt 30+"] as const;
const KLASSEN = ["Spitze (obere 10 %)", "Oben (10–35 %)", "Mitte (35–70 %)", "Unten (untere 30 %)"] as const;

const mittel = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const f = (x: number, n = 2) => (Number.isFinite(x) ? x.toFixed(n) : "–");
const vz = (x: number, n = 2) => (Number.isFinite(x) ? (x > 0 ? "+" : "") + x.toFixed(n) : "–");
function quantil(xs: number[], q: number): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const i = (s.length - 1) * q;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return s[lo]! + (s[hi]! - s[lo]!) * (i - lo);
}
const alterGruppeVon = (a: number) => (a <= 23 ? ALTER_GRUPPEN[0] : a <= 29 ? ALTER_GRUPPEN[1] : ALTER_GRUPPEN[2]);

/** Klassengrenzen nach Marktwert aus der ganzen Welt eines Standes (Rang, nicht fester Wert, damit sich die Gruppen ueber Saisons vergleichen lassen). */
function klassenGrenzen(stand: Map<string, SpielerStand>): { g90: number; g65: number; g30: number } {
  const mw = [...stand.values()].map((s) => s.mw);
  return { g90: quantil(mw, 0.9), g65: quantil(mw, 0.65), g30: quantil(mw, 0.3) };
}
function klasseVon(mw: number, g: { g90: number; g65: number; g30: number }): string {
  return mw >= g.g90 ? KLASSEN[0] : mw >= g.g65 ? KLASSEN[1] : mw >= g.g30 ? KLASSEN[2] : KLASSEN[3];
}

export type Eingabe = {
  staende: Array<{ saisonNummer: number; spieler: Map<string, SpielerStand> }>;
  /** Je Saison (Index = Stand, dessen Saison gemeint ist): Zahlen aus Schnappschuss und Auslandswertung. */
  saisonen: Array<{ kader: Map<string, SpielerSaison>; ausland: Map<string, SpielerSaison> | null }>;
  /** Konzept-Zusatzregression Verletzung (Stärke je Spieler und Saison, bleibender Teil). */
  verletzungSaison: number;
  verletzungBleibend: number;
};

export function baueBericht(e: Eingabe): { zeilen: string[]; csv: string } {
  const z: string[] = [];
  const uebergaenge: Uebergang[] = [];
  const wiedergeburten: Array<{ von: number; stand0: SpielerStand; stand1: SpielerStand }> = [];
  const verschwunden: number[] = [];
  const grenzenJe: Array<ReturnType<typeof klassenGrenzen>> = [];

  for (let t = 0; t + 1 < e.staende.length; t++) {
    const a = e.staende[t]!.spieler;
    const b = e.staende[t + 1]!.spieler;
    const g = klassenGrenzen(a);
    grenzenJe.push(g);
    let weg = 0;
    for (const [id, s0] of a) {
      const s1 = b.get(id);
      if (!s1) {
        weg++;
        continue;
      }
      if (s0.alter == null || s1.alter == null || s0.staerke == null || s1.staerke == null || s0.attr == null || s1.attr == null) continue;
      if (s1.alter < s0.alter) {
        wiedergeburten.push({ von: t, stand0: s0, stand1: s1 });
        continue;
      }
      const saison = e.saisonen[t]!;
      uebergaenge.push({
        von: t,
        id,
        name: s0.name,
        ort: s0.ort,
        alterGruppe: alterGruppeVon(s0.alter),
        klasse: klasseVon(s0.mw, g),
        alter: s0.alter,
        dStaerke: s1.staerke - s0.staerke,
        dAttr: s1.attr - s0.attr,
        dLw: s1.lw - s0.lw,
        dMw: s1.mw - s0.mw,
        lwProzent: s0.lw > 0 ? (s1.lw / s0.lw - 1) * 100 : NaN,
        mwProzent: s0.mw > 0 ? (s1.mw / s0.mw - 1) * 100 : NaN,
        vorher: s0,
        nachher: s1,
        saison: s0.ort === "Kader" ? (saison.kader.get(id) ?? null) : s0.ort === "Ausland" ? (saison.ausland?.get(id) ?? null) : null,
      });
    }
    verschwunden.push(weg);
  }

  const n = e.staende.length - 1;
  z.push(`## 1. Gesamtbilanz aller Spieler (Neutralität)\n`);
  z.push(
    `Alle Spieler der Welt (eigene 40 Kader, Auslandsklubs, freier Pool), Stand je nach dem ersten Spieltag der Saison. Ort = wo der Spieler zu **Beginn** der Saison stand. ` +
      `„ΔStärke“ ist die Änderung der Anzeige-Stärke (Gesamtwert), „ΔEignung“ die Änderung der Attributsumme (zwölf Attribute, Punkte). Wiedergeburten (neues Leben) sind herausgenommen und stehen unten extra.\n`,
  );
  z.push(`| Saison→ | Gruppe | n | Ø ΔStärke | Ø ΔEignung | Ø ΔLW % | Ø ΔMW % | Anteil ≥+3 | Anteil ≤−3 | Anteil mit Veränderung |`);
  z.push(`|---|---|---|---|---|---|---|---|---|---|`);
  const zeileGesamt = (label: string, gruppe: string, xs: Uebergang[]) => {
    if (!xs.length) return;
    const ds = xs.map((x) => x.dStaerke);
    z.push(
      `| ${label} | ${gruppe} | ${xs.length} | ${vz(mittel(ds))} | ${vz(mittel(xs.map((x) => x.dAttr)))} | ${vz(mittel(xs.map((x) => x.lwProzent).filter(Number.isFinite)), 1)} | ${vz(mittel(xs.map((x) => x.mwProzent).filter(Number.isFinite)), 1)} | ${f((ds.filter((d) => d >= 3).length / ds.length) * 100, 0)} % | ${f((ds.filter((d) => d <= -3).length / ds.length) * 100, 0)} % | ${f((xs.filter((x) => x.dAttr !== 0).length / xs.length) * 100, 0)} % |`,
    );
  };
  for (let t = 0; t < n; t++) {
    const je = uebergaenge.filter((x) => x.von === t);
    const label = `S${e.staende[t]!.saisonNummer}→S${e.staende[t + 1]!.saisonNummer}`;
    zeileGesamt(label, "**alle**", je);
    for (const ort of ["Kader", "Ausland", "Pool"] as Ort[]) zeileGesamt(label, ort, je.filter((x) => x.ort === ort));
  }
  zeileGesamt("alle Übergänge", "**alle**", uebergaenge);
  for (const ort of ["Kader", "Ausland", "Pool"] as Ort[]) zeileGesamt("alle Übergänge", ort, uebergaenge.filter((x) => x.ort === ort));

  z.push(`\n**Wiedergeburten und Verschwundene (nicht in den Zahlen oben):**\n`);
  z.push(`| Saison→ | Wiedergeburten (neues Leben) | Ø Stärke vorher | Ø Stärke nachher | davon aus Kader | Ausland | Pool | Spieler nicht mehr in der Welt |`);
  z.push(`|---|---|---|---|---|---|---|---|`);
  for (let t = 0; t < n; t++) {
    const w = wiedergeburten.filter((x) => x.von === t);
    z.push(
      `| S${e.staende[t]!.saisonNummer}→S${e.staende[t + 1]!.saisonNummer} | ${w.length} | ${f(mittel(w.map((x) => x.stand0.staerke ?? NaN).filter(Number.isFinite)), 1)} | ${f(mittel(w.map((x) => x.stand1.staerke ?? NaN).filter(Number.isFinite)), 1)} | ${w.filter((x) => x.stand0.ort === "Kader").length} | ${w.filter((x) => x.stand0.ort === "Ausland").length} | ${w.filter((x) => x.stand0.ort === "Pool").length} | ${verschwunden[t]} |`,
    );
  }

  z.push(`\n**Welt-Bilanz mit Wiedergeburten (Ø Stärke aller Spieler je Stand und was die Veränderung ausmacht):**\n`);
  z.push(`| Stand | Ø Stärke Welt | Kader | Ausland | Pool | Veränderung zur Vorsaison | davon Entwicklung | davon Wiedergeburten |`);
  z.push(`|---|---|---|---|---|---|---|---|`);
  e.staende.forEach((st, t) => {
    const alle = [...st.spieler.values()].filter((x) => x.staerke != null);
    const ortMittel = (o: Ort) => mittel(alle.filter((x) => x.ort === o).map((x) => x.staerke!));
    let delta = "–";
    let dEntw = "–";
    let dWieder = "–";
    if (t > 0) {
      const je = uebergaenge.filter((x) => x.von === t - 1);
      const wb = wiedergeburten.filter((x) => x.von === t - 1);
      const gesamt = Math.max(1, e.staende[t - 1]!.spieler.size);
      const sumE = je.reduce((a, x) => a + x.dStaerke, 0);
      const sumW = wb.reduce((a, x) => a + ((x.stand1.staerke ?? 0) - (x.stand0.staerke ?? 0)), 0);
      dEntw = vz(sumE / gesamt);
      dWieder = vz(sumW / gesamt);
      delta = vz((sumE + sumW) / gesamt);
    }
    z.push(`| S${st.saisonNummer} | ${f(mittel(alle.map((x) => x.staerke!)))} | ${f(ortMittel("Kader"), 1)} | ${f(ortMittel("Ausland"), 1)} | ${f(ortMittel("Pool"), 1)} | ${delta} | ${dEntw} | ${dWieder} |`);
  });
  z.push(`\nOrt wie am jeweiligen Saisonstart; die Zusammensetzung von Kader, Ausland und Pool ändert sich durch Wechsel, deshalb sind die Orts-Mittel keine reine Entwicklung. „Veränderung“ rechnet über alle Spieler, die in beiden Ständen da sind.\n`);

  z.push(`\n**Klassengrenzen (Marktwert je Saisonstart, Rang in der ganzen Welt):**\n`);
  z.push(`| Stand | Spitze ab (obere 10 %) | Oben ab (65 %) | Mitte ab (30 %) |`);
  z.push(`|---|---|---|---|`);
  grenzenJe.forEach((g, t) => z.push(`| S${e.staende[t]!.saisonNummer} | ${f(g.g90, 1)} | ${f(g.g65, 1)} | ${f(g.g30, 1)} |`));

  // 2. Verteilung je Gruppe
  z.push(`\n## 2. Verteilung je Gruppe (Alter × Marktwert-Klasse), alle Übergänge zusammen\n`);
  z.push(`Die Gruppe richtet sich nach Alter und Marktwert zu Beginn der Saison. Spanne = 5. und 95. Perzentil der ΔStärke; Min/Max sind die Ausreißer.\n`);
  z.push(`| Alter | MW-Klasse | n | Ø ΔStärke | P5 / Median / P95 | Min / Max | Ø ΔEignung | Ø ΔLW % | Ø ΔMW % | Ø Gehalt vorher (mit Vertrag) |`);
  z.push(`|---|---|---|---|---|---|---|---|---|---|`);
  for (const ag of ALTER_GRUPPEN) {
    for (const kl of KLASSEN) {
      const xs = uebergaenge.filter((x) => x.alterGruppe === ag && x.klasse === kl);
      if (!xs.length) continue;
      const ds = xs.map((x) => x.dStaerke);
      const gehaelter = xs.map((x) => x.vorher.gehalt ?? NaN).filter(Number.isFinite);
      z.push(
        `| ${ag} | ${kl} | ${xs.length} | ${vz(mittel(ds))} | ${vz(quantil(ds, 0.05), 1)} / ${vz(quantil(ds, 0.5), 1)} / ${vz(quantil(ds, 0.95), 1)} | ${vz(Math.min(...ds), 1)} / ${vz(Math.max(...ds), 1)} | ${vz(mittel(xs.map((x) => x.dAttr)), 1)} | ${vz(mittel(xs.map((x) => x.lwProzent).filter(Number.isFinite)), 1)} | ${vz(mittel(xs.map((x) => x.mwProzent).filter(Number.isFinite)), 1)} | ${f(mittel(gehaelter), 1)} |`,
      );
    }
  }
  z.push(`\nNur nach Alter (alle Klassen), je Übergang:\n`);
  z.push(`| Saison→ | Alter | n | Ø ΔStärke | P5 / P95 | Ø ΔLW % | Ø ΔMW % |`);
  z.push(`|---|---|---|---|---|---|---|`);
  for (let t = 0; t < n; t++) {
    for (const ag of ALTER_GRUPPEN) {
      const xs = uebergaenge.filter((x) => x.von === t && x.alterGruppe === ag);
      if (!xs.length) continue;
      const ds = xs.map((x) => x.dStaerke);
      z.push(
        `| S${e.staende[t]!.saisonNummer}→S${e.staende[t + 1]!.saisonNummer} | ${ag} | ${xs.length} | ${vz(mittel(ds))} | ${vz(quantil(ds, 0.05), 1)} / ${vz(quantil(ds, 0.95), 1)} | ${vz(mittel(xs.map((x) => x.lwProzent).filter(Number.isFinite)), 1)} | ${vz(mittel(xs.map((x) => x.mwProzent).filter(Number.isFinite)), 1)} |`,
      );
    }
  }

  // 3. Gewinner / Verlierer
  const einzel = (xs: Uebergang[]) =>
    xs
      .map(
        (x) =>
          `| ${x.name} | S${e.staende[x.von]!.saisonNummer} | ${x.alter} | ${x.ort} | ${f(x.vorher.staerke ?? NaN, 1)} → ${f(x.nachher.staerke ?? NaN, 1)} (**${vz(x.dStaerke, 1)}**) | ${vz(x.dAttr, 0)} | ${f(x.vorher.lw, 1)} → ${f(x.nachher.lw, 1)} | ${f(x.vorher.mw, 1)} → ${f(x.nachher.mw, 1)} (${vz(x.mwProzent, 0)} %) | ${x.vorher.gehalt != null ? f(x.vorher.gehalt, 1) : "–"} → ${x.nachher.gehalt != null ? f(x.nachher.gehalt, 1) : "–"} |`,
      )
      .join("\n");
  const kopf = `| Spieler | Saison | Alter | Ort | Stärke | ΔEignung | Leistungswert | Marktwert | Gehalt |\n|---|---|---|---|---|---|---|---|---|`;
  const sortiert = [...uebergaenge].sort((a, b) => b.dStaerke - a.dStaerke);
  z.push(`\n## 3. Heftigste Gewinner und Verlierer (einzelne Saison-Übergänge)\n`);
  z.push(`**Größte Gewinner (Top 15):**\n\n${kopf}\n${einzel(sortiert.slice(0, 15))}`);
  z.push(`\n**Größte Verlierer (Top 15):**\n\n${kopf}\n${einzel(sortiert.slice(-15).reverse())}`);

  // 4. Kohorte
  if (e.staende.length >= 2) {
    const a = e.staende[0]!.spieler;
    const b = e.staende[e.staende.length - 1]!.spieler;
    const g0 = klassenGrenzen(a);
    const gelebt = new Set(wiedergeburten.map((w) => w.stand0.id));
    const kohorte = [...a.values()]
      .filter((s0) => !gelebt.has(s0.id) && b.has(s0.id) && s0.alter != null && s0.staerke != null && b.get(s0.id)!.staerke != null && b.get(s0.id)!.alter! >= s0.alter)
      .map((s0) => {
        const s1 = b.get(s0.id)!;
        return { s0, s1, ag: alterGruppeVon(s0.alter!), kl: klasseVon(s0.mw, g0), d: s1.staerke! - s0.staerke!, mwP: s0.mw > 0 ? (s1.mw / s0.mw - 1) * 100 : NaN, lwP: s0.lw > 0 ? (s1.lw / s0.lw - 1) * 100 : NaN };
      });
    z.push(`\n## 4. Dieselben Spieler über ${e.staende.length - 1} Saisons (Kohorte vom ersten Stand, ohne Wiedergeburten)\n`);
    z.push(`| Alter (Start) | MW-Klasse (Start) | n | Ø ΔStärke gesamt | P5 / P95 | Min / Max | Ø ΔLW % | Ø ΔMW % |`);
    z.push(`|---|---|---|---|---|---|---|---|`);
    for (const ag of ALTER_GRUPPEN) {
      for (const kl of KLASSEN) {
        const xs = kohorte.filter((x) => x.ag === ag && x.kl === kl);
        if (!xs.length) continue;
        const ds = xs.map((x) => x.d);
        z.push(
          `| ${ag} | ${kl} | ${xs.length} | ${vz(mittel(ds))} | ${vz(quantil(ds, 0.05), 1)} / ${vz(quantil(ds, 0.95), 1)} | ${vz(Math.min(...ds), 1)} / ${vz(Math.max(...ds), 1)} | ${vz(mittel(xs.map((x) => x.lwP).filter(Number.isFinite)), 1)} | ${vz(mittel(xs.map((x) => x.mwP).filter(Number.isFinite)), 1)} |`,
        );
      }
    }
    z.push(`\nKohorte nach Ort am Start:\n`);
    z.push(`| Ort (Start) | n | Ø ΔStärke gesamt | Ø ΔLW % | Ø ΔMW % |`);
    z.push(`|---|---|---|---|---|`);
    for (const ort of ["Kader", "Ausland", "Pool"] as Ort[]) {
      const xs = kohorte.filter((x) => x.s0.ort === ort);
      if (xs.length) z.push(`| ${ort} | ${xs.length} | ${vz(mittel(xs.map((x) => x.d)))} | ${vz(mittel(xs.map((x) => x.lwP).filter(Number.isFinite)), 1)} | ${vz(mittel(xs.map((x) => x.mwP).filter(Number.isFinite)), 1)} |`);
    }
  }

  // 5. PP pro Gehalt
  z.push(`\n## 5. Player Points je Gehalt, nach Marktwert-Klasse (Stamm gegen Ersatz)\n`);
  z.push(
    `Nur Spieler mit Vertrag und Saisonzahlen: eigene Kader (PP aus dem Saison-Schnappschuss) und, wo vorhanden, Auslandsklubs (Schnellwertung, andere Skala, deshalb getrennt). ` +
      `**Stamm** = Einsätze mindestens halb so viele wie der Spieler mit den meisten Einsätzen der Saison in seiner Gruppe, **Ersatz** = weniger. Gehalt = Jahresgehalt zu Saisonbeginn, PP = Summe der Saison. „PP je 1 C Gehalt“ = Summe PP durch Summe Gehalt.\n`,
  );
  const ppTabelle = (ort: Ort, label: string) => {
    const mitDaten = uebergaenge.filter((x) => x.ort === ort && x.saison != null && x.vorher.gehalt != null && x.vorher.gehalt > 0);
    if (!mitDaten.length) {
      z.push(`*${label}: keine Saisonzahlen vorhanden.*\n`);
      return;
    }
    z.push(`**${label}**\n`);
    z.push(`| MW-Klasse | Rolle | n | Ø Einsätze | Ø PP | Ø Gehalt | PP je 1 C Gehalt |`);
    z.push(`|---|---|---|---|---|---|---|`);
    const maxEins = new Map<number, number>();
    for (const x of mitDaten) maxEins.set(x.von, Math.max(maxEins.get(x.von) ?? 0, x.saison!.einsaetze));
    for (const kl of KLASSEN) {
      for (const rolle of ["Stamm", "Ersatz"] as const) {
        const xs = mitDaten.filter((x) => x.klasse === kl && (x.saison!.einsaetze >= 0.5 * (maxEins.get(x.von) ?? 1) ? "Stamm" : "Ersatz") === rolle);
        if (!xs.length) continue;
        const sumPp = xs.reduce((s, x) => s + x.saison!.pp, 0);
        const sumG = xs.reduce((s, x) => s + (x.vorher.gehalt ?? 0), 0);
        z.push(`| ${kl} | ${rolle} | ${xs.length} | ${f(mittel(xs.map((x) => x.saison!.einsaetze)), 1)} | ${f(mittel(xs.map((x) => x.saison!.pp)), 1)} | ${f(sumG / xs.length, 1)} | ${f(sumPp / sumG, 2)} |`);
      }
    }
    z.push("");
  };
  ppTabelle("Kader", "Eigene Kader");
  ppTabelle("Ausland", "Auslandsklubs (Schnellwertung)");
  z.push(`Hinweis: Im Auslands-Block stehen Spieler nur, wenn die Auslandswertung (Stempel \`schattenWertung\`) im Spiel lief.\n`);

  // 6. Verletzung
  const dKader = mittel(uebergaenge.filter((x) => x.ort === "Kader").map((x) => x.dStaerke));
  const dAlle = mittel(uebergaenge.map((x) => x.dStaerke));
  z.push(`## 6. Verletzungsfolgen (noch nicht im Spiel) – Erwartung neben der Messung\n`);
  z.push(
    `Im Konzept ist eine Zusatzregression durch Verletzungen vorgesehen: **${vz(-e.verletzungSaison)} Stärke je Spieler und Saison, bleibend ${vz(-e.verletzungBleibend)}** (Annahme: gleiche Einheit wie ΔStärke hier). Gemessen wurde **ohne** Verletzungsfolgen:\n`,
  );
  z.push(`| | Ø ΔStärke gemessen | mit Verletzung (Saison) | mit Verletzung (bleibend) |`);
  z.push(`|---|---|---|---|`);
  z.push(`| Eigene Kader | ${vz(dKader)} | ${vz(dKader - e.verletzungSaison)} | ${vz(dKader - e.verletzungBleibend)} |`);
  z.push(`| Ganze Welt | ${vz(dAlle)} | ${vz(dAlle - e.verletzungSaison)} | ${vz(dAlle - e.verletzungBleibend)} |`);
  z.push(`\nWenn die Welt „möglichst neutral“ bleiben soll, müsste der Ausgleich also bei etwa ${vz(e.verletzungSaison)} (Saison) bzw. ${vz(e.verletzungBleibend)} (bleibend) Stärke je Spieler und Saison liegen.\n`);

  // CSV
  const zeilen = ["saison;id;name;ort;klub;alter;staerke;attr;lw;mw;gehalt;einsaetze;pp"];
  e.staende.forEach((st, t) => {
    for (const s of st.spieler.values()) {
      const sa = t < e.saisonen.length ? (s.ort === "Kader" ? e.saisonen[t]!.kader.get(s.id) : s.ort === "Ausland" ? e.saisonen[t]!.ausland?.get(s.id) : null) : null;
      zeilen.push(
        [st.saisonNummer, s.id, s.name.replace(/;/g, ","), s.ort, s.klub ?? "", s.alter ?? "", f(s.staerke ?? NaN, 2), s.attr ?? "", f(s.lw, 2), f(s.mw, 2), s.gehalt != null ? f(s.gehalt, 2) : "", sa?.einsaetze ?? "", sa ? f(sa.pp, 1) : ""].join(";"),
      );
    }
  });
  return { zeilen: z, csv: zeilen.join("\n") + "\n" };
}
