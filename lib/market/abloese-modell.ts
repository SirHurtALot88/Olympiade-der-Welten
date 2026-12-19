/**
 * ABLÖSE-MODELL (Scheibe P1a, 19.12., Anzeige): der Richtpreis eines Spielers bei einem Wechsel.
 * Konzept `gesamtkonzept.md` Abschnitt 8 und 8a, Regel `docs/regeln/abloese-modell.md`, Stempel `lib/resolve/abloese-modell.ts`.
 *
 *   Richtpreis = Marktwert × Nachfrage × Vertrag × Bracket-Faktor × Wechselwunsch
 *
 * - MARKTWERT bleibt EINE Rechenstelle (`getPlayerDisplayMarketValue`), er schwankt nie. Die Dynamik steckt im Preis.
 * - BRACKET-FAKTOR ist der heutige Verkaufsfaktor (`buildTransfermarktSaleFactorBreakdown`, Stufe plus Leistungsrang), unverändert.
 *   Der Verkaufswert des ersten Draft-Vertrags bleibt MW × Bracket-Faktor und wird NICHT dynamisch.
 * - VERTRAG ist stetig in der Restlaufzeit (Chris 19.12.: nicht starr pauschal, eher wie im Football Manager): 3 Saisons und mehr 1,00,
 *   2 Saisons 0,85, 1 Saison 0,55, ein halbes Jahr 0,35, nichts mehr 0. Dazwischen gerade Linien; gerechnet in Spieltagen.
 * - NACHFRAGE (0,90 bis 1,40) und WECHSELWUNSCH (0,75) sind als Eingänge da, aber im Spiel gibt es noch keine Interessenten und
 *   keinen öffentlichen Wechselwunsch. Bis dahin gelten die neutralen Werte 1,00; die Anzeige sagt das offen.
 * - GEHALT: Untergrenze 35 % der Restgehälter (ein teurer langer Vertrag ist nie billig zu lösen).
 * - DECKEL: 0,5 bis 2,0 × Marktwert bei zwei und mehr Saisons Rest; darunter fällt die Untergrenze auf 0,10 × Marktwert.
 * - NORMIERUNG (8a): Die Nachfrage-Spanne wird später so eingestellt, dass die Ablöse im Liga-Schnitt bei etwa 0,97 × Marktwert bleibt.
 *   Mit neutraler Nachfrage und langem Vertrag ist der Richtpreis gleich dem heutigen Verkaufswert; das Gleichgewicht ist also erhalten.
 *
 * REINER KERN ohne GameState und IO (Schnellmodell und Tests rechnen dieselben Zahlen); `abloeseFuer` unten liest den Spielstand.
 * NUR ANZEIGE: kein Kauf, Verkauf, Vertragsende und keine KI liest diese Zahl (P1b macht sie scharf, nach der Modell-Rechnung W0).
 */
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import { endSaisonNummer } from "@/lib/contracts/vertragslaufzeit";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { buildTransfermarktSaleFactorBreakdown } from "@/lib/market/transfermarkt-sale-factor";
import { abloeseModellFuer } from "@/lib/resolve/abloese-modell";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";

/** Stützpunkte des Vertrags-Faktors: Restlaufzeit in Saisons gegen Faktor (gerade Linien dazwischen, ab 3 Saisons 1,00). */
export const ABLOESE_VERTRAG_STUETZEN: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0.5, 0.35],
  [1, 0.55],
  [2, 0.85],
  [3, 1],
];
export const ABLOESE_NACHFRAGE_MIN = 0.9;
export const ABLOESE_NACHFRAGE_MAX = 1.4;
export const ABLOESE_NACHFRAGE_NEUTRAL = 1;
export const ABLOESE_WECHSELWUNSCH_FAKTOR = 0.75;
export const ABLOESE_RESTGEHALT_ANTEIL = 0.35;
export const ABLOESE_DECKEL_OBEN = 2;
export const ABLOESE_UNTERGRENZE_LANG = 0.5;
export const ABLOESE_UNTERGRENZE_KURZ = 0.1;
/** Ab so viel Restlaufzeit (Saisons) gilt die hohe Untergrenze 0,5 × Marktwert. */
export const ABLOESE_LANG_AB_SAISONS = 2;

function runde(wert: number, stellen: number) {
  const f = 10 ** stellen;
  return Math.round(wert * f) / f;
}

/** Der Vertrags-Faktor zu einer Restlaufzeit in Saisons (stetig, steigt mit der Restlaufzeit). */
export function abloeseVertragFaktor(restSaisons: number): number {
  const s = ABLOESE_VERTRAG_STUETZEN;
  if (!(restSaisons > 0)) return 0;
  if (restSaisons >= s[s.length - 1][0]) return s[s.length - 1][1];
  for (let i = 1; i < s.length; i += 1) {
    const [x1, y1] = s[i];
    if (restSaisons <= x1) {
      const [x0, y0] = s[i - 1];
      return y0 + ((restSaisons - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return 1;
}

export type AbloeseEingabe = {
  marktwert: number;
  /** Heutiger Verkaufsfaktor (Bracket-Rang), 1 ohne Rang. */
  bracketFaktor: number;
  /** Restlaufzeit in Saisons, auch gebrochen (ein halbes Jahr = 0,5). */
  restSaisons: number;
  /** Jahresgehalt, für die Untergrenze 35 % der Restgehälter; `null` ohne Angabe. */
  jahresgehalt?: number | null;
  /** Neutral 1,00, solange es keine echten Interessenten gibt. */
  nachfrage?: number;
  /** Öffentlicher Wechselwunsch (gibt es im Spiel noch nicht). */
  wechselwunsch?: boolean;
};

export type AbloeseBegrenzung = "deckel" | "untergrenze" | "restgehalt" | null;

export type AbloeseErgebnis = {
  /** Der Richtpreis in C (auf 2 Stellen), 0 bei ablösefrei. */
  richtpreis: number;
  marktwert: number;
  faktoren: { nachfrage: number; vertrag: number; bracket: number; wechselwunsch: number };
  restSaisons: number;
  untergrenze: number;
  deckel: number;
  /** Was den Rohpreis verändert hat; `null` = der Rohpreis gilt. */
  begrenztDurch: AbloeseBegrenzung;
  abloesefrei: boolean;
  /** Reine Faktorenrechnung vor Untergrenze und Deckel. */
  rohpreis: number;
};

/** Der Richtpreis aus fertigen Zahlen. Rein, ohne Spielstand. */
export function abloeseKern(eingabe: AbloeseEingabe): AbloeseErgebnis {
  const marktwert = Math.max(0, eingabe.marktwert);
  const nachfrage = Math.min(ABLOESE_NACHFRAGE_MAX, Math.max(ABLOESE_NACHFRAGE_MIN, eingabe.nachfrage ?? ABLOESE_NACHFRAGE_NEUTRAL));
  const vertrag = abloeseVertragFaktor(eingabe.restSaisons);
  const bracket = eingabe.bracketFaktor > 0 ? eingabe.bracketFaktor : 1;
  const wechselwunsch = eingabe.wechselwunsch ? ABLOESE_WECHSELWUNSCH_FAKTOR : 1;
  const rest = Math.max(0, eingabe.restSaisons);
  const rohpreis = marktwert * nachfrage * vertrag * bracket * wechselwunsch;
  const lang = rest >= ABLOESE_LANG_AB_SAISONS;
  const mwUntergrenze = marktwert * (lang ? ABLOESE_UNTERGRENZE_LANG : ABLOESE_UNTERGRENZE_KURZ);
  const gehaltUntergrenze = eingabe.jahresgehalt != null && eingabe.jahresgehalt > 0 ? ABLOESE_RESTGEHALT_ANTEIL * eingabe.jahresgehalt * rest : 0;
  const deckel = marktwert * ABLOESE_DECKEL_OBEN;
  const faktoren = { nachfrage: runde(nachfrage, 2), vertrag: runde(vertrag, 3), bracket: runde(bracket, 3), wechselwunsch };
  if (!(rest > 0)) {
    // Vertrag zu Ende: ablösefrei, nichts kommt zurück (Konzept 7).
    return { richtpreis: 0, marktwert, faktoren, restSaisons: 0, untergrenze: 0, deckel, begrenztDurch: null, abloesefrei: true, rohpreis: 0 };
  }
  const untergrenze = Math.min(deckel, Math.max(mwUntergrenze, gehaltUntergrenze));
  let preis = rohpreis;
  let begrenztDurch: AbloeseBegrenzung = null;
  if (preis < untergrenze) {
    preis = untergrenze;
    begrenztDurch = gehaltUntergrenze > mwUntergrenze ? "restgehalt" : "untergrenze";
  } else if (preis > deckel) {
    preis = deckel;
    begrenztDurch = "deckel";
  }
  return {
    richtpreis: runde(preis, 2),
    marktwert,
    faktoren,
    restSaisons: runde(rest, 2),
    untergrenze: runde(untergrenze, 2),
    deckel: runde(deckel, 2),
    begrenztDurch,
    abloesefrei: false,
    rohpreis: runde(rohpreis, 2),
  };
}

/** Anteil der laufenden Saison, der schon gespielt ist (0 bis 1); nach der Saisonende-Alterung gilt sie als vorbei. */
export function gespielterSaisonAnteil(gameState: GameState): number {
  if (hasSeasonEndContractTickApplied(gameState)) return 1;
  const gesamt = gameState.season?.matchdayIds?.length ?? 0;
  if (gesamt <= 0) return 0;
  const gewertet = new Set(
    (gameState.seasonState?.matchdayResults ?? [])
      .filter((ergebnis) => ergebnis.seasonId === gameState.season.id)
      .map((ergebnis) => ergebnis.matchdayId),
  ).size;
  return Math.min(1, Math.max(0, gewertet / gesamt));
}

/** Restlaufzeit in Saisons mit Bruchteil: volle Saisons laut Endsaison, abzüglich des schon gespielten Teils der laufenden Saison. */
export function restSaisonenMitBruchteil(gameState: GameState, rosterEntry: Pick<RosterEntry, "contractLength" | "contractEndSeasonNumber">): number | null {
  const laufend = getCurrentSeasonNumber(gameState);
  const ende = endSaisonNummer(rosterEntry, gameState, { alterungBereitsGelaufen: hasSeasonEndContractTickApplied(gameState) });
  if (laufend == null || ende == null) return null;
  const vollRest = Math.max(0, ende - laufend + 1);
  return Math.max(0, vollRest - gespielterSaisonAnteil(gameState));
}

/**
 * Wird der Richtpreis gezeigt? Der Oberschalter des Neubaus (`verhandlungNeuFuer`) UND der eigene Stempel müssen „neu“ sein.
 * Standard ist beides aus: ohne `OLY_VERHANDLUNG=neu` sieht niemand etwas, und es ändert sich nichts.
 */
export function abloeseAnzeigeAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return verhandlungNeuFuer(gameState, matchdayId) && abloeseModellFuer(gameState, matchdayId) === "neu";
}

/**
 * Der Richtpreis eines Kaderspielers aus dem Spielstand. EINE Funktion für alle Anzeigen (Spielerprofil, Verkaufs-Ansicht).
 * `null`, wenn die Anzeige aus ist, der Spieler keinen Kaderplatz oder keinen Marktwert hat.
 */
export function abloeseFuer(
  gameState: GameState,
  player: Player,
  rosterEntry: RosterEntry,
  options?: { saveId?: string | null; nachfrage?: number; wechselwunsch?: boolean; ohneStempel?: boolean },
): AbloeseErgebnis | null {
  return abloeseFuerMitStufe(gameState, player, rosterEntry, options)?.ergebnis ?? null;
}

/**
 * Wie `abloeseFuer`, dazu die Marktwert-Stufe des Spielers (1 bis 9, `null` ohne Rangfeld). KB1a (Käufer-Bewertung) braucht die Stufe für den
 * Gebotsdeckel (Konzept 8c); die Anzeige liest weiter nur `abloeseFuer`.
 */
export function abloeseFuerMitStufe(
  gameState: GameState,
  player: Player,
  rosterEntry: RosterEntry,
  options?: { saveId?: string | null; nachfrage?: number; wechselwunsch?: boolean; ohneStempel?: boolean },
): { ergebnis: AbloeseErgebnis; stufe: number | null } | null {
  if (!options?.ohneStempel && !abloeseAnzeigeAktiv(gameState)) return null;
  const economy = resolvePlayerEconomyContract({ player, rosterEntry });
  const marktwert = economy.marketValue;
  if (marktwert == null || marktwert <= 0) return null;
  const rest = restSaisonenMitBruchteil(gameState, rosterEntry);
  if (rest == null) return null;
  const breakdown = buildTransfermarktSaleFactorBreakdown(gameState, player, rosterEntry, { saveId: options?.saveId ?? null });
  const ergebnis = abloeseKern({
    marktwert,
    bracketFaktor: breakdown.saleFactor ?? 1,
    restSaisons: rest,
    jahresgehalt: economy.annualSalary ?? economy.salary,
    nachfrage: options?.nachfrage,
    wechselwunsch: options?.wechselwunsch,
  });
  return { ergebnis, stufe: breakdown.bracket ?? null };
}

const GRUND_TEXT: Record<Exclude<AbloeseBegrenzung, null>, string> = {
  deckel: "Auf das Doppelte des Marktwerts gedeckelt.",
  untergrenze: "Auf die Untergrenze angehoben.",
  restgehalt: "Auf 35 % der Restgehälter angehoben (langer, teurer Vertrag).",
};

/** Hover-Text mit allen Faktoren (Konzept 8: „die Ablöse zeigt ihre Faktoren per Hover“). Deutsches Zahlenformat, Einheit C. */
export function abloeseHoverText(e: AbloeseErgebnis): string {
  const z = (n: number, s = 2) => n.toLocaleString("de-DE", { minimumFractionDigits: s, maximumFractionDigits: s });
  if (e.abloesefrei) return `Der Vertrag läuft aus: ablösefrei, es kommt nichts zurück. Marktwert ${z(e.marktwert, 1)} C.`;
  const rest = e.restSaisons >= 1 ? `${z(e.restSaisons, 1)} Saisons` : `${z(e.restSaisons, 1)} Saison`;
  return [
    `Richtpreis ${z(e.richtpreis, 1)} C = Marktwert ${z(e.marktwert, 1)} C × Bracket ${z(e.faktoren.bracket)} × Vertrag ${z(e.faktoren.vertrag)} (${rest} Rest) × Nachfrage ${z(e.faktoren.nachfrage)} × Wechselwunsch ${z(e.faktoren.wechselwunsch)}.`,
    "Nachfrage und Wechselwunsch stehen auf neutral, solange es dafür noch keine Daten im Spiel gibt.",
    e.begrenztDurch ? GRUND_TEXT[e.begrenztDurch] : "",
    "Nur eine Orientierung: gekauft und verkauft wird weiter zum bisherigen Preis.",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Die schlanke, serialisierbare Fassung für Oberfläche und API. */
export type AbloeseAnzeige = Pick<AbloeseErgebnis, "richtpreis" | "marktwert" | "faktoren" | "restSaisons" | "begrenztDurch" | "abloesefrei"> & { hover: string };

export function abloeseAnzeige(e: AbloeseErgebnis | null): AbloeseAnzeige | null {
  if (!e) return null;
  return {
    richtpreis: e.richtpreis,
    marktwert: e.marktwert,
    faktoren: e.faktoren,
    restSaisons: e.restSaisons,
    begrenztDurch: e.begrenztDurch,
    abloesefrei: e.abloesefrei,
    hover: abloeseHoverText(e),
  };
}
