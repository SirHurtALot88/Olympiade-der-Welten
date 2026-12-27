/**
 * ABLÖSE-MODELL (Scheibe P1a, 19.12., Anzeige; P1b, 19.12., Normierung N12 des Schnellmodells): der Richtpreis eines Spielers bei einem Wechsel.
 * Konzept `gesamtkonzept.md` Abschnitt 8 und 8a, Regel `docs/regeln/abloese-modell.md`, Stempel `lib/resolve/abloese-modell.ts`.
 *
 *   Richtpreis = Marktwert × Nachfrage × Vertrag × Bracket-Faktor (halbe Spreizung) × Abgabedruck × Wechselwunsch
 *
 * - MARKTWERT bleibt EINE Rechenstelle (`getPlayerDisplayMarketValue`), er schwankt nie. Die Dynamik steckt im Preis.
 * - BRACKET-FAKTOR: der heutige Verkaufsfaktor (`buildTransfermarktSaleFactorBreakdown`, Stufe plus Leistungsrang), in der Ablöse mit HALBER
 *   Spreizung: `1 + 0,5 × (Faktor − 1)` (PM-Beschluss N12, 19.12.: verkauft werden meist die Schwächeren ihrer Stufe, mit vollem Bracket
 *   läge das Mittelfeld nicht im Band). Der Verkaufswert (VK) für Vertragsende und Draft-Vorrecht bleibt MW × voller Bracket-Faktor und wird
 *   NICHT dynamisch; Marktwert und Verkaufswert-Anzeige bleiben unverändert.
 *   Seit 19.12. (Stempel `abloeseBracket`, `lib/resolve/abloese-bracket.ts`, Chris: keine Brackets im Preis) gilt im neuen Spiel Stärke 0: Faktor 1,00.
 * - VERTRAG wirkt erst unter einer Saison Rest (N12, Chris 19.12.): ab 1 Saison 1,00, ein halbes Jahr 0,80, nichts mehr 0, dazwischen
 *   gerade Linien. Kein Abschlag für Laufzeit darüber.
 * - ABGABEDRUCK gilt nur für ÜBERZÄHLIGE (Kader über dem Wunschkader und nicht unter den besten 6): Abschlag −10 % − 40 % × A. Letztes
 *   Vertragsjahr, Wechselwunsch und knappe Kasse drücken den Preis nicht. Die Transferliste hat keinen Grundabschlag (Faktor 1,00).
 * - NACHFRAGE (0,90 bis 1,40) und WECHSELWUNSCH (0,75) sind Eingänge. Ohne Stempel `verhandlungInteressen` stehen sie auf neutral 1,00. Mit ihm füttert
 *   `lib/market/angebot-interessen.ts` sie im Kaufangebot: Mitbieter und Rivale heben die Nachfrage, Unzufriedenheit des Spielers senkt den Preis (Zahl statt `true`).
 * - GEHALT: Untergrenze 35 % der Restgehälter (ein teurer langer Vertrag ist nie billig zu lösen).
 * - DECKEL: 0,5 bis 2,0 × Marktwert bei zwei und mehr Saisons Rest; darunter fällt die Untergrenze auf 0,10 × Marktwert.
 * - NORMIERUNG (8a, W1b): Formel-Ebene etwa 0,96 × Marktwert bei mindestens einer Saison Rest ohne Druck und Wechselwunsch; tatsächlich Verkaufte
 *   (meist die Schwächeren ihrer Stufe, oft mit halbem Jahr Rest) liegen im Schnellmodell bei 0,7 bis 0,9 × Marktwert (N12: 0,76).
 *
 * REINER KERN ohne GameState und IO (Schnellmodell und Tests rechnen dieselben Zahlen); `abloeseFuer` unten liest den Spielstand.
 * NUR ANZEIGE: kein Kauf, Verkauf, Vertragsende und keine KI liest diese Zahl (der Stempelwert „scharf“ ist eine spätere Scheibe).
 * Gerechnet und gezeigt wird weiter nur unter dem Oberschalter `verhandlungNeuFuer` (alt = kein Effekt).
 */
import { schnaeppchenGrundlage } from "@/lib/market/schnaeppchen-weiterverkauf";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { nachwuchsSchutzIds } from "@/lib/ai/ki-nachwuchs";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { verkaeuferKassenlage } from "@/lib/finance/abloese-raten";
import { kaderJahresgehaltAmSpieltag } from "@/lib/finance/finanzen-je-spieltag";
import type { GameState, Player, RosterEntry } from "@/lib/data/olyDataTypes";
import { hasSeasonEndContractTickApplied } from "@/lib/contracts/saisonende-alterung-marke";
import { endSaisonNummer } from "@/lib/contracts/vertragslaufzeit";
import { preisVertragFuer } from "@/lib/marktwert/marktwert-spielstand";
import { deriveRosterTargets } from "@/lib/foundation/roster-limits";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { buildTransfermarktSaleFactorBreakdown } from "@/lib/market/transfermarkt-sale-factor";
import { abloeseBracketAktivFuer } from "@/lib/resolve/abloese-bracket";
import { abloeseModellFuer } from "@/lib/resolve/abloese-modell";
import { verhandlungNeuFuer } from "@/lib/resolve/verhandlung-regel";
import { normalPreisAktivFuer } from "@/lib/resolve/normal-preis";
import { verkaufsWegeAktivFuer } from "@/lib/resolve/verkaufs-wege";
import { kiMarktListeAktivFuer } from "@/lib/resolve/ki-markt-liste";

/** Stützpunkte des Vertrags-Faktors (N12): Restlaufzeit in Saisons gegen Faktor, gerade Linien dazwischen, ab 1 Saison 1,00. */
export const ABLOESE_VERTRAG_STUETZEN: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0.5, 0.8],
  [1, 1],
];
/** Stärke des Bracket-Faktors in der Ablöse: 1 = unverändert, 0,5 = halbe Abweichung von 1 (N12). */
export const ABLOESE_BRACKET_STAERKE = 0.5;
/** Abgabedruck-Abschlag: Faktor `0,90 − 0,40 × A` für Überzählige (A von 0 bis 1). */
export const ABLOESE_ABGABE_GRUND = 0.9;
export const ABLOESE_ABGABE_SPANNE = 0.4;
/** Mit Abgabedruck fällt die Untergrenze auf 0,25 × Marktwert. */
export const ABLOESE_UNTERGRENZE_DRUCK = 0.25;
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
export function abloeseVertragFaktor(restSaisons: number, s: ReadonlyArray<readonly [number, number]> = ABLOESE_VERTRAG_STUETZEN): number {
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

/**
 * NORMALPREIS (Stempel `normalPreis`): Vertragslage gegen Verkaufswert. Ab zwei Saisons Rest voller Marktwert, zu Beginn des letzten Vertragsjahrs 75 %, zur Saisonmitte 50 %,
 * danach gerade Linie auf 0 (dann ist er abloesefrei).
 */
export const NORMAL_VERTRAG_STUETZEN: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0.5, 0.5],
  [1, 0.75],
  [2, 1],
];

/**
 * VERKAUFSWEGE (22.12., Chris: nach der Gebuehr nicht nur 50 % vom Marktwert): mit der Regel drueckt das letzte Vertragsjahr den Wert bis einschliesslich
 * Winterfenster nicht unter 65 %. Kauf und Verkauf lesen dieselbe Zahl, deshalb entsteht daraus kein Gewinn durch Weiterverkaufen.
 */
export const VERTRAG_BODEN_WINTER = 0.65;
/** Ab diesem Rest gilt der Boden (Winterfenster = 0,5; etwas Luft fuer ungerade Spieltagszahlen). */
export const VERTRAG_BODEN_AB_REST = 0.4;

/** Vertragslage im Normalpreis, mit oder ohne Winterboden. */
export function normalVertragFaktor(restSaisons: number, boden = false): number {
  const faktor = abloeseVertragFaktor(restSaisons, NORMAL_VERTRAG_STUETZEN);
  return boden && restSaisons >= VERTRAG_BODEN_AB_REST ? Math.max(faktor, VERTRAG_BODEN_WINTER) : faktor;
}

export type AbloeseEingabe = {
  /** NORMALPREIS: die neue Vertragslage statt der alten Stuetzen. */
  normal?: boolean;
  /** VERKAUFSWEGE: Winterboden der Vertragslage (nur zusammen mit `normal`). */
  vertragsBoden?: boolean;
  marktwert: number;
  /** Heutiger Verkaufsfaktor (Bracket-Rang), 1 ohne Rang. */
  bracketFaktor: number;
  /** Stärke des Bracket-Faktors in der Ablöse (Standard `ABLOESE_BRACKET_STAERKE` 0,5; 0 = ohne Bracket, Stempel `abloeseBracket`). */
  bracketStaerke?: number;
  /** Restlaufzeit in Saisons, auch gebrochen (ein halbes Jahr = 0,5). */
  restSaisons: number;
  /** Jahresgehalt, für die Untergrenze 35 % der Restgehälter; `null` ohne Angabe. */
  jahresgehalt?: number | null;
  /** Neutral 1,00; im Kaufangebot mit Stempel `verhandlungInteressen` aus Mitbietern und Rivalen. */
  nachfrage?: number;
  /** Wechselwunsch des Spielers: `true` = fester Faktor 0,75, Zahl = abgestufter Faktor (nur mit Stempel `verhandlungInteressen`). */
  wechselwunsch?: boolean | number;
  /** Abgabedruck A von 0 bis 1 (nur Überzählige, siehe `abgabedruckUeberzaehlig`); 0 oder fehlend = kein Druck. */
  abgabedruck?: number;
};

/**
 * Abgabedruck nur für Überzählige (Konzept 8c, 1a, N12): ab dem Wunschkader steigend, über dem Maximum voll. Die besten 6 und alle Spieler
 * innerhalb des Wunschkaders haben keinen Druck. `rang` zählt ab 0 (0 = bester des Kaders).
 */
export function abgabedruckUeberzaehlig(rang: number, kaderGroesse: number, opt: number, max: number): number {
  if (rang < 6 || rang < opt || !(kaderGroesse > opt)) return 0;
  if (rang >= max) return 1;
  return Math.min(1, 0.4 + 0.3 * (rang - opt + 1));
}

export type AbloeseBegrenzung = "deckel" | "untergrenze" | "restgehalt" | null;

export type AbloeseErgebnis = {
  /** Der Richtpreis in C (auf 2 Stellen), 0 bei ablösefrei. */
  richtpreis: number;
  marktwert: number;
  faktoren: { nachfrage: number; vertrag: number; bracket: number; wechselwunsch: number; abgabedruck: number };
  /** Der Faktor des Heute-Verkaufswerts (volle Spreizung), zur Anzeige im Hover. */
  bracketVoll: number;
  restSaisons: number;
  untergrenze: number;
  deckel: number;
  /** Was den Rohpreis verändert hat; `null` = der Rohpreis gilt. */
  begrenztDurch: AbloeseBegrenzung;
  abloesefrei: boolean;
  /** Reine Faktorenrechnung vor Untergrenze und Deckel. */
  rohpreis: number;
  /** NORMALPREIS: nach der neuen Regel gerechnet. */
  normal?: boolean;
};

/** Der Richtpreis aus fertigen Zahlen. Rein, ohne Spielstand. */
export function abloeseKern(eingabe: AbloeseEingabe): AbloeseErgebnis {
  const marktwert = Math.max(0, eingabe.marktwert);
  const nachfrage = Math.min(ABLOESE_NACHFRAGE_MAX, Math.max(ABLOESE_NACHFRAGE_MIN, eingabe.nachfrage ?? ABLOESE_NACHFRAGE_NEUTRAL));
  const vertrag = eingabe.normal ? normalVertragFaktor(eingabe.restSaisons, eingabe.vertragsBoden) : abloeseVertragFaktor(eingabe.restSaisons);
  const bracketVoll = eingabe.bracketFaktor > 0 ? eingabe.bracketFaktor : 1;
  const bracket = 1 + (eingabe.bracketStaerke ?? ABLOESE_BRACKET_STAERKE) * (bracketVoll - 1);
  // Zahl = abgestufter Faktor (VERHANDLUNG-INTERESSEN: unzufrieden 0,85, will weg 0,75, Ehrgeiz 0,93); `true` = der feste Faktor 0,75.
  const wechselwunsch = typeof eingabe.wechselwunsch === "number" ? Math.min(1, Math.max(0.5, eingabe.wechselwunsch)) : eingabe.wechselwunsch ? ABLOESE_WECHSELWUNSCH_FAKTOR : 1;
  const druck = Math.min(1, Math.max(0, eingabe.abgabedruck ?? 0));
  const abgabedruck = druck > 0 ? ABLOESE_ABGABE_GRUND - ABLOESE_ABGABE_SPANNE * druck : 1;
  const rest = Math.max(0, eingabe.restSaisons);
  const rohpreis = marktwert * nachfrage * vertrag * bracket * abgabedruck * wechselwunsch;
  const lang = rest >= ABLOESE_LANG_AB_SAISONS;
  const mwUntergrenze = marktwert * (druck > 0 ? ABLOESE_UNTERGRENZE_DRUCK : lang ? ABLOESE_UNTERGRENZE_LANG : ABLOESE_UNTERGRENZE_KURZ);
  const gehaltUntergrenze = eingabe.jahresgehalt != null && eingabe.jahresgehalt > 0 ? ABLOESE_RESTGEHALT_ANTEIL * eingabe.jahresgehalt * rest : 0;
  const deckel = marktwert * ABLOESE_DECKEL_OBEN;
  const faktoren = { nachfrage: runde(nachfrage, 2), vertrag: runde(vertrag, 3), bracket: runde(bracket, 3), wechselwunsch, abgabedruck: runde(abgabedruck, 3) };
  const bracketVollRund = runde(bracketVoll, 3);
  if (!(rest > 0)) {
    // Vertrag zu Ende: ablösefrei, nichts kommt zurück (Konzept 7).
    return { richtpreis: 0, marktwert, faktoren, bracketVoll: bracketVollRund, restSaisons: 0, untergrenze: 0, deckel, begrenztDurch: null, abloesefrei: true, rohpreis: 0 };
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
    bracketVoll: bracketVollRund,
    restSaisons: runde(rest, 2),
    untergrenze: runde(untergrenze, 2),
    deckel: runde(deckel, 2),
    begrenztDurch,
    abloesefrei: false,
    rohpreis: runde(rohpreis, 2),
    ...(eingabe.normal ? { normal: true } : {}),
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
  options?: { saveId?: string | null; nachfrage?: number; wechselwunsch?: boolean | number; ohneStempel?: boolean; abgabedruck?: number; marktwert?: number | null },
): AbloeseErgebnis | null {
  return abloeseFuerMitStufe(gameState, player, rosterEntry, options)?.ergebnis ?? null;
}

/**
 * Wie `abloeseFuer`, dazu die Marktwert-Stufe des Spielers (1 bis 9, `null` ohne Rangfeld). KB1a (Käufer-Bewertung) braucht die Stufe für den
 * Gebotsdeckel (Konzept 8c); die Anzeige liest weiter nur `abloeseFuer`.
 */
export function abloeseFuerMitStufe( // @stellschraube transfer.preise
  gameState: GameState,
  player: Player,
  rosterEntry: RosterEntry,
  options?: { saveId?: string | null; nachfrage?: number; wechselwunsch?: boolean | number; ohneStempel?: boolean; abgabedruck?: number; marktwert?: number | null },
): { ergebnis: AbloeseErgebnis; stufe: number | null } | null {
  if (!options?.ohneStempel && !abloeseAnzeigeAktiv(gameState)) return null;
  const economy = preisVertragFuer(gameState, player, rosterEntry);
  // `marktwert`: der gezeigte Wert. Der Browser bekommt das Marktwert-Buch nicht und wuerde sonst neu (und anders) rechnen.
  const marktwert = options?.marktwert ?? economy.marketValue;
  if (marktwert == null || marktwert <= 0) return null;
  const rest = restSaisonenMitBruchteil(gameState, rosterEntry);
  if (rest == null) return null;
  const breakdown = buildTransfermarktSaleFactorBreakdown(gameState, player, rosterEntry, { saveId: options?.saveId ?? null });
  const normal = normalPreisAktivFuer(gameState);
  const ergebnis = abloeseKern({
    normal,
    vertragsBoden: normal && verkaufsWegeAktivFuer(gameState),
    marktwert,
    bracketFaktor: breakdown.saleFactor ?? 1,
    bracketStaerke: normal || abloeseBracketAktivFuer(gameState) ? 0 : undefined,
    restSaisons: rest,
    jahresgehalt: economy.annualSalary ?? economy.salary,
    nachfrage: options?.nachfrage,
    wechselwunsch: options?.wechselwunsch,
    abgabedruck: options?.abgabedruck ?? (angebotenOhneDruck(gameState, rosterEntry) || kiListeOhneDruck(gameState, rosterEntry) ? 0 : abgabedruckImKader(gameState, player, rosterEntry)),
  });
  // ZU_HABEN (27.12.): ein frisch geholtes Schnäppchen bringt beim Weiterverkauf höchstens den Kaufpreis als Grundlage (`schnaeppchen-weiterverkauf.ts`).
  const hoechstens = schnaeppchenGrundlage(gameState, rosterEntry);
  return {
    ergebnis: hoechstens != null && ergebnis.richtpreis > hoechstens ? { ...ergebnis, richtpreis: hoechstens } : ergebnis,
    stufe: breakdown.bracket ?? null,
  };
}

const kiListenCache = new WeakMap<object, Map<string, boolean>>();

/** Ab dieser Dringlichkeit ist „Geld“ echte Geldnot (`ki-markt-liste.ts`: Geldnot 0,8, knappe Kasse hoechstens 0,65). */
export const KI_LISTE_GELDNOT_AB = 0.75;

/**
 * KI_MARKT_LISTE (22.12., Koordinator: „Liste bei etwa 90 bis 100 %, sonst entstehen Schnaeppchen“; Chris: „ein bisschen unter Marktwert“):
 * wen ein KI-Klub selbst anbietet, der bekommt keinen Abschlag fuer Ueberzahl. Nur in echter Geldnot bleibt er. Liste, Angebote, Vermittler und
 * Anzeige lesen dieselbe Zahl.
 */
function kiListeOhneDruck(gameState: GameState, rosterEntry: RosterEntry): boolean {
  const liste = gameState.seasonState.transferliste;
  if (!liste?.length || !kiMarktListeAktivFuer(gameState)) return false;
  let ohne = kiListenCache.get(liste);
  if (!ohne) {
    ohne = new Map(liste.filter((e) => e.quelle === "ki").map((e) => [e.activePlayerId, !(e.grund === "geld" && (e.drang ?? 0) >= KI_LISTE_GELDNOT_AB)] as const));
    kiListenCache.set(liste, ohne);
  }
  return ohne.get(rosterEntry.id) === true && !inGeldnot(gameState, rosterEntry.teamId);
}

/** VERKAUFSWEGE: hat der Klub echte Geldnot (Kassenlage wie bei den Raten)? Dann bleibt der Abschlag fuer Überzählige. */
export function inGeldnot(gameState: GameState, teamId: string): boolean {
  // Die KI-Gebote fragen je Ziel und Käufer: im Abschluss je Stand und Verkäufer einmal.
  return gemerktJe("geldnot", gameState, teamId, () => rechneGeldnot(gameState, teamId));
}

function rechneGeldnot(gameState: GameState, teamId: string): boolean {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  return team != null && verkaeuferKassenlage(team.cash, kaderJahresgehaltAmSpieltag(gameState, teamId, null)) === "geldnot";
}

/**
 * VERKAUFSWEGE (Chris 22.12.: „nie nur 50 %“): wer selbst anbietet, bekommt keinen Abschlag, nur weil der Spieler im Kader überzählig ist.
 * Gilt fuer die Spieler eines Menschen (Verkaufsfenster, Liste, Vermittler; gezeigt = gebucht) und fuer jeden laufenden Vermittler-Auftrag, nicht bei Geldnot.
 */
export function angebotenOhneDruck(gameState: GameState, rosterEntry: Pick<RosterEntry, "id" | "teamId">): boolean {
  if (!verkaufsWegeAktivFuer(gameState)) return false;
  const team = gameState.teams.find((t) => t.teamId === rosterEntry.teamId);
  if (!team) return false;
  const mensch = (getTeamControlSettings(gameState, team.teamId)?.controlMode ?? (team.humanControlled ? "manual" : "ai")) !== "ai";
  const auftrag = (gameState.seasonState.verkaufVormerkungen ?? []).some((v) => v.vermittler && v.activePlayerId === rosterEntry.id);
  return (mensch || auftrag) && !inGeldnot(gameState, team.teamId);
}

/**
 * Abgabedruck eines Kaderspielers aus dem Spielstand: Rang nach Stärke (`rating`, dann Marktwert) im Kader seines Teams gegen Wunschkader
 * (`playerOpt`) und Maximum aus `deriveRosterTargets`. 0 für die besten 6 und alle innerhalb des Wunschkaders; gerechnet aus dem Kader, nie gewürfelt.
 */
export function abgabedruckImKader(gameState: GameState, player: Player, rosterEntry: RosterEntry): number {
  const { entwicklung, zeilen, playerOpt, playerMax } = gemerktJe("abgabe-rangliste", gameState, rosterEntry.teamId, () => abgabeRangliste(gameState, rosterEntry.teamId));
  if (entwicklung.has(player.id)) return 0;
  if (zeilen.length === 0) return 0;
  const rang = zeilen.findIndex((z) => z.id === player.id);
  if (rang < 0) return 0;
  return abgabedruckUeberzaehlig(rang, zeilen.length, playerOpt, playerMax);
}

/** Die Rangliste eines Kaders für den Abgabedruck: hängt nur an Stand und Team, nicht am gefragten Spieler. */
function abgabeRangliste(gameState: GameState, teamId: string) {
  // ENTWICKLUNGSPLAETZE (20.12.): Entwicklungsspieler stehen ausserhalb des Wunschkaders, kein Abgabedruck, und sie zaehlen nicht mit.
  const entwicklung = nachwuchsSchutzIds(gameState, teamId); // dazu, mit Regel `kiNachwuchs`, die Talente eines KI-Klubs
  const kader = gameState.rosters.filter((eintrag) => eintrag.teamId === teamId && !entwicklung.has(eintrag.playerId));
  const spielerNachId = new Map(gameState.players.map((p) => [p.id, p] as const));
  const zeilen = kader.map((eintrag) => {
    const p = spielerNachId.get(eintrag.playerId);
    return { id: eintrag.playerId, staerke: p?.rating ?? 0, mw: p?.marketValue ?? 0 };
  });
  zeilen.sort((a, b) => b.staerke - a.staerke || b.mw - a.mw || a.id.localeCompare(b.id));
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const identitaet = gameState.teamIdentities?.find((i) => i.teamId === teamId);
  const { playerOpt, playerMax } = deriveRosterTargets(team, identitaet);
  return { entwicklung, zeilen, playerOpt, playerMax };
}

const GRUND_TEXT: Record<Exclude<AbloeseBegrenzung, null>, string> = {
  deckel: "Auf das Doppelte des Marktwerts gedeckelt.",
  untergrenze: "Auf die Untergrenze angehoben.",
  restgehalt: "Auf 35 % der Restgehälter angehoben (langer, teurer Vertrag).",
};

/**
 * NORMALPREIS: Faktor der Vertragslage fuer diesen Kaderspieler (1 ohne Regel). Eine Stelle fuer Wege, die nicht ueber `abloeseFuer` rechnen (Ausland).
 */
export function vertragsLageFaktor(gameState: GameState, rosterEntry: Pick<RosterEntry, "contractLength" | "contractEndSeasonNumber">): number {
  if (!normalPreisAktivFuer(gameState)) return 1;
  const rest = restSaisonenMitBruchteil(gameState, rosterEntry);
  return rest == null ? 1 : normalVertragFaktor(rest, verkaufsWegeAktivFuer(gameState));
}

export type PreisGrund = { art: "vertrag" | "druck" | "wechselwunsch" | "nachfrage" | "wichtigkeit"; text: string; prozent: number };

/** Warum der Verkaufswert vom Marktwert abweicht, kurz und mit Prozent (nur Abweichungen). Reihenfolge wie gerechnet. */
export function preisGruende(e: Pick<AbloeseErgebnis, "faktoren" | "restSaisons">): PreisGrund[] {
  const f = e.faktoren;
  const zeilen: Array<[PreisGrund["art"], string, number]> = [
    ["vertrag", e.restSaisons <= 1 ? "Vertrag läuft bald aus" : "Vertrag nur noch kurz", f.vertrag],
    ["druck", "Verein will ihn abgeben", f.abgabedruck],
    ["wechselwunsch", "Spieler will weg", f.wechselwunsch],
    ["nachfrage", "Mehrere Klubs wollen ihn", f.nachfrage],
  ];
  return zeilen.map(([art, text, faktor]) => ({ art, text, prozent: Math.round((faktor - 1) * 100) })).filter((z) => z.prozent !== 0);
}

/** Hover-Text mit allen Faktoren (Konzept 8: „die Ablöse zeigt ihre Faktoren per Hover“). Deutsches Zahlenformat, Einheit C. */
export function abloeseHoverText(e: AbloeseErgebnis, endSaison?: number | null): string {
  const z = (n: number, s = 2) => n.toLocaleString("de-DE", { minimumFractionDigits: s, maximumFractionDigits: s });
  if (e.abloesefrei) return `Der Vertrag läuft aus: ablösefrei, es kommt nichts zurück. Marktwert ${z(e.marktwert, 1)} C.`;
  if (e.normal) {
    const gruende = preisGruende(e).map((g) => `${g.text} ${g.prozent > 0 ? "+" : "−"}${Math.abs(g.prozent)} %`);
    return [
      `Verkaufswert heute ${z(e.richtpreis, 1)} C. Marktwert ${z(e.marktwert, 1)} C${gruende.length ? `: ${gruende.join(", ")}` : ", ohne Abzug"}.`,
      "Für Spieler, an denen ein Klub hängt, verlangt er mehr.",
    ].join(" ");
  }
  const rest = e.restSaisons >= 1 ? `${z(e.restSaisons, 1)} Saisons` : `${z(e.restSaisons, 1)} Saison`;
  return [
    `Verkaufswert heute ${z(e.richtpreis, 1)} C = Marktwert ${z(e.marktwert, 1)} C × ${e.faktoren.bracket === 1 && e.bracketVoll !== 1 ? "(kein Bracket im Preis)" : `Bracket ${z(e.faktoren.bracket)} (halbe Spreizung des Faktors ${z(e.bracketVoll)})`} × Vertrag ${z(e.faktoren.vertrag)} (${endSaison != null ? `bis einschl. S${endSaison}, gerechnet mit ${rest} Rest` : `${rest} Rest`}) × Abgabedruck ${z(e.faktoren.abgabedruck)} × Nachfrage ${z(e.faktoren.nachfrage)} × Wechselwunsch ${z(e.faktoren.wechselwunsch)}.`,
    "Der Vertrag wirkt erst unter einer Saison Rest; Abgabedruck gibt es nur für Überzählige im Kader.",
    "In dieser Ansicht stehen Nachfrage und Wechselwunsch auf neutral; im Kaufangebot (Stempel verhandlungInteressen) zählen Mitbieter, Rivalen und der Wechselwunsch des Spielers.",
    e.begrenztDurch ? GRUND_TEXT[e.begrenztDurch] : "",
    "Nur eine Orientierung: gekauft und verkauft wird weiter zum bisherigen Preis.",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Die schlanke, serialisierbare Fassung für Oberfläche und API. */
export type AbloeseAnzeige = Pick<AbloeseErgebnis, "richtpreis" | "marktwert" | "faktoren" | "restSaisons" | "begrenztDurch" | "abloesefrei"> & {
  hover: string;
  /** Marktwert-Nebel: grobe Spanne statt der genauen Zahl (fremder, nicht ausgescouteter Spieler). */
  spanne?: { von: number; bis: number };
};

export function abloeseAnzeige(e: AbloeseErgebnis | null, endSaison?: number | null): AbloeseAnzeige | null {
  if (!e) return null;
  return {
    richtpreis: e.richtpreis,
    marktwert: e.marktwert,
    faktoren: e.faktoren,
    restSaisons: e.restSaisons,
    begrenztDurch: e.begrenztDurch,
    abloesefrei: e.abloesefrei,
    hover: abloeseHoverText(e, endSaison),
  };
}

/**
 * MARKTWERT-NEBEL (22.12.): sieht der Betrachter den Marktwert nur als Spanne, darf der Richtpreis ihn nicht verraten. Dann Marktwert-Spanne mal
 * Verhaeltnis Richtpreis zu Marktwert (wie im Angebots-Dialog und in der Marktliste); Hover ohne Rechnung.
 */
export function abloeseImNebel(anzeige: AbloeseAnzeige | null, mw: { von: number; bis: number; exakt: boolean } | null | undefined): AbloeseAnzeige | null {
  if (!anzeige || !mw || mw.exakt || anzeige.abloesefrei || !(anzeige.marktwert > 0)) return anzeige;
  const faktor = anzeige.richtpreis / anzeige.marktwert;
  const spanne = { von: runde(mw.von * faktor, 1), bis: runde(mw.bis * faktor, 1) };
  const mitte = runde((spanne.von + spanne.bis) / 2, 1);
  return {
    ...anzeige,
    richtpreis: mitte,
    marktwert: runde((mw.von + mw.bis) / 2, 1),
    spanne,
    hover: "Grob geschätzt, solange dein Team den Spieler nicht kennt. Den genauen Preis nennt der Verein erst auf ein Angebot.",
  };
}
