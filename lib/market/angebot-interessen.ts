/**
 * VERHANDLUNG: DIE INTERESSEN DER GEGENSEITE (21.12., Stempel `seasonState.verhandlungInteressen`, Regel `lib/resolve/verhandlung-interessen.ts`, Doku `docs/regeln/verhandlung-interessen.md`).
 *
 * Chris 21.12.: Verhandlungen sollen sich wie im Football Manager anfuehlen. Der Verkaeufer ist kein Automat mit einem Preis, er hat eigene Interessen:
 *   1. MITBIETER: andere Klubs wollen den Spieler auch. Gezaehlt werden nur ECHTE Interessenten (die Gebote der KI-Teams aus `seasonState.kiGebote` und die offenen Angebote anderer Teams
 *      fuer denselben Spieler), nie ein Bluff. Mehr Interessenten heben die Nachfrage im Richtpreis und der Verkaeufer gibt weniger nach („Wir haben ein besseres Angebot“).
 *   2. RIVALE: wer einem Klub im Beziehungsblatt feind ist (Wert -4 oder schlechter aus Sicht des Verkaeufers), zahlt einen Aufschlag. Ein Verkauf stuetzt den Gegner.
 *   3. WECHSELWUNSCH: ein Spieler, dem es im Klub nicht mehr passt (Moral „denkt an Wechsel“ bzw. „will nicht verlaengern“), ist billiger, und der Verkaeufer gibt eher nach. Dazu der
 *      Veteran beim kleinen Klub: wer ab 31 in der unteren Haelfte der Kaderstaerke spielt, will noch um etwas spielen und geht ein wenig billiger.
 * Alle Zahlen stehen in `INTERESSEN`, sind Vorschlaege und ungemessen. Rein, ohne Wuerfel: dieselbe Lage gibt dieselbe Antwort. Sichtbar nur als Saetze, nie als Faktor.
 *
 * Wirkung auf den Preis: `verkaeuferPreis` (angebot-preis.ts) reicht `nachfrage` und `wechselwunsch` an den Richtpreis der Abloese weiter (dort gelten Untergrenze und Deckel), Wunsch, Schmerzgrenze und
 * Gegenangebot rechnen dann wie immer vom neuen Richtpreis aus. Die Faktoren stehen NIE in der Verkaufs-Ansicht der eigenen Spieler (kein Kaeufer), nur im Kaufangebot.
 */
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { pronomen, type Pronomen } from "@/lib/text/pronomen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { angebotLebt } from "@/lib/market/angebot-lesen";
import { klubTischWirkung } from "@/lib/klub/klub-beziehung";
import { klubGedaechtnisAktivFuer } from "@/lib/resolve/klub-gedaechtnis";
import type { InteresseZahlen } from "@/lib/market/interesse-aufschlag";
import { getTeamRelationship } from "@/lib/rivalries/team-rivalries";
import { assessPlayerMorale } from "@/lib/morale/player-morale-service";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { teamStaerkePerzentil } from "@/lib/contracts/gehalts-lage-spielstand";

export const INTERESSEN = {
  /** Aufschlag auf die Nachfrage je Mitbieter und das Maximum (vier Mitbieter = +24 %). */
  mitbieterJe: 0.06,
  mitbieterMax: 4,
  nachfrageMax: 1.24,
  /** Rivale: Beziehungswert des Verkaeufers zum Kaeufer (Blatt `team-rivalries`, gleiche Schwelle wie bei den Kredit-Absagen) und Aufschlag auf die Nachfrage. */
  rivaleAb: -4,
  rivaleAufschlag: 0.06,
  rivaleStarkAb: -5,
  rivaleStarkAufschlag: 0.08,
  /** Wechselwunsch als Preisfaktor: unzufrieden („denkt an Wechsel“), will weg und nicht verlaengern (die alte Konstante 0,75), Ehrgeiz des Veterans beim kleinen Klub. */
  unzufrieden: 0.85,
  willWeg: 0.75,
  ehrgeiz: 0.93,
  veteranAb: 31,
  kleinerKlubBis: 0.35,
  /** Wie viel Spielraum der Verkaeufer behaelt: je Mitbieter -20 % (nicht unter 40 %), bei einem Rivalen x0,85. */
  spielraumJeMitbieter: 0.2,
  spielraumMin: 0.4,
  spielraumRivale: 0.85,
} as const;

export type InteressenGrund = { art: "mitbieter" | "rivale" | "wechselwunsch" | "ehrgeiz" | "wichtigkeit"; text: string };

export type Interessen = {
  /** Echte andere Interessenten (0 bis `mitbieterMax`). */
  mitbieter: number;
  rivale: boolean;
  wechsel: "keiner" | "unzufrieden" | "willWeg" | "ehrgeiz";
  /** Faktor fuer den Richtpreis (1 = neutral): Mitbieter und Rivale. */
  nachfrage: number;
  /** Faktor fuer den Richtpreis (1 = neutral). */
  wechselwunsch: number;
  /** Faktor auf den Spielraum des Verkaeufers (1 = unveraendert, kleiner = er gibt weniger nach). */
  spielraumFaktor: number;
  /** Der Verkaeufer will ihn eher loswerden (Wechselwunsch): zaehlt wie Abgabedruck im Spielraum. */
  druck: boolean;
  gruende: InteressenGrund[];
};

export const KEINE_INTERESSEN: Interessen = { mitbieter: 0, rivale: false, wechsel: "keiner", nachfrage: 1, wechselwunsch: 1, spielraumFaktor: 1, druck: false, gruende: [] };

const r4 = (wert: number) => Math.round(wert * 10000) / 10000;

/** Der Satz zu den Mitbietern, ohne Zahl ueber zwei (ein Spieler ist begehrt, nicht „7 Teams“). */
export function mitbieterSatz(anzahl: number, pr: Pronomen = pronomen("m")): string | null {
  if (anzahl <= 0) return null;
  if (anzahl === 1) return `Ein anderer Klub fragt auch nach ${pr.ihm}.`;
  if (anzahl === 2) return `Zwei andere Klubs fragen nach ${pr.ihm}.`;
  return `Mehrere Klubs wollen ${pr.ihn}.`;
}

/** Die Saetze zum Wechselwunsch nach dem Geschlecht des Spielers (er/sie/es). */
export function wechselSaetze(pr: Pronomen = pronomen("m")) {
  return {
    unzufrieden: `${pr.Er} ist unzufrieden und denkt an einen Wechsel.`,
    willWeg: `${pr.Er} will weg und nicht mehr verlängern.`,
    ehrgeiz: `${pr.Er} will noch um etwas spielen, nicht im Tabellenkeller.`,
  };
}

export const RIVALE_SATZ = "Verkauft wird ungern an einen alten Rivalen, das kostet extra.";
export const GROLL_SATZ = "Da ist noch etwas offen zwischen euch, das macht es teurer.";
export const RIVALE_STARK_SATZ = "Ausgerechnet an euch? Die alte Feindschaft treibt den Preis.";
export const WECHSEL_UNZUFRIEDEN_SATZ = wechselSaetze().unzufrieden;
export const WECHSEL_WILL_WEG_SATZ = wechselSaetze().willWeg;
export const EHRGEIZ_SATZ = wechselSaetze().ehrgeiz;

/** Wie viele andere Teams ECHT nach dem Spieler fragen (ohne den Kaeufer): KI-Gebote der Saison plus offene Angebote anderer Teams. */
export function mitbieterFuer(gameState: Pick<GameState, "season" | "seasonState">, eingabe: { kaeuferTeamId: string; verkaeuferTeamId: string; playerId: string }): number {
  let ki = 0;
  const gebote = gameState.seasonState?.kiGebote;
  if (gebote && gebote.seasonId === gameState.season.id) {
    const gebot = gebote.gebote.find((eintrag) => eintrag.playerId === eingabe.playerId && eintrag.besitzerTeamId === eingabe.verkaeuferTeamId);
    // Das Gebot ist der Sieger des Wettstreits, `mitbieter` zaehlt die Unterlegenen; ist der Kaeufer selbst der Sieger, bleiben nur die anderen.
    if (gebot) ki = gebot.teamId === eingabe.kaeuferTeamId ? gebot.mitbieter : 1 + gebot.mitbieter;
  }
  const offene = new Set<string>();
  for (const angebot of gameState.seasonState?.angebote ?? []) {
    if (angebot.seasonId !== gameState.season.id || !angebotLebt(angebot)) continue;
    if (angebot.playerId !== eingabe.playerId || angebot.verkaeuferTeamId !== eingabe.verkaeuferTeamId) continue;
    if (angebot.kaeuferTeamId === eingabe.kaeuferTeamId) continue;
    offene.add(angebot.kaeuferTeamId);
  }
  return Math.min(INTERESSEN.mitbieterMax, ki + offene.size);
}

/** Beziehungswert des Verkaeufers zum Kaeufer (kleiner = feindlicher); `null` ohne Eintrag im Blatt. */
function beziehung(verkaeuferTeamId: string, kaeuferTeamId: string): number | null {
  return getTeamRelationship(verkaeuferTeamId, kaeuferTeamId)?.value ?? null;
}

/** Wechselwunsch des Spielers aus der Moral (nur wenn er im Kader des Verkaeufers steht); Fehler in der Moralrechnung zaehlen als „keiner“. */
function wechselDesSpielers(gameState: GameState, verkaeuferTeamId: string, playerId: string): "keiner" | "unzufrieden" | "willWeg" | "ehrgeiz" {
  try {
    // Im Rechen-Merker einmal je Stand: jeder bietende Klub fragt nach demselben Spieler.
    const intent = gemerktJe("wechsel-absicht", gameState, `${verkaeuferTeamId}:${playerId}`, () => assessPlayerMorale({ gameState, playerId, teamId: verkaeuferTeamId })?.contractIntent);
    if (intent === "refuses_extension") return "willWeg";
    if (intent === "considering_exit") return "unzufrieden";
  } catch {
    // Die Moral darf den Preis nie blockieren.
  }
  const alter = alterVonSpieler(gameState, playerId);
  if (alter != null && alter >= INTERESSEN.veteranAb && teamStaerkePerzentil(gameState, verkaeuferTeamId) <= INTERESSEN.kleinerKlubBis) return "ehrgeiz";
  return "keiner";
}

/** INTERESSE_STUFEN: die Saetze zur Nachfrage aus der einen Liste (der Kaeufer selbst ist in `ernste` mitgezaehlt). */
export function stufenSaetze(zahlen: InteresseZahlen, pr: Pronomen = pronomen("m")): string[] {
  const andere = Math.max(0, zahlen.ernste - 1);
  const zu = zahlen.interessiert + zahlen.beobachtet;
  const wort = (n: number) => ["", "Ein", "Zwei", "Drei", "Vier", "Fünf"][n] ?? "Mehrere";
  const saetze: string[] = [];
  if (andere > 0) saetze.push(`${wort(andere)} ${andere === 1 ? "anderer Klub will" : "andere Klubs wollen"} ${pr.ihn} ernsthaft.`);
  if (zu > 0) saetze.push(`${andere > 0 ? "Dazu" : "Es"} ${zu === 1 ? "schaut" : "schauen"} ${wort(zu).toLowerCase()} ${zu === 1 ? "Klub" : "Klubs"} zu.`);
  return saetze;
}

/** Alle Interessen der Gegenseite fuer dieses Geschaeft. Rein; ohne Stempel ruft niemand diese Funktion. */
export function interessenFuer(gameState: GameState, eingabe: { kaeuferTeamId: string; verkaeuferTeamId: string; playerId: string }, stufen: InteresseZahlen | null = null): Interessen {
  const gruende: InteressenGrund[] = [];
  const mitbieter = stufen ? Math.min(INTERESSEN.mitbieterMax, Math.max(0, stufen.ernste - 1)) : mitbieterFuer(gameState, eingabe);
  // INTERESSE_STUFEN: die Nachfrage sitzt dann im Aufschlag der Interesse-Liste (`interesse-aufschlag.ts`), hier bliebe sie doppelt.
  let nachfrage = stufen ? 1 : Math.min(INTERESSEN.nachfrageMax, 1 + INTERESSEN.mitbieterJe * mitbieter);
  const pr = pronomen(gameState.players.find((p) => p.id === eingabe.playerId));
  if (stufen) for (const text of stufenSaetze(stufen, pr)) gruende.push({ art: "mitbieter", text });
  else {
    const satz = mitbieterSatz(mitbieter, pr);
    if (satz) gruende.push({ art: "mitbieter", text: satz });
  }

  let rivale = false;
  if (klubGedaechtnisAktivFuer(gameState)) {
    // KLUB_GEDAECHTNIS (27.12.): Klub-Beziehung und Gedächtnis ersetzen den festen Rivalen-Aufschlag, sonst zählte Feindschaft doppelt.
    const { aufschlag, stimmung } = klubTischWirkung(gameState, eingabe.verkaeuferTeamId, eingabe.kaeuferTeamId);
    rivale = aufschlag > 0;
    if (rivale) {
      nachfrage *= 1 + aufschlag;
      gruende.push({ art: "rivale", text: stimmung <= INTERESSEN.rivaleStarkAb ? RIVALE_STARK_SATZ : stimmung <= INTERESSEN.rivaleAb ? RIVALE_SATZ : GROLL_SATZ });
    }
  } else {
    const wert = beziehung(eingabe.verkaeuferTeamId, eingabe.kaeuferTeamId);
    rivale = wert != null && wert <= INTERESSEN.rivaleAb;
    if (rivale) {
      const stark = wert! <= INTERESSEN.rivaleStarkAb;
      nachfrage *= 1 + (stark ? INTERESSEN.rivaleStarkAufschlag : INTERESSEN.rivaleAufschlag);
      gruende.push({ art: "rivale", text: stark ? RIVALE_STARK_SATZ : RIVALE_SATZ });
    }
  }

  const wechsel = wechselDesSpielers(gameState, eingabe.verkaeuferTeamId, eingabe.playerId);
  const wechselwunsch = wechsel === "willWeg" ? INTERESSEN.willWeg : wechsel === "unzufrieden" ? INTERESSEN.unzufrieden : wechsel === "ehrgeiz" ? INTERESSEN.ehrgeiz : 1;
  if (wechsel === "willWeg") gruende.push({ art: "wechselwunsch", text: wechselSaetze(pr).willWeg });
  else if (wechsel === "unzufrieden") gruende.push({ art: "wechselwunsch", text: wechselSaetze(pr).unzufrieden });
  else if (wechsel === "ehrgeiz") gruende.push({ art: "ehrgeiz", text: wechselSaetze(pr).ehrgeiz });

  const spielraumFaktor = Math.max(INTERESSEN.spielraumMin, 1 - INTERESSEN.spielraumJeMitbieter * mitbieter) * (rivale ? INTERESSEN.spielraumRivale : 1);
  return {
    mitbieter,
    rivale,
    wechsel,
    nachfrage: r4(nachfrage),
    wechselwunsch,
    spielraumFaktor: r4(spielraumFaktor),
    druck: wechsel === "willWeg" || wechsel === "unzufrieden",
    gruende,
  };
}

/** Alle Saetze dieses Moduls, die im Kasten stehen (fuer den Ton-Waechter; die Saetze des Verkaeufers stehen in `angebot-verhandlung-text.ts`). */
export function alleInteressenSaetze(): string[] {
  return [
    mitbieterSatz(1)!,
    mitbieterSatz(2)!,
    mitbieterSatz(3)!,
    RIVALE_SATZ,
    RIVALE_STARK_SATZ,
    GROLL_SATZ,
    WECHSEL_UNZUFRIEDEN_SATZ,
    WECHSEL_WILL_WEG_SATZ,
    EHRGEIZ_SATZ,
    ...stufenSaetze({ ernste: 2, interessiert: 1, beobachtet: 0 }),
    ...stufenSaetze({ ernste: 4, interessiert: 1, beobachtet: 2 }),
  ];
}
