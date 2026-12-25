/**
 * SAISONSTAND MODERN — die reine Logik hinter der Broadcast-Ansicht (18.11.).
 *
 * Vorlage: public/mockups/saisonstand-modern-17-11.html, Entwurf: docs/design/saisonstand-modern-17-11.md.
 * Nichts hier erfindet Spielwerte: Rang, Punkte, Liga kommen fertig aus den Standings-Zeilen, die
 * Zeitreihe aus dem Feld-Rennen-Ledger. Neu gerechnet wird nur Anzeige: Zonen, Lagesatz, Abstände,
 * Form-Kästchen, Ranglinien je Liga, Heatmap-Anteile. React-frei, damit alles ohne Rendering prüfbar ist.
 */
import { LEAGUE_SIZE, ligaGroesseAusAnzahl, RELEGATION_COUNT, type LeagueTier } from "@/lib/season/league-split";
import { aufAbGrenzen } from "@/lib/season/auf-abstieg";
import { playoffZone } from "@/lib/season/aufstieg-playoff";
import type { SpieltagsUebersicht } from "@/lib/foundation/season-matchday-fixtures-overview";
import { addierePunkte, bilanzNachVierteln, formatPunkte, leiterPunkte, istStaffelGrossGroesse, summierePunkte } from "@/lib/standings/punkte-format";
import { GROSSE_DISZIPLIN_AB_SLOTS, siegPunkteFuer } from "@/lib/resolve/drei-punkte";
import { staffelGrossAktivFuer } from "@/lib/resolve/staffel-format";
import { STAFFEL_DISCIPLINE_ID } from "@/lib/season/season-discipline-schedule";
import type { GameState } from "@/lib/data/olyDataTypes";

/** Titel (Liga 1, Platz 1), Aufstieg (Liga 2), Abstieg (Liga 1); mit Playoff-Regel dazu die zwei Playoff-Plätze je Liga. */
export type SaisonstandZone = "titel" | "aufstieg" | "abstieg" | "playoff";

/** Das Minimum, das die Logik an einer Tabellenzeile liest. */
export type SaisonstandZeile = {
  teamId: string;
  teamName: string;
  rank: number | null;
  points: number | null;
  leagueTier?: LeagueTier | null;
  isSelected?: boolean;
};

export function bestimmeZone(
  tier: LeagueTier | null | undefined,
  rank: number | null | undefined,
  /** Teams in der Liga (16 im bisherigen Spiel, 20 im Liga-Format 40); ohne Angabe die bisherigen 16. */
  ligaGroesse: number = LEAGUE_SIZE,
  /** Regel `aufstiegPlayoff` = "neu" (`lib/resolve/aufstieg-playoff.ts`): 2 feste Auf-/Absteiger, dazu zwei Playoff-Plätze je Liga. */
  mitPlayoff = false,
): SaisonstandZone | null {
  if (!tier || rank == null || !Number.isFinite(rank)) return null;
  if (mitPlayoff) {
    if (tier === "liga1" && rank === 1) return "titel";
    return playoffZone(tier, rank, ligaGroesse);
  }
  if (tier === "liga1") {
    if (rank === 1) return "titel";
    if (rank > ligaGroesse - RELEGATION_COUNT) return "abstieg";
    return null;
  }
  return rank <= RELEGATION_COUNT ? "aufstieg" : null;
}

export const ZONEN_TEXT: Record<SaisonstandZone, string> = {
  titel: "Meisterschaft",
  aufstieg: "Aufstieg in Liga 1",
  abstieg: "Abstieg in Liga 2",
  playoff: "Auf-/Abstiegs-Playoff (Best of 3 gegen das Team der anderen Liga)",
};

/** Saisonende: aus den Zonen werden die Marken „Meister", „Aufstieg", „Abstieg". */
export const ZONEN_MARKE_ENDE: Record<SaisonstandZone, string> = {
  titel: "Meister",
  aufstieg: "Aufstieg",
  abstieg: "Abstieg",
  playoff: "Playoff",
};

/** Teams je Liga aus den Tabellenzeilen: die Liga-1-Zeilen, sonst die bisherigen 16. */
export function ligaGroesseAusZeilen(zeilen: ReadonlyArray<{ leagueTier?: LeagueTier | null }>): number {
  const liga1 = zeilen.filter((z) => z.leagueTier === "liga1").length;
  return ligaGroesseAusAnzahl(liga1);
}

export type LigaAnsicht = "liga1" | "liga2" | "gesamt";

export function teileNachLiga<T extends { leagueTier?: LeagueTier | null; rank: number | null }>(
  zeilen: readonly T[],
): { liga1: T[]; liga2: T[]; ohne: T[] } {
  const nachRang = (a: T, b: T) => (a.rank ?? 999) - (b.rank ?? 999);
  return {
    liga1: zeilen.filter((z) => z.leagueTier === "liga1").sort(nachRang),
    liga2: zeilen.filter((z) => z.leagueTier === "liga2").sort(nachRang),
    ohne: zeilen.filter((z) => !z.leagueTier).sort(nachRang),
  };
}

const punkte = (z: Pick<SaisonstandZeile, "points"> | undefined | null) => (z?.points != null && Number.isFinite(z.points) ? z.points : null);
const pktText = (n: number) => `${formatPunkte(Math.abs(n))} Pkt`;

/**
 * Die Lage in einem Satz („1 Pkt hinter Aufstiegsplatz 3"). `liga` ist die nach Rang sortierte
 * Zeilenliste der Liga des Teams. Ohne Wertung (Saisonstart) gibt es keine Punkte, nur den Startplatz.
 */
export function lagesatz(zeile: SaisonstandZeile, liga: readonly SaisonstandZeile[], mitPlayoff = false): string {
  const eigene = punkte(zeile);
  if (eigene == null) return zeile.rank != null ? `Startplatz ${zeile.rank}` : "Noch keine Wertung";
  const tier = zeile.leagueTier ?? null;
  const rang = zeile.rank;
  if (!tier || rang == null) return `${formatPunkte(eigene)} Punkte`;
  const beiRang = (r: number) => punkte(liga.find((z) => z.rank === r));
  if (mitPlayoff) return lagesatzMitPlayoff(tier, rang, eigene, liga, beiRang);
  if (tier === "liga2") {
    const grenze = beiRang(RELEGATION_COUNT);
    if (rang > RELEGATION_COUNT) {
      return grenze != null ? `${pktText(grenze - eigene)} hinter Aufstiegsplatz ${RELEGATION_COUNT}` : "Außerhalb der Aufstiegsplätze";
    }
    const erster = beiRang(RELEGATION_COUNT + 1);
    return erster != null ? `${pktText(eigene - erster)} vor Platz ${RELEGATION_COUNT + 1}` : "Auf einem Aufstiegsplatz";
  }
  const ligaGroesse = liga.length > 0 ? Math.max(liga.length, ...liga.map((z) => z.rank ?? 0)) : LEAGUE_SIZE;
  const rettung = ligaGroesse - RELEGATION_COUNT;
  if (rang > rettung) {
    const grenze = beiRang(rettung);
    return grenze != null ? `${pktText(grenze - eigene)} hinter Rettungsplatz ${rettung}` : "In der Abstiegszone";
  }
  if (rang === 1) {
    const zweiter = beiRang(2);
    return zweiter != null ? `${pktText(eigene - zweiter)} vor Platz 2` : "Tabellenführer";
  }
  const abstieg = beiRang(rettung + 1);
  return abstieg != null ? `${pktText(eigene - abstieg)} vor der Abstiegszone` : `Platz ${rang}`;
}

const ligaGroesseDer = (liga: readonly SaisonstandZeile[]) => (liga.length > 0 ? Math.max(liga.length, ...liga.map((z) => z.rank ?? 0)) : LEAGUE_SIZE);

/** Die Lage mit Playoff-Regel: feste Plätze, Playoff-Plätze, Mittelfeld. */
function lagesatzMitPlayoff(
  tier: LeagueTier,
  rang: number,
  eigene: number,
  liga: readonly SaisonstandZeile[],
  beiRang: (r: number) => number | null,
): string {
  const g = aufAbGrenzen(ligaGroesseDer(liga), true);
  const hinter = (platz: number, name: string, sonst: string) => {
    const grenze = beiRang(platz);
    return grenze != null ? `${pktText(grenze - eigene)} hinter ${name} ${platz}` : sonst;
  };
  const vor = (platz: number, name: string, sonst: string) => {
    const grenze = beiRang(platz);
    return grenze != null ? `${pktText(eigene - grenze)} vor ${name} ${platz}` : sonst;
  };
  if (tier === "liga2") {
    if (rang <= g.aufstiegBis) return vor(g.aufstiegBis + 1, "Platz", "Auf einem Aufstiegsplatz");
    if (rang <= g.aufstiegChanceBis) return `Playoff-Platz · ${hinter(g.aufstiegBis, "Aufstiegsplatz", "um den Aufstieg")}`;
    return hinter(g.aufstiegChanceBis, "Playoff-Platz", "Außerhalb der Playoff-Plätze");
  }
  if (rang >= g.abstiegVon) return hinter(g.abstiegVon - 1, "Playoff-Platz", "In der Abstiegszone");
  if (rang >= g.gefahrVon) return `Playoff-Platz · ${hinter(g.gefahrVon - 1, "Rettungsplatz", "um den Klassenerhalt")}`;
  if (rang === 1) return vor(2, "Platz", "Tabellenführer");
  const playoff = beiRang(g.gefahrVon);
  return playoff != null ? `${pktText(eigene - playoff)} vor der Playoff-Zone` : `Platz ${rang}`;
}

export type StehtAufDemSpiel = { id: string; label: string; wert: string; ton: "gut" | "warn" | "leise" };

/** Was die Logik vom Spielstand braucht, um die Punkte-Regel eines Spieltags zu lesen. */
export type PunkteRegelStand = Pick<GameState, "seasonState" | "season" | "scenarioMeta">;

/** Höchstpunkte ohne Spielstand: zwei Einsätze zu je 2 Punkten. */
const TAGESPUNKTE_MAX_ALTE_REGEL = 4;

/** Ligagrößen aus dem Spielstand (Teams je Liga); leer ohne Liga-Split. */
function ligaGroessen(stand: PunkteRegelStand): number[] {
  const jeLiga = new Map<string, number>();
  for (const liga of Object.values(stand.seasonState.leagueByTeamId ?? {})) jeLiga.set(liga, (jeLiga.get(liga) ?? 0) + 1);
  return [...jeLiga.values()];
}

/**
 * Höchste Tagespunkte, die EIN Team an jedem Spieltag laut Punkte-Regel des Spielstands holen kann, in
 * Spieltags-Reihenfolge (Index = Spieltag − 1). Ein Spieltag hat zwei Einsätze: je Einsatz der Siegwert
 * (`siegPunkteFuer`, 2 oder 3 in 5er/6er-Disziplinen), bei der Staffel im Format „gross“ der erste Platz der
 * Leiter (16 Teams 4,5, 20 Teams 5). Nennt der Spielplan eine Disziplin nicht, gilt der höchstmögliche Wert.
 */
export function tagespunkteMaxJeSpieltag(stand: PunkteRegelStand): number[] {
  const staffelSieg = Math.max(0, ...ligaGroessen(stand).map((teams) => (istStaffelGrossGroesse(teams) ? leiterPunkte(1, teams) ?? 0 : 0)));
  return stand.season.matchdayIds.map((matchdayId) => {
    const eintrag = (stand.seasonState.disciplineSchedule ?? []).find((e) => e.matchdayId === matchdayId);
    const staffelMax = staffelGrossAktivFuer(stand, matchdayId) ? staffelSieg : 0;
    const siegGross = siegPunkteFuer(stand, matchdayId, GROSSE_DISZIPLIN_AB_SLOTS);
    // Ohne Spielplan-Eintrag: zwei große Siege, höchstens einer davon durch die Staffel-Leiter ersetzt.
    if (!eintrag?.discipline1 || !eintrag.discipline2) return siegGross + Math.max(siegGross, staffelMax);
    return [eintrag.discipline1, eintrag.discipline2].reduce((summe, slot) => {
      if (slot.disciplineId === STAFFEL_DISCIPLINE_ID && staffelMax > 0) return summe + staffelMax;
      return summe + siegPunkteFuer(stand, matchdayId, slot.playerCount);
    }, 0);
  });
}

/**
 * „Was auf dem Spiel steht": Abstand an Titel-, Aufstiegs- und Abstiegslinie, plus die höchstens noch
 * erreichbaren Punkte der offenen Spieltage laut `tagespunkteMaxJeSpieltag` (Bonus und Mutator sind darin nicht gerechnet).
 */
export function stehtAufDemSpiel(
  zeile: SaisonstandZeile,
  liga: readonly SaisonstandZeile[],
  verbleibendeSpieltage: number | null,
  /** Aus `tagespunkteMaxJeSpieltag`; ohne Angabe die alte Regel (4 je Spieltag). */
  maxJeSpieltag?: readonly number[],
  /** Regel `aufstiegPlayoff` = "neu". */
  mitPlayoff = false,
): StehtAufDemSpiel[] {
  const eigene = punkte(zeile);
  const tier = zeile.leagueTier ?? null;
  const rang = zeile.rank;
  const aus: StehtAufDemSpiel[] = [];
  if (eigene == null || !tier || rang == null) return aus;
  const beiRang = (r: number) => punkte(liga.find((z) => z.rank === r));
  const vorzeichen = (n: number) => {
    const betrag = formatPunkte(Math.abs(n));
    return betrag === "0" ? "±0" : `${n > 0 ? "+" : "−"}${betrag}`;
  };
  if (tier === "liga1") {
    const erster = beiRang(1);
    if (erster != null && rang !== 1) aus.push({ id: "titel", label: "Zum Titel", wert: `${vorzeichen(eigene - erster)} Pkt`, ton: "leise" });
  }
  if (mitPlayoff) {
    const g = aufAbGrenzen(ligaGroesseDer(liga), true);
    const abstand = (id: string, label: string, platz: number, ton: StehtAufDemSpiel["ton"]) => {
      const grenze = beiRang(platz);
      if (grenze != null) aus.push({ id, label, wert: `${vorzeichen(eigene - grenze)} Pkt`, ton });
    };
    if (tier === "liga1") {
      if (rang >= g.abstiegVon) abstand("rettung", "Zum Playoff-Platz", g.abstiegVon - 1, "warn");
      else if (rang >= g.gefahrVon) abstand("rettung", "Zur Rettung", g.gefahrVon - 1, "warn");
      else abstand("abstieg", "Zur Playoff-Zone", g.gefahrVon, "gut");
    } else if (rang <= g.aufstiegBis) abstand("polster", `Polster auf Platz ${g.aufstiegBis + 1}`, g.aufstiegBis + 1, "gut");
    else {
      abstand("aufstieg", "Zum Aufstieg", g.aufstiegBis, "leise");
      if (rang > g.aufstiegChanceBis) abstand("playoff", "Zum Playoff", g.aufstiegChanceBis, "leise");
    }
  } else if (tier === "liga1") {
    const ligaGroesse = liga.length > 0 ? Math.max(liga.length, ...liga.map((z) => z.rank ?? 0)) : LEAGUE_SIZE;
    const rettung = beiRang(ligaGroesse - RELEGATION_COUNT);
    const ersterAbsteiger = beiRang(ligaGroesse - RELEGATION_COUNT + 1);
    if (rang > ligaGroesse - RELEGATION_COUNT && rettung != null) aus.push({ id: "rettung", label: "Zur Rettung", wert: `${vorzeichen(eigene - rettung)} Pkt`, ton: "warn" });
    else if (ersterAbsteiger != null) aus.push({ id: "abstieg", label: "Zur Abstiegszone", wert: `${vorzeichen(eigene - ersterAbsteiger)} Pkt`, ton: "gut" });
  } else {
    const grenze = beiRang(RELEGATION_COUNT);
    const darunter = beiRang(RELEGATION_COUNT + 1);
    if (rang > RELEGATION_COUNT && grenze != null) aus.push({ id: "aufstieg", label: "Zum Aufstieg", wert: `${vorzeichen(eigene - grenze)} Pkt`, ton: "leise" });
    else if (darunter != null) aus.push({ id: "polster", label: "Polster auf Platz 4", wert: `${vorzeichen(eigene - darunter)} Pkt`, ton: "gut" });
  }
  if (verbleibendeSpieltage != null && verbleibendeSpieltage >= 0) {
    aus.push({ id: "rest", label: `Noch ${verbleibendeSpieltage} Spieltage`, wert: `bis ${formatPunkte(restPunkteMax(verbleibendeSpieltage, maxJeSpieltag))} Pkt`, ton: "leise" });
  }
  return aus;
}

/** Höchstens noch erreichbare Punkte der letzten `verbleibend` Spieltage der Saison. */
export function restPunkteMax(verbleibend: number, maxJeSpieltag?: readonly number[]): number {
  if (verbleibend <= 0) return 0;
  if (!maxJeSpieltag || maxJeSpieltag.length === 0) return verbleibend * TAGESPUNKTE_MAX_ALTE_REGEL;
  return summierePunkte(maxJeSpieltag.slice(-verbleibend));
}

/** Zeile des Feld-Rennen-Ledgers, so schmal wie die Ansicht sie braucht. */
export type VerlaufEintrag = {
  played: boolean;
  tagespunkte: number | null;
  cumulativePoints: number;
  /** Tabellenplatz in der Liga nach diesem Spieltag (`lib/standings/tabellen-verlauf.ts`). */
  platz?: number | null;
};
export type SaisonVerlauf = {
  /** Spieltags-Nummern (1-basiert) in Reihenfolge — ALLE der Saison, gespielt oder nicht. */
  spieltage: Array<{ nummer: number; played: boolean }>;
  byTeamId: Record<string, VerlaufEintrag[]>;
  /** Platz in der Liga vor dem ersten Spieltag (Startplatz). */
  startPlatz?: Record<string, number>;
};

/**
 * Die Höchstpunkte passend zu den Einträgen eines Verlaufs: der Verlauf führt nur gewertete Spieltage, darum wird
 * nach der Spieltag-Nummer zugeordnet, nicht nach der Stelle in der Liste.
 */
function formGrenzen(verlauf: SaisonVerlauf | null | undefined, maxJeSpieltag: readonly number[]): number[] {
  return (verlauf?.spieltage ?? []).map((t) => maxJeSpieltag[t.nummer - 1] ?? Math.max(TAGESPUNKTE_MAX_ALTE_REGEL, ...maxJeSpieltag));
}

/**
 * Trägt der Verlauf Duell-Punkte? Mehr Tagespunkte, als die Punkte-Regel des Spielstands an diesem Spieltag
 * hergibt, gibt es im Duell nicht. Ältere Saves (Manager Mode, Rangtabelle) tragen als Tagespunkte die PPs-Summe —
 * dort wäre jede Form „Sieg", also zeigt die Ansicht gar keine. Früher stand hier eine feste Zahl (erst 4, dann 6):
 * ein einziger Tag darüber ließ die Form für ALLE verschwinden („noch kein Spieltag“, neues Spiel mit bis zu 8 Punkten).
 */
export function istDuellVerlauf(verlauf: SaisonVerlauf | null | undefined, maxJeSpieltag: readonly number[]): boolean {
  if (!verlauf) return false;
  const grenzen = formGrenzen(verlauf, maxJeSpieltag);
  let gesehen = false;
  for (const eintraege of Object.values(verlauf.byTeamId)) {
    for (const [index, e] of eintraege.entries()) {
      if (!e.played || e.tagespunkte == null) continue;
      gesehen = true;
      if (e.tagespunkte > (grenzen[index] ?? TAGESPUNKTE_MAX_ALTE_REGEL)) return false;
    }
  }
  return gesehen;
}

export type FormTon = "s" | "u" | "n";

/** Das Mockup zeigt die letzten sechs Spieltage. */
export const FORM_ANZAHL = 6;

/** Immer `anzahl` Plätze: vorn leere Plätze („o"), dann die Form, ältester zuerst. */
export function formPlaetze(form: ReadonlyArray<{ ton: FormTon; punkte: number }>, anzahl = FORM_ANZAHL): Array<{ ton: FormTon | "o"; punkte: number | null }> {
  const rest = form.slice(-anzahl);
  return [
    ...Array.from({ length: Math.max(0, anzahl - rest.length) }, () => ({ ton: "o" as const, punkte: null })),
    ...rest,
  ];
}

/**
 * DIE eine Form-Regel (Start, Saisonstand, Spielplan samt Kalender): grün ab 3 Punkten, grau 2 bis unter 3, rot unter 2.
 * Reine Anzeige, keine Wertungsregel.
 */
export function formTon(punkteDesTages: number): FormTon {
  if (punkteDesTages >= 3) return "s";
  return punkteDesTages >= 2 ? "u" : "n";
}

/** Form der letzten gespielten Spieltage, ältester zuerst. */
export function formAusVerlauf(eintraege: readonly VerlaufEintrag[] | undefined | null, anzahl = FORM_ANZAHL): Array<{ ton: FormTon; punkte: number }> {
  const gespielt = (eintraege ?? []).filter((e) => e.played && e.tagespunkte != null);
  return gespielt.slice(-anzahl).map((e) => ({ ton: formTon(e.tagespunkte ?? 0), punkte: e.tagespunkte ?? 0 }));
}

export type VerlaufsLinie = { teamId: string; raenge: Array<number | null>; punkte: Array<number | null> };

/**
 * Rang je gespieltem Spieltag, GEZÄHLT INNERHALB DER LIGA des Teams. Maßgeblich ist der Platz am Eintrag (`platz`,
 * eine Quelle für alle Anzeigen). Nur ohne ihn (Stände ohne Ergebniszeilen) wird nach Punkten geordnet, bei Gleichstand
 * nach dem heutigen Tabellenrang.
 */
export function baueVerlaufsLinien(verlauf: SaisonVerlauf, zeilen: readonly SaisonstandZeile[]): { tage: number[]; linien: VerlaufsLinie[] } {
  const tage = verlauf.spieltage.filter((t) => t.played).map((t) => t.nummer);
  const gespielteIndizes = verlauf.spieltage.map((t, i) => (t.played ? i : -1)).filter((i) => i >= 0);
  const linien = new Map<string, VerlaufsLinie>(
    zeilen.map((z) => [z.teamId, { teamId: z.teamId, raenge: [], punkte: [] }]),
  );
  for (const index of gespielteIndizes) {
    const tiers = new Map<string, SaisonstandZeile[]>();
    for (const z of zeilen) {
      const key = z.leagueTier ?? "alle";
      tiers.set(key, [...(tiers.get(key) ?? []), z]);
    }
    for (const gruppe of tiers.values()) {
      const mitPunkten = gruppe.map((z) => ({ z, p: verlauf.byTeamId[z.teamId]?.[index]?.cumulativePoints ?? null }));
      mitPunkten.sort((a, b) => (b.p ?? -1) - (a.p ?? -1) || (a.z.rank ?? 999) - (b.z.rank ?? 999));
      mitPunkten.forEach((eintrag, platz) => {
        const linie = linien.get(eintrag.z.teamId);
        if (!linie) return;
        linie.raenge.push(verlauf.byTeamId[eintrag.z.teamId]?.[index]?.platz ?? (eintrag.p == null ? null : platz + 1));
        linie.punkte.push(eintrag.p);
      });
    }
  }
  return { tage, linien: [...linien.values()] };
}

/**
 * Heatmap-Anteil einer Matrix-Zelle: Wert gegen den besten Wert derselben Disziplin (0..1).
 * Bewusst relativ zur Spalte, nicht gegen ein festes Maximum: wie viele Punkte eine Disziplin bisher
 * hergegeben hat, hängt davon ab, wie oft sie schon lief.
 */
export function matrixAnteil(wert: number | null | undefined, spaltenMaximum: number): number | null {
  if (wert == null || !Number.isFinite(wert)) return null;
  if (!(spaltenMaximum > 0)) return 0;
  return Math.max(0, Math.min(1, wert / spaltenMaximum));
}

/** Tooltip-Text für eine Rangbewegung. */
export function bewegungText(delta: number | null | undefined): { zeichen: "▲" | "▼" | "–"; zahl: number; ton: "plus" | "minus" | "null" } {
  if (delta == null || !Number.isFinite(delta) || delta === 0) return { zeichen: "–", zahl: 0, ton: "null" };
  return delta > 0 ? { zeichen: "▲", zahl: delta, ton: "plus" } : { zeichen: "▼", zahl: Math.abs(delta), ton: "minus" };
}

/**
 * Fünf klar getrennte Stufen je Disziplin-Spalte (Chris 18.11.: „Punkte in der Matrix besser
 * voneinander abheben"). Stufe nach Platz in der Spalte, nicht nach Anteil am Besten: ein
 * Anteils-Verlauf landet bei 16 Teams fast immer im matschigen Mittelfeld.
 * 4 = Spitze (oberstes Fünftel), 3 = gut, 2 = Mitte, 1 = schwach, 0 = Schluss. Gleiche Werte
 * teilen sich die bessere Stufe. null = kein Wert.
 */
export function matrixStufe(wert: number | null | undefined, spaltenWerte: ReadonlyArray<number | null | undefined>): number | null {
  if (wert == null || !Number.isFinite(wert)) return null;
  const gueltig = spaltenWerte.filter((w): w is number => w != null && Number.isFinite(w));
  if (gueltig.length <= 1) return 2;
  const besser = gueltig.filter((w) => w > wert).length;
  return rangStufe(besser + 1, gueltig.length);
}

/** Stufe 0–4 aus einem Platz (1 = bester) unter n Teilnehmern. */
export function rangStufe(platz: number | null | undefined, n: number): number | null {
  if (platz == null || !Number.isFinite(platz) || n <= 0) return null;
  if (n === 1) return 2;
  const anteil = (Math.min(Math.max(platz, 1), n) - 1) / (n - 1);
  return Math.max(0, Math.min(4, 4 - Math.floor(anteil * 5 - 1e-9)));
}

/** EIN Einsatz einer Disziplin: gegen wen, mit welcher Zahl, wie ausgegangen (für den Tooltip der Matrix). */
export type DuellEinsatz = {
  /** Spieltag-Nummer (1-basiert). */
  spieltag: number;
  /** Ein Gegner im Duell, drei in der Vierergruppe. */
  gegner: string[];
  /** 0–10-Normierung (`ergebnisNormiert`), sonst gerundete Rohwerte (`seiten`), sonst null. */
  eigene: number | null;
  gegnerZahl: number | null;
  punkte: number;
  ausgang: "sieg" | "remis" | "niederlage";
  /** Nur Gruppe (Vierergruppe, Staffel „gross“): Platz 1–4 (Staffel: 1–16). */
  platz: number | null;
  /** Nur Gruppe: Teams der Gruppe (4, Staffel „gross“: 16); fehlt beim Duell. */
  teams?: number;
};

/** Duellpunkte eines Teams in einer Disziplin: geholt und möglich (2 je gespieltem Einsatz), dazu die Einzeleinsätze. */
export type DuellZelle = { punkte: number; moeglich: number; einsaetze: DuellEinsatz[] };

const ausgangVon = (p: number): DuellEinsatz["ausgang"] => (p >= 2 ? "sieg" : p === 1 ? "remis" : "niederlage");

/**
 * Ausgang einer GRUPPE mit 16 Teams (Staffel „gross“, 18.12.): aus dem Viertel (`bilanzNachVierteln`, dieselbe Funktion wie die Buchung), nicht aus der
 * Punktzahl. Die Leiter 4,5 … 0,5 sagt nichts darüber, ob Sieg (3P/2P), Remis (U) oder Niederlage (N); Platz 9 mit 2 Punkten ist ein Remis, kein Sieg.
 */
function ausgangGruppe(punkte: number, platz: number | null, teams: number): DuellEinsatz["ausgang"] {
  const viertel = platz != null ? bilanzNachVierteln(platz, teams) : null;
  if (!viertel) return ausgangVon(punkte);
  return viertel === "3P" || viertel === "2P" ? "sieg" : viertel === "U" ? "remis" : "niederlage";
}

/** Mögliche Punkte eines Einsatzes in einer Gruppe: Staffel „gross“ (16 Teams) 4,5 (Platz 1 der Leiter), sonst 2 wie bisher. */
function moeglichGruppe(teams: number): number {
  return leiterPunkte(1, teams) ?? 2;
}

/** Eine Tooltip-Zeile je Einsatz: „2 Pkt · Sieg 8–4 gegen Royal Court (Spieltag 3)". */
export function einsatzZeile(e: DuellEinsatz, name: (teamId: string) => string): string {
  // Staffel „gross“ (16 Teams): „gegen die ganze Liga“ statt 15 Namen.
  const wer = e.teams != null && e.teams > 4 && e.gegner.length === e.teams - 1 ? "die ganze Liga" : e.gegner.map(name).join(", ");
  if (e.platz != null) return `${formatPunkte(e.punkte)} Pkt · Platz ${e.platz} von ${e.teams ?? 4} · gegen ${wer} (Spieltag ${e.spieltag})`;
  const wort = e.ausgang === "sieg" ? "Sieg" : e.ausgang === "remis" ? "Unentschieden" : "Niederlage";
  const zahlen = e.eigene != null && e.gegnerZahl != null ? ` ${e.eigene}–${e.gegnerZahl}` : "";
  return `${formatPunkte(e.punkte)} Pkt · ${wort}${zahlen} gegen ${wer} (Spieltag ${e.spieltag})`;
}

/**
 * Duellpunkte je Team und Disziplin (Katalog-Id) über alle gespielten Spieltage — die Zahl, die in
 * die Tabelle eingeht (2 Sieg / 1 Unentschieden / 0 Niederlage, Vierergruppe 2-1-0-0). Chris 18.11.:
 * „warum sind da noch Nachkommastellen? Man bekommt pro Sieg doch 2 Punkte, unentschieden 1."
 * Die Leistungspunkte der Spieler (PPs, mit Komma) gehören nicht in diese Matrix.
 */
export function duellPunkteJeDisziplin(
  uebersichten: ReadonlyArray<Pick<SpieltagsUebersicht, "paarungen" | "miniDmPods"> & { matchdayIndex?: number } | null | undefined>,
): Map<string, Map<string, DuellZelle>> {
  const ergebnis = new Map<string, Map<string, DuellZelle>>();
  const buche = (teamId: string, disciplineId: string, punkte: number, einsatz: Omit<DuellEinsatz, "punkte" | "ausgang">, moeglich = 2, ausgang: DuellEinsatz["ausgang"] = ausgangVon(punkte)) => {
    let jeDisziplin = ergebnis.get(teamId);
    if (!jeDisziplin) ergebnis.set(teamId, (jeDisziplin = new Map()));
    const zelle = jeDisziplin.get(disciplineId) ?? { punkte: 0, moeglich: 0, einsaetze: [] };
    zelle.punkte = addierePunkte(zelle.punkte, punkte);
    zelle.moeglich = addierePunkte(zelle.moeglich, moeglich);
    zelle.einsaetze.push({ ...einsatz, punkte, ausgang });
    jeDisziplin.set(disciplineId, zelle);
  };
  uebersichten.forEach((u, position) => {
    if (!u) return;
    const spieltag = (u.matchdayIndex ?? position) + 1;
    for (const p of u.paarungen) {
      for (const d of p.disziplinen) {
        if (!d.gespielt || d.punkteHeim == null || d.punkteGast == null) continue;
        // Vierergruppen-Disziplinen (Mini-DM, Battlefield) stehen hier UND in `miniDmPods`: dort zählen,
        // sonst würden die Punkte doppelt gebucht (Pkt-Spalte wäre kleiner als die Zeilensumme).
        // Zahlen aus Sicht der jeweiligen Seite: bevorzugt die 0–10-Normierung, sonst die gerundeten Rohwerte.
        const zahlen: [number, number] | null = d.ergebnisNormiert ?? (d.seiten ? [Math.round(d.seiten[0]), Math.round(d.seiten[1])] : null);
        if (!d.miniDmPodIdHeim) buche(p.homeTeamId, d.disciplineId, d.punkteHeim, { spieltag, gegner: [p.awayTeamId], eigene: zahlen?.[0] ?? null, gegnerZahl: zahlen?.[1] ?? null, platz: null });
        if (!d.miniDmPodIdGast) buche(p.awayTeamId, d.disciplineId, d.punkteGast, { spieltag, gegner: [p.homeTeamId], eigene: zahlen?.[1] ?? null, gegnerZahl: zahlen?.[0] ?? null, platz: null });
      }
    }
    for (const pod of u.miniDmPods ?? []) {
      for (const m of pod.mitglieder) {
        if (m.teamPoints == null) continue;
        const teams = istStaffelGrossGroesse(pod.mitglieder.length) ? pod.mitglieder.length : 4;
        buche(m.teamId, pod.disciplineId, m.teamPoints, {
          spieltag, gegner: pod.mitglieder.filter((x) => x.teamId !== m.teamId).map((x) => x.teamId), eigene: null, gegnerZahl: null, platz: m.platz, teams,
        }, moeglichGruppe(teams), ausgangGruppe(m.teamPoints, m.platz, teams));
      }
    }
  });
  return ergebnis;
}

/** Stufe 0–4 nach Anteil der möglichen Duellpunkte: keine · weniger als die Hälfte · Hälfte · mehr · alle. */
export function anteilStufe(zelle: DuellZelle | null | undefined): number | null {
  if (!zelle || !(zelle.moeglich > 0)) return null;
  const a = zelle.punkte / zelle.moeglich;
  if (a <= 0) return 0;
  if (a >= 1) return 4;
  if (a < 0.5) return 1;
  if (a > 0.5) return 3;
  return 2;
}

/* ------------------------------------------------------------------------------------------------
 * Runde 2 (18.11.): Rang-Bänder der Bereiche, Sparkline, Abstand zum Führer, Kaderstärke-Verhältnis.
 * ---------------------------------------------------------------------------------------------- */

export type RangBand = "gut" | "warn" | "risk";

/** Projekt-Konvention (Top-10-Markierung): Rang 1–3 gut (grün), 4–6 warn (gelb), 7–10 risk (rot), ab 11 keine. */
export function rangBand(rang: number | null | undefined): RangBand | null {
  if (rang == null || !Number.isFinite(rang) || rang < 1) return null;
  if (rang <= 3) return "gut";
  if (rang <= 6) return "warn";
  if (rang <= 10) return "risk";
  return null;
}

/**
 * Rang je Team nach einem Wert (höher = besser) innerhalb der übergebenen Gruppe. Gleichstand teilt den
 * SCHLECHTEREN Rang (wie `buildValueRanks` der klassischen Ansicht): zu Saisonbeginn stehen alle auf 0
 * und bekommen dann keinen grünen Rang. Teams ohne Wert tauchen nicht auf.
 */
export function wertRaenge<T>(gruppe: readonly T[], id: (t: T) => string, wert: (t: T) => number | null | undefined): Map<string, number> {
  const werte = gruppe.map((t) => ({ id: id(t), w: wert(t) })).filter((e): e is { id: string; w: number } => e.w != null && Number.isFinite(e.w));
  return new Map(werte.map((e) => [e.id, werte.filter((o) => o.w >= e.w).length] as const));
}

/** Sparkline des Tabellenplatzes: Punkte für ein `<polyline>` und der Endpunkt. Platz 1 liegt oben. */
export function sparklinePunkte(
  raenge: ReadonlyArray<number | null>,
  ligaGroesse: number,
  breite = 84,
  hoehe = 22,
): { punkte: string; ende: { x: number; y: number } } | null {
  const gueltig = raenge.map((r, i) => ({ r, i })).filter((e): e is { r: number; i: number } => e.r != null && Number.isFinite(e.r));
  if (gueltig.length < 2) return null;
  const n = raenge.length;
  const x = (i: number) => 3 + (i / (n - 1)) * (breite - 8);
  const y = (r: number) => 3 + ((r - 1) / Math.max(ligaGroesse - 1, 1)) * (hoehe - 6);
  const punkte = gueltig.map((e) => `${x(e.i).toFixed(1)},${y(e.r).toFixed(1)}`);
  const letzter = gueltig[gueltig.length - 1]!;
  return { punkte: punkte.join(" "), ende: { x: Number(x(letzter.i).toFixed(1)), y: Number(y(letzter.r).toFixed(1)) } };
}

/** Punkte hinter dem Tabellenführer der Liga (Zahl > 0); der Führer selbst und Teams ohne Wertung: null. */
export function abstandZumFuehrer(zeile: Pick<SaisonstandZeile, "points">, liga: ReadonlyArray<Pick<SaisonstandZeile, "points">>): number | null {
  const eigene = punkte(zeile);
  if (eigene == null) return null;
  const beste = Math.max(...liga.map((z) => punkte(z) ?? Number.NEGATIVE_INFINITY));
  if (!Number.isFinite(beste)) return null;
  const abstand = beste - eigene;
  return abstand > 0 ? abstand : null;
}

/**
 * Kaderstärke-Verhältnis zweier Teams in einer Disziplin: Anteil A an A+B in ganzen Prozent.
 * KEINE Siegchance und keine Prognose — nur das Verhältnis der beiden Kaderstärke-Werte (Top-6-Summe
 * der Disziplin-Eignung). Ohne Werte oder ohne Summe: null.
 */
export function kaderStaerkeAnteil(a: number | null | undefined, b: number | null | undefined): number | null {
  if (a == null || b == null || !Number.isFinite(a) || !Number.isFinite(b) || a < 0 || b < 0 || a + b <= 0) return null;
  return Math.round((a / (a + b)) * 100);
}

export type ShowdownKandidat = { id: string; rangHeim: number | null; rangGast: number | null; eigen: boolean };
export type ShowdownAuswahl = { id: string; tag: "Dein Spiel" | "Spitzenspiel" | "Kellerduell" };

/**
 * Welche Paarungen der eigenen Liga der Showdown zeigt: das eigene Spiel, das Spitzenspiel (kleinste
 * Rangsumme) und das Kellerduell (größte Rangsumme). Eine Paarung steht nur einmal da.
 */
export function waehleShowdownPaarungen(kandidaten: readonly ShowdownKandidat[]): ShowdownAuswahl[] {
  const aus: ShowdownAuswahl[] = [];
  const eigen = kandidaten.find((k) => k.eigen);
  if (eigen) aus.push({ id: eigen.id, tag: "Dein Spiel" });
  const summe = (k: ShowdownKandidat) => (k.rangHeim != null && k.rangGast != null ? k.rangHeim + k.rangGast : null);
  const rest = kandidaten.filter((k) => !k.eigen && summe(k) != null).sort((x, y) => summe(x)! - summe(y)!);
  const spitze = rest[0];
  const keller = rest.length > 1 ? rest[rest.length - 1] : undefined;
  if (spitze) aus.push({ id: spitze.id, tag: "Spitzenspiel" });
  if (keller) aus.push({ id: keller.id, tag: "Kellerduell" });
  return aus;
}


/**
 * Liga-Rang statt Gesamtrang: die Standings-Zeilen tragen je nach Quelle den Rang über alle 32 Teams
 * (Abnahme 18.11.: Liga 1 zeigte 1, 3, 4, 8 … 32). Die Ansicht rechnet aber mit Platz 1–16 je Liga (Zonen, Lagesatz, Gesamt = Rang + 16).
 * Neuer Rang = 1 + Zahl der Teams DERSELBEN Liga mit besserem Rang; gleiche Ränge bleiben gleich. Auf schon richtigen Liga-Rängen ändert das nichts.
 */
export function mitLigaRang<T extends { leagueTier?: LeagueTier | null; rank: number | null }>(zeilen: readonly T[]): T[] {
  return zeilen.map((z) => {
    if (!z.leagueTier || z.rank == null) return z;
    const besser = zeilen.filter((o) => o.leagueTier === z.leagueTier && o.rank != null && o.rank < (z.rank as number)).length;
    return besser + 1 === z.rank ? z : { ...z, rank: besser + 1 };
  });
}

/**
 * Punkte eines Teams je Bereich (POW/SPE/MEN/SOC) aus den Duellpunkten der Disziplinen des Bereichs: DIESELBE Quelle wie die Matrix und die
 * Teamkarte. Die Leistungspunkte (PPs) des Ledgers stehen im Duell-Modus nicht in der Zeile (zeigte überall 0).
 */
export function bereichsPunkteAusDuellen(
  duellMatrix: ReadonlyMap<string, ReadonlyMap<string, { punkte: number }>>,
  teamId: string,
  katalogIds: readonly string[],
): number {
  const zeile = duellMatrix.get(teamId);
  return katalogIds.reduce((summe, id) => summe + (zeile?.get(id)?.punkte ?? 0), 0);
}

/** Die Disziplin-IDs in der Reihenfolge des Saison-Spielplans (Spieltag für Spieltag, Slot 1 vor Slot 2), jede einmal. */
export function disziplinReihenfolgeAusSpielplan(
  eintraege: ReadonlyArray<{ matchdayIndex: number; discipline1: { disciplineId: string } | null; discipline2: { disciplineId: string } | null }>,
): string[] {
  const ids: string[] = [];
  for (const e of [...eintraege].sort((a, b) => a.matchdayIndex - b.matchdayIndex)) {
    for (const slot of [e.discipline1, e.discipline2]) {
      if (slot?.disciplineId && !ids.includes(slot.disciplineId)) ids.push(slot.disciplineId);
    }
  }
  return ids;
}

/** Sortiert Schlüssel nach ihrer Stelle im Spielplan; was dort nicht vorkommt, steht hinten (in der bisherigen Reihenfolge). */
export function sortiereNachSpielplan<T>(schluessel: readonly T[], katalogId: (k: T) => string, reihenfolge: readonly string[] | null | undefined): T[] {
  if (!reihenfolge || reihenfolge.length === 0) return [...schluessel];
  const stelle = (k: T) => {
    const i = reihenfolge.indexOf(katalogId(k));
    return i < 0 ? Number.POSITIVE_INFINITY : i;
  };
  return schluessel.map((k, i) => ({ k, i })).sort((a, b) => stelle(a.k) - stelle(b.k) || a.i - b.i).map((e) => e.k);
}
