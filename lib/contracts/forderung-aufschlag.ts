/**
 * FORDERUNGS-AUFSCHLAEGE (Scheiben V4 und L2, 19.12., Doku `docs/regeln/forderung-aufschlag.md`, Konzept `gesamtkonzept.md` Abschnitt 6 und 18).
 *
 * EINE Rechenstelle fuer drei Aufschlaege auf die Gehaltsforderung eines Spielers (V4, Stempel `forderungAufschlag`) und den
 * Leistungs-Aufschlag bei Verlaengerungen (L2, Stempel `verlaengerungLeistung`). Beide sind UNTERSTEMPEL unter `verhandlungRegel`
 * (`forderungAufschlagAktivFuer`, `verlaengerungLeistungAktivFuer`), Standard alt.
 *
 *  V4 Ego            Ehrgeiz und Rampenlicht hoch: bis +15 %.
 *  V4 Potenzial      weit ueber heutiger Staerke: bis +15 %; der Mensch sieht nur ein Wort, nie die Zahl.
 *  V4 Interessenten  je weiterer bekannter Interessent +5 %, bis +15 %. Interessent = KI-Team mit dem Spieler im Fund eines
 *                    Chefscout- oder KI-Auftrags dieser Saison (echte offene Angebote kommen mit V1).
 *  V4 Deckel         ohne echtes Gegenangebot zusammen hoechstens +40 %. Mit echtem Gegenangebot (PM-Korrektur 19.12.) fordert er
 *                    das Gehalt dieses Angebots, OHNE Deckel; ein auslaendisches Angebot ist durch die Schatten-Gehaltsgrenze
 *                    (hoechstens das 2,0-Fache seiner Forderung) begrenzt. PLATZHALTER: Schatten-Ligen gibt es noch nicht, die Grenze
 *                    steht schon hier.
 *  L2 Leistung       bei Verlaengerung (f - 1) x 0,25, f = Leistungsfaktor im Marktwert-Bracket (0,65..1,65), begrenzt -5 % bis +10 %.
 *
 * Alles hier ist rein (Zahlen rein, Zahlen raus); die Spielstand-Anschlussfunktionen unten fragen nur die Stempel und lesen Daten.
 * Die Aufschlaege stehen AUSSERHALB der Klammer 0,5..1,45 der Forderung (wie Laufzeit-Forderung und Gehaltskurve).
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { gehaltskurveFaktorFuer } from "@/lib/contracts/gehaltskurve";
import { marktForderungsFaktorFuer } from "@/lib/contracts/gehalts-markt-spielstand";
import { berechnePersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { forderungAufschlagAktivFuer } from "@/lib/resolve/forderung-aufschlag";
import { verlaengerungLeistungAktivFuer } from "@/lib/resolve/verlaengerung-leistung";
import { leistungsGehaltAktivFuer } from "@/lib/resolve/leistungs-gehalt";
import { marketingGehaltsAufschlagFuer } from "@/lib/marketing/marketing-aktionen-buch";
import { potenzialStaerkeFuer } from "@/lib/resolve/potenzial-staerke";
import { resolvePlayerPotentialScoreFromGameState } from "@/lib/scouting/player-attribute-ceiling-service";
import { notReserveAktivFuer } from "@/lib/resolve/not-reserve";
import { interessierteKlubsAnzahl } from "@/lib/market/interesse-anzahl";
import { interesseStufenAktivFuer } from "@/lib/resolve/interesse-stufen";
import { getSeasonEconomyFactorWindow } from "@/lib/season/season-economy-factors";

export const FORDERUNG_AUFSCHLAG = {
  /** Einzelgrenze je Aufschlag (Ego, Potenzial, Interessenten). */
  EINZEL_MAX: 0.15,
  /** Summe ohne echtes Gegenangebot. */
  SUMME_MAX_OHNE_KONKURRENZ: 0.4,
  /** Ego: Mittel aus Ehrgeiz und Rampenlicht (je 1..100): bis EGO_AB null, ab EGO_VOLL der volle Aufschlag, dazwischen gerade. */
  EGO_AB: 60,
  EGO_VOLL: 80,
  /** Potenzial: Abstand Potenzial minus heutige Staerke: ab POTENZIAL_AB null, ab POTENZIAL_VOLL der volle Aufschlag. */
  POTENZIAL_AB: 20,
  POTENZIAL_VOLL: 40,
  /** Interessenten: je Team, bis EINZEL_MAX. */
  INTERESSENT_JE: 0.05,
  /** Schatten-Gehaltsgrenze (Platzhalter): ein ausländisches Gegenangebot zaehlt hoechstens so viel mal seine Forderung. */
  SCHATTEN_GRENZE: 2.0,
  /** L2: Aufschlag = (f - 1) x LEISTUNG_FAKTOR, begrenzt. */
  LEISTUNG_FAKTOR: 0.25,
  LEISTUNG_MIN: -0.05,
  LEISTUNG_MAX: 0.1,
} as const;

const klemme = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const gerade = (x: number, ab: number, voll: number) => klemme((x - ab) / (voll - ab), 0, 1);

/** Ego-Aufschlag aus Ehrgeiz und Rampenlicht (je 1..100). */
export function egoAufschlag(ehrgeiz: number, rampenlicht: number): number {
  const mittel = (ehrgeiz + rampenlicht) / 2;
  return FORDERUNG_AUFSCHLAG.EINZEL_MAX * gerade(mittel, FORDERUNG_AUFSCHLAG.EGO_AB, FORDERUNG_AUFSCHLAG.EGO_VOLL);
}

/** Potenzial-Aufschlag aus dem Abstand zwischen Potenzial und heutiger Staerke (0..100-Skala). */
export function potenzialAufschlag(potenzial: number | null | undefined, heute: number | null | undefined): number {
  if (potenzial == null || heute == null || !Number.isFinite(potenzial) || !Number.isFinite(heute)) return 0;
  return FORDERUNG_AUFSCHLAG.EINZEL_MAX * gerade(potenzial - heute, FORDERUNG_AUFSCHLAG.POTENZIAL_AB, FORDERUNG_AUFSCHLAG.POTENZIAL_VOLL);
}

/** Interessenten-Aufschlag: je weiterer Interessent +5 %, bis +15 %. */
export function interessentenAufschlag(anzahl: number): number {
  return Math.min(FORDERUNG_AUFSCHLAG.EINZEL_MAX, Math.max(0, Math.floor(anzahl)) * FORDERUNG_AUFSCHLAG.INTERESSENT_JE);
}

/** L2: Leistungs-Aufschlag aus dem Leistungsfaktor des Brackets (1 = wie erwartet). */
export function leistungsAufschlag(leistungsFaktor: number): number {
  if (!Number.isFinite(leistungsFaktor)) return 0;
  return klemme((leistungsFaktor - 1) * FORDERUNG_AUFSCHLAG.LEISTUNG_FAKTOR, FORDERUNG_AUFSCHLAG.LEISTUNG_MIN, FORDERUNG_AUFSCHLAG.LEISTUNG_MAX);
}

/** Was die Spielstand-Funktion an die Vorschau gibt: die Prozentwerte (0..0,15) und das beste echte Gegenangebot. */
export type ForderungAufschlagEingabe = {
  /** V4 aktiv (Stempel `forderungAufschlag`)? Sonst werden ego/potenzial/interessenten ignoriert. */
  v4: boolean;
  ego: number;
  potenzial: number;
  interessenten: number;
  interessentenAnzahl: number;
  /** Bestes echtes Gegenangebot (Gehalt je Saison); `ausland` = Angebot eines Schatten-Klubs (Schatten-Grenze). `null` = keine Konkurrenz. */
  gegenangebot: { gehalt: number; ausland: boolean } | null;
  /** L2 aktiv und Verlaengerung: Leistungs-Aufschlag (-0,05..+0,10), sonst `null`. */
  leistung: number | null;
  /** MARKETING-AKTIONEN (26.12., Gesicht der Stadt, Sondertrikot): Aufschlag bei einem neuen Vertrag mit diesem Klub; fehlt ohne Aktion. */
  marketing?: number;
};

export type ForderungAufschlagZeile = {
  key: "ego" | "potenzial" | "interessenten" | "leistung" | "marketing";
  label: string;
  /** Prozentwert als Anteil (0,12 = +12 %). Bei `verdeckt` nur fuer die Rechnung, nie zur Anzeige. */
  pct: number;
  /** Potenzial: der Mensch sieht nur ein Wort, nie die Zahl. */
  verdeckt: boolean;
  grund: string;
};

export type ForderungAufschlagErgebnis = {
  /** Forderung nach allen Aufschlaegen (Eingabe x faktor). */
  forderung: number;
  /** Gesamtfaktor, 1 ohne Aufschlaege. */
  faktor: number;
  /** V4 allein (ohne L2), vor Deckel/Gegenangebot und danach (Anteil). */
  v4Roh: number;
  v4Wirksam: number;
  /** Der Deckel von +40 % hat gegriffen (ohne Konkurrenz). */
  gedeckelt: boolean;
  /** Ein echtes Gegenangebot hat den Deckel aufgehoben bzw. die Forderung begrenzt. */
  gegenangebotWirkt: boolean;
  /** Gegenangebot nach Schatten-Grenze (nur wenn eines da war). */
  gegenangebotGehalt: number | null;
  zeilen: ForderungAufschlagZeile[];
};

const WORT_POTENZIAL = "Hohe Forderung, vermutlich Talent: er traut sich mehr zu, als seine Zahlen heute zeigen.";

/**
 * Wendet die Aufschlaege auf eine Forderung an (rein). `vorForderung` ist die Forderung VOR den Aufschlaegen (Gehalt je Saison).
 *
 * V4: summe = ego + potenzial + interessenten (jeder bis 15 %). Ohne Gegenangebot hoechstens +40 %. Mit Gegenangebot G (bei
 * Ausland hoechstens SCHATTEN_GRENZE x Forderung) fordert er G, ohne Deckel, aber nie weniger als die Forderung mit Deckel (ein
 * niedriges Gegenangebot senkt nichts). L2 kommt danach als eigener Faktor.
 */
export function wendeForderungAufschlagAn(vorForderung: number, eingabe: ForderungAufschlagEingabe | null | undefined): ForderungAufschlagErgebnis {
  const leer: ForderungAufschlagErgebnis = {
    forderung: vorForderung,
    faktor: 1,
    v4Roh: 0,
    v4Wirksam: 0,
    gedeckelt: false,
    gegenangebotWirkt: false,
    gegenangebotGehalt: null,
    zeilen: [],
  };
  if (!eingabe || !Number.isFinite(vorForderung) || vorForderung <= 0) return leer;

  const zeilen: ForderungAufschlagZeile[] = [];
  let v4Roh = 0;
  let v4Wirksam = 0;
  let gedeckelt = false;
  let gegenangebotWirkt = false;
  let gegenangebotGehalt: number | null = null;
  let forderung = vorForderung;

  if (eingabe.v4) {
    if (eingabe.ego > 0.0005) zeilen.push({ key: "ego", label: "Ego", pct: eingabe.ego, verdeckt: false, grund: "Ehrgeizig und im Rampenlicht: er will mehr verdienen als andere." });
    if (eingabe.potenzial > 0.0005) zeilen.push({ key: "potenzial", label: "Talent", pct: eingabe.potenzial, verdeckt: true, grund: WORT_POTENZIAL });
    if (eingabe.interessenten > 0.0005) {
      const n = eingabe.interessentenAnzahl;
      zeilen.push({ key: "interessenten", label: "Interessenten", pct: eingabe.interessenten, verdeckt: false, grund: n === 1 ? "Ein weiterer Verein ist an ihm dran." : `${n} weitere Vereine sind an ihm dran.` });
    }
    v4Roh = eingabe.ego + eingabe.potenzial + eingabe.interessenten;
    const mitDeckel = Math.min(v4Roh, FORDERUNG_AUFSCHLAG.SUMME_MAX_OHNE_KONKURRENZ);
    v4Wirksam = mitDeckel;
    gedeckelt = v4Roh > FORDERUNG_AUFSCHLAG.SUMME_MAX_OHNE_KONKURRENZ + 1e-9;
    const ga = eingabe.gegenangebot;
    if (ga && Number.isFinite(ga.gehalt) && ga.gehalt > 0) {
      const gekappt = ga.ausland ? Math.min(ga.gehalt, FORDERUNG_AUFSCHLAG.SCHATTEN_GRENZE * vorForderung) : ga.gehalt;
      gegenangebotGehalt = gekappt;
      const mitDeckelBetrag = vorForderung * (1 + mitDeckel);
      // Er fordert, was ihm der andere Verein bietet (ohne den 40-%-Deckel und ohne die Einzelgrenzen); nie weniger als mit Deckel.
      const betrag = Math.max(mitDeckelBetrag, gekappt);
      v4Wirksam = betrag / vorForderung - 1;
      gegenangebotWirkt = true;
      gedeckelt = false;
    }
    forderung = vorForderung * (1 + v4Wirksam);
  }

  let leistungsFaktor = 1;
  if (eingabe.leistung != null && Number.isFinite(eingabe.leistung) && Math.abs(eingabe.leistung) > 0.0005) {
    const l = klemme(eingabe.leistung, FORDERUNG_AUFSCHLAG.LEISTUNG_MIN, FORDERUNG_AUFSCHLAG.LEISTUNG_MAX);
    zeilen.push({
      key: "leistung",
      label: "Leistung",
      pct: l,
      verdeckt: false,
      grund: l > 0 ? "Er hat über Erwartung gespielt und will das bei der Verlängerung bezahlt sehen." : "Er blieb unter der Erwartung und verlangt etwas weniger.",
    });
    leistungsFaktor = 1 + l;
    forderung *= leistungsFaktor;
  }

  if (eingabe.marketing && eingabe.marketing > 0) {
    zeilen.push({ key: "marketing", label: "Bekannter Name", pct: eingabe.marketing, verdeckt: false, grund: "Er hat für euch geworben, jetzt will er davon etwas haben." });
    forderung *= 1 + eingabe.marketing;
  }

  return { forderung, faktor: forderung / vorForderung, v4Roh, v4Wirksam, gedeckelt, gegenangebotWirkt, gegenangebotGehalt, zeilen };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Spielstand-Anschluss (liest Stempel und Daten, rechnet nicht selbst)
// ---------------------------------------------------------------------------------------------------------------------------------

/** Heutige Staerke (CA) und verdecktes Potenzial eines Spielers aus dem Spielstand (null, wenn eins fehlt). */
export function potenzialAbstandFuer(gameState: Pick<GameState, "playerPotential"> & { seasonState?: GameState["seasonState"] | null }, player: Player): { potenzial: number; heute: number } | null {
  const potenzial = resolvePlayerPotentialScoreFromGameState({ gameState, playerId: player.id });
  const heute = potenzialStaerkeFuer(gameState, player);
  if (potenzial == null || heute == null || !Number.isFinite(heute)) return null;
  return { potenzial, heute };
}

/**
 * Wie viele ANDERE Teams den Spieler im Blick haben: KI-Teams (nicht das eigene), deren Chefscout- oder KI-Auftrag ihn in dieser Saison
 * unter den Funden hat. Je Team hoechstens einmal; menschliche Auftraege zaehlen nicht (kein Verraten fremder Suchen).
 */
export function interessentenAnzahlFuer(gameState: Pick<GameState, "seasonState" | "season">, teamId: string | null | undefined, playerId: string): number {
  // INTERESSE_STUFEN (27.12.): dann zählt die eine Interesse-Liste, sonst zählte Interesse doppelt. Gezählt wird ab „interessiert“.
  if (interesseStufenAktivFuer(gameState)) return interessierteKlubsAnzahl(gameState, teamId, playerId);
  const stand = gameState.seasonState?.scoutAuftraegeByTeamId;
  if (!stand) return 0;
  const saison = gameState.season?.id;
  let n = 0;
  for (const [id, team] of Object.entries(stand)) {
    if (id === teamId) continue;
    const trifft = (team?.auftraege ?? []).some(
      (a) => (a.quelle === "chefscout" || a.quelle === "ki") && !a.pausiert && a.saisonId === saison && a.funde.some((f) => f.playerId === playerId),
    );
    if (trifft) n += 1;
  }
  return n;
}

export type ForderungAufschlagOptionen = {
  /** Das Team, das verhandelt (zaehlt nicht als Interessent). */
  teamId?: string | null;
  /** L2 nur bei Verlaengerung: Leistungsfaktor des Brackets (1 = wie erwartet). `undefined` = kein Verlaengerungsfall. */
  verlaengerungLeistungsFaktor?: number;
  /** Nur bei Verlaengerung: der Klub, mit dem verlaengert wird (Marketing-Aufschlag, unabhaengig von V4 und L2). */
  marketingTeamId?: string | null;
  /** Echtes Gegenangebot (bis V1/V7 gibt es keine; Platzhalter fuer den Angebotsablauf). */
  gegenangebot?: { gehalt: number; ausland: boolean } | null;
  matchdayId?: string | null;
};

/**
 * DIE EINGABE FUER DIE FORDERUNG eines Spielers. `null`, solange beide Unterstempel (oder der Oberschalter) alt sind.
 * Gezeigt = gebucht: Vorschau, Verlaengerung und die KI-Verlaengerung rufen diese eine Funktion.
 */
export function forderungAufschlagEingabeFuer(
  gameState: Pick<GameState, "seasonState" | "season" | "playerPotential"> | null | undefined,
  player: Player | null | undefined,
  optionen: ForderungAufschlagOptionen = {},
): ForderungAufschlagEingabe | null {
  if (!gameState || !player) return null;
  const v4 = forderungAufschlagAktivFuer(gameState, optionen.matchdayId);
  // LEISTUNGS-GEHALT ersetzt den Leistungs-Aufschlag L2 (sonst zaehlte dieselbe Saison doppelt).
  const l2 = optionen.verlaengerungLeistungsFaktor != null && verlaengerungLeistungAktivFuer(gameState, optionen.matchdayId) && !leistungsGehaltAktivFuer(gameState, optionen.matchdayId);
  const marketing = marketingGehaltsAufschlagFuer(gameState, optionen.marketingTeamId, player.id);
  if (!v4 && !l2 && !marketing) return null;
  let ego = 0;
  let potenzial = 0;
  let interessenten = 0;
  let interessentenAnzahl = 0;
  if (v4) {
    const werte = berechnePersoenlichkeitsWerte(player);
    ego = egoAufschlag(werte.EHR, werte.RAM);
    const abstand = potenzialAbstandFuer(gameState, player);
    potenzial = abstand ? potenzialAufschlag(abstand.potenzial, abstand.heute) : 0;
    interessentenAnzahl = interessentenAnzahlFuer(gameState, optionen.teamId, player.id);
    interessenten = interessentenAufschlag(interessentenAnzahl);
  }
  return {
    v4,
    ego,
    potenzial,
    interessenten,
    interessentenAnzahl,
    gegenangebot: v4 ? (optionen.gegenangebot ?? null) : null,
    leistung: l2 ? leistungsAufschlag(optionen.verlaengerungLeistungsFaktor as number) : null,
    ...(marketing ? { marketing } : {}),
  };
}

/** Schluessel fuer Zwischenspeicher (Vorschau-Cache), damit sich geaenderte Aufschlaege nicht hinter alten Zahlen verstecken. */
export function forderungAufschlagCacheSchluessel(eingabe: ForderungAufschlagEingabe | null): string {
  if (!eingabe) return "-";
  const f = (x: number) => x.toFixed(4);
  return `fa${eingabe.v4 ? "1" : "0"}-${f(eingabe.ego)}-${f(eingabe.potenzial)}-${f(eingabe.interessenten)}-${eingabe.gegenangebot ? `${f(eingabe.gegenangebot.gehalt)}${eingabe.gegenangebot.ausland ? "a" : ""}` : "-"}-${eingabe.leistung == null ? "-" : f(eingabe.leistung)}${eingabe.marketing ? `-t${f(eingabe.marketing)}` : ""}`;
}

/** Was die Verhandlungsansicht zeigt (Hover): je Zeile Beschriftung, Text und - ausser beim verdeckten Talent - der Prozentwert. */
export type ForderungAufschlagAnzeige = {
  zeilen: Array<{ key: ForderungAufschlagZeile["key"]; label: string; grund: string; prozent: number | null }>;
  /** Der Deckel von +40 % hat gegriffen. */
  gedeckelt: boolean;
  /** Mit Gegenangebot: bis wohin er fordert (nach Schatten-Grenze). */
  gegenangebot: number | null;
};

export function forderungAufschlagAnzeige(erg: ForderungAufschlagErgebnis): ForderungAufschlagAnzeige | null {
  if (erg.zeilen.length === 0) return null;
  return {
    zeilen: erg.zeilen.map((z) => ({ key: z.key, label: z.label, grund: z.grund, prozent: z.verdeckt ? null : Math.round(z.pct * 100) })),
    gedeckelt: erg.gedeckelt,
    gegenangebot: erg.gegenangebotWirkt ? erg.gegenangebotGehalt : null,
  };
}

/**
 * KONJUNKTUR-FORDERUNG (Stempel `notReserve`, Chris 20.12.): im Boom fordern Spieler mehr, in der Krise weniger. Faktor = Mittel des Weltfaktors dieser und der
 * kommenden Saison (beide stehen fest, `getSeasonEconomyFactorWindow`), Elastizität 1. Ohne den Stempel 1. Modell: Gehalt je Spieler im Boom +5 % statt −12 %.
 */
export function konjunkturForderungFuer(gameState: (Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }) | null | undefined): number {
  if (!gameState?.season || !notReserveAktivFuer(gameState)) return 1;
  const fenster = getSeasonEconomyFactorWindow({ saveId: gameState.season.id, seasonId: gameState.season.id, seasonState: gameState.seasonState });
  const a = fenster[0]?.factor;
  const b = fenster[1]?.factor ?? a;
  if (typeof a !== "number" || typeof b !== "number" || !Number.isFinite(a) || !Number.isFinite(b)) return 1;
  return (a + b) / 2;
}

/**
 * KI-KAEUFE: der Faktor, den die KI-Planer in `recommendContractOfferForPlayer` (Eingabe `gehaltskurveFaktor`) tragen: Gehaltskurve (L1)
 * mal V4-Aufschlaege (ohne Gegenangebot und ohne Leistung; beides gibt es beim Kauf nicht). Die Aufschlaege sind multiplikativ ausserhalb
 * der Klammer, also rechnet die Vorschau mit dem Faktor dasselbe wie mit der `forderungAufschlag`-Eingabe. 1, solange beide Stempel alt sind.
 */
export function kaufForderungsFaktorFuer(
  gameState: (Pick<GameState, "players" | "seasonState" | "season" | "playerPotential"> & Partial<Pick<GameState, "rosters" | "teams">>) | null | undefined,
  player: Player | null | undefined,
  teamId: string | null | undefined,
): number {
  const kurve = gehaltskurveFaktorFuer(gameState, player) * konjunkturForderungFuer(gameState);
  // GEHALTSMARKT (20.12.): mit aktivem Stempel ersetzt der Markt-Faktor (Wesen, Reiz des Klubs, Standzeit) die V4-Aufschlaege; sonst 1 und alles wie bisher.
  const markt = gameState ? marktForderungsFaktorFuer(gameState as never, player, teamId) : 1;
  if (markt !== 1) return kurve * markt;
  const eingabe = forderungAufschlagEingabeFuer(gameState, player, { teamId });
  if (!eingabe || !eingabe.v4) return kurve;
  return kurve * wendeForderungAufschlagAn(1, eingabe).faktor;
}
