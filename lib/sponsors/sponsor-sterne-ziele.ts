/**
 * SPONSOREN MIT STERNEN: ZIELE ALS AUFGABE (07.12., Konzept Abschnitt 6). Jedes Ziel hat fuenf Teile, ueberall dieselben: Aufgabe in einem Satz,
 * was zaehlt (Messgroesse, Start, Zielwert), wie man Einfluss nimmt (Seiten als Links), Fortschritt (Start, Stand, Prognose, Ziel, „bei
 * Abrechnung heute“) und Bonus ohne Abzug (Hoechstbetrag x Erfuellung).
 *
 * Start und Zielwert friert der Stichtag ein (`sichereSponsorTopf`, Feld `sterne.ziel` am eingefrorenen Teamstand); vorher rechnet die Seite
 * sie aus dem heutigen Stand (vorlaeufig). Die Messung je Spieltag schreibt `zeichneZielVerlauf` in den Stempel (Verlauf, Postfach-Meldungen).
 * Seite, Office-Kachel, Postfach und Saisonende-Abrechnung lesen ALLE `messeSterneZiel` (gezeigt = gebucht).
 */
import { sponsorNachDraftFuer } from "@/lib/resolve/sponsor-nach-draft";
import { startZielFuer } from "@/lib/board/start-ziele-stand";
import type { GameState } from "@/lib/data/olyDataTypes";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { spieltageDerSaison, summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { marketabilityFuer } from "@/lib/marketing/marketing-kontext";
import { marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { zaehleEntwickelteSpieler } from "@/lib/progression/spieler-entwicklung-zaehler";
import { baueSaisonFortschritt } from "@/lib/training/training-heatmap";
import { gueltigerSponsorStempel } from "@/lib/resolve/sponsor-regel";
import { SPONSOR_FARBE_LABEL } from "@/lib/sponsors/sponsor-topf-modell";
import { r1, zielBonus, zielErfuellung } from "@/lib/sponsors/sponsor-sterne-modell";
import { farbStaerkeAlle } from "@/lib/sponsors/sponsor-sterne-eingaben";
import { ligaVonAlle } from "@/lib/sponsors/sponsor-topf-eingaben";
import type { SponsorFarbe, SponsorZielTyp } from "@/lib/sponsors/sponsor-topf-typen";

const KATEGORIE: Record<SponsorFarbe, "power" | "speed" | "mental" | "social"> = { pow: "power", spe: "speed", men: "mental", soc: "social" };
const DISZIPLINEN: Record<SponsorFarbe, string> = {
  pow: "Mini DM, Breaking, Gewichtheben, Hockey, TDM",
  spe: "Time Trial, Climbing, Fechten, Spurt, Staffel",
  men: "I Spy, Schach, Takeshi, Tennis, Wettessen",
  soc: "Basketball, Battlefield, Eiskunst, Football, Showcase",
};
export const FARB_DISZIPLINEN = DISZIPLINEN;

/** Ein Link auf eine Seite der App (Ansicht der Icon-Schiene). */
export type ZielLink = { text: string; ansicht: string };

export type ZielLatte = { start: number; ziel: number; null: number };

export type SterneZielStand = {
  typ: SponsorZielTyp;
  aufgabe: string;
  wasZaehlt: string;
  einfluss: ZielLink[];
  woSehen: string;
  /** Text der Messgroesse fuer Balken und Kachel ("Werbewert", "Platz", "Spieler"). */
  einheit: string;
  /** true = kleiner ist besser (Platz). */
  kleinerBesser: boolean;
  start: number;
  ziel: number;
  nullWert: number;
  stand: number;
  prognose: number;
  erfuellung: number;
  erfuellungPrognose: number;
  zielMax: number;
  bonusHeute: number;
  bonusPrognose: number;
  verlauf: Array<{ spieltag: number; wert: number }>;
  /** true = vor dem Stichtag (Start und Zielwert noch nicht eingefroren). */
  vorlaeufig: boolean;
};

// ── Messgroessen ────────────────────────────────────────────────────────────────────────────────────

const punkteCache = new WeakMap<object, Map<string, Record<string, number>>>();
function farbPunkte(gameState: GameState): Map<string, Record<string, number>> {
  let hit = punkteCache.get(gameState);
  if (!hit) {
    const ledger = buildSeasonPointsLedger(gameState);
    hit = new Map(gameState.teams.map((t) => [t.teamId, { ...(ledger.teamSummariesByTeamId.get(t.teamId)?.pointsByArea ?? {}) } as Record<string, number>]));
    punkteCache.set(gameState, hit);
  }
  return hit;
}

function gebuchteSpieltage(gameState: GameState): number {
  const id = gameState.seasonState.seasonId ?? gameState.season.id;
  return (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === id).length;
}

/** Platz des Teams in der eigenen Liga nach Punkten in den fuenf Disziplinen der Farbe (vor Spieltag 1: Farb-Staerke). */
export function farbPlatz(gameState: GameState, teamId: string, farbe: SponsorFarbe): number {
  if (gebuchteSpieltage(gameState) === 0) return Math.max(1, Math.round(farbStaerkeAlle(gameState)[teamId]?.rang[farbe] ?? 8));
  const ligen = ligaVonAlle(gameState);
  const punkte = farbPunkte(gameState);
  const ids = gameState.teams.filter((t) => ligen[t.teamId] === ligen[teamId]).map((t) => t.teamId);
  const p = (id: string) => punkte.get(id)?.[KATEGORIE[farbe]] ?? 0;
  return [...ids].sort((a, b) => p(b) - p(a) || a.localeCompare(b)).indexOf(teamId) + 1;
}

export function farbPunkteVon(gameState: GameState, teamId: string, farbe: SponsorFarbe): number {
  return farbPunkte(gameState).get(teamId)?.[KATEGORIE[farbe]] ?? 0;
}

const ohneStandCache = new WeakMap<object, GameState>();
/**
 * Der Spielstand ohne eingefrorenen Marketing-Stand: der Werbewert folgt dann der LAUFENDEN Leistung (Perzentil heute), sonst stuende er die
 * ganze Saison auf dem Wert vom ersten Spieltag und das Ziel waere nur ueber einen Wechsel des Aushaengeschilds zu bewegen.
 */
function ohneMarketingStand(gameState: GameState): GameState {
  let g = ohneStandCache.get(gameState);
  if (!g) {
    g = { ...gameState, seasonState: { ...gameState.seasonState, marketingStand: undefined } };
    ohneStandCache.set(gameState, g);
  }
  return g;
}

/**
 * Besitzanzeige nach dem Geschlecht des Spielers (Chris, 07.12.: „Bitte auch darauf achten dass "SEIN/IHR" korrekt genutzt wird“):
 * m = „sein“, f = „ihr“, sonst der Name mit Genitiv („Vex Nightclaws“). LOKAL bis der zentrale Helfer `lib/text/pronomen.ts`
 * (Branch claude/pronomen-07-12) auf main ist; danach hierauf umstellen.
 */
export function besitzWort(gender: string | null | undefined, name: string): string {
  const g = String(gender ?? "").trim().toLowerCase();
  if (g === "m" || g === "male" || g === "maennlich" || g === "männlich") return "sein";
  if (g === "f" || g === "w" || g === "female" || g === "weiblich") return "ihr";
  return /[sxzß]$/i.test(name) ? `${name}’` : `${name}s`;
}

/** Werbewert des Aushaengeschilds (sonst des werbestaerksten Spielers im Kader), 0..100, mit der Leistung von heute. */
export function aushaengeschildWert(gameState0: GameState, teamId: string): { wert: number; spielerName: string | null; gender?: string | null } {
  const gameState = ohneMarketingStand(gameState0);
  const wahl = gameState.seasonState.marketingAushaengeschild?.[teamId]?.playerId ?? null;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => gameState.players.find((p) => p.id === r.playerId)).filter((p): p is NonNullable<typeof p> => p != null);
  const kandidaten = wahl ? kader.filter((p) => p.id === wahl) : kader;
  let best: { wert: number; spielerName: string | null; gender?: string | null } = { wert: 0, spielerName: null };
  for (const p of kandidaten.length ? kandidaten : kader) {
    let w = 0;
    try {
      w = marketabilityFuer(gameState, teamId, p);
    } catch {
      w = 0;
    }
    if (w > best.wert) best = { wert: Math.round(w), spielerName: p.name, gender: p.gender ?? null };
  }
  return best;
}

/**
 * Saisonergebnis der gewerteten Spieltage (Betriebsrechnung der Finanzseite, ohne Kredit-Ein- und Auszahlungen; Zinsen zaehlen). Die Buchung
 * speichert Gehalt, Unterhalt und Zins mit Minus, alles andere mit Plus.
 */
export function saisonergebnisBisher(gameState: GameState, teamId: string): number {
  const b = summeSpieltagBuchungen(gameState, teamId);
  return r1(b.sponsorBasis + b.gebaeudeEinnahme + b.gebaeudeUnterhalt + b.gehalt + b.rangAbschlag + b.marketing + b.tickets + b.dauerkarten + b.kreditZins + b.tvKorrektur);
}

/** Spieler des Kaders, die in dieser Saison netto mindestens 2 Attributpunkte zugelegt haben (Trainingsseite, Saisonbilanz; dazu Saisonend-Ereignisse). */
export function entwickelteSpieler(gameState: GameState, teamId: string): number {
  let n = 0;
  for (const r of gameState.rosters) {
    if (r.teamId !== teamId) continue;
    const f = baueSaisonFortschritt(gameState, r.playerId);
    if (f && f.nettoSumme >= 2) n += 1;
  }
  return Math.max(n, zaehleEntwickelteSpieler(gameState, teamId));
}

/** Das Aushaengeschild des Teams: gewaehlt (Marketing), sonst der Spieler mit der hoechsten Bewertung im Kader. */
export function aushaengeschildSpieler(gameState: GameState, teamId: string): { id: string; name: string; gender: string | null } | null {
  const wahl = gameState.seasonState.marketingAushaengeschild?.[teamId]?.playerId ?? null;
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).map((r) => gameState.players.find((p) => p.id === r.playerId)).filter((p): p is NonNullable<typeof p> => p != null);
  const p = (wahl ? kader.find((x) => x.id === wahl) : null) ?? [...kader].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || a.id.localeCompare(b.id))[0] ?? null;
  return p ? { id: p.id, name: p.name, gender: p.gender ?? null } : null;
}

const ppCache = new WeakMap<object, Map<string, number>>();
function ppJeSpieler(gameState: GameState): Map<string, number> {
  let hit = ppCache.get(gameState);
  if (!hit) {
    const ledger = buildSeasonPointsLedger(gameState);
    hit = new Map([...ledger.playerSummariesByPlayerId.entries()].map(([id, x]) => [id, x.totalPoints] as const));
    ppCache.set(gameState, hit);
  }
  return hit;
}

/**
 * Platz des Aushaengeschilds unter allen Spielern der eigenen Liga: nach gesammelten PP der Saison (Einsaetze, Leistung, Podeste), vor dem ersten
 * Spieltag nach der Bewertung (die Erwartung). Kleiner ist besser.
 */
export function aushaengeschildPlatz(gameState: GameState, teamId: string): number {
  const spieler = aushaengeschildSpieler(gameState, teamId);
  if (!spieler) return 99;
  const ligen = ligaVonAlle(gameState);
  const teamVon = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  const ligaSpieler = gameState.players.filter((p) => {
    const t = teamVon.get(p.id);
    return t != null && ligen[t] === ligen[teamId];
  });
  const mitPunkten = gebuchteSpieltage(gameState) > 0;
  const pp = mitPunkten ? ppJeSpieler(gameState) : null;
  const wert = (id: string, rating: number) => (pp ? pp.get(id) ?? 0 : rating);
  const sortiert = [...ligaSpieler].sort((a, b) => wert(b.id, b.rating ?? 0) - wert(a.id, a.rating ?? 0) || a.id.localeCompare(b.id));
  const i = sortiert.findIndex((p) => p.id === spieler.id);
  return i < 0 ? 99 : i + 1;
}

function termineZugesagt(gameState: GameState, teamId: string): number {
  const id = gameState.seasonState.seasonId ?? gameState.season.id;
  return (gueltigerSponsorStempel(gameState)?.termine ?? []).filter((t) => t.seasonId === id && t.teamId === teamId && (t.status === "zugesagt" || t.status === "truhe")).length;
}

/** Der heutige Wert der Messgroesse eines Ziels. */
export function zielMesswert(gameState: GameState, teamId: string, typ: SponsorZielTyp, hausfarbe: SponsorFarbe): number {
  switch (typ) {
    case "aushaengeschild":
      return aushaengeschildPlatz(gameState, teamId);
    case "werbegeld":
      try {
        return r1(marketingTeamUebersicht(gameState, teamId).werbegeld);
      } catch {
        return 0;
      }
    case "farbplatz":
      return farbPlatz(gameState, teamId, hausfarbe);
    case "entwicklung":
      return entwickelteSpieler(gameState, teamId);
    case "saisonergebnis":
      return saisonergebnisBisher(gameState, teamId);
    case "termine":
      return termineZugesagt(gameState, teamId);
  }
}

/** Die Latte eines Ziels aus der eigenen Ausgangslage (Chris: „passend zu dem was das team ggf. auch leisten kann! nicht wieder utopisch“). */
export function zielLatte(
  gameState: GameState,
  teamId: string,
  typ: SponsorZielTyp,
  hausfarbe: SponsorFarbe,
  termine: number,
  /** Hochrechnung des Saisonergebnisses bei Unterschrift bzw. Stichtag (nur Ziel "saisonergebnis"). */
  hochrechnung?: number,
): ZielLatte {
  const start = zielMesswert(gameState, teamId, typ, hausfarbe);
  switch (typ) {
    case "aushaengeschild": {
      // Erwartung = Platz nach Bewertung unter den Spielern der Liga. Gemessen 07.12. (Lauf LF-S1, 14 Ziele): das Aushaengeschild (meist der am
      // besten bewertete Spieler) endet im Mittel auf dem 1,2- bis 1,3-fachen Platz seiner Bewertung; mit der Latte 0,6 / 1,4 lag die Erfuellung bei
      // 11 bis 34 %. Jetzt voll bei 80 % des erwarteten Platzes, nichts ab dem 1,8-fachen (+2): beim gemessenen Mittel gut die Haelfte.
      const ziel = Math.max(1, Math.round(start * 0.8));
      return { start, ziel, null: Math.max(ziel + 6, Math.round(start * 1.8) + 2) };
    }
    case "werbegeld":
      return { start, ziel: r1(Math.max(start + 2, start * 1.15)), null: start };
    case "farbplatz": {
      const n = farbStaerkeAlle(gameState)[teamId]?.ligaGroesse ?? 16;
      // START_ZIELE (22.12.): der Startwert kommt aus Budget und Vereinsprofil und bleibt stehen, sonst machte jeder starke Pick das Ziel haerter.
      // SPONSOR_NACH_DRAFT (24.12.): dort wird erst nach dem Draft unterschrieben, das Ziel kommt aus dem echten Kader.
      const von = (sponsorNachDraftFuer(gameState) === "neu" ? undefined : startZielFuer(gameState, teamId)?.farbStart[hausfarbe]) ?? start;
      const ziel = von <= 3 ? Math.max(1, von) : Math.max(1, von - 2);
      return { start: von, ziel, null: Math.min(n + 1, ziel + 5) };
    }
    case "entwicklung": {
      const kader = gameState.rosters.filter((r) => r.teamId === teamId).length;
      // Gemessen 07.12. (Lauf STERNE-S1, Saison 1): mit Training je Spieltag legen 9 bis 10 von 14 Spielern netto 2 Punkte zu; die Latte liegt
      // deshalb bei 85 % des Kaders (voll) und 45 % (nichts), damit die Trefferquote in der Mitte liegt (Konzept: 35 bis 65 %).
      return { start: 0, ziel: Math.max(4, Math.round(kader * 0.85)), null: Math.max(0, Math.round(kader * 0.45)) };
    }
    case "saisonergebnis": {
      // Latte aus der Hochrechnung (Konzept 6.2: „Latte je Team aus der Hochrechnung bei Unterschrift“): voll 15 C ueber, nichts 20 C unter ihr.
      const h = Math.round(hochrechnung ?? 0);
      return { start: 0, ziel: h + 15, null: h - 20 };
    }
    case "termine":
      return { start: 0, ziel: Math.max(1, termine), null: 0 };
  }
}

function texte(
  typ: SponsorZielTyp,
  l: ZielLatte,
  hausfarbe: SponsorFarbe,
  spieler?: { name: string | null; gender?: string | null } | null,
): Pick<SterneZielStand, "aufgabe" | "wasZaehlt" | "einfluss" | "woSehen" | "einheit" | "kleinerBesser"> {
  const F = hausfarbe.toUpperCase();
  switch (typ) {
    case "aushaengeschild": {
      const name = spieler?.name ?? "Dein Markenbotschafter";
      const sein = spieler?.name ? besitzWort(spieler.gender, spieler.name) : "sein";
      return {
        aufgabe: `Mach ${name} zum Star: unter die besten ${l.ziel} PP-Sammler deiner Liga.`,
        wasZaehlt: `Der Platz deines Markenbotschafters (${name}) unter allen Spielern deiner Liga nach PP dieser Saison. Erwartet war Platz ${l.start} (nach Bewertung); voll bei Platz ${l.ziel}, nichts ab Platz ${l.null}, dazwischen anteilig. ${sein.charAt(0).toUpperCase()}${sein.slice(1)} Werbewert steigt mit.`,
        einfluss: [
          { text: "Einsatzliste (Einsätze, starke Disziplinen)", ansicht: "lineup" },
          { text: "Marketing › Markenbotschafter wählen", ansicht: "marketing" },
          { text: "Training", ansicht: "trainingV2" },
        ],
        woSehen: "Hier (Platz je Spieltag), im Postfach bei 50 %, bei Erfüllung und bei Gefahr, und in der Rangliste der Spieler.",
        einheit: "Platz (PP)",
        kleinerBesser: true,
      };
    }
    case "werbegeld":
      return {
        aufgabe: `Bring das Werbegeld deines Kaders auf ${l.ziel.toFixed(1).replace(".", ",")} C.`,
        wasZaehlt: `Die Summe des Werbegelds aller Spieler (dieselbe Zahl wie auf der Marketing-Seite) am Saisonende. Start ${l.start.toFixed(1).replace(".", ",")} C.`,
        einfluss: [{ text: "Marketing", ansicht: "marketing" }, { text: "Transfers", ansicht: "marketV2" }],
        woSehen: "Hier, auf der Marketing-Seite und auf der Office-Startseite.",
        einheit: "C Werbegeld",
        kleinerBesser: false,
      };
    case "farbplatz":
      return {
        aufgabe: l.start <= 3 ? `Halte in ${F} Platz ${l.ziel} deiner Liga.` : `Werde in ${F} mindestens ${l.ziel}. deiner Liga.`,
        wasZaehlt: `Dein Platz nach Punkten in den fünf ${SPONSOR_FARBE_LABEL[hausfarbe]}-Disziplinen (${DISZIPLINEN[hausfarbe]}) gegen alle Teams deiner Liga. Voll bei Platz ${l.ziel}, nichts ab Platz ${l.null}, dazwischen anteilig.`,
        einfluss: [{ text: "Einsatzliste", ansicht: "lineup" }, { text: "Training", ansicht: "trainingV2" }, { text: "Transfers", ansicht: "marketV2" }],
        woSehen: "Hier (Farbpunkte je Spieltag), im Spieltag-Abschluss und auf der Office-Startseite.",
        einheit: `Platz in ${F}`,
        kleinerBesser: true,
      };
    case "entwicklung":
      return {
        aufgabe: `${l.ziel} deiner Spieler sollen sich um je 2 Attributpunkte verbessern.`,
        wasZaehlt: `Spieler deines Kaders, die in dieser Saison netto mindestens 2 Attributpunkte zulegen (Training, Einsätze; dieselbe Saisonbilanz wie auf der Trainingsseite). Voll bei ${l.ziel}, nichts bis ${l.null}.`,
        einfluss: [{ text: "Training (Ziel-Disziplin, Vorlieben)", ansicht: "trainingV2" }, { text: "Einsatzliste", ansicht: "lineup" }],
        woSehen: "Hier, auf der Trainingsseite (Zuwachs) und auf der Office-Startseite.",
        einheit: "Spieler",
        kleinerBesser: false,
      };
    case "saisonergebnis":
      return {
        aufgabe: `Beende die Saison mit mindestens ${l.ziel} C Ergebnis der Spieltage.`,
        wasZaehlt: `Das Ergebnis deiner Spieltage auf der Finanzseite (Sponsor-Garantie, Tickets, Marketing, Gebäude minus Gehälter, Unterhalt, Zinsen). Hochgerechnet waren ${l.ziel - 15} C: voll bei ${l.ziel} C, nichts bei ${l.null} C, dazwischen anteilig.`,
        einfluss: [{ text: "Finanzen", ansicht: "finances" }, { text: "Transfers (Gehälter)", ansicht: "marketV2" }],
        woSehen: "Hier und auf der Finanzseite (Zeile Ergebnis der Saison).",
        einheit: "C Ergebnis",
        kleinerBesser: false,
      };
    case "termine":
      return {
        aufgabe: l.ziel === 1 ? "Sag den Sponsorentermin zu." : `Sag alle ${l.ziel} Sponsorentermine zu.`,
        wasZaehlt: "Zugesagte Sponsorentermine dieser Saison (jeder kostet einen Spieler eine Form-Stufe am nächsten Spieltag).",
        einfluss: [{ text: "Sponsorentermin beantworten", ansicht: "inboxV2" }],
        woSehen: "Hier und im Postfach, sobald ein Termin ansteht.",
        einheit: "Termine",
        kleinerBesser: false,
      };
  }
}

/** Prognose zum Saisonende: Trend seit dem Start (Zaehler und Ergebnis linear hochgerechnet, Plaetze und Werte vom Stand). */
function prognoseVon(typ: SponsorZielTyp, l: ZielLatte, stand: number, gebucht: number, n: number): number {
  if (gebucht <= 0 || n <= 0) return stand;
  if (typ === "saisonergebnis" || typ === "entwicklung") return r1((stand * n) / gebucht);
  if (typ === "werbegeld") return r1(l.start + ((stand - l.start) * n) / gebucht);
  return stand;
}

/**
 * Der volle Stand eines Sponsorziels. `latte` aus dem eingefrorenen Teamstand (nach dem Stichtag), sonst vorlaeufig aus dem heutigen Stand.
 * `null` ohne Ziel (1 Stern).
 */
export function messeSterneZiel(
  gameState: GameState,
  teamId: string,
  vertrag: { zielTyp: SponsorZielTyp | null; zielMax: number; hausfarbe: SponsorFarbe; termine: number },
  latte?: ZielLatte | null,
  /** Hochrechnung fuer die vorlaeufige Latte des Ziels "saisonergebnis" (vor dem Stichtag). */
  hochrechnung?: number,
): SterneZielStand | null {
  if (!vertrag.zielTyp || !(vertrag.zielMax > 0)) return null;
  const typ = vertrag.zielTyp;
  const l = latte ?? zielLatte(gameState, teamId, typ, vertrag.hausfarbe, vertrag.termine, hochrechnung);
  const stand = latte ? zielMesswert(gameState, teamId, typ, vertrag.hausfarbe) : l.start;
  const n = Math.max(1, spieltageDerSaison(gameState));
  const gebucht = gebuchteSpieltage(gameState);
  const prognose = prognoseVon(typ, l, stand, gebucht, n);
  const erfuellung = zielErfuellung(stand, l.null, l.ziel);
  const erfuellungPrognose = zielErfuellung(prognose, l.null, l.ziel);
  const verlauf = gueltigerSponsorStempel(gameState)?.zielVerlauf?.[teamId] ?? [];
  return {
    typ,
    ...texte(typ, l, vertrag.hausfarbe, typ === "aushaengeschild" ? aushaengeschildSpieler(gameState, teamId) : null),
    start: l.start,
    ziel: l.ziel,
    nullWert: l.null,
    stand,
    prognose,
    erfuellung: Math.round(erfuellung * 1000) / 1000,
    erfuellungPrognose: Math.round(erfuellungPrognose * 1000) / 1000,
    zielMax: vertrag.zielMax,
    bonusHeute: zielBonus(vertrag.zielMax, erfuellung),
    bonusPrognose: zielBonus(vertrag.zielMax, erfuellungPrognose),
    verlauf,
    vorlaeufig: !latte,
  };
}
