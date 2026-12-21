/**
 * BILANZ DER SCHATTEN-WELT (20.12.2026, Doku `docs/regeln/schatten-welt.md` Abschnitt „Bilanz und Wächter“).
 *
 * Chris 20.12.: Das Ausland darf keine Halde werden (keine 40er-Kader, nicht alle Stars in einem Kontinent, keine Klubs ohne Platz oder Geld),
 * soll aber DYNAMISCH bleiben: mehrere hundert Wechsel, Stars brauchen ein Zuhause in den Top-Ligen, begrenzt durch saubere Wirtschaft statt durch
 * feste Kappen. Dieses Modul MISST nur: es liest die Welt, schreibt nichts und rechnet nichts um. Abnehmer: Wächter-Test
 * (`tests/schatten-bilanz.test.ts`) und Skript `scripts/schatten/bilanz.ts`.
 *
 * HARTE Regeln (`verstoesse`) sind nur Dinge, die nie stimmen dürfen, egal wie die Zahlen später gestellt werden:
 *  - kein Spieler in zwei Klubs und keiner gleichzeitig bei uns und im Ausland,
 *  - kein Klub über dem Höchstkader unserer Teams (`WAECHTER_KADER_MAX`, 16 mit der Regel „plus2“): im Ausland gilt dieselbe Regel wie bei uns,
 *  - Wirtschaft: Gehaltssumme nicht über den Einnahmen, Kasse nicht tiefer als `WAECHTER_KASSE_MIN` × Einnahmen im Minus (keine Schuldenspirale).
 * Alles andere ist ein HINWEIS (`warnungen`), weil es Stellschrauben sind, die Chris festlegt (Kappe, Verkaufs-Deckel, Kadergröße darunter,
 * Verteilung der Spitze): Top-6-Kappe überschritten, Deckel der Angebote erreicht, Kader unter dem Pflichtkader, ein Kontinent hält die Hälfte der
 * Spitze, unsere Teams halten weniger als die Hälfte ihres Platzanteils, Spitzenspieler ohne Verein.
 */
import type { AuslandsAngebotRecord, KontinentId, SchattenTeamStamm, SchattenWeltDaten } from "./schatten-typen";
import {
  AUSLAND_MAX_ANGEBOTE_JE_TEAM,
  AUSLAND_MAX_VERKAUF_JE_TEAM,
  AUSLAND_MAX_VERKAUF_LIGA,
  AUSLAND_VOLUMEN_ANTEIL,
  KADER_MIN_UEBERSTAERKE,
  UEBERSTAERKE,
} from "./schatten-parameter";
import { kappeVon, einnahmenVon, KONTINENTE, summeBesteSechs } from "./schatten-kern";
import { kaderGrenzenFuerPlus } from "@/lib/resolve/kader-regel";

/** Wo ein Spieler steht: bei uns, in einem Kontinent des Auslands oder ohne Verein. */
export type Ort = "uns" | KontinentId | "frei";
export const ORTE: readonly Ort[] = ["uns", ...KONTINENTE, "frei"];

export type BilanzEingabe = {
  welt: SchattenWeltDaten;
  stamm: ReadonlyArray<Pick<SchattenTeamStamm, "id" | "kontinent" | "ligaStufe" | "ruf">>;
  /** ALLE Spieler des Spiels mit Marktwert (nicht nur die im Ausland). */
  spieler: ReadonlyArray<{ id: string; mw: number }>;
  /** Spieler, die bei einem unserer Teams unter Vertrag stehen. */
  besetzt: ReadonlySet<string>;
  /** Top-6-Marktwertsumme unseres besten Teams (Bezug der Kappe). */
  unserBestes6: number;
  /** Summe der Marktwerte aller unserer Kader (Bezug des Volumen-Deckels). Fehlt sie, wird der Volumen-Deckel nicht geprüft. */
  unsereKaderSumme?: number;
  /** Angebote an unsere Teams (`seasonState.auslandsAngebotListe`), alle Saisons; ausgewertet wird `angebotSaison` (sonst alle zusammen je Saison). */
  angebote?: readonly AuslandsAngebotRecord[];
  /** Nur diese Saisonkennung der Angebote prüfen und zählen (z. B. `season-3`). */
  angebotSaison?: string;
  /** Höchstkader, über dem ein Klub als Verstoß zählt. Standard `WAECHTER_KADER_MAX` (16); mit Stempel `auslandKader` 18 (16 + 2 Entwicklungsplätze, `KADER_MAX_GEBIET`). */
  kaderMax?: number;
  /** Zahl unserer Teams (für den Hinweis, ob unsere Ligen ihren fairen Anteil der Spitze halten). Fehlt sie, entfällt der Hinweis. */
  unsereTeams?: number;
  /** Größen der Spitzengruppen (Standard 100 und 300). */
  topGroessen?: readonly number[];
};

export type BilanzZeile = {
  kontinent: KontinentId;
  liga: 1 | 2;
  klubs: number;
  spieler: number;
  kaderSchnitt: number;
  kaderMin: number;
  kaderMax: number;
  /** Klubs über dem Höchstkader unserer Teams (muss 0 sein) und unter unserem Pflichtkader (Hinweis). */
  ueberMax: number;
  unterMin: number;
  imMinus: number;
  /** Größte Top-6-Summe eines Klubs geteilt durch SEINE Kappe (1,0 = genau an der Kappe) und Zahl der Klubs über der Kappe bzw. über der Rückfederungs-Grenze. */
  kappeMax: number;
  ueberKappe: number;
  ueberGrenze: number;
  /** Zahl der Spieler der Spitzengruppen (je Größe) in dieser Liga. */
  top: Record<number, number>;
};

export type AngebotsBilanz = {
  saison: string;
  /** Anzahl je Status. */
  status: Record<string, number>;
  /** Angenommen oder vollzogen = Verkauf, je Kontinent des Käufers. */
  verkaeufe: number;
  verkaeufeJeKontinent: Record<KontinentId, number>;
  volumen: number;
  volumenAnteil: number | null;
  maxJeTeam: number;
  maxAngeboteJeTeam: number;
};

export type Bilanz = {
  zeilen: BilanzZeile[];
  /** Spitzengruppe je Größe: Anzahl je Ort. */
  top: Record<number, Record<Ort, number>>;
  /** Alle Spieler je Ort. */
  insgesamt: Record<Ort, number>;
  angebote: AngebotsBilanz[];
  verstoesse: string[];
  warnungen: string[];
};

const leereOrte = (): Record<Ort, number> => ({ uns: 0, AUR: 0, SOL: 0, BRU: 0, VES: 0, frei: 0 });
/** Höchstkader unserer Teams mit der Standard-Regel „plus2“ (Pflichtkader 10, Maximum 16): im Ausland gilt dieselbe Regel (Chris 20.12.). */
export const WAECHTER_KADER_MAX = kaderGrenzenFuerPlus(2).maximum;
export const WAECHTER_KADER_MIN = kaderGrenzenFuerPlus(2).pflichtkader;
/** Kasse nie tiefer als dieser Anteil der Einnahmen im Minus (der Notverkauf greift bei −0,3; bis hierher ist es Streuung, danach Spirale). */
export const WAECHTER_KASSE_MIN = -0.6;
const TOP_ANTEIL_WARNUNG = 0.5;
/** Hinweis, wenn unsere Teams weniger als diesen Bruchteil ihres Platzanteils (Teams / alle Klubs) an der Spitzengruppe halten. */
const UNSER_ANTEIL_WARNUNG = 0.5;

export function schattenBilanz(eingabe: BilanzEingabe): Bilanz {
  const { welt } = eingabe;
  const stammVon = new Map(eingabe.stamm.map((s) => [s.id, s] as const));
  const mwVon = new Map(eingabe.spieler.map((s) => [s.id, s.mw] as const));
  const grossen = eingabe.topGroessen ?? [100, 300];
  const verstoesse: string[] = [];
  const warnungen: string[] = [];

  // Wer steht wo (und doppelt vergeben?).
  const klubVon = new Map<string, string>();
  for (const team of welt.teams) {
    for (const v of team.spieler) {
      const frueher = klubVon.get(v.p);
      if (frueher) verstoesse.push(`Spieler ${v.p} steht doppelt im Ausland (${frueher} und ${team.id})`);
      else klubVon.set(v.p, team.id);
      if (eingabe.besetzt.has(v.p)) verstoesse.push(`Spieler ${v.p} steht im Ausland (${team.id}) und bei uns`);
    }
  }
  const kontinentVon = new Map(welt.teams.map((t) => [t.id, t.k] as const));
  const ortVon = (id: string): Ort => (eingabe.besetzt.has(id) ? "uns" : kontinentVon.get(klubVon.get(id) ?? "") ?? "frei");

  const insgesamt = leereOrte();
  for (const s of eingabe.spieler) insgesamt[ortVon(s.id)] += 1;

  // Spitzengruppen.
  const sortiert = [...eingabe.spieler].sort((a, b) => b.mw - a.mw || (a.id < b.id ? -1 : 1));
  const top: Record<number, Record<Ort, number>> = {};
  for (const n of grossen) {
    const z = leereOrte();
    for (const s of sortiert.slice(0, n)) z[ortVon(s.id)] += 1;
    top[n] = z;
    if (eingabe.unsereTeams && eingabe.unsereTeams > 0) {
      const fair = (n * eingabe.unsereTeams) / (eingabe.unsereTeams + welt.teams.length);
      if (z.uns < UNSER_ANTEIL_WARNUNG * fair) warnungen.push(`Top ${n}: nur ${z.uns} bei uns (fairer Platzanteil ${fair.toFixed(0)}), ${z.AUR + z.SOL + z.BRU + z.VES} im Ausland, ${z.frei} ohne Verein`);
    }
    for (const k of KONTINENTE) {
      if (z[k] > TOP_ANTEIL_WARNUNG * n) warnungen.push(`Top ${n}: ${z[k]} Spieler (${Math.round((100 * z[k]) / n)} %) liegen im Kontinent ${k}`);
    }
  }
  const topMenge = new Map<number, Set<string>>(grossen.map((n) => [n, new Set(sortiert.slice(0, n).map((s) => s.id))] as const));

  // Je Kontinent und Liga.
  const zeilen: BilanzZeile[] = [];
  for (const k of KONTINENTE) {
    for (const liga of [1, 2] as const) {
      const klubs = welt.teams.filter((t) => t.k === k && t.liga === liga);
      const groessen = klubs.map((t) => t.spieler.length);
      let kappeMax = 0;
      let ueberKappe = 0;
      let ueberGrenze = 0;
      let ueberMax = 0;
      let unterMin = 0;
      for (const team of klubs) {
        const kaderMax = eingabe.kaderMax ?? WAECHTER_KADER_MAX;
        if (team.spieler.length > kaderMax) {
          ueberMax += 1;
          verstoesse.push(`Klub ${team.id} hat ${team.spieler.length} Spieler (Höchstkader bei uns ${kaderMax})`);
        }
        if (team.spieler.length < WAECHTER_KADER_MIN) unterMin += 1;
        const stamm = stammVon.get(team.id);
        if (stamm) {
          const ein = einnahmenVon(stamm, 1);
          const gehalt = team.spieler.reduce((a, v) => a + v.g, 0);
          if (ein > 0 && gehalt > ein) verstoesse.push(`Klub ${team.id}: Gehalt ${gehalt.toFixed(0)} C über den Einnahmen ${ein.toFixed(0)} C`);
          if (ein > 0 && team.kasse < WAECHTER_KASSE_MIN * ein) verstoesse.push(`Klub ${team.id}: Kasse ${team.kasse.toFixed(0)} C (Schuldenspirale ab ${(WAECHTER_KASSE_MIN * ein).toFixed(0)} C)`);
        }
        if (!stamm || eingabe.unserBestes6 <= 0) continue;
        const kappe = kappeVon(stamm, eingabe.unserBestes6);
        const summe = summeBesteSechs(team.spieler.map((v) => mwVon.get(v.p) ?? 0));
        const anteil = kappe > 0 ? summe / kappe : 0;
        kappeMax = Math.max(kappeMax, anteil);
        if (anteil > 1 + 1e-6) ueberKappe += 1;
        // Über der Rückfederungs-Grenze und mit Spielern zum Abgeben: der Jahresabschluss hätte ihn zurückgeholt.
        if (anteil > UEBERSTAERKE + 1e-6 && team.spieler.length > KADER_MIN_UEBERSTAERKE) {
          ueberGrenze += 1;
          warnungen.push(`Klub ${team.id}: Top-6-Summe ${summe.toFixed(0)} ist ${anteil.toFixed(2)} × Kappe (Grenze ${UEBERSTAERKE})`);
        }
      }
      const imMinus = klubs.filter((t) => t.kasse < 0).length;
      zeilen.push({
        kontinent: k,
        liga,
        klubs: klubs.length,
        spieler: groessen.reduce((a, b) => a + b, 0),
        kaderSchnitt: klubs.length > 0 ? groessen.reduce((a, b) => a + b, 0) / klubs.length : 0,
        kaderMin: groessen.length > 0 ? Math.min(...groessen) : 0,
        kaderMax: groessen.length > 0 ? Math.max(...groessen) : 0,
        ueberMax,
        unterMin,
        imMinus,
        kappeMax,
        ueberKappe,
        ueberGrenze,
        top: Object.fromEntries(grossen.map((n) => [n, klubs.reduce((a, t) => a + t.spieler.filter((v) => topMenge.get(n)!.has(v.p)).length, 0)])) as Record<number, number>,
      });
    }
  }
  const klein = zeilen.reduce((a, z) => a + z.unterMin, 0);
  if (klein > 0) warnungen.push(`${klein} Klubs haben weniger als den Pflichtkader unserer Teams (${WAECHTER_KADER_MIN})`);
  const topZehn = sortiert.slice(0, 10).filter((s) => ortVon(s.id) === "frei").length;
  if (topZehn > 0) warnungen.push(`${topZehn} der zehn besten Spieler der Welt haben keinen Verein`);
  const minus = zeilen.reduce((a, z) => a + z.imMinus, 0);
  if (minus > 0) warnungen.push(`${minus} Klubs mit negativer Kasse`);

  // Angebote an unsere Teams.
  const angebote: AngebotsBilanz[] = [];
  const alle = (eingabe.angebote ?? []).filter((a) => !eingabe.angebotSaison || a.seasonId === eingabe.angebotSaison);
  const saisons = [...new Set(alle.map((a) => a.seasonId))].sort();
  for (const saison of saisons) {
    const liste = alle.filter((a) => a.seasonId === saison);
    const status: Record<string, number> = {};
    for (const a of liste) status[a.status] = (status[a.status] ?? 0) + 1;
    const verkauf = liste.filter((a) => a.status === "angenommen" || a.status === "vollzogen");
    const jeKontinent: Record<KontinentId, number> = { AUR: 0, SOL: 0, BRU: 0, VES: 0 };
    for (const a of verkauf) jeKontinent[a.kontinent] += 1;
    const jeTeam = new Map<string, number>();
    const angeboteJeTeam = new Map<string, number>();
    for (const a of verkauf) jeTeam.set(a.teamId, (jeTeam.get(a.teamId) ?? 0) + 1);
    for (const a of liste) angeboteJeTeam.set(a.teamId, (angeboteJeTeam.get(a.teamId) ?? 0) + 1);
    const volumen = verkauf.reduce((a, b) => a + b.betrag, 0);
    const volumenAnteil = eingabe.unsereKaderSumme && eingabe.unsereKaderSumme > 0 ? volumen / eingabe.unsereKaderSumme : null;
    const maxJeTeam = Math.max(0, ...jeTeam.values());
    const maxAngeboteJeTeam = Math.max(0, ...angeboteJeTeam.values());
    if (maxJeTeam > AUSLAND_MAX_VERKAUF_JE_TEAM) warnungen.push(`${saison}: ein Team verkauft ${maxJeTeam} Spieler ins Ausland (heutiger Deckel ${AUSLAND_MAX_VERKAUF_JE_TEAM})`);
    if (maxAngeboteJeTeam > AUSLAND_MAX_ANGEBOTE_JE_TEAM) warnungen.push(`${saison}: ein Team hat ${maxAngeboteJeTeam} Angebote (heutiger Deckel ${AUSLAND_MAX_ANGEBOTE_JE_TEAM})`);
    if (verkauf.length > AUSLAND_MAX_VERKAUF_LIGA) warnungen.push(`${saison}: ${verkauf.length} Verkäufe an das Ausland (heutiger Deckel ${AUSLAND_MAX_VERKAUF_LIGA})`);
    if (volumenAnteil != null && volumenAnteil > AUSLAND_VOLUMEN_ANTEIL + 1e-9) {
      warnungen.push(`${saison}: Volumen ${(100 * volumenAnteil).toFixed(1)} % der Kader-Marktwerte (heutiger Deckel ${100 * AUSLAND_VOLUMEN_ANTEIL} %)`);
    }
    angebote.push({ saison, status, verkaeufe: verkauf.length, verkaeufeJeKontinent: jeKontinent, volumen, volumenAnteil, maxJeTeam, maxAngeboteJeTeam });
  }

  return { zeilen, top, insgesamt, angebote, verstoesse, warnungen };
}

/** Lesbare Tabelle für das Skript (eine Zeile je Kontinent und Liga, danach Orte und Angebote). */
export function bilanzAlsText(b: Bilanz): string {
  const kopf = (b.zeilen[0] ? Object.keys(b.zeilen[0].top) : []).map(Number);
  const spalte = (t: string, w: number) => t.padStart(w);
  const rows: string[] = [];
  rows.push(
    ["Liga", "Klubs", "Spieler", "Kader Ø", "min", "max", ">16", "<10", "Minus", "Kappe max", ">Kappe", ">Grenze", ...kopf.map((n) => `Top${n}`)]
      .map((t, i) => (i === 0 ? t.padEnd(7) : spalte(t, i >= 9 ? 8 : 7)))
      .join(" "),
  );
  for (const z of b.zeilen) {
    rows.push(
      [
        `${z.kontinent}-${z.liga}`.padEnd(7),
        spalte(String(z.klubs), 7),
        spalte(String(z.spieler), 7),
        spalte(z.kaderSchnitt.toFixed(1), 7),
        spalte(String(z.kaderMin), 7),
        spalte(String(z.kaderMax), 7),
        spalte(String(z.ueberMax), 7),
        spalte(String(z.unterMin), 7),
        spalte(String(z.imMinus), 7),
        spalte(z.kappeMax.toFixed(2), 8),
        spalte(String(z.ueberKappe), 8),
        spalte(String(z.ueberGrenze), 8),
        ...kopf.map((n) => spalte(String(z.top[n] ?? 0), 8)),
      ].join(" "),
    );
  }
  rows.push("");
  rows.push(`Alle Spieler nach Ort:  ${ORTE.map((o) => `${o} ${b.insgesamt[o]}`).join(" | ")}`);
  for (const n of kopf) rows.push(`Top ${String(n).padEnd(4)} nach Ort:     ${ORTE.map((o) => `${o} ${b.top[n]![o]}`).join(" | ")}`);
  if (b.angebote.length === 0) rows.push("Angebote an unsere Teams: keine");
  for (const a of b.angebote) {
    rows.push(
      `Angebote ${a.saison}: ${Object.entries(a.status).map(([s, n]) => `${s} ${n}`).join(", ") || "keine"}; Verkäufe ${a.verkaeufe} (${KONTINENTE.map((k) => `${k} ${a.verkaeufeJeKontinent[k]}`).join(", ")}), Volumen ${a.volumen.toFixed(0)} C${
        a.volumenAnteil != null ? ` = ${(100 * a.volumenAnteil).toFixed(2)} % der Kader-Marktwerte` : ""
      }, höchstens ${a.maxJeTeam} Verkauf je Team`,
    );
  }
  rows.push(b.verstoesse.length === 0 ? "VERSTÖSSE: keine" : `VERSTÖSSE (${b.verstoesse.length}):\n  - ${b.verstoesse.slice(0, 30).join("\n  - ")}`);
  if (b.warnungen.length > 0) rows.push(`Hinweise (${b.warnungen.length}):\n  - ${b.warnungen.slice(0, 30).join("\n  - ")}`);
  return rows.join("\n");
}
