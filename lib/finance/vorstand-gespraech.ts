/**
 * Office 21.11, Reiter „Gespraech": der Mensch verhandelt mit dem Vorstand. Es ersetzt die direkten Knoepfe
 * „Ruecklage anzapfen" und „Alles auf eine Karte" der Finanzseite (Chris 21.11., Entscheidung 6).
 *
 * Regeln (Konzept `docs/design/vorstandsgespraech-18-11.md`, Zahlen dort Abschnitt 4, Aenderungen in
 * `docs/design/office-vorstand-bau-21-11.md`):
 *  - Hoechstens ZWEI Gespraeche je Saison; ein Antrag verbraucht eines, gleich wie er ausgeht; ein Gegenangebot
 *    laeuft in Runde 2 im selben Gespraech weiter. Fragen (die Einschaetzung) kostet nichts und kein Vertrauen.
 *  - Antwort ohne Wuerfel: Gewicht = Vertrauen x 2 + Summe der Zusagen (Wert je Charakter) gegen den Preis der Bitte.
 *  - Charakter aus der Sparneigung = Finanzwert - max(0, Ambition - 5): Antreiber (< 3,5), Kaufmann, Kassenwart (>= 7).
 *  - Ab Saison 2 (vorher ist alles freigegeben) — ausser mit dem Stempel `toepfeS1` (23.11.): dann gilt es ab Saison 1.
 *  - Reine Funktionen auf dem GameState wie `vorstand-budget-aktionen`; die Route schreibt hinter `authorizeServerRoomWrite`.
 *
 * Die KI fuehrt keine Gespraeche; sie ruft weiter dieselben Wirkfunktionen direkt (`entscheideKiVorstandMassnahmen`).
 */

import { frischeVerschobenesZielAuf } from "@/lib/board/team-season-objectives-service";
import { vorstandEinZielAktivFuer } from "@/lib/resolve/vorstand-ein-ziel";
import { pronomen } from "@/lib/text/pronomen";
import { ALLES_KARTE_ZIEL_SOURCE, findeZielErsatz, istZielTauschbar, tauscheVorstandsZiel, zielTauschZeitfenster } from "@/lib/board/team-season-objectives-service";
import { bereichDesZiels, ersterWiderspruch, kaderUnterSoll, lieblingFuerSaison, verlaengertDieseSaison } from "@/lib/board/vorstand-ziele-erweitert";
import { getTeamObjectivePool } from "@/lib/board/team-season-objectives-service";
import { angebotAufschlag, tauscheZielMitAngebot, zielTauschAngebote, ZIELTAUSCH_BEVORZUGT, type ZielTauschAngebot } from "@/lib/board/ziel-tausch-angebote";
import { vorstandGespraechNeuFuer } from "@/lib/resolve/vorstand-gespraech-regel";
import { vorstandVerhandlungNeuFuer } from "@/lib/resolve/vorstand-verhandlung";
import type {
  GameState,
  VorstandBitteArt,
  VorstandBudgetZustand,
  VorstandGespraechOffen,
  VorstandGespraechProtokollEintrag,
  VorstandGespraechZustand,
  TeamSeasonObjectiveRecord,
  VorstandZusageArt,
} from "@/lib/data/olyDataTypes";
import { ruecklageImStartdraftFest } from "@/lib/finance/draft-ruecklage";
import { ANTRAG_MIN_VERTRAUEN, beantrageAlleAufEineKarte, zapfeRuecklageAn } from "@/lib/finance/vorstand-budget-aktionen";
import { berechneVorstandBudgetStand, lesVorstandZustand, type VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import { GESPRAECHE_JE_SAISON, lesVorstandGespraech } from "@/lib/finance/vorstand-gespraech-zustand";
import { ruecklageVollZustandsSperre, stufeTieferZustandsSperre, wendeOfficeBudgetZusagen } from "@/lib/finance/vorstand-gespraech-budget-zusagen";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";

export { GESPRAECHE_JE_SAISON, lesVorstandGespraech };

export type GespraechCharakter = "antreiber" | "kaufmann" | "kassenwart";

export const CHARAKTER_TEXT: Record<GespraechCharakter, { name: string; satz: string }> = {
  antreiber: { name: "Der Antreiber", satz: "Er will Ergebnisse. Ein höheres Saisonziel überzeugt ihn am meisten." },
  kaufmann: { name: "Der Kaufmann", satz: "Er wägt ab. Jede Zusage zählt ähnlich." },
  kassenwart: { name: "Der Kassenwart", satz: "Er hütet die Kasse. Ein Gehaltsdeckel überzeugt ihn am meisten." },
};

/**
 * BUDGET-GESPRAECH (23.11., `vorstand-budget-gespraech.ts`): die zwei neuen Punktwerte des geführten Antrags (Startwerte, zum Messen).
 *  - Zusage „Ruecklage voll halten“ je Charakter (Antreiber / Kaufmann / Kassenwart): 1 / 3 / 5.
 *  - Zusage „Freigabe eine Stufe tiefer“ (zaehlt bei „Bescheiden“): 4 fuer alle.
 *  - Bitte „Ziel senken“ (Bescheiden: Ziel zwei Plaetze tiefer): 16 / 10 / 6.
 */
export const BUDGET_ZUSAGE_WERT = {
  ruecklageVoll: { antreiber: 1, kaufmann: 3, kassenwart: 5 } as Record<GespraechCharakter, number>,
  stufeTiefer: { antreiber: 4, kaufmann: 4, kassenwart: 4 } as Record<GespraechCharakter, number>,
};

/** Wert der Zusagen je Charakter (Startwerte, zum Messen). */
export const ZUSAGE_WERT: Record<VorstandZusageArt, Record<GespraechCharakter, number>> = {
  zielhoch: { antreiber: 8, kaufmann: 5, kassenwart: 2 },
  deckel: { antreiber: 2, kaufmann: 4, kassenwart: 6 },
  vertrauen: { antreiber: 3, kaufmann: 3, kassenwart: 3 },
  binden: { antreiber: 3, kaufmann: 4, kassenwart: 5 },
  // VORSTAND_GESPRAECH_REGEL „neu" (Konzept 07.12., Abschnitt 3; Startwerte, zum Messen)
  zusatz: { antreiber: 5, kaufmann: 4, kassenwart: 2 },
  gespraech: { antreiber: 2, kaufmann: 2, kassenwart: 2 },
  // Regel „neu": dieselben Punktwerte wie im Budget-Gespraech (eine Wahrheit, `BUDGET_ZUSAGE_WERT`)
  stufeTiefer: BUDGET_ZUSAGE_WERT.stufeTiefer,
  ruecklageVoll: BUDGET_ZUSAGE_WERT.ruecklageVoll,
};

export const ZUSAGE_TEXT: Record<VorstandZusageArt, { titel: string; kurz: string }> = {
  zielhoch: { titel: "Höheres Saisonziel", kurz: "Das verbindliche Ziel einen Platz besser. Verfehlt: −0,5 Vertrauen." },
  deckel: { titel: "Gehaltsdeckel", kurz: "Das Gehaltsbudget wächst diese Saison nicht mit: kein Umschichten ins Gehalt." },
  vertrauen: { titel: "Vertrauen einsetzen", kurz: "−0,25 Vertrauen, gebucht bei der nächsten Festlegung." },
  binden: { titel: "Lieblingsspieler verlängern", kurz: "Bis Saisonende verlängern, sonst −0,5 Vertrauen." },
  zusatz: { titel: "Zusatzziel übernehmen", kurz: "Ein zweites Ziel des Vorstands: erreicht voller Lohn, verfehlt −0,2 Vertrauen." },
  gespraech: { titel: "Zweites Gespräch abgeben", kurz: "Du gibst das zweite Gespräch dieser Saison ab." },
  // Nur unter Regel „neu“ gelistet (`zusagenFuer`); der Record-Typ verlangt den Eintrag.
  stufeTiefer: { titel: "Freigabe eine Stufe tiefer", kurz: "Der Vorstand gibt diese Saison eine Stufe weniger frei (zum Beispiel 90 → 80 %)." },
  ruecklageVoll: { titel: "Rücklage voll halten", kurz: "Die Rücklage bleibt diese Saison unangetastet: kein Anzapfen." },
};

/** VORSTAND_GESPRAECH_REGEL „neu": „Gehaltsdeckel“ klingt nach der verbotenen harten Regel, die Zusage heisst jetzt „Gehaltsbudget einfrieren“ und ist weich. */
export const ZUSAGE_TEXT_NEU: Record<VorstandZusageArt, { titel: string; kurz: string }> = {
  ...ZUSAGE_TEXT,
  deckel: { titel: "Gehaltsbudget einfrieren", kurz: "Das Gehaltsbudget wächst diese Saison nicht mit. Umschichten ins Gehalt bleibt möglich, kostet dann 0,3 Vertrauen." },
};

export const CHARAKTER_TEXT_NEU: Record<GespraechCharakter, { name: string; satz: string }> = {
  antreiber: { name: "Der Antreiber", satz: "Er will Ergebnisse. Mehr Ehrgeiz überzeugt ihn, ein weicheres Ziel kostet bei ihm am meisten." },
  kaufmann: { name: "Der Kaufmann", satz: "Er wägt ab. Jede Zusage zählt ähnlich." },
  kassenwart: { name: "Der Kassenwart", satz: "Er hütet die Kasse. Ein eingefrorenes Gehaltsbudget überzeugt ihn am meisten." },
};

/** Die Texte der Gegenleistungen je nach Regel (alt: wie bisher, bit-gleich). */
export function zusageTextFuer(gameState: GameState): Record<VorstandZusageArt, { titel: string; kurz: string }> {
  return vorstandGespraechNeuFuer(gameState) ? ZUSAGE_TEXT_NEU : ZUSAGE_TEXT;
}

export const BITTE_TEXT: Record<VorstandBitteArt, { titel: string; kurz: string }> = {
  stufe: { titel: "Freigabe anheben", kurz: "Eine Stufe mehr für die ganze Saison (zum Beispiel 80 → 90 %)." },
  sonder: { titel: "Sonderbudget Gehalt", kurz: "Einmalig Geld aus dem Vorbehalt in den Gehaltstopf." },
  anzapf: { titel: "Notrücklage anzapfen", kurz: "Bis zur Hälfte des Rücklage-Ziels zusätzlich in den Transfertopf. Kostet Vertrauen." },
  alles: { titel: "Alles auf eine Karte", kurz: "100 %, nur 5 % Puffer, dafür ein Ziel zwei Plätze besser." },
  ziel: { titel: "Ziel tauschen", kurz: "Ein Saisonziel gegen ein anderes desselben Bereichs." },
  liebling: { titel: "Lieblingsspieler freigeben", kurz: "Verkauf des Lieblings ohne Vertrauensverlust." },
};

/** Feste Preise der Bitten (Startwerte, zum Messen). */
export const BITTE_PREIS = { stufe: 14, sonder: 4, sonderSpanne: 10, anzapfJeViertel: 5, alles: 20, ziel: 6, liebling: 8 };

/**
 * REGEL VORSTAND_VERHANDLUNG „neu" (Chris, 13.12.: der Basiswert war zu hoch, die Preise sollen je Forderung und je Vorstands-Typ
 * verschieden sein). Das Vertrauen zaehlt x1,25 statt x2, die Grundpreise steigen leicht, und jeder Typ hat je Bitte einen Faktor.
 * Zahlen und Messung: `docs/design/vorstand-verhandlung-13-12.md`.
 */
export const VERHANDLUNG_VERTRAUEN_FAKTOR = 1.25;
export const BITTE_PREIS_NEU = { stufe: 15, sonder: 6, sonderSpanne: 10, anzapfJeViertel: 6, alles: 22, ziel: 8, liebling: 9 };
/** Faktor je Bitte und Vorstands-Typ auf den Grundpreis (Anzapfen hat seinen eigenen Faktor `ANZAPF_FAKTOR`). */
export const BITTE_TYP_FAKTOR: Record<"stufe" | "sonder" | "alles" | "ziel" | "liebling", Record<GespraechCharakter, number>> = {
  ziel: { antreiber: 1.25, kaufmann: 1, kassenwart: 0.75 },
  liebling: { antreiber: 1.3, kaufmann: 1, kassenwart: 0.7 },
  sonder: { antreiber: 0.7, kaufmann: 1, kassenwart: 1.5 },
  stufe: { antreiber: 0.85, kaufmann: 1, kassenwart: 1.3 },
  alles: { antreiber: 0.9, kaufmann: 1, kassenwart: 1.25 },
};
/** Bei neuer Verhandlung fehlt hoechstens so viel fuer ein Gegenangebot (sonst Ablehnung). */
export const GEGENANGEBOT_SPANNE_NEU = 12;
export const CHARAKTER_TEXT_VERHANDLUNG: Record<GespraechCharakter, { name: string; satz: string }> = {
  antreiber: { name: "Der Antreiber", satz: "Er will Ergebnisse und gibt dafür eher Geld frei. Seinen Lieblingsspieler und ein weicheres Ziel gibt er nur ungern her." },
  kaufmann: { name: "Der Kaufmann", satz: "Er wägt ab: kein Preis ist besonders hoch oder niedrig, jede Zusage zählt ähnlich." },
  kassenwart: { name: "Der Kassenwart", satz: "Er hütet die Kasse: Geld gibt er nur zäh frei, den Lieblingsspieler und ein anderes Ziel dafür leicht." },
};

/** Gilt die neue Verhandlung? Nur zusammen mit dem neuen Gespraech (Regel `vorstandGespraechRegel`). EINE Frage fuer Rechnung und Anzeige. */
export function verhandlungNeuFuer(gameState: GameState): boolean {
  return vorstandGespraechNeuFuer(gameState) && vorstandVerhandlungNeuFuer(gameState);
}

/** Das Gewicht des Vertrauens im Gespraech (alt x2, neu x1,25). Anzeige und Rechnung lesen dieselbe Funktion. */
export function vertrauensGewicht(gameState: GameState, vertrauen: number | null): number {
  return r1((vertrauen ?? 5) * (verhandlungNeuFuer(gameState) ? VERHANDLUNG_VERTRAUEN_FAKTOR : 2));
}

export function gegenangebotSpanneFuer(gameState: GameState): number {
  return verhandlungNeuFuer(gameState) ? GEGENANGEBOT_SPANNE_NEU : GEGENANGEBOT_SPANNE;
}

/** Preis einer festen Bitte je Regel und Typ (alt: bit-gleich der Grundpreis). */
export function festerBittePreis(gameState: GameState, bitte: "stufe" | "alles" | "ziel" | "liebling", charakter: GespraechCharakter): number {
  if (!verhandlungNeuFuer(gameState)) return BITTE_PREIS[bitte];
  return r1(BITTE_PREIS_NEU[bitte] * BITTE_TYP_FAKTOR[bitte][charakter]);
}

/** Preis des Anzapfens je Viertel (alt 5, neu 6; der Typ-Faktor `ANZAPF_FAKTOR` kommt dazu). */
export function anzapfPreisJeViertel(gameState: GameState): number {
  return verhandlungNeuFuer(gameState) ? BITTE_PREIS_NEU.anzapfJeViertel : BITTE_PREIS.anzapfJeViertel;
}
const ANZAPF_FAKTOR: Record<GespraechCharakter, number> = { antreiber: 0.8, kaufmann: 1, kassenwart: 1.6 };
/** Fehlt weniger als so viel, macht der Vorstand ein Gegenangebot, sonst lehnt er ab. */
export const GEGENANGEBOT_SPANNE = 10;

export const BUDGET_PREIS_ZIEL_SENKEN: Record<GespraechCharakter, number> = { antreiber: 16, kaufmann: 10, kassenwart: 6 };
export { ANZAPF_FAKTOR };
/** `vorstandEinZiel`: der Satz zum höheren Ziel, wenn es das alte ersetzt statt dazuzukommen. */
export const ZIEL_HOCH_ERSETZT_TEXT = "Das neue Saisonziel liegt einen Platz höher und ersetzt das alte.";
/** Hoechstens so viele Runden je Gespraech. */
export const GESPRAECH_RUNDEN = 2;

export type GespraechAntrag = {
  bitte: VorstandBitteArt;
  /** Sonderbudget und Anzapfen: Betrag in C. */
  betrag?: number;
  /** Ziel tauschen: welches. */
  zielId?: string;
  /** Ziel tauschen (Regel „neu"): welches Ersatzangebot (`zielTauschAngebote`). */
  angebotId?: string;
  zusagen: VorstandZusageArt[];
};

export type GespraechUrteil = "zustimmung" | "gegenangebot" | "ablehnung";

export type GespraechEinschaetzung = {
  charakter: GespraechCharakter;
  sparneigung: number;
  vertrauen: number | null;
  gewicht: number;
  verlangt: number;
  luecke: number;
  urteil: GespraechUrteil;
  /** Zusagen, die der Vorstand zusaetzlich will, um die Luecke zu schliessen (nur beim Gegenangebot). */
  vorschlag: VorstandZusageArt[];
  /** Feste Regel: warum die Bitte gar nicht geht (null = geht). */
  sperre: string | null;
  begruendung: string;
  /** Welche Zusagen sich mit dieser Bitte vertragen, mit Grund fuer die gesperrten. */
  zusagenVerfuegbar: Record<VorstandZusageArt, string | null>;
  /** Verhandlung „neu": der Betrag (C), den der Vorstand bei Sonderbudget oder Anzapfen noch mittraegt (kleinerer Gegenvorschlag), sonst `null`. */
  kleiner?: number | null;
  /** Regel „neu", Ziel tauschen: das gewaehlte Angebot und der Aufschlag auf den Grundpreis. */
  angebot?: ZielTauschAngebot | null;
  aufschlag?: number;
  /** Regel „neu": das Zusatzziel, das der Vorstand vorschlaegt (Gegenleistung „Zusatzziel uebernehmen"). */
  zusatzZiel?: TeamSeasonObjectiveRecord | null;
};

export type GespraechErgebnis = {
  ok: boolean;
  reason: string | null;
  meldung: string;
  ausgang: GespraechUrteil | "zurueckgezogen" | null;
  gameState: GameState;
  /** Regel „neu": gebunden wird nur, was der Vorstand braucht; was darueber hinaus angeboten war, geht zurueck. */
  zurueckgegeben?: VorstandZusageArt[];
};

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

export function gespraechCharakter(gameState: GameState, teamId: string): { charakter: GespraechCharakter; sparneigung: number } {
  const identity = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const fin = typeof identity?.finances === "number" ? (identity.finances > 10 ? identity.finances / 10 : identity.finances) : 5;
  const amb = typeof identity?.ambition === "number" ? (identity.ambition > 10 ? identity.ambition / 10 : identity.ambition) : 5;
  const sparneigung = fin - Math.max(0, amb - 5);
  return { charakter: sparneigung < 3.5 ? "antreiber" : sparneigung < 7 ? "kaufmann" : "kassenwart", sparneigung: r1(sparneigung) };
}

const ALLE_ZUSAGEN: VorstandZusageArt[] = ["zielhoch", "deckel", "vertrauen", "binden"];
const NEUE_ZUSAGEN: VorstandZusageArt[] = ["zusatz", "gespraech", "stufeTiefer", "ruecklageVoll"];

export function imFenster(gameState: GameState): boolean {
  return evaluateGamePhaseAction(gameState, "credit_borrow").allowed;
}

/** Welche Gegenleistungen es gibt: alt die vier bekannten (bit-gleich), neu zusaetzlich „Zusatzziel“, „Zweites Gespraech abgeben“, „Freigabe eine Stufe tiefer“ und „Ruecklage voll halten“. */
export function zusagenFuer(gameState: GameState): VorstandZusageArt[] {
  return vorstandGespraechNeuFuer(gameState) ? [...ALLE_ZUSAGEN, ...NEUE_ZUSAGEN] : ALLE_ZUSAGEN;
}

/** Wie viele Gespraeche der Mensch in dieser Saison hoechstens fuehrt: zwei, abzueglich der abgegebenen (nur Regel „neu"). */
export function gespraecheLimit(gameState: GameState, teamId: string): number {
  if (!vorstandGespraechNeuFuer(gameState)) return GESPRAECHE_JE_SAISON;
  return Math.max(0, GESPRAECHE_JE_SAISON - (lesVorstandGespraech(gameState, teamId).abgegeben ?? 0));
}

/** Freie Gespraeche (Anzeige und Sperre lesen dieselbe Zahl). */
export function gespraecheFrei(gameState: GameState, teamId: string): number {
  return Math.max(0, gespraecheLimit(gameState, teamId) - lesVorstandGespraech(gameState, teamId).genutzt);
}

/**
 * Regel „neu": das Zusatzziel, das der Vorstand fuer die Gegenleistung „Zusatzziel uebernehmen" vorschlaegt. Aus dem Pool, offen,
 * nie ein zweites Rang-Ziel, ohne Widerspruch zu den uebrigen Zielen, nach dem Bereich, den der Charakter bevorzugt. Beim Tauschen
 * zaehlt das Ersatzziel mit und das getauschte Ziel nicht (es kaeme sonst als „Zusatzziel“ gleich zurueck).
 */
export function zusatzZielFuer(gameState: GameState, teamId: string, antrag: { bitte: VorstandBitteArt | null; zielId?: string; angebotId?: string }): TeamSeasonObjectiveRecord | null {
  const { charakter } = gespraechCharakter(gameState, teamId);
  const stored = (gameState.seasonState.teamSeasonObjectives ?? []).filter((o) => o.seasonId === gameState.season.id && o.teamId === teamId);
  const ausschluss = new Set<string>();
  let uebrige = stored;
  if (antrag.bitte === "ziel" && antrag.zielId) {
    ausschluss.add(antrag.zielId);
    uebrige = stored.filter((o) => o.objectiveId !== antrag.zielId);
    const ang = antrag.angebotId ? zielTauschAngebote(gameState, teamId, antrag.zielId, charakter).find((a) => a.id === antrag.angebotId) : null;
    if (ang) {
      ausschluss.add(ang.ziel.objectiveId);
      uebrige = [...uebrige, ang.ziel];
    }
  }
  const vorhanden = new Set(stored.map((o) => o.objectiveId));
  const kontext = { kaderUnterSoll: kaderUnterSoll(gameState, teamId) };
  const istRangZiel = (id: string) => id === "expectation-rank" || /^sport-rank-\d+$/.test(id) || /^sport-axis-rank-/.test(id);
  const reihe = ZIELTAUSCH_BEVORZUGT[charakter];
  return (
    getTeamObjectivePool(gameState, teamId)
      .filter(
        (k) =>
          !vorhanden.has(k.objectiveId) &&
          !ausschluss.has(k.objectiveId) &&
          istZielTauschbar(k) &&
          (k.status === "open" || k.status === "at_risk") &&
          !istRangZiel(k.objectiveId) &&
          !ersterWiderspruch(uebrige, k, kontext),
      )
      .sort((a, b) => reihe.indexOf(bereichDesZiels(a)) - reihe.indexOf(bereichDesZiels(b)))[0] ?? null
  );
}

/** Zielrang aus einem Zielwert: Zahl oder „Top 6". */
function rangAusZielwert(wert: unknown): number | null {
  if (typeof wert === "number" && Number.isFinite(wert)) return wert;
  if (typeof wert === "string") {
    const m = /(\d+)/.exec(wert);
    if (m) return Number(m[1]);
  }
  return null;
}

/** Das verbindliche Rang-Ziel dieser Saison (Zielrang), falls es eines gibt. */
export function verbindlichesRangZiel(gameState: GameState, teamId: string): { objectiveId: string; rang: number } | null {
  for (const o of gameState.seasonState.teamSeasonObjectives ?? []) {
    if (o.seasonId !== gameState.season.id || o.teamId !== teamId || o.optional) continue;
    if (o.objectiveId !== "expectation-rank" && !/^sport-rank-\d+$/.test(o.objectiveId)) continue;
    const rang = rangAusZielwert(o.targetValue);
    if (rang != null) return { objectiveId: o.objectiveId, rang };
  }
  return null;
}

export function bitteSperre(gameState: GameState, teamId: string, stand: VorstandBudgetStand, antrag: GespraechAntrag): string | null {
  const z = lesVorstandGespraech(gameState, teamId);
  const fenster = imFenster(gameState);
  if (!stand.gedeckelt) return "Vor dem Vorstands-Budget ist alles freigegeben: es gibt nichts zu verhandeln.";
  const limit = gespraecheLimit(gameState, teamId);
  if (!z.offen && z.genutzt >= limit) {
    return limit === GESPRAECHE_JE_SAISON
      ? `Beide Gespräche dieser Saison sind verbraucht (${GESPRAECHE_JE_SAISON} von ${GESPRAECHE_JE_SAISON}).`
      : `Alle Gespräche dieser Saison sind verbraucht oder abgegeben (${z.genutzt} von ${limit}).`;
  }
  const deckel = z.zusagen.some((x) => x.art === "deckel");
  const stufeTiefer = z.zusagen.some((x) => x.art === "stufeTiefer");
  const ruecklageVoll = z.zusagen.some((x) => x.art === "ruecklageVoll");
  switch (antrag.bitte) {
    case "stufe":
      if (stufeTiefer) return "Du hast zugesagt, die Freigabe eine Stufe tiefer zu setzen: sie kann diese Saison nicht zugleich steigen.";
      if (stand.alleAufEineKarte.aktiv) return "„Alles auf eine Karte“ läuft: die Freigabe ist ohnehin 100 %.";
      if (stand.anteil >= 1 - 1e-9) return "Schon voll freigegeben.";
      if ((stand.zustand.stufenAnhebung ?? 0) > 0) return "Die Freigabe wurde in dieser Saison schon angehoben.";
      if (deckel) return "Du hast einen Gehaltsdeckel zugesagt: die Freigabe darf diese Saison nicht steigen.";
      return null;
    case "sonder": {
      if (stand.alleAufEineKarte.aktiv) return "„Alles auf eine Karte“ läuft: es gibt keinen Vorbehalt.";
      if (deckel) return "Du hast einen Gehaltsdeckel zugesagt: das Gehaltsbudget wächst nicht.";
      if (stand.gehalt.gesperrt < 0.5) return "Es gibt keinen Vorbehalt im Gehaltstopf, den der Vorstand freigeben könnte.";
      if (!(antrag.betrag != null && antrag.betrag >= 0.5)) return "Bitte einen Betrag ab 0,5 C wählen.";
      return null;
    }
    case "anzapf":
      if (ruecklageImStartdraftFest(gameState)) return "Im Startdraft steht die Rücklage fest: erst nach dem Draft.";
      if (ruecklageVoll) return "Du hast zugesagt, die Rücklage voll zu halten: sie lässt sich diese Saison nicht anzapfen.";
      if (!fenster) return "Die Rücklage kann nur im Transferfenster angezapft werden.";
      if (stand.alleAufEineKarte.aktiv) return "„Alles auf eine Karte“ ist aktiv: die Rücklage ist ohnehin frei.";
      if (stand.ruecklageAnzapfen.moeglich < 0.5) return "Es lässt sich nichts mehr anzapfen.";
      if (!(antrag.betrag != null && antrag.betrag >= 0.5)) return "Bitte einen Betrag ab 0,5 C wählen.";
      return null;
    case "alles":
      if (stufeTiefer) return "Du hast zugesagt, die Freigabe eine Stufe tiefer zu setzen: „Alles auf eine Karte“ geht dann nicht.";
      if (ruecklageVoll) return "Du hast zugesagt, die Rücklage voll zu halten: „Alles auf eine Karte“ geht dann nicht.";
      if (!fenster) return "„Alles auf eine Karte“ geht nur im Transferfenster.";
      if (stand.alleAufEineKarte.aktiv) return "„Alles auf eine Karte“ läuft in dieser Saison bereits.";
      if (stand.vertrauen == null || stand.vertrauen < ANTRAG_MIN_VERTRAUEN) return `Unter Vertrauen ${ANTRAG_MIN_VERTRAUEN} traut der Vorstand dem Team die Wette nicht zu (jetzt ${stand.vertrauen == null ? "—" : stand.vertrauen.toFixed(1).replace(".", ",")}).`;
      return null;
    case "ziel": {
      const zeitFenster = zielTauschZeitfenster(gameState);
      if (!zeitFenster.erlaubt) return zeitFenster.grund;
      if (!antrag.zielId) return "Bitte das Ziel wählen, das getauscht werden soll.";
      const ziel = (gameState.seasonState.teamSeasonObjectives ?? []).find(
        (o) => o.seasonId === gameState.season.id && o.teamId === teamId && o.objectiveId === antrag.zielId,
      );
      if (!ziel) return "Dieses Ziel gibt es nicht.";
      if ((ziel.source ?? "").includes(ALLES_KARTE_ZIEL_SOURCE)) return "„Alles auf eine Karte“ steht: dieses Saisonziel lässt sich nicht tauschen.";
      if (!istZielTauschbar(ziel)) return "Dieses Ziel ist entschieden oder gehört nicht dem Vorstand und lässt sich nicht tauschen.";
      if (vorstandGespraechNeuFuer(gameState)) {
        // Regel „neu": der Vorstand hat fuer jedes tauschbare Ziel Ersatzangebote (andere Zielart, andere Latte, anderer Bereich).
        const angebote = zielTauschAngebote(gameState, teamId, ziel.objectiveId, gespraechCharakter(gameState, teamId).charakter);
        if (angebote.length === 0) return "Der Vorstand hat für dieses Ziel gerade kein Angebot.";
        if (antrag.angebotId && !angebote.some((a) => a.id === antrag.angebotId)) return "Dieses Angebot gibt es nicht (mehr).";
        return null;
      }
      // Dieselbe Regel wie die Wirkung (`tauscheVorstandsZiel`): gezeigt = gebucht.
      const ersatz = findeZielErsatz(gameState, teamId, ziel);
      if (!ersatz.neu) return "Der Vorstand hat kein anderes Ziel zur Hand, das zu den übrigen passt.";
      return null;
    }
    case "liebling": {
      const l = lieblingFuerSaison(gameState, teamId);
      if (!l) return "Der Vorstand hat in dieser Saison keinen Lieblingsspieler.";
      if (!gameState.rosters.some((r) => r.teamId === teamId && r.playerId === l.playerId)) return "Der Lieblingsspieler ist schon nicht mehr im Kader.";
      if (z.lieblingFreigegeben) return "Der Verkauf ist schon freigegeben.";
      return null;
    }
  }
}

/** `bitte: null` = nur die Lage selbst (Verhandlungstisch: mehrere Bitten liegen nebeneinander). */
export function zusageSperre(gameState: GameState, teamId: string, antrag: { bitte: VorstandBitteArt | null; zielId?: string; angebotId?: string }, zusage: VorstandZusageArt): string | null {
  const z = lesVorstandGespraech(gameState, teamId);
  if (z.zusagen.some((x) => x.art === zusage)) return "Schon zugesagt.";
  switch (zusage) {
    case "zielhoch":
      if (lesVorstandZustand(gameState, teamId).alleAufEineKarte?.ersetzt) return "„Alles auf eine Karte“ läuft: das Saisonziel steht schon fest.";
      if (!verbindlichesRangZiel(gameState, teamId)) return "Es gibt kein verbindliches Rang-Ziel, das sich erhöhen ließe.";
      if (verbindlichesRangZiel(gameState, teamId)!.rang <= 1) return "Das Ziel ist schon Platz 1.";
      if (antrag.bitte === "ziel" && (!vorstandGespraechNeuFuer(gameState) || antrag.zielId === verbindlichesRangZiel(gameState, teamId)!.objectiveId)) {
        return "Passt nicht zur Bitte: du tauschst gerade ein Ziel.";
      }
      if (antrag.bitte === "alles") return "Passt nicht zur Bitte: „Alles auf eine Karte“ bringt sein eigenes Ziel mit.";
      return null;
    case "deckel":
      if (antrag.bitte === "sonder") return "Widerspricht der Bitte: du bittest ja um mehr Gehaltsbudget.";
      if (antrag.bitte === "stufe") return "Widerspricht der Bitte: eine höhere Freigabe hebt auch das Gehaltsbudget.";
      return null;
    case "vertrauen":
      return null;
    case "zusatz":
      if (!vorstandGespraechNeuFuer(gameState)) return "Diese Gegenleistung gibt es nicht.";
      if (!zusatzZielFuer(gameState, teamId, antrag)) return "Der Vorstand hat gerade kein Zusatzziel zur Hand, das zu den übrigen passt.";
      return null;
    case "gespraech": {
      if (!vorstandGespraechNeuFuer(gameState)) return "Diese Gegenleistung gibt es nicht.";
      // Abgeben kann nur, wer nach diesem Gespraech noch eines hat.
      if (gespraecheLimit(gameState, teamId) - z.genutzt < 2) return "Du hast kein zweites Gespräch mehr, das du abgeben könntest.";
      return null;
    }
    case "stufeTiefer":
      if (!vorstandGespraechNeuFuer(gameState)) return "Diese Gegenleistung gibt es nicht.";
      if (antrag.bitte === "stufe") return "Widerspricht der Bitte: du bittest ja um eine höhere Freigabe.";
      if (antrag.bitte === "alles") return "Widerspricht der Bitte: „Alles auf eine Karte“ bedeutet 100 % Freigabe.";
      return stufeTieferZustandsSperre(gameState, teamId);
    case "ruecklageVoll":
      if (!vorstandGespraechNeuFuer(gameState)) return "Diese Gegenleistung gibt es nicht.";
      if (antrag.bitte === "anzapf") return "Widerspricht der Bitte: du willst die Rücklage ja anzapfen.";
      if (antrag.bitte === "alles") return "Widerspricht der Bitte: „Alles auf eine Karte“ gibt die Rücklage frei.";
      return ruecklageVollZustandsSperre(gameState, teamId);
    case "binden": {
      const l = lieblingFuerSaison(gameState, teamId);
      if (!l || !gameState.rosters.some((r) => r.teamId === teamId && r.playerId === l.playerId)) return "Es gibt keinen Lieblingsspieler im Kader.";
      if (verlaengertDieseSaison(gameState, teamId, l.playerId)) return "Der Lieblingsspieler ist in dieser Saison schon verlängert: das lässt sich nicht noch einmal zusagen.";
      if (antrag.bitte === "liebling") return `Widerspricht der Bitte: du willst ${pronomen(gameState.players.find((p) => p.id === l.playerId)).ihn} ja freigeben.`;
      return null;
    }
  }
}


export function preisDerBitte(gameState: GameState, antrag: GespraechAntrag, stand: VorstandBudgetStand, charakter: GespraechCharakter, angebot: ZielTauschAngebot | null = null): number {
  const neu = verhandlungNeuFuer(gameState);
  switch (antrag.bitte) {
    case "stufe":
      return festerBittePreis(gameState, "stufe", charakter);
    case "sonder": {
      const vorbehalt = Math.max(0.5, stand.gehalt.gesperrt);
      const anteil = Math.min(1, (antrag.betrag ?? 0) / vorbehalt);
      if (neu) return r1((BITTE_PREIS_NEU.sonder + BITTE_PREIS_NEU.sonderSpanne * anteil) * BITTE_TYP_FAKTOR.sonder[charakter]);
      return r1(BITTE_PREIS.sonder + BITTE_PREIS.sonderSpanne * anteil);
    }
    case "anzapf": {
      const ziel = stand.herleitung.ruecklageZiel;
      const viertel = ziel > 0 ? Math.max(1, Math.ceil(Math.min(antrag.betrag ?? 0, ziel * 0.5) / (ziel / 4) - 1e-6)) : 1;
      return r1(anzapfPreisJeViertel(gameState) * viertel * ANZAPF_FAKTOR[charakter]);
    }
    case "alles":
      return festerBittePreis(gameState, "alles", charakter);
    case "ziel": {
      // Regel „neu": Grundpreis plus Aufschlag des gewaehlten Angebots je Charakter (Konzept Abschnitt 2).
      if (angebot) return festerBittePreis(gameState, "ziel", charakter) + angebotAufschlag(angebot, charakter);
      return festerBittePreis(gameState, "ziel", charakter);
    }
    case "liebling":
      return festerBittePreis(gameState, "liebling", charakter);
  }
}

/**
 * Regel Verhandlung „neu", der „kleinere Ja"-Vorschlag: bei Sonderbudget und Anzapfen der groesste Betrag, den der Vorstand mit dem
 * jetzigen Gewicht gerade noch mitträgt. `null`, wenn nichts zu kuerzen ist oder auch der kleinste Betrag zu teuer waere.
 */
export function kleinererBetragFuer(gameState: GameState, antrag: GespraechAntrag, stand: VorstandBudgetStand, charakter: GespraechCharakter, gewicht: number): number | null {
  if (antrag.bitte !== "sonder" && antrag.bitte !== "anzapf") return null;
  const aktuell = antrag.betrag ?? 0;
  const passt = (betrag: number) => preisDerBitte(gameState, { ...antrag, betrag }, stand, charakter) <= gewicht + 1e-9;
  // Der Regler der Oberflaeche geht in Schritten von 0,5 C: der Vorschlag liegt immer auf einem Schritt.
  if (antrag.bitte === "sonder") {
    const vorbehalt = Math.max(0.5, stand.gehalt.gesperrt);
    for (let b = Math.floor(Math.min(aktuell, vorbehalt) * 2) / 2 - 0.5; b >= 0.5 - 1e-9; b -= 0.5) {
      if (passt(b)) return r1(b);
    }
    return null;
  }
  const ziel = stand.herleitung.ruecklageZiel;
  if (!(ziel > 0)) return null;
  for (let b = Math.floor(Math.min(aktuell, ziel * 0.5) * 2) / 2 - 0.5; b >= 0.5 - 1e-9; b -= 0.5) {
    if (passt(b)) return r1(b);
  }
  return null;
}

/**
 * Die Einschaetzung VOR dem Antrag: reicht es, fehlt es, geht es gar nicht. Rein lesend, kostet kein Gespraech.
 * Beim Gegenangebot waehlt der Vorstand die Zusagen mit dem hoechsten Wert fuer seinen Charakter, bis die Luecke zu ist.
 */
export function beurteileGespraech(gameState: GameState, teamId: string, antrag: GespraechAntrag): GespraechEinschaetzung {
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const { charakter, sparneigung } = gespraechCharakter(gameState, teamId);
  const neu = vorstandGespraechNeuFuer(gameState);
  const arten = zusagenFuer(gameState);
  const vertrauen = stand.vertrauen;
  const zusagenVerfuegbar = Object.fromEntries(arten.map((a) => [a, zusageSperre(gameState, teamId, antrag, a)])) as Record<VorstandZusageArt, string | null>;
  const gueltig = antrag.zusagen.filter((a) => zusagenVerfuegbar[a] == null);
  const sperre = bitteSperre(gameState, teamId, stand, antrag);
  const angebot = neu && antrag.bitte === "ziel" && antrag.zielId && antrag.angebotId ? zielTauschAngebote(gameState, teamId, antrag.zielId, charakter).find((a) => a.id === antrag.angebotId) ?? null : null;
  const verlangt = preisDerBitte(gameState, antrag, stand, charakter, angebot);
  const gewicht = r1(vertrauensGewicht(gameState, vertrauen) + gueltig.reduce((s, a) => s + ZUSAGE_WERT[a][charakter], 0));
  const luecke = r1(Math.max(0, verlangt - gewicht));
  const verhandlung = verhandlungNeuFuer(gameState);
  let urteil: GespraechUrteil = luecke <= 0 ? "zustimmung" : luecke <= gegenangebotSpanneFuer(gameState) ? "gegenangebot" : "ablehnung";
  let vorschlag: VorstandZusageArt[] = [];
  if (sperre) {
    urteil = "ablehnung";
  } else if (urteil === "gegenangebot") {
    const frei = arten.filter((a) => zusagenVerfuegbar[a] == null && !gueltig.includes(a));
    if (neu) {
      // Regel „neu": die KLEINSTE passende Gegenleistung, die die Luecke schliesst; reicht keine allein, die groessten der Reihe nach.
      // Verhandlung „neu": von den passenden nennt er zuerst die, die sein Typ am liebsten hat (hoechster Wert); sonst die kleinste.
      const passend = frei
        .filter((a) => ZUSAGE_WERT[a][charakter] >= luecke)
        .sort((a, b) => (verhandlung ? ZUSAGE_WERT[b][charakter] - ZUSAGE_WERT[a][charakter] : ZUSAGE_WERT[a][charakter] - ZUSAGE_WERT[b][charakter]));
      if (passend.length > 0) {
        vorschlag = [passend[0]!];
      } else {
        let rest = luecke;
        for (const a of [...frei].sort((a, b) => ZUSAGE_WERT[b][charakter] - ZUSAGE_WERT[a][charakter])) {
          if (rest <= 0) break;
          vorschlag.push(a);
          rest -= ZUSAGE_WERT[a][charakter];
        }
        if (rest > 0) {
          vorschlag = [];
          urteil = "ablehnung";
        }
      }
    } else {
      frei.sort((a, b) => ZUSAGE_WERT[b][charakter] - ZUSAGE_WERT[a][charakter]);
      let rest = luecke;
      for (const a of frei) {
        if (rest <= 0) break;
        vorschlag.push(a);
        rest -= ZUSAGE_WERT[a][charakter];
      }
      if (rest > 0) {
        vorschlag = [];
        urteil = "ablehnung";
      }
    }
  }
  const text = neu ? ZUSAGE_TEXT_NEU : ZUSAGE_TEXT;
  // Verhandlung „neu": der „kleinere Ja"-Vorschlag, auch wenn die Luecke fuer ein Gegenangebot zu gross ist (ein Ausweg statt Ablehnung).
  const kleiner = verhandlung && !sperre && luecke > 0 ? kleinererBetragFuer(gameState, antrag, stand, charakter, gewicht) : null;
  const kleinerText = kleiner != null ? ` Kleiner geht es: ${String(kleiner).replace(".", ",")} C trägt er mit.` : "";
  const begruendung = sperre
    ? sperre
    : urteil === "zustimmung"
      ? `Er stimmt zu: Gewicht ${String(gewicht).replace(".", ",")} gegen ${String(verlangt).replace(".", ",")}.`
      : urteil === "gegenangebot"
        ? `Es fehlen ${String(luecke).replace(".", ",")} Punkte. Er würde zustimmen mit: ${vorschlag.map((a) => text[a].titel).join(", ")}.${kleinerText}`
        : `Es fehlen ${String(luecke).replace(".", ",")} Punkte, mehr als der Vorstand durch Zusagen ausgleichen lässt. Kleiner bitten oder später fragen.${kleinerText}`;
  const basis: GespraechEinschaetzung = { charakter, sparneigung, vertrauen, gewicht, verlangt, luecke, urteil, vorschlag, sperre, begruendung, zusagenVerfuegbar };
  if (!neu) return basis;
  const zusatzGefragt = gueltig.includes("zusatz") || vorschlag.includes("zusatz") || zusagenVerfuegbar.zusatz == null;
  return {
    ...basis,
    angebot,
    kleiner,
    aufschlag: angebot ? angebotAufschlag(angebot, charakter) : 0,
    zusatzZiel: zusatzGefragt ? zusatzZielFuer(gameState, teamId, antrag) : null,
  };
}

/* ============================================================ Wirkung */

function schreibeGespraech(gameState: GameState, teamId: string, z: VorstandGespraechZustand): GameState {
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      vorstandGespraeche: { ...(gameState.seasonState.vorstandGespraeche ?? {}), [teamId]: z },
    },
  };
}

function schreibeBudgetZustand(gameState: GameState, teamId: string, z: VorstandBudgetZustand): GameState {
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      vorstandBudget: { ...(gameState.seasonState.vorstandBudget ?? {}), [teamId]: z },
    },
  };
}

export function wendeBitte(
  gameState: GameState,
  teamId: string,
  antrag: GespraechAntrag,
  quelle: "mensch" | "ki" = "mensch",
): { ok: boolean; gameState: GameState; meldung: string; reason: string | null } {
  switch (antrag.bitte) {
    case "stufe": {
      const z = lesVorstandZustand(gameState, teamId);
      const next = schreibeBudgetZustand(gameState, teamId, {
        ...z,
        stufenAnhebung: 1,
        protokoll: [...z.protokoll, { zeit: new Date().toISOString(), art: "lockerung" as const, text: "Freigabe im Gespräch um eine Stufe angehoben" }].slice(-12),
      });
      const s = berechneVorstandBudgetStand(next, teamId);
      return { ok: true, gameState: next, meldung: `Der Vorstand hebt die Freigabe auf ${Math.round(s.wirksamerAnteil * 100)} % an.`, reason: null };
    }
    case "sonder": {
      const stand = berechneVorstandBudgetStand(gameState, teamId);
      const betrag = r2(Math.min(antrag.betrag ?? 0, stand.gehalt.gesperrt));
      const z = lesVorstandZustand(gameState, teamId);
      const next = schreibeBudgetZustand(gameState, teamId, {
        ...z,
        sonderGehalt: r2((z.sonderGehalt ?? 0) + betrag),
        protokoll: [...z.protokoll, { zeit: new Date().toISOString(), art: "umschichten" as const, text: `Sonderbudget Gehalt ${betrag.toFixed(1)} C aus dem Vorbehalt`, betrag }].slice(-12),
      });
      return { ok: true, gameState: next, meldung: `${betrag.toFixed(1).replace(".", ",")} C aus dem Vorbehalt gehen in den Gehaltstopf.`, reason: null };
    }
    case "anzapf": {
      const r = zapfeRuecklageAn(gameState, teamId, (berechneVorstandBudgetStand(gameState, teamId).ruecklageAnzapfen.bereitsAngezapft) + (antrag.betrag ?? 0));
      return { ok: r.ok, gameState: r.gameState, meldung: r.meldung, reason: r.reason };
    }
    case "alles": {
      const r = beantrageAlleAufEineKarte(gameState, teamId, quelle, "Im Gespräch mit dem Vorstand vereinbart.");
      return { ok: r.ok, gameState: r.gameState, meldung: r.meldung, reason: r.reason };
    }
    case "ziel": {
      // Regel „neu": genau das gewaehlte Angebot buchen (gezeigt = gebucht, `zielTauschAngebote`).
      if (vorstandGespraechNeuFuer(gameState)) {
        const r = tauscheZielMitAngebot(gameState, teamId, antrag.zielId ?? "", antrag.angebotId ?? "", gespraechCharakter(gameState, teamId).charakter);
        return { ok: r.ok, gameState: r.gameState, meldung: r.meldung, reason: r.reason };
      }
      const r = tauscheVorstandsZiel(gameState, teamId, antrag.zielId ?? "");
      return { ok: r.ok, gameState: r.gameState, meldung: r.meldung, reason: r.reason };
    }
    case "liebling": {
      const z = lesVorstandGespraech(gameState, teamId);
      return {
        ok: true,
        gameState: schreibeGespraech(gameState, teamId, { ...z, lieblingFreigegeben: true }),
        meldung: "Der Vorstand gibt den Verkauf des Lieblingsspielers frei: kein Vertrauensverlust.",
        reason: null,
      };
    }
  }
}

export function bindeZusagen(gameState: GameState, teamId: string, zusagen: VorstandZusageArt[], zusatzZielId?: string): GameState {
  const z = lesVorstandGespraech(gameState, teamId);
  const seit = new Date().toISOString();
  const neu = zusagen
    .filter((a) => !z.zusagen.some((x) => x.art === a))
    .map((art) => {
      if (art === "zusatz") return { art, seit, zielId: zusatzZielId };
      if (art === "zielhoch") {
        const rang = verbindlichesRangZiel(gameState, teamId);
        return { art, seit, zielRang: rang ? Math.max(1, rang.rang - 1) : undefined, ...(rang && rang.rang > 1 && vorstandEinZielAktivFuer(gameState) ? { ersetzt: true } : {}) };
      }
      if (art === "binden") return { art, seit, playerId: lieblingFuerSaison(gameState, teamId)?.playerId };
      return { art, seit };
    });
  const abgegeben = neu.some((x) => x.art === "gespraech") ? { abgegeben: (z.abgegeben ?? 0) + 1 } : {};
  const gebucht = schreibeGespraech(gameState, teamId, { ...z, ...abgegeben, zusagen: [...z.zusagen, ...neu] });
  // Regel „neu“: „Freigabe eine Stufe tiefer“ und „Ruecklage voll halten“ wirken sofort auf die Budgetwerte der Saison.
  return neu.some((x) => x.art === "stufeTiefer" || x.art === "ruecklageVoll") ? wendeOfficeBudgetZusagen(gebucht, teamId) : gebucht;
}

/**
 * Regel „neu", „Er nimmt nur, was er braucht" (Konzept Abschnitt 3): gebunden werden die Gegenleistungen mit dem hoechsten Wert
 * fuer den Charakter, bis der Preis gedeckt ist. Was darueber hinaus angeboten war, geht zurueck.
 */
export function benoetigteZusagen(gameState: GameState, teamId: string, angeboten: VorstandZusageArt[], gewichtOhneZusagen: number, verlangt: number): { gebunden: VorstandZusageArt[]; zurueck: VorstandZusageArt[] } {
  const { charakter } = gespraechCharakter(gameState, teamId);
  const reihe = [...angeboten].sort((a, b) => ZUSAGE_WERT[b][charakter] - ZUSAGE_WERT[a][charakter]);
  const gebunden: VorstandZusageArt[] = [];
  let summe = gewichtOhneZusagen;
  for (const a of reihe) {
    if (summe >= verlangt - 1e-9) break;
    gebunden.push(a);
    summe += ZUSAGE_WERT[a][charakter];
  }
  return { gebunden, zurueck: angeboten.filter((a) => !gebunden.includes(a)) };
}

function eintrag(
  antrag: GespraechAntrag,
  ausgang: VorstandGespraechProtokollEintrag["ausgang"],
  text: string,
  gewicht: number,
  verlangt: number,
  runde: number,
  zusagen: VorstandZusageArt[],
): VorstandGespraechProtokollEintrag {
  return { zeit: new Date().toISOString(), bitte: antrag.bitte, zusagen, ausgang, text, gewicht, verlangt, runde };
}

function ergebnis(gameState: GameState, ok: boolean, reason: string | null, meldung: string, ausgang: GespraechErgebnis["ausgang"]): GespraechErgebnis {
  return { ok, reason, meldung, ausgang, gameState };
}

/**
 * Formal ungueltiger Antrag (fehlender Betrag, fehlende oder unbekannte Ziel-Id, unbekannte Bitte): das ist ein Bedienfehler, keine
 * Verhandlung. Er verbraucht kein Gespraech und aendert nichts am Spielstand.
 */
export function formalFehlerImAntrag(gameState: GameState, teamId: string, antrag: GespraechAntrag): string | null {
  if (!(antrag.bitte in BITTE_TEXT)) return "Diese Bitte gibt es nicht.";
  if (antrag.bitte === "sonder" || antrag.bitte === "anzapf") {
    if (!(typeof antrag.betrag === "number" && Number.isFinite(antrag.betrag) && antrag.betrag > 0)) return "Es fehlt der Betrag.";
  }
  if (antrag.bitte === "ziel") {
    if (!antrag.zielId) return "Es fehlt das Ziel, das getauscht werden soll.";
    if (vorstandGespraechNeuFuer(gameState) && !antrag.angebotId) return "Es fehlt das Angebot, gegen das du tauschen willst.";
    const da = (gameState.seasonState.teamSeasonObjectives ?? []).some(
      (o) => o.seasonId === gameState.season.id && o.teamId === teamId && o.objectiveId === antrag.zielId,
    );
    if (!da) return "Dieses Ziel gibt es nicht.";
  }
  return null;
}

/** Der Antrag: verbraucht ein Gespraech (ausser in Runde 2 eines Gegenangebots) und wendet bei Zustimmung die Wirkung an. */
export function stelleGespraechAntrag(gameState: GameState, teamId: string, antrag: GespraechAntrag, quelle: "mensch" | "ki" = "mensch"): GespraechErgebnis {
  const r = vorstandGespraechNeuFuer(gameState) ? stelleGespraechAntragNeu(gameState, teamId, antrag, quelle) : stelleGespraechAntragAlt(gameState, teamId, antrag);
  // Eine Zusage, die das Saisonziel verschiebt, steht sofort im gespeicherten Ziel.
  return { ...r, gameState: frischeVerschobenesZielAuf(gameState, r.gameState, teamId) };
}

function stelleGespraechAntragAlt(gameState: GameState, teamId: string, antrag: GespraechAntrag): GespraechErgebnis {
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const z0 = lesVorstandGespraech(gameState, teamId);
  if (!stand.gedeckelt) return ergebnis(gameState, false, "nicht_aktiv", "Vor Saison 2 ist alles freigegeben: es gibt nichts zu verhandeln.", null);
  const formal = formalFehlerImAntrag(gameState, teamId, antrag);
  if (formal) return ergebnis(gameState, false, "antrag_unvollstaendig", formal, null);
  if (z0.offen && (z0.offen.bitte !== antrag.bitte)) {
    return ergebnis(gameState, false, "gespraech_offen", "Ein Gegenangebot ist offen: erst annehmen, nachbessern oder zurückziehen.", null);
  }
  if (!z0.offen && z0.genutzt >= GESPRAECHE_JE_SAISON) {
    return ergebnis(gameState, false, "keine_gespraeche", `Beide Gespräche dieser Saison sind verbraucht.`, null);
  }
  const runde = (z0.offen?.runde ?? 0) + 1;
  const einschaetzung = beurteileGespraech(gameState, teamId, antrag);
  const gueltigeZusagen = antrag.zusagen.filter((a) => einschaetzung.zusagenVerfuegbar[a] == null);
  // Jeder gestellte Antrag verbraucht ein Gespraech (nicht Runde 2 desselben).
  const genutzt = z0.offen ? z0.genutzt : z0.genutzt + 1;
  let z: VorstandGespraechZustand = { ...z0, genutzt, offen: null };

  if (einschaetzung.sperre) {
    z = { ...z, protokoll: [...z.protokoll, eintrag(antrag, "ablehnung", einschaetzung.sperre, einschaetzung.gewicht, einschaetzung.verlangt, runde, gueltigeZusagen)].slice(-12) };
    return ergebnis(schreibeGespraech(gameState, teamId, z), true, "abgelehnt", `Der Vorstand lehnt ab: ${einschaetzung.sperre}`, "ablehnung");
  }
  if (einschaetzung.urteil === "zustimmung") {
    const w = wendeBitte(schreibeGespraech(gameState, teamId, z), teamId, antrag);
    if (!w.ok) {
      // Die Wirkfunktion hat abgelehnt (feste Regel dort, die die Vorpruefung nicht kannte): Systemablehnung, kein Verhandlungsausgang.
      // Der Spielstand bleibt unveraendert, das Gespraech ist NICHT verbraucht (auch ein offenes Gegenangebot bleibt).
      return ergebnis(gameState, false, w.reason ?? "wirkung_abgelehnt", w.meldung, null);
    }
    let next = bindeZusagen(w.gameState, teamId, gueltigeZusagen);
    const z2 = lesVorstandGespraech(next, teamId);
    next = schreibeGespraech(next, teamId, {
      ...z2,
      genutzt,
      offen: null,
      protokoll: [...z2.protokoll, eintrag(antrag, "zustimmung", w.meldung, einschaetzung.gewicht, einschaetzung.verlangt, runde, gueltigeZusagen)].slice(-12),
    });
    return ergebnis(next, true, null, w.meldung, "zustimmung");
  }
  if (einschaetzung.urteil === "gegenangebot" && runde < GESPRAECH_RUNDEN) {
    const offen: VorstandGespraechOffen = {
      bitte: antrag.bitte,
      betrag: antrag.betrag,
      zielId: antrag.zielId,
      zusagen: gueltigeZusagen,
      vorschlag: einschaetzung.vorschlag,
      runde,
      gewicht: einschaetzung.gewicht,
      verlangt: einschaetzung.verlangt,
    };
    z = { ...z, offen, protokoll: [...z.protokoll, eintrag(antrag, "gegenangebot", einschaetzung.begruendung, einschaetzung.gewicht, einschaetzung.verlangt, runde, gueltigeZusagen)].slice(-12) };
    return ergebnis(schreibeGespraech(gameState, teamId, z), true, "gegenangebot", einschaetzung.begruendung, "gegenangebot");
  }
  z = { ...z, protokoll: [...z.protokoll, eintrag(antrag, "ablehnung", einschaetzung.begruendung, einschaetzung.gewicht, einschaetzung.verlangt, runde, gueltigeZusagen)].slice(-12) };
  return ergebnis(schreibeGespraech(gameState, teamId, z), true, "abgelehnt", `Der Vorstand lehnt ab. ${einschaetzung.begruendung}`, "ablehnung");
}

/**
 * REGEL „neu" (VORSTAND_GESPRAECH_REGEL): derselbe Ablauf wie oben, mit drei Unterschieden.
 *  - VERBRAUCHT ist ein Gespraech erst mit einer Vereinbarung (oder dem Zurueckziehen nach einem Gegenvorschlag). Eine feste Sperre,
 *    eine Ablehnung und ein offener Gegenvorschlag kosten keines (Konzept Abschnitt 4).
 *  - Gebunden wird nur, was der Vorstand braucht; der Rest geht zurueck (`GespraechErgebnis.zurueckgegeben`).
 *  - Ziel tauschen bucht das gewaehlte Ersatzangebot, „Zusatzziel" und „Zweites Gespraech abgeben" sind Gegenleistungen.
 */
function stelleGespraechAntragNeu(gameState: GameState, teamId: string, antrag: GespraechAntrag, quelle: "mensch" | "ki" = "mensch"): GespraechErgebnis {
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  const z0 = lesVorstandGespraech(gameState, teamId);
  if (!stand.gedeckelt) return ergebnis(gameState, false, "nicht_aktiv", "Vor Saison 2 ist alles freigegeben: es gibt nichts zu verhandeln.", null);
  const formal = formalFehlerImAntrag(gameState, teamId, antrag);
  if (formal) return ergebnis(gameState, false, "antrag_unvollstaendig", formal, null);
  if (z0.offen && z0.offen.bitte !== antrag.bitte) {
    return ergebnis(gameState, false, "gespraech_offen", "Ein Gegenvorschlag ist offen: erst annehmen, nachbessern oder zurückziehen.", null);
  }
  if (!z0.offen && z0.genutzt >= gespraecheLimit(gameState, teamId)) {
    return ergebnis(gameState, false, "keine_gespraeche", "Alle Gespräche dieser Saison sind verbraucht.", null);
  }
  const runde = (z0.offen?.runde ?? 0) + 1;
  const einschaetzung = beurteileGespraech(gameState, teamId, antrag);
  const gueltigeZusagen = antrag.zusagen.filter((a) => einschaetzung.zusagenVerfuegbar[a] == null);
  // Feste Sperre: Systemablehnung. Der Spielstand bleibt, das Gespraech ist NICHT verbraucht.
  if (einschaetzung.sperre) {
    return ergebnis(gameState, false, "gesperrt", `Der Vorstand lehnt ab: ${einschaetzung.sperre} Das hat kein Gespräch gekostet.`, null);
  }
  if (einschaetzung.urteil === "zustimmung") return vereinbareNeu(gameState, teamId, antrag, einschaetzung, gueltigeZusagen, runde, quelle);
  if (einschaetzung.urteil === "gegenangebot" && runde < GESPRAECH_RUNDEN) {
    const offen: VorstandGespraechOffen = {
      bitte: antrag.bitte,
      betrag: antrag.betrag,
      zielId: antrag.zielId,
      angebotId: antrag.angebotId,
      zusagen: gueltigeZusagen,
      vorschlag: einschaetzung.vorschlag,
      runde,
      gewicht: einschaetzung.gewicht,
      verlangt: einschaetzung.verlangt,
    };
    const z = { ...z0, offen, protokoll: [...z0.protokoll, eintrag(antrag, "gegenangebot", einschaetzung.begruendung, einschaetzung.gewicht, einschaetzung.verlangt, runde, gueltigeZusagen)].slice(-12) };
    return ergebnis(schreibeGespraech(gameState, teamId, z), true, "gegenangebot", `${einschaetzung.begruendung} Ein Gegenvorschlag kostet noch kein Gespräch.`, "gegenangebot");
  }
  // Ablehnung nach Gewicht: nichts vereinbart, nichts verbraucht; der Mensch kann nachlegen oder kleiner bitten.
  const z = { ...z0, protokoll: [...z0.protokoll, eintrag(antrag, "ablehnung", einschaetzung.begruendung, einschaetzung.gewicht, einschaetzung.verlangt, runde, gueltigeZusagen)].slice(-12) };
  return ergebnis(schreibeGespraech(gameState, teamId, z), true, "abgelehnt", `Der Vorstand lehnt ab. ${einschaetzung.begruendung} Das hat kein Gespräch gekostet.`, "ablehnung");
}

/** Regel „neu": die Bitte wirkt, gebunden wird nur das Noetige, das Gespraech ist verbraucht. */
function vereinbareNeu(
  gameState: GameState,
  teamId: string,
  antrag: GespraechAntrag,
  einschaetzung: GespraechEinschaetzung,
  gueltigeZusagen: VorstandZusageArt[],
  runde: number,
  quelle: "mensch" | "ki" = "mensch",
): GespraechErgebnis {
  const z0 = lesVorstandGespraech(gameState, teamId);
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  // Das Zusatzziel steht VOR der Wirkung fest (sonst kaeme das getauschte Ziel als „Zusatzziel“ zurueck): gezeigt = gebucht.
  const zusatzId = zusatzZielFuer(gameState, teamId, antrag)?.objectiveId;
  const w = wendeBitte(schreibeGespraech(gameState, teamId, { ...z0, offen: null }), teamId, antrag, quelle);
  if (!w.ok) {
    // Die Wirkfunktion hat abgelehnt (Systemablehnung): der Spielstand bleibt, auch ein offenes Gegenangebot, nichts verbraucht.
    return ergebnis(gameState, false, w.reason ?? "wirkung_abgelehnt", `${w.meldung} Das hat kein Gespräch gekostet.`, null);
  }
  const { gebunden, zurueck } = benoetigteZusagen(gameState, teamId, gueltigeZusagen, vertrauensGewicht(gameState, stand.vertrauen), einschaetzung.verlangt);
  let next = bindeZusagen(w.gameState, teamId, gebunden, zusatzId);
  const z2 = lesVorstandGespraech(next, teamId);
  const text = ZUSAGE_TEXT_NEU;
  const meldung = zurueck.length > 0 ? `${w.meldung} Nicht nötig, geht zurück: ${zurueck.map((a) => text[a].titel).join(", ")}.` : w.meldung;
  next = schreibeGespraech(next, teamId, {
    ...z2,
    genutzt: z0.genutzt + 1,
    offen: null,
    protokoll: [...z2.protokoll, eintrag(antrag, "zustimmung", meldung, einschaetzung.gewicht, einschaetzung.verlangt, runde, gebunden)].slice(-12),
  });
  return { ...ergebnis(next, true, null, meldung, "zustimmung"), zurueckgegeben: zurueck };
}

/** Das Gegenangebot annehmen: die Zusagen des Vorstands werden mit gebunden, die Bitte wirkt. */
export function nimmGegenangebotAn(gameState: GameState, teamId: string): GespraechErgebnis {
  if (vorstandGespraechNeuFuer(gameState)) return nimmGegenangebotAnNeu(gameState, teamId);
  const z0 = lesVorstandGespraech(gameState, teamId);
  const offen = z0.offen;
  if (!offen) return ergebnis(gameState, false, "kein_gegenangebot", "Es gibt kein offenes Gegenangebot.", null);
  const antrag: GespraechAntrag = {
    bitte: offen.bitte,
    betrag: offen.betrag,
    zielId: offen.zielId,
    zusagen: Array.from(new Set([...offen.zusagen, ...offen.vorschlag])),
  };
  const einschaetzung = beurteileGespraech(gameState, teamId, antrag);
  const zusagen = antrag.zusagen.filter((a) => einschaetzung.zusagenVerfuegbar[a] == null);
  const ohneOffen = schreibeGespraech(gameState, teamId, { ...z0, offen: null });
  if (einschaetzung.sperre || einschaetzung.urteil !== "zustimmung") {
    return ergebnis(ohneOffen, false, "gegenangebot_verfallen", "Das Gegenangebot gilt nicht mehr: die Lage hat sich geändert.", null);
  }
  const w = wendeBitte(ohneOffen, teamId, antrag);
  if (!w.ok) return ergebnis(ohneOffen, false, w.reason, w.meldung, null);
  let next = bindeZusagen(w.gameState, teamId, zusagen);
  const z2 = lesVorstandGespraech(next, teamId);
  next = schreibeGespraech(next, teamId, {
    ...z2,
    offen: null,
    protokoll: [...z2.protokoll, eintrag(antrag, "zustimmung", `Gegenangebot angenommen. ${w.meldung}`, einschaetzung.gewicht, einschaetzung.verlangt, offen.runde + 1, zusagen)].slice(-12),
  });
  return ergebnis(next, true, null, w.meldung, "zustimmung");
}

function nimmGegenangebotAnNeu(gameState: GameState, teamId: string): GespraechErgebnis {
  const z0 = lesVorstandGespraech(gameState, teamId);
  const offen = z0.offen;
  if (!offen) return ergebnis(gameState, false, "kein_gegenangebot", "Es gibt kein offenes Gegenangebot.", null);
  const antrag: GespraechAntrag = {
    bitte: offen.bitte,
    betrag: offen.betrag,
    zielId: offen.zielId,
    angebotId: offen.angebotId,
    zusagen: Array.from(new Set([...offen.zusagen, ...offen.vorschlag])),
  };
  const einschaetzung = beurteileGespraech(gameState, teamId, antrag);
  const zusagen = antrag.zusagen.filter((a) => einschaetzung.zusagenVerfuegbar[a] == null);
  // Verfaellt das Angebot, weil sich die Lage geaendert hat, ist nichts vereinbart und nichts verbraucht.
  const ohneOffen = schreibeGespraech(gameState, teamId, { ...z0, offen: null });
  if (einschaetzung.sperre || einschaetzung.urteil !== "zustimmung") {
    return ergebnis(ohneOffen, false, "gegenangebot_verfallen", "Das Gegenangebot gilt nicht mehr: die Lage hat sich geändert. Das hat kein Gespräch gekostet.", null);
  }
  return vereinbareNeu(gameState, teamId, antrag, einschaetzung, zusagen, offen.runde + 1);
}

/** Zurueckziehen: das Gespraech bleibt verbraucht, es wird nichts gebunden. */
export function ziehGegenangebotZurueck(gameState: GameState, teamId: string): GespraechErgebnis {
  const z0 = lesVorstandGespraech(gameState, teamId);
  if (vorstandGespraechNeuFuer(gameState) && z0.offen) {
    // Regel „neu": erst jetzt ist das Gespraech verbraucht (der Gegenvorschlag selbst kostete keines).
    const antrag: GespraechAntrag = { bitte: z0.offen.bitte, zusagen: z0.offen.zusagen };
    const z = {
      ...z0,
      genutzt: z0.genutzt + 1,
      offen: null,
      protokoll: [...z0.protokoll, eintrag(antrag, "zurueckgezogen", "Antrag zurückgezogen, nichts vereinbart.", z0.offen.gewicht, z0.offen.verlangt, z0.offen.runde, z0.offen.zusagen)].slice(-12),
    };
    return ergebnis(schreibeGespraech(gameState, teamId, z), true, null, "Zurückgezogen. Das Gespräch ist verbraucht, nichts wurde vereinbart.", "zurueckgezogen");
  }
  if (!z0.offen) return ergebnis(gameState, false, "kein_gegenangebot", "Es gibt kein offenes Gegenangebot.", null);
  const antrag: GespraechAntrag = { bitte: z0.offen.bitte, zusagen: z0.offen.zusagen };
  const z = {
    ...z0,
    offen: null,
    protokoll: [...z0.protokoll, eintrag(antrag, "zurueckgezogen", "Antrag zurückgezogen, nichts vereinbart.", z0.offen.gewicht, z0.offen.verlangt, z0.offen.runde, z0.offen.zusagen)].slice(-12),
  };
  return ergebnis(schreibeGespraech(gameState, teamId, z), true, null, "Zurückgezogen. Das Gespräch bleibt verbraucht, nichts wurde vereinbart.", "zurueckgezogen");
}

/** Gesperrt: positive Umschichtung ins Gehalt bei zugesagtem Gehaltsdeckel (wird von `setzeUmschichtung` gefragt). */
export function gehaltsdeckelAktiv(gameState: GameState, teamId: string): boolean {
  return lesVorstandGespraech(gameState, teamId).zusagen.some((x) => x.art === "deckel");
}
