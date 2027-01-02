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
import { r1, zielBonus } from "@/lib/sponsors/sponsor-sterne-modell";
import { naechsteStufeSatz, zielAnteil, zielLeiter, type ZielLatte, type ZielLeiter } from "@/lib/sponsors/sponsor-ziel-leiter";
import { farbStaerkeAlle } from "@/lib/sponsors/sponsor-sterne-eingaben";
import { vertragsformLatte } from "@/lib/sponsors/sponsor-vertragsform-modell";
import { ligaGroesseVon, ligaVonAlle } from "@/lib/sponsors/sponsor-topf-eingaben";
import type { SponsorFarbe, SponsorSterne, SponsorVertragsformArt, SponsorZielTyp } from "@/lib/sponsors/sponsor-topf-typen";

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

export type { ZielLatte };

/** Ziel „entwicklung“: voll bei so viel des Kaders, nichts bei so viel. */
const ENTWICKLUNG_LATTE = { voll: 0.85, nichts: 0.45, mindestens: 4 } as const;
/** Ab so vielen Spielern steht ein Kader (Kader-Minimum); darunter nennen kaderabhaengige Ziele vor dem Stichtag keine feste Zahl. */
const KADER_STEHT_AB = 12;
/** Beispiel-Kadergroesse der Leiter, solange der Kader noch nicht steht. */
export const BEISPIEL_KADER = 16;

export function entwicklungLatte(kader: number): ZielLatte {
  return { start: 0, ziel: Math.max(ENTWICKLUNG_LATTE.mindestens, Math.round(kader * ENTWICKLUNG_LATTE.voll)), null: Math.max(0, Math.round(kader * ENTWICKLUNG_LATTE.nichts)) };
}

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
  /** true = kann nicht mehr verloren gehen: Saison zu Ende, oder die Messgroesse steigt nur (zugesagte Termine). Nur fuer das Wort „erfuellt“ statt „auf Kurs“. */
  sicher: boolean;
  zielMax: number;
  bonusHeute: number;
  bonusPrognose: number;
  verlauf: Array<{ spieltag: number; wert: number }>;
  /** true = vor dem Stichtag (Start und Zielwert noch nicht eingefroren). */
  vorlaeufig: boolean;
  /** true = der Kader steht noch nicht, die Zielzahl ist noch offen (Anzeige nennt Regel und Beispiel statt Zahl). */
  kaderOffen: boolean;
  /** „Heute: Platz 7 von 20.“ */
  standSatz: string;
  /** Erklaerung fuer den Hover (was genau gezaehlt wird). */
  hinweis: string;
  /** Stufen mit echten Betraegen; bei offenem Kader nur als Beispiel (Entwicklung) oder `null`. */
  leiter: ZielLeiter | null;
  naechsteStufe: string | null;
  /** Stempel `sponsorVertragsform`: der Satz zur Staffel unter dem Ziel; sonst `null`. */
  staffelSatz: string | null;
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

function eingefrorenerPlatz(gameState: GameState, teamId: string): number | null {
  const buch = gameState.seasonState.karriereBuch;
  if (!buch || buch.seasonId !== gameState.season.id) return null;
  const fall = buch.entscheidungen.find((e) => e.teamId === teamId && e.verletzung?.sponsorPlatz != null);
  if (!fall) return null;
  const wahl = gameState.seasonState.marketingAushaengeschild?.[teamId]?.playerId ?? null;
  return wahl == null || wahl === fall.playerId ? fall.verletzung!.sponsorPlatz! : null;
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
  // Karriereende durch Verletzung: es gilt der Stand vom Tag der Verletzung, solange kein anderer gewaehlt ist.
  const eingefroren = eingefrorenerPlatz(gameState, teamId);
  if (eingefroren != null) return eingefroren;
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
  /** Stempel `sponsorVertragsform`: die Sterne des Angebots; die Latte haengt dann an Start, Sternen und Liga (`vertragsformLatte`). */
  vertragsform?: { sterne: SponsorSterne } | null,
): ZielLatte {
  const start = zielMesswert(gameState, teamId, typ, hausfarbe);
  if (vertragsform) {
    const von = typ === "farbplatz" ? startZielFuer(gameState, teamId)?.farbStart[hausfarbe] ?? start : start;
    const latte = vertragsformLatte(typ, von, vertragsform.sterne, ligaVonAlle(gameState)[teamId] === 2 ? 2 : 1, {
      kader: gameState.rosters.filter((r) => r.teamId === teamId).length || BEISPIEL_KADER,
      ligaGroesse: farbStaerkeAlle(gameState)[teamId]?.ligaGroesse ?? 16,
      hochrechnung,
    });
    if (latte) return latte;
  }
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
      return entwicklungLatte(kader);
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

const komma = (x: number) => String(Math.round(x * 10) / 10).replace(".", ",");

type TextLage = { spielerName: string | null; kader: number; kaderOffen: boolean; beispiel: ZielLatte; anteilProzent: number };

/** Zielsatz mit Zahl, was gezaehlt wird und wie man Einfluss nimmt. */
function texte(
  typ: SponsorZielTyp,
  l: ZielLatte,
  hausfarbe: SponsorFarbe,
  lage: TextLage,
): Pick<SterneZielStand, "aufgabe" | "hinweis" | "einfluss" | "woSehen" | "einheit" | "kleinerBesser"> {
  const F = hausfarbe.toUpperCase();
  switch (typ) {
    case "aushaengeschild": {
      const name = lage.spielerName;
      return {
        aufgabe: lage.kaderOffen
          ? "Bring deinen Markenbotschafter bis zum Saisonende weit nach vorn unter alle Spieler deiner Liga (nach PP)."
          : `Bring ${name ?? "deinen Markenbotschafter"} bis zum Saisonende auf Platz ${l.ziel} oder besser unter allen Spielern deiner Liga (nach PP).`,
        hinweis: `${name && !lage.kaderOffen ? `Dein Markenbotschafter ist ${name}. ` : ""}Gezählt wird der Platz deines Markenbotschafters unter allen Spielern deiner Liga nach PP der Saison. Verlässt dieser Spieler den Kader, zählt ab dann dein neu gewählter, sonst dein bestbewerteter Spieler.`,
        einfluss: [
          { text: "Einsatzliste", ansicht: "lineup" },
          { text: "Markenbotschafter wählen", ansicht: "marketing" },
          { text: "Training", ansicht: "trainingV2" },
        ],
        woSehen: "Hier je Spieltag, im Postfach und in der Rangliste der Spieler.",
        einheit: "Platz (PP)",
        kleinerBesser: true,
      };
    }
    case "werbegeld":
      return {
        aufgabe: lage.kaderOffen
          ? "Steigere das Werbegeld deines Kaders bis zum Saisonende um 15 %."
          : `Bring das Werbegeld deines Kaders bis zum Saisonende auf ${komma(l.ziel)} C.`,
        hinweis: "Gezählt wird die Summe des Werbegelds aller Spieler am Saisonende, dieselbe Zahl wie auf der Marketing-Seite.",
        einfluss: [{ text: "Marketing", ansicht: "marketing" }, { text: "Transfers", ansicht: "marketV2" }],
        woSehen: "Hier, auf der Marketing-Seite und auf der Office-Startseite.",
        einheit: "C Werbegeld",
        kleinerBesser: false,
      };
    case "farbplatz":
      return {
        aufgabe: `Beende die Saison in ${F} ${l.ziel <= 1 ? "auf Platz 1" : `auf Platz ${l.ziel} oder besser`} deiner Liga.`,
        hinweis: `Gezählt wird deine Platzierung in der Liga nur in den ${SPONSOR_FARBE_LABEL[hausfarbe]}-Disziplinen (${DISZIPLINEN[hausfarbe]}). Abgerechnet wird nach dem letzten Spieltag.`,
        einfluss: [{ text: "Einsatzliste", ansicht: "lineup" }, { text: "Training", ansicht: "trainingV2" }, { text: "Transfers", ansicht: "marketV2" }],
        woSehen: "Hier je Spieltag, im Spieltag-Abschluss und auf der Office-Startseite.",
        einheit: `Platz in ${F}`,
        kleinerBesser: true,
      };
    case "entwicklung":
      return {
        aufgabe: lage.kaderOffen
          ? `${lage.anteilProzent} % deines Kaders legen bis zum Saisonende je mindestens 2 Attributpunkte zu (bei ${BEISPIEL_KADER} Spielern: ${lage.beispiel.ziel}).`
          : `${l.ziel} ${lage.kader >= l.ziel ? `deiner ${lage.kader} Spieler` : "deiner Spieler"} legen bis zum Saisonende je mindestens 2 Attributpunkte zu.`,
        hinweis: "Gezählt werden Spieler deines Kaders, deren Attribute seit Saisonstart zusammen um mindestens 2 Punkte gestiegen sind (Training, Einsätze).",
        einfluss: [{ text: "Training", ansicht: "trainingV2" }, { text: "Einsatzliste", ansicht: "lineup" }],
        woSehen: "Hier, auf der Trainingsseite und auf der Office-Startseite.",
        einheit: "Spieler",
        kleinerBesser: false,
      };
    case "saisonergebnis":
      return {
        aufgabe: lage.kaderOffen
          ? "Schließe die Saison mit einem Ergebnis der Spieltage ab, das 15 C über der Hochrechnung liegt."
          : `Schließe die Saison mit mindestens ${l.ziel} C Ergebnis der Spieltage ab.`,
        hinweis: "Gezählt wird das Ergebnis deiner Spieltage auf der Finanzseite: Sponsor, Tickets, Marketing und Gebäude minus Gehälter, Unterhalt und Zinsen.",
        einfluss: [{ text: "Finanzen", ansicht: "finances" }, { text: "Transfers (Gehälter)", ansicht: "marketV2" }],
        woSehen: "Hier und auf der Finanzseite.",
        einheit: "C Ergebnis",
        kleinerBesser: false,
      };
    case "termine":
      return {
        aufgabe: l.ziel === 1 ? "Sag bis zum Saisonende den Sponsorentermin zu." : `Sag bis zum Saisonende alle ${l.ziel} Sponsorentermine zu.`,
        hinweis: "Gezählt werden zugesagte Sponsorentermine dieser Saison. Jeder kostet einen Spieler eine Form-Stufe am nächsten Spieltag.",
        einfluss: [{ text: "Sponsorentermin beantworten", ansicht: "inboxV2" }],
        woSehen: "Hier und im Postfach, sobald ein Termin ansteht.",
        einheit: "Termine",
        kleinerBesser: false,
      };
  }
}

/** „Heute: …“ unter dem Zielsatz. */
function standSatz(typ: SponsorZielTyp, stand: number, l: ZielLatte, lage: { gebucht: number; liga: number; vorlaeufig: boolean; kaderOffen: boolean }): string {
  if (lage.kaderOffen) {
    if (typ === "entwicklung" || typ === "aushaengeschild") return "Die genaue Zahl steht fest, sobald dein Kader steht.";
    return "Die Zahl steht nach dem Draft fest.";
  }
  const wort = lage.gebucht > 0 ? "Heute" : "Erwartet";
  const fest = lage.vorlaeufig && typ !== "farbplatz" && typ !== "termine" ? " Die Zahl steht am ersten Spieltag fest." : "";
  switch (typ) {
    case "farbplatz":
      return `${wort}: Platz ${Math.round(stand)} von ${lage.liga}.`;
    case "aushaengeschild":
      return `${lage.gebucht > 0 ? "Heute" : "Erwartet nach Bewertung"}: Platz ${Math.round(stand)}.${fest && " Die Zielzahl hängt an deinem Markenbotschafter und steht am ersten Spieltag fest."}`;
    case "entwicklung":
      return `Heute: ${komma(stand)} Spieler.${fest}`;
    case "saisonergebnis":
      return `${lage.gebucht > 0 ? `Heute: ${komma(stand)} C nach ${lage.gebucht} Spieltag${lage.gebucht > 1 ? "en" : ""}.` : "Noch kein Spieltag gewertet."}${fest}`;
    case "termine":
      return `Heute: ${komma(stand)} von ${l.ziel} zugesagt.`;
    case "werbegeld":
      return `Heute: ${komma(stand)} C.${fest}`;
  }
}

/** Der Satz zur Staffel: was die Stufen zahlen. */
export const STAFFEL_HINWEIS = "Zwischen den Stufen zählt jeder Schritt anteilig. Es gibt nie einen Abzug.";
/** Vertragsformen: der Satz auf der Karte. */
export const STAFFEL_SATZ = "Ziel geschafft: voller Bonus. Halbe Strecke: halber Bonus. Darunter nichts.";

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
  vertrag: { zielTyp: SponsorZielTyp | null; zielMax: number; hausfarbe: SponsorFarbe; termine: number; form?: SponsorVertragsformArt; sterne?: SponsorSterne },
  latte?: ZielLatte | null,
  /** Hochrechnung fuer die vorlaeufige Latte des Ziels "saisonergebnis" (vor dem Stichtag). */
  hochrechnung?: number,
): SterneZielStand | null {
  if (!vertrag.zielTyp || !(vertrag.zielMax > 0)) return null;
  const typ = vertrag.zielTyp;
  const form = vertrag.form && vertrag.sterne ? { sterne: vertrag.sterne } : null;
  const l = latte ?? zielLatte(gameState, teamId, typ, vertrag.hausfarbe, vertrag.termine, hochrechnung, form);
  const stand = latte ? zielMesswert(gameState, teamId, typ, vertrag.hausfarbe) : l.start;
  const n = Math.max(1, spieltageDerSaison(gameState));
  const gebucht = gebuchteSpieltage(gameState);
  const prognose = prognoseVon(typ, l, stand, gebucht, n);
  const erfuellung = zielAnteil(l, stand);
  const erfuellungPrognose = zielAnteil(l, prognose);
  const kader = gameState.rosters.filter((r) => r.teamId === teamId).length;
  const kaderOffen = !latte && kader < KADER_STEHT_AB && typ !== "farbplatz" && typ !== "termine";
  const spielerName = typ === "aushaengeschild" ? aushaengeschildSpieler(gameState, teamId)?.name ?? null : null;
  const beispiel =
    (form ? vertragsformLatte("entwicklung", 0, form.sterne, ligaVonAlle(gameState)[teamId] === 2 ? 2 : 1, { kader: BEISPIEL_KADER, ligaGroesse: 16 }) : null) ?? entwicklungLatte(BEISPIEL_KADER);
  const anteilProzent = form ? Math.round((beispiel.ziel / BEISPIEL_KADER) * 20) * 5 : Math.round(ENTWICKLUNG_LATTE.voll * 100);
  const t = texte(typ, l, vertrag.hausfarbe, { spielerName, kader, kaderOffen, beispiel, anteilProzent });
  if (typ === "aushaengeschild" && eingefrorenerPlatz(gameState, teamId) != null) t.hinweis = `Karriereende durch Verletzung: es gilt der Stand vom Tag der Verletzung. ${t.hinweis}`;
  const leiter = !kaderOffen
    ? zielLeiter(typ, vertrag.zielMax, l)
    : typ === "entwicklung"
      ? zielLeiter(typ, vertrag.zielMax, beispiel)
      : null;
  const verlauf = gueltigerSponsorStempel(gameState)?.zielVerlauf?.[teamId] ?? [];
  return {
    typ,
    ...t,
    wasZaehlt: `${t.hinweis}${kaderOffen || !leiter ? "" : ` Voller Bonus bei ${leiter.stufen[0]!.text}, nichts ${leiter.nichts.text}.`} ${STAFFEL_HINWEIS}`,
    start: l.start,
    ziel: l.ziel,
    nullWert: l.null,
    stand,
    prognose,
    erfuellung,
    erfuellungPrognose,
    sicher: erfuellung >= 1 && (typ === "termine" || gebucht >= n),
    zielMax: vertrag.zielMax,
    bonusHeute: zielBonus(vertrag.zielMax, erfuellung),
    bonusPrognose: zielBonus(vertrag.zielMax, erfuellungPrognose),
    verlauf,
    vorlaeufig: !latte,
    kaderOffen,
    standSatz: standSatz(typ, stand, l, { gebucht, liga: ligaGroesseVon(gameState, teamId), vorlaeufig: !latte, kaderOffen }),
    leiter,
    naechsteStufe: kaderOffen ? null : naechsteStufeSatz(typ, l, stand),
    staffelSatz: form ? STAFFEL_SATZ : null,
  };
}
