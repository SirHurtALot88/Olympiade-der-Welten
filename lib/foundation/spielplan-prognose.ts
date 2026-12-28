/**
 * SPIELPLAN-PROGNOSE (17.12.). Vorlage: public/mockups/spielplan-neu-17-12.html (Dein Weg, Was auf dem Spiel steht, Spalte „Ende“).
 * Reine Anzeige-Rechnung auf dem Spielplan-Modell, keine Wertung: nichts wird gebucht, nichts im Spielstand veraendert.
 *
 * URTEIL (Chris 16.12.): „Favorit“ ist der bessere Kaderstaerke-Rang (Rang 1 ist der beste), hoechstens `SP_KNAPP` Raenge
 * Abstand heisst „knapp“ (`erwartungDuell`, `erwartungPod`; so entscheidet auch die Ansage der KI).
 *
 * ERWARTETE PUNKTE (28.12.): der Favorit gewinnt nicht mehr sicher. Gezaehlt wird die Siegchance aus dem Rang-Abstand
 * (`siegChance`), in Gruppen die Chance auf jeden Platz. Dazu kommt, was ein Team bisher mehr oder weniger geholt hat als
 * seine Raenge erwarten liessen, umso staerker, je mehr Spieltage gewertet sind (`ausbeuteJeTag`).
 *
 * WAS AUF DEM SPIEL STEHT: gerechnet, nicht geschaetzt. Jede Paarung verteilt Punkte in festen Stufen (Sieg, Remis, Niederlage je Disziplin;
 * in Vierergruppen 0 bis 2 je Team). Fuer jede moegliche Punktzahl des Blick-Teams am Spieltag steht der beste und der schlechteste Tabellenplatz
 * danach: bei Punktgleichheit im besten Fall vor, im schlechtesten hinter dem anderen Team. Eine Vierergruppe wird je Team unabhaengig mit 0 bis 2
 * gerechnet (die Spanne kann dadurch etwas weiter sein als moeglich, nie enger).
 */
import { podPunkteTabelle, podTeamPunkte } from "@/lib/standings/pod-punkte";
import { bilanzNachVierteln, istStaffelGrossGroesse } from "@/lib/standings/punkte-format";
import type { SpielplanModell, SpPaarung, SpTag, SpTeam } from "@/lib/foundation/spielplan-modell";

/** Hoechstens so viele Raenge auseinander = knapp, die Prognose rechnet ein Unentschieden (Vorschlag Chris 16.12.). */
export const SP_KNAPP = 2;

export type SpErwUrteil = "sieg" | "knapp" | "nieder";

export type SpErwSlot = { punkte: number; urteil: SpErwUrteil; text: string };
export type SpErwTag = { punkte: number; slots: SpErwSlot[]; text: string };

/** Duell: besserer Rang gewinnt, hoechstens `SP_KNAPP` Raenge Abstand = Unentschieden. Ohne Rang: Unentschieden. */
export function erwartungDuell(rangEigen: number | undefined, rangGegner: number | undefined, siegPunkte: number): { punkte: number; urteil: SpErwUrteil } {
  if (rangEigen == null || rangGegner == null) return { punkte: 1, urteil: "knapp" };
  const d = rangGegner - rangEigen;
  if (d > SP_KNAPP) return { punkte: siegPunkte, urteil: "sieg" };
  if (d < -SP_KNAPP) return { punkte: 0, urteil: "nieder" };
  return { punkte: 1, urteil: "knapp" };
}

/** Vierergruppe: Platz nach der Reihenfolge der Raenge. */
export function erwartungPod(rangEigen: number | undefined, raengeAndere: Array<number | undefined>): { punkte: number; platz: number } {
  if (rangEigen == null) return { punkte: 1, platz: 2 };
  const platz = 1 + raengeAndere.filter((r) => r != null && r < rangEigen).length;
  // Punkte je Platz nach Pod-Groesse (Vierergruppe 2-1-0-0, Staffel „gross“ mit 16 Teams die Leiter), `lib/standings/pod-punkte.ts`.
  return { punkte: podTeamPunkte(raengeAndere.length + 1, platz - 1), platz };
}

/** Urteil einer Gruppenplatzierung: Vierergruppe wie bisher nach Punkten (2 = Sieg, 1 = knapp), Staffel „gross“ (16) nach Vierteln (Platz 1-4 = Sieg, 13-16 = Niederlage). */
export function podUrteil(podGroesse: number, platz: number, punkte: number): SpErwUrteil {
  // Staffel „gross“: Urteil aus dem Bilanz-Eintrag (16: Platz 1-4 Sieg, 5-12 knapp, 13-16 Niederlage; 20: 1-8 Sieg, 9-16 knapp, 17-20 Niederlage), dieselbe Funktion wie die Buchung.
  const bilanz = bilanzNachVierteln(platz, podGroesse);
  if (bilanz) return bilanz === "3P" ? "sieg" : bilanz === "N" ? "nieder" : "knapp";
  return punkte >= 2 ? "sieg" : punkte === 1 ? "knapp" : "nieder";
}

function paarungVon(tag: SpTag, teamId: string): SpPaarung | undefined {
  return tag.paarungen.find((p) => p.heim === teamId || p.gast === teamId);
}

/** Wie steil die Siegchance mit dem Rang-Abstand steigt, und ab wann die bisherige Ausbeute halb zaehlt (28.12., am Live-Stand gemessen). */
const SP_CHANCE_BREITE = 5;
const SP_AUSBEUTE_HALB = 8;

/** Chance, das Duell zu gewinnen: gleicher Rang 50 %, 5 Raenge besser rund 73 %, 10 Raenge rund 88 %. */
export function siegChance(rangEigen: number | undefined, rangGegner: number | undefined): number {
  if (rangEigen == null || rangGegner == null) return 0.5;
  return 1 / (1 + Math.exp(-(rangGegner - rangEigen) / SP_CHANCE_BREITE));
}

/** Gruppe: Chance auf jeden Platz (jeder Gegner fuer sich vor oder hinter mir), gewichtet mit den Punkten des Platzes. */
function podErwartet(rangEigen: number | undefined, raengeAndere: Array<number | undefined>): number {
  let davor = [1];
  for (const r of raengeAndere) {
    const vorMir = siegChance(r, rangEigen);
    const neu = new Array<number>(davor.length + 1).fill(0);
    davor.forEach((v, i) => {
      neu[i]! += v * (1 - vorMir);
      neu[i + 1]! += v * vorMir;
    });
    davor = neu;
  }
  const punkte = podPunkteTabelle(raengeAndere.length + 1);
  return davor.reduce((summe, chance, platz) => summe + chance * (punkte[platz] ?? 0), 0);
}

/** Erwartete Punkte eines Spieltags nur aus den Raengen; `null`, wenn das Team an dem Tag nicht spielt. */
function punkteNachRang(modell: SpielplanModell, teamId: string, tag: SpTag): number | null {
  let summe = 0;
  let gespielt = false;
  for (const s of tag.slots) {
    const raenge = modell.rangStaerke[s.disziplinId] ?? {};
    if (s.pod) {
      const pod = tag.pods.find((pd) => pd.slot === s.slot && pd.mitglieder.some((m) => m.teamId === teamId));
      if (!pod) continue;
      summe += podErwartet(raenge[teamId], pod.mitglieder.filter((m) => m.teamId !== teamId).map((m) => raenge[m.teamId]));
    } else {
      const p = paarungVon(tag, teamId);
      if (!p) continue;
      summe += siegChance(raenge[teamId], raenge[p.heim === teamId ? p.gast : p.heim]) * s.siegPunkte;
    }
    gespielt = true;
  }
  return gespielt ? summe : null;
}

const AUSBEUTE_MEMO = new WeakMap<SpielplanModell, Map<string, number>>();

/** Punkte je Spieltag, die ein Team bisher ueber (oder unter) seiner Erwartung lag, gedaempft nach Zahl der Spieltage. */
export function ausbeuteJeTag(modell: SpielplanModell, teamId: string): number {
  const memo = AUSBEUTE_MEMO.get(modell) ?? new Map<string, number>();
  AUSBEUTE_MEMO.set(modell, memo);
  const bekannt = memo.get(teamId);
  if (bekannt != null) return bekannt;
  let ueber = 0;
  let n = 0;
  for (const tag of modell.tage) {
    const geholt = modell.wege.get(teamId)?.[tag.nr - 1]?.punkte;
    const erwartet = tag.gewertet && geholt != null ? punkteNachRang(modell, teamId, tag) : null;
    if (geholt == null || erwartet == null) continue;
    ueber += geholt - erwartet;
    n += 1;
  }
  const wert = n ? (ueber / n) * (n / (n + SP_AUSBEUTE_HALB)) : 0;
  memo.set(teamId, wert);
  return wert;
}

/** Erwartete Punkte eines Teams an einem (offenen) Spieltag samt Begruendung je Disziplin. `null`, wenn das Team an dem Tag nicht spielt. */
export function erwartungTag(modell: SpielplanModell, teamId: string, nr: number): SpErwTag | null {
  const tag = modell.tage[nr - 1];
  if (!tag) return null;
  const slots: SpErwSlot[] = [];
  for (const s of tag.slots) {
    const raenge = modell.rangStaerke[s.disziplinId] ?? {};
    if (s.pod) {
      const pod = tag.pods.find((pd) => pd.slot === s.slot && pd.mitglieder.some((m) => m.teamId === teamId));
      if (!pod) continue;
      const andere = pod.mitglieder.filter((m) => m.teamId !== teamId).map((m) => raenge[m.teamId]);
      const e = erwartungPod(raenge[teamId], andere);
      slots.push({ punkte: e.punkte, urteil: podUrteil(pod.mitglieder.length, e.platz, e.punkte), text: `${s.name}: Rang ${raenge[teamId] ?? "–"} in der Gruppe, erwartet Platz ${e.platz}` });
      continue;
    }
    const p = paarungVon(tag, teamId);
    if (!p) continue;
    const gegner = p.heim === teamId ? p.gast : p.heim;
    const e = erwartungDuell(raenge[teamId], raenge[gegner], s.siegPunkte);
    const urteilText = e.urteil === "sieg" ? "Favorit" : e.urteil === "nieder" ? "Außenseiter" : "knapp, Unentschieden";
    slots.push({ punkte: e.punkte, urteil: e.urteil, text: `${s.name}: Rang ${raenge[teamId] ?? "–"} gegen ${raenge[gegner] ?? "–"}, ${urteilText}` });
  }
  if (slots.length === 0) return null;
  const punkte = Math.round(Math.max(0, (punkteNachRang(modell, teamId, tag) ?? 0) + ausbeuteJeTag(modell, teamId)) * 10) / 10;
  return { punkte, slots, text: `Erwartet: ${punkte.toLocaleString("de-DE")} Punkte. ${slots.map((x) => x.text).join(". ")}.` };
}

/** Punkte jedes Teams heute (Tabelle), fehlende = 0. */
function punkteHeute(t: SpTeam): number {
  return t.tabellenPunkte ?? 0;
}

function ligaTeams(modell: SpielplanModell, liga: 1 | 2): SpTeam[] {
  return modell.teams.filter((t) => t.liga === liga);
}

const nachTabelle = (a: SpTeam, b: SpTeam) => (a.tabellenRang ?? 999) - (b.tabellenRang ?? 999) || a.name.localeCompare(b.name, "de");

/** Erwartete Punkte am Saisonende je Team der Liga (ganze Zahl): Punkte heute plus erwartete Punkte aller offenen Spieltage; dazu der erwartete Endplatz. */
export function prognoseEnde(modell: SpielplanModell, liga: 1 | 2): { ende: Map<string, number>; platz: Map<string, number> } {
  const teams = ligaTeams(modell, liga);
  const genau = new Map<string, number>();
  for (const t of teams) {
    let summe = punkteHeute(t);
    for (const tag of modell.tage) if (!tag.gewertet) summe += erwartungTag(modell, t.teamId, tag.nr)?.punkte ?? 0;
    genau.set(t.teamId, summe);
  }
  const platz = new Map<string, number>();
  [...teams]
    .sort((a, b) => (genau.get(b.teamId) ?? 0) - (genau.get(a.teamId) ?? 0) || nachTabelle(a, b))
    .forEach((t, i) => platz.set(t.teamId, i + 1));
  return { ende: new Map([...genau].map(([id, p]) => [id, Math.round(p)])), platz };
}

/* ---------------------------------------------------------------------------------------------- Was auf dem Spiel steht */

export type SpStakeZeile = { punkte: number; gesamt: number; von: number; bis: number };

type Ausgang = [heim: number, gast: number];

/** Alle moeglichen Punkte-Ausgaenge einer Paarung (Heim, Gast) an einem Spieltag, ohne Doppelte. */
function ausgaenge(tag: SpTag): Ausgang[] {
  let liste: Ausgang[] = [[0, 0]];
  for (const s of tag.slots) {
    // Moegliche Punkte je Team in der Gruppe: Vierergruppe 0 bis 2; Staffel „gross“ (16 Teams) jede Stufe der Leiter (0,5 bis 4,5).
    const podWerte = s.pod && istStaffelGrossGroesse(tag.pods.find((pd) => pd.slot === s.slot)?.mitglieder.length ?? 0) ? [...new Set(podPunkteTabelle(tag.pods.find((pd) => pd.slot === s.slot)!.mitglieder.length))] : [0, 1, 2];
    const opt: Ausgang[] = s.pod
      ? podWerte.flatMap((a) => podWerte.map((b): Ausgang => [a, b]))
      : [
          [s.siegPunkte, 0],
          [1, 1],
          [0, s.siegPunkte],
        ];
    const neu = new Map<string, Ausgang>();
    for (const [a, b] of liste) for (const [x, y] of opt) neu.set(`${a + x},${b + y}`, [a + x, b + y]);
    liste = [...neu.values()];
  }
  return liste;
}

/** Fuer jede moegliche Punktzahl des Blick-Teams: Punktestand danach und bester bis schlechtester Platz in der Liga. Hoechste Punktzahl zuerst. */
export function stakeFuerTag(modell: SpielplanModell, liga: 1 | 2, blickId: string, nr: number): SpStakeZeile[] {
  const tag = modell.tage[nr - 1];
  if (!tag) return [];
  const teams = ligaTeams(modell, liga);
  const pts = new Map(teams.map((t) => [t.teamId, punkteHeute(t)] as const));
  const meine = paarungVon(tag, blickId);
  if (!meine || !pts.has(blickId)) return [];
  const aus = ausgaenge(tag);
  const blickHeim = meine.heim === blickId;
  const gegnerId = blickHeim ? meine.gast : meine.heim;
  const gegnerGewinne = new Map<number, number[]>();
  for (const [h, g] of aus) {
    const ich = blickHeim ? h : g;
    const er = blickHeim ? g : h;
    gegnerGewinne.set(ich, [...(gegnerGewinne.get(ich) ?? []), er]);
  }
  const uebrige = tag.paarungen.filter((p) => p !== meine && p.liga === liga);
  const zeilen: SpStakeZeile[] = [];
  for (const [p, gegnerListe] of [...gegnerGewinne.entries()].sort((a, b) => b[0] - a[0])) {
    const ziel = (pts.get(blickId) ?? 0) + p;
    let vor = 0;
    let hin = 0;
    for (const u of uebrige) {
      const a0 = pts.get(u.heim) ?? 0;
      const b0 = pts.get(u.gast) ?? 0;
      let mn = Infinity;
      let mx = -1;
      for (const [a, b] of aus) {
        const gr = Number(a0 + a > ziel) + Number(b0 + b > ziel);
        const ge = Number(a0 + a >= ziel) + Number(b0 + b >= ziel);
        mn = Math.min(mn, gr);
        mx = Math.max(mx, ge);
      }
      vor += mn;
      hin += mx;
    }
    const g0 = pts.get(gegnerId);
    if (g0 != null) {
      let mn = Infinity;
      let mx = -1;
      for (const g of gegnerListe) {
        mn = Math.min(mn, Number(g0 + g > ziel));
        mx = Math.max(mx, Number(g0 + g >= ziel));
      }
      vor += mn;
      hin += mx;
    }
    zeilen.push({ punkte: p, gesamt: ziel, von: 1 + vor, bis: 1 + hin });
  }
  return zeilen;
}

/* ---------------------------------------------------------------------------------------------- Tabellen und Form */

export type SpTabellenZeile = { team: SpTeam; rang: number; punkte: number; bew: number };

function summenBis(modell: SpielplanModell, teams: SpTeam[], nr: number): Map<string, number> {
  const m = new Map<string, number>();
  for (const t of teams) {
    const wege = modell.wege.get(t.teamId) ?? [];
    let s = 0;
    for (let i = 0; i < nr && i < wege.length; i += 1) s += wege[i]?.punkte ?? 0;
    m.set(t.teamId, s);
  }
  return m;
}

function sortiere(teams: SpTeam[], punkte: Map<string, number>): SpTeam[] {
  return [...teams].sort((a, b) => (punkte.get(b.teamId) ?? 0) - (punkte.get(a.teamId) ?? 0) || nachTabelle(a, b));
}

/** Tabelle der Liga heute (aus `seasonState.standings`); Platz = Reihenfolge, bei fehlender Wertung nach Name. */
export function tabelleHeute(modell: SpielplanModell, liga: 1 | 2): SpTabellenZeile[] {
  return [...ligaTeams(modell, liga)].sort((a, b) => punkteHeute(b) - punkteHeute(a) || nachTabelle(a, b)).map((team, i) => ({ team, rang: team.tabellenRang ?? i + 1, punkte: punkteHeute(team), bew: 0 }));
}

/** Tabelle nach einem gewerteten Spieltag (Summe der gebuchten Spieltagspunkte), mit Platzbewegung zum Spieltag davor (▲ positiv). */
export function tabelleNach(modell: SpielplanModell, liga: 1 | 2, nr: number): SpTabellenZeile[] {
  const teams = ligaTeams(modell, liga);
  const jetzt = summenBis(modell, teams, nr);
  const davor = summenBis(modell, teams, nr - 1);
  const rangDavor = new Map(sortiere(teams, davor).map((t, i) => [t.teamId, i + 1] as const));
  return sortiere(teams, jetzt).map((team, i) => ({ team, rang: i + 1, punkte: jetzt.get(team.teamId) ?? 0, bew: nr > 1 ? (rangDavor.get(team.teamId) ?? i + 1) - (i + 1) : 0 }));
}

/** Sechs Zeilen um das Team (das Team moeglichst an zweiter Stelle, wie im Mockup). */
export function fensterUmTeam<T extends { team: SpTeam }>(zeilen: T[], teamId: string, n = 6): T[] {
  const idx = Math.max(0, zeilen.findIndex((z) => z.team.teamId === teamId));
  const start = Math.max(0, Math.min(idx - 1, zeilen.length - n));
  return zeilen.slice(start, start + n);
}

/** Punkte der letzten `n` gewerteten Spieltage VOR Spieltag `nr`, aelteste zuerst. */
export function formVor(modell: SpielplanModell, teamId: string, nr: number, n = 5): Array<{ nr: number; punkte: number }> {
  const wege = modell.wege.get(teamId) ?? [];
  const liste: Array<{ nr: number; punkte: number }> = [];
  for (let i = 0; i < nr - 1 && i < wege.length; i += 1) {
    const p = wege[i]?.punkte;
    if (p != null) liste.push({ nr: i + 1, punkte: p });
  }
  return liste.slice(-n);
}

/** Wie oft das Blick-Team in dieser Saison auf denselben Gegner trifft: erstes Treffen, Rueckspiel oder einziges Duell. */
export function begegnung(modell: SpielplanModell, blickId: string, nr: number): { art: "einzig" | "hin" | "rueck"; andereNr: number | null } {
  const wege = modell.wege.get(blickId) ?? [];
  const w = wege[nr - 1];
  if (!w?.gegnerId) return { art: "einzig", andereNr: null };
  if (w.istRueckspiel && w.hinspielNr) return { art: "rueck", andereNr: w.hinspielNr };
  const spaeter = wege.find((x) => x.nr !== nr && x.gegnerId === w.gegnerId);
  return spaeter ? { art: "hin", andereNr: spaeter.nr } : { art: "einzig", andereNr: null };
}
