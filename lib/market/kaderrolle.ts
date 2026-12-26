/**
 * KADERROLLEN (S5, 21.12., Stempel `verhandlungSpieler`, Doku `docs/regeln/verhandlung-spieler.md`).
 *
 * Chris 21.12.: dieselben Tags wie im Football Manager (Star, Schluesselspieler, Stammspieler, Rotation, Ersatz, Reserve). Ein Stammspieler oder Star erwartet, dass er
 * (ausser verletzt) spielt; ein Ersatz ist zufrieden, wenn er die Saison ueber ein paar Mal drankommt. Das ist nur ein Indikator fuer die ECHTEN Einsaetze: die Rolle
 * hat eine erwartete Einsatzquote (Anteil der Spieltage), das Versprechen wird gespeichert, die Abweichung wirkt ueber die Einsaetze-Forderung auf die Moral
 * und damit auf Bleiben oder Wechseln.
 *
 * Alle Zahlen sind VORSCHLAEGE (ungemessen). Rein, ohne Spielstand-Schreiben.
 */
import type { KaderRolle, Player, RosterPromisedRole } from "@/lib/data/olyDataTypes";

export type KaderRolleInfo = {
  key: KaderRolle;
  name: string;
  /**
   * Erwarteter Anteil der Spieltage, an denen er spielt (Chris: „Star: gefuehlt jedes Mal“, „Ersatz: 3 bis 4 Einsaetze die Saison“). Je Spieltag zaehlt ein Spieler
   * nur einmal: ein Durchschnittsspieler kommt auf etwa 7 von 20, der beste auf 15.
   */
  quote: number;
  /** Ein Satz, wie sich die Rolle anfuehlt (Anzeige). */
  satz: string;
  /** Moral-Ausschlag, wenn das Versprechen gebrochen wird (negativ) bzw. uebertroffen/erfuellt wird (positiv). */
  moralStrafe: number;
  moralLohn: number;
};

export const KADERROLLEN: readonly KaderRolleInfo[] = [
  { key: "star", name: "Star", quote: 0.75, satz: "Die Hauptrolle im Team: fast immer dabei, wenn fit und passend.", moralStrafe: -16, moralLohn: 8 },
  { key: "schluessel", name: "Schlüsselspieler", quote: 0.65, satz: "Eine der wichtigsten Rollen, selten wird darauf verzichtet.", moralStrafe: -14, moralLohn: 8 },
  { key: "stamm", name: "Stammspieler", quote: 0.5, satz: "Gesetzt, wenn fit und passend.", moralStrafe: -12, moralLohn: 8 },
  { key: "rotation", name: "Rotation", quote: 0.35, satz: "Spielt etwa an jedem dritten Spieltag.", moralStrafe: -8, moralLohn: 6 },
  { key: "ersatz", name: "Ersatzspieler", quote: 0.2, satz: "Kommt ein paar Mal die Saison dran.", moralStrafe: -5, moralLohn: 6 },
  { key: "reserve", name: "Reservespieler", quote: 0.08, satz: "Wartet auf die eigene Chance.", moralStrafe: -3, moralLohn: 6 },
] as const;

/**
 * Stellschrauben des Rollen-Preises (Vorschlaege, ungemessen; Chris 21.12.: "in der Realitaet wuerde ein Spieler, dem man eine schlechtere Rolle anbietet, mehr fordern",
 * Vorbild Football Manager: Ein Stammspieler, dem man Reserve anbietet, verlangt deutlich mehr oder geht).
 */
export const ROLLEN_PREIS = {
  /** Je Stufe, die ihm mehr versprochen wird als seine Staerke im neuen Kader hergibt, gibt er sich mit so viel weniger Gehalt zufrieden (klein: Versprechen sind ein Risiko). */
  rabattJeStufe: 0.03,
  /** Je Stufe darunter verlangt er so viel mehr (Bescheidene, Loyale, Flexible nur die Haelfte). */
  aufschlagJeStufe: 0.1,
  maxStufenHoeher: 2,
  maxStufenTiefer: 5,
} as const;

/** Ab dieser Wechselwille-Zahl (W, 0 bis 99) redet er ueberhaupt mit; darunter sagt er nach der Klub-Einigung nein (selten, Vorschlag). */
export const SPIELER_NEIN_W = 20;

const INDEX = new Map(KADERROLLEN.map((rolle, i) => [rolle.key, i] as const));

/** Rollenname nach dem Geschlecht: bei Spielerinnen „Stammspielerin“ statt „Stammspieler“ (Star und Rotation bleiben). */
export function rollenNameFuer(name: string, gender: string | { gender?: string | null } | null | undefined): string {
  const g = (typeof gender === "string" ? gender : gender?.gender ?? "").trim().toLowerCase();
  return g === "f" || g === "w" || g === "female" || g === "weiblich" ? name.replace(/spieler$/, "spielerin") : name;
}

export function rollenInfo(rolle: KaderRolle): KaderRolleInfo {
  return KADERROLLEN[INDEX.get(rolle) ?? 3]!;
}

export function rollenIndex(rolle: KaderRolle): number {
  return INDEX.get(rolle) ?? 3;
}

/** Rolle nach Rang im Kader (1 = staerkster): Anteil am Kader, bei 14 Spielern Rang 1 Star, 2 bis 3 Schluessel, 4 bis 6 Stamm, 7 bis 9 Rotation, 10 bis 12 Ersatz, Rest Reserve. */
export function rolleNachRang(rang: number, kaderGroesse: number): KaderRolle {
  const n = Math.max(1, kaderGroesse);
  const anteil = Math.max(1, Math.min(rang, n)) / n;
  if (anteil <= 0.08) return "star";
  if (anteil <= 0.22) return "schluessel";
  if (anteil <= 0.44) return "stamm";
  if (anteil <= 0.65) return "rotation";
  if (anteil <= 0.87) return "ersatz";
  return "reserve";
}

const EGO = new Set(["egomaniac", "diva", "ambitious"]);
const BESCHEIDEN = new Set(["humble", "flexible", "loyal"]);

function normalisiere(wert: string): string {
  return wert.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export function traitsVon(player: Pick<Player, "traitsPositive" | "traitsNegative">): string[] {
  return [...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].map(normalisiere);
}

/** Hebt sein Ego die erwartete Rolle um eine Stufe (Egomane, Diva, Ehrgeiziger)? */
export function hatEgoAnspruch(player: Pick<Player, "traitsPositive" | "traitsNegative"> | null | undefined): boolean {
  return player ? traitsVon(player).some((trait) => EGO.has(trait)) : false;
}

/** Hebt die Rolle `nachStaerke` um eine Stufe, wenn sein Ego es verlangt (nie ueber Star). */
export function rolleMitEgo(nachStaerke: KaderRolle, ego: boolean): KaderRolle {
  return KADERROLLEN[Math.max(0, rollenIndex(nachStaerke) - (ego ? 1 : 0))]!.key;
}

/** Ist der Spieler mit weniger Rolle zufrieden (bescheiden, loyal, flexibel)? Dann kostet eine tiefere Rolle keinen Aufschlag. */
export function nimmtTieferRolleGelassen(player: Pick<Player, "traitsPositive" | "traitsNegative"> | null | undefined): boolean {
  return player ? traitsVon(player).some((trait) => BESCHEIDEN.has(trait)) : false;
}

/** Stufen, um die die versprochene Rolle ueber (positiv) oder unter (negativ) der erwarteten liegt; auf die Grenzen des Preises begrenzt. */
export function rollenStufen(erwartet: KaderRolle, versprochen: KaderRolle): number {
  const stufen = rollenIndex(erwartet) - rollenIndex(versprochen);
  return Math.max(-ROLLEN_PREIS.maxStufenTiefer, Math.min(ROLLEN_PREIS.maxStufenHoeher, stufen));
}

/**
 * Faktor auf seine Gehaltsforderung. Mehr Rolle als erwartet macht ihn billiger (je Stufe 2,5 %), weniger Rolle teurer (je Stufe 4 %, bescheidene Typen nur halb).
 * Das Versprechen kostet spaeter Moral, wenn es nicht stimmt: wer einem Reservisten „Star“ verspricht, spart jetzt und zahlt ueber die Zufriedenheit.
 */
export function rollenFaktor(erwartet: KaderRolle, versprochen: KaderRolle, bescheiden = false): number {
  const stufen = rollenStufen(erwartet, versprochen);
  if (stufen === 0) return 1;
  if (stufen > 0) return Math.round((1 - ROLLEN_PREIS.rabattJeStufe * stufen) * 10000) / 10000;
  const aufschlag = ROLLEN_PREIS.aufschlagJeStufe * (bescheiden ? 0.5 : 1);
  return Math.round((1 + aufschlag * -stufen) * 10000) / 10000;
}

/** Quelle der Einsaetze-Forderung, die aus einem Rollen-Versprechen kommt (Moral und Forderungsliste erkennen sie daran). */
export const ROLLEN_VERSPRECHEN_QUELLE = "player_demands_v1_role_promise";

/**
 * Einsaetze, die zur Rolle gehoeren, bei so vielen Spieltagen der Saison (mindestens 1). Je Spieltag zaehlt ein Spieler nur einmal
 * (`legacy-lineup-validator.ts`), also sind hoechstens so viele Einsaetze wie Spieltage moeglich: bei 20 Spieltagen Star 15,
 * Stammspieler 10. (26.12., Chris: vorher stand Stamm 20 und Star 30 da, die Rechnung nahm zwei Einsaetze je Spieltag an.)
 */
export function sollEinsaetze(quote: number, spieltageGesamt: number): number {
  const tage = Math.max(1, spieltageGesamt);
  return Math.max(1, Math.min(tage, Math.round(quote * tage)));
}

/** Die alte vierstufige Rolle (Moral- und Vertragsbausteine kennen nur sie); damit bleibt alles Bestehende stimmig. */
export function altePromisedRole(rolle: KaderRolle): RosterPromisedRole {
  if (rolle === "star" || rolle === "schluessel" || rolle === "stamm") return "starter";
  if (rolle === "rotation") return "rotation";
  if (rolle === "ersatz") return "bench";
  return "prospect";
}

export function istKaderRolle(wert: unknown): wert is KaderRolle {
  return typeof wert === "string" && INDEX.has(wert as KaderRolle);
}

/**
 * GEDULD DES SPIELERS im Gespraech (S5-Feinschliff, Chris 21.12.): jeder Spieler startet mit eigener Geduld, und ein Angebot unter seiner Forderung kostet umso mehr,
 * je unverschaemter es ist. Alle Zahlen sind Vorschlaege (ungemessen). Rein.
 */
export const GEDULD_SPIELER = {
  /** Obergrenze (die Punkte-Anzeige rechnet 0 bis 100). */
  max: 100,
  basis: 90,
  /** Bescheidene, Loyale, Flexible haben mehr Geduld. */
  bescheidenPlus: 10,
  /** Egomane und Diva haben viel weniger. */
  egoMinus: 25,
  /** Ehrgeizige und Geldgierige etwas weniger. */
  gierMinus: 10,
  /** Wer kaum Lust auf den Wechsel hat (Wechselwille unter 40), hoert schneller auf; wer richtig will (ab 70), gibt etwas mehr. */
  willeSchwach: 40,
  willeMinus: 10,
  willeStark: 70,
  willePlus: 5,
  min: 30,
  /** Kosten je Runde: Grundpreis plus je 100 % Unterbietung seiner Forderung. Gegenforderung (nahe dran), Lowball (weit weg), zu kurze Laufzeit (je fehlendes Jahr). */
  gegenBasis: 6,
  gegenJeUnterbietung: 70,
  lowballBasis: 30,
  lowballJeUnterbietung: 60,
  zuKurzBasis: 5,
  zuKurzJeJahr: 4,
  /** Rolle unter seinem Wunsch bietet er als Beleidigung: je Stufe so viel Geduld extra (Egomanen das Anderthalbfache), nur in Runden ohne Einigung. */
  rolleJeStufe: 4,
} as const;

const GIERIG = new Set(["ambitious", "mercenary", "greedy"]);
const EGO_STARK = new Set(["egomaniac", "diva"]);

/** Geduld, mit der er ins Gespraech geht (30 bis 100): Wesen und Wechselwille. */
export function geduldStartFuer(player: Pick<Player, "traitsPositive" | "traitsNegative"> | null | undefined, wille: number | null | undefined): number {
  let wert: number = GEDULD_SPIELER.basis;
  if (player) {
    const traits = traitsVon(player);
    if (traits.some((t) => EGO_STARK.has(t))) wert -= GEDULD_SPIELER.egoMinus;
    else if (traits.some((t) => GIERIG.has(t))) wert -= GEDULD_SPIELER.gierMinus;
    if (traits.some((t) => BESCHEIDEN.has(t))) wert += GEDULD_SPIELER.bescheidenPlus;
  }
  if (wille != null) {
    if (wille < GEDULD_SPIELER.willeSchwach) wert -= GEDULD_SPIELER.willeMinus;
    else if (wille >= GEDULD_SPIELER.willeStark) wert += GEDULD_SPIELER.willePlus;
  }
  return Math.round(Math.max(GEDULD_SPIELER.min, Math.min(GEDULD_SPIELER.max, wert)));
}

/** Wie weit das Gehaltsangebot unter seiner Forderung liegt (0 = auf oder ueber der Forderung, 0,3 = 30 % darunter). */
export function unterbietung(angebotVerhaeltnis: number | null | undefined): number {
  if (angebotVerhaeltnis == null || !Number.isFinite(angebotVerhaeltnis)) return 0;
  return Math.max(0, Math.min(1, 1 - angebotVerhaeltnis));
}

/** Geduld, die eine Runde ohne Einigung kostet: nach Art der Antwort, Unterbietung und angebotener Rolle unter seinem Wunsch. */
export function geduldKosten(
  art: "gegen" | "lowball" | "zu_kurz",
  eingabe: { unterbietung: number; rollenStufenTiefer: number; ego: boolean; fehlendeJahre?: number },
): number {
  const g = GEDULD_SPIELER;
  const u = Math.max(0, eingabe.unterbietung);
  const grund =
    art === "gegen" ? g.gegenBasis + g.gegenJeUnterbietung * u
    : art === "lowball" ? g.lowballBasis + g.lowballJeUnterbietung * u
    : g.zuKurzBasis + g.zuKurzJeJahr * Math.max(1, eingabe.fehlendeJahre ?? 1);
  const rolle = Math.max(0, eingabe.rollenStufenTiefer) * g.rolleJeStufe * (eingabe.ego ? 1.5 : 1);
  return Math.round(grund + rolle);
}
