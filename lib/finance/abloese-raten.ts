/**
 * ABLOESE IN RATEN (Stempel `abloeseRaten`, Doku `docs/regeln/abloese-raten.md`).
 *
 * FOOTBALL-MANAGER-LOGIK (Chris 21.12.): Raten sind EIN BAUSTEIN im Kaufangebot, keine feste Anzahlung. Frei sind der Sofortbetrag (auch 0) und 1 bis 5 jaehrliche Raten.
 * Beispiel 60 Ablöse: „60 sofort“ oder „30 sofort + 30 in 3 Raten“ oder „60 in 4 Raten“. Die erste Rate faellt in die laufende Saison (zur Saisonmitte), beim Kauf
 * nach der Mitte in die naechste Saison; die uebrigen folgen je eine Saison spaeter. Ins Budget dieser Saison zaehlen nur der Sofortbetrag und die Rate dieser Saison.
 *
 * Der VERKAEUFER bewertet Raten dynamisch (`ratenBarwert`, `verkaeuferRatenUrteil`): Sofortgeld ist mehr wert als Raten (Abzinsung nach seiner Kassenlage), je laenger die
 * Raten laufen, desto hoeher die Gesamtforderung; ein Klub in Geldnot besteht auf Sofortzahlung. Es gibt KEINEN festen Aufpreis (der Abzinsungssatz ersetzt ihn).
 *
 * Aufbau:
 *  - Plan je Kauf in `seasonState.abloeseRatenPlaene` (Sofortbetrag `sofort` + Raten, jede mit ihrer Saisonnummer). Der Sofortbetrag wird beim Kauf bar gezahlt und steht als
 *    `abloeseSofort` im Transferverlauf (`fee` bleibt der volle Preis).
 *  - Faellig sind die Raten zur SAISONMITTE: sie werden beim Abschluss des Mittelspieltags gebucht (`bucheFaelligeAbloeseRaten`, idempotent je Rate), Kasse des Kaeufers runter,
 *    Kasse des Verkaeufers rauf (Kontoauszug und Kontobuch zeigen sie als eigene Zeile `abloese_rate`).
 *  - Budget: die Vorstandsrechnung zaehlt je Saison nur Sofortbetrag + die Raten, die in dieser Saison faellig sind (`ratenAnteilDerSaison`, `ratenBelegung`).
 *  - KEIN harter Deckel: die Schutzwirkung kommt aus der Belegung der Folgesaisons und aus dem Abschlag des Verkaeufers.
 *
 * Reine Funktionen; nichts hier fragt `process.env` (die Regel liefert `abloeseRatenAktivFuer`).
 */
import { mitAuslandKasse } from "@/lib/market/ausland-direktkauf";
import type { AbloeseRate, AbloeseRatenPlan, GameState } from "@/lib/data/olyDataTypes";
import { istMittelFensterOffen, mittelSpieltagNummer } from "@/lib/market/transfer-mitte-fenster";
import { istWechselFensterOffen } from "@/lib/market/transfer-wechsel-fenster";

/** Hoechstens so viele jaehrliche Raten je Ablöse (Chris 21.12.: „bis zu 5 Jahre“). */
export const ABLOESE_RATEN_MAX = 5;

/**
 * ABZINSUNG DES VERKAEUFERS (Vorschlag, Chris kann ihn aendern): je Jahr Wartezeit verliert eine Rate diesen Anteil ihres Werts, nach Kassenlage des Verkaeufers
 * (Kasse im Verhaeltnis zum Jahresgehalt seines Kaders). Chris 21.12.: Raten sind etwas guenstiger als ein Kredit (Kredit-Benchmark rund 20 %), also 8 bis 18 %, je nachdem, wie dringend der Verkaeufer Geld braucht.
 * Geldnot: der Klub nimmt keine Raten, er verlangt den vollen Preis sofort.
 */
export const ABLOESE_ABZINSUNG = {
  /** Kasse mindestens so viele Jahresgehaelter: guter Satz. */
  komfortabelAb: 0.75,
  /** Kasse mindestens so viele Jahresgehaelter: mittlerer Satz; darunter knapp. */
  normalAb: 0.25,
  /** Kasse unter so vielen Jahresgehaeltern: Geldnot (nur Sofortzahlung). */
  geldnotUnter: 0.1,
  satzKomfortabel: 0.08,
  satzNormal: 0.12,
  satzKnapp: 0.18,
} as const;

export type VerkaeuferKassenlage = "komfortabel" | "normal" | "knapp" | "geldnot";

const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** Saisonnummer aus „season-N“; ohne Zahl 1. */
export function abloeseSaisonNr(seasonId: string | null | undefined): number {
  const m = /season-(\d+)/.exec(String(seasonId ?? ""));
  const n = m ? Number.parseInt(m[1]!, 10) : NaN;
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/** Spieltagsnummer aus der Spieltag-Id („season-1-matchday-10“); 0 ohne Zahl. */
function spieltagNr(matchdayId: string | null | undefined): number {
  const m = /matchday-(\d+)\s*$/.exec(String(matchdayId ?? ""));
  return m ? Number.parseInt(m[1]!, 10) : 0;
}

export type AbloeseRatenEingabe = {
  /** Gesamtpreis der Ablöse (Sofortbetrag plus alle Raten). */
  betrag: number;
  /** Anzahl der Raten, 0 = alles sofort. */
  raten: number;
  /** Sofortbetrag in C (auch 0); fehlt er, zahlt ohne Raten der ganze Preis sofort, mit Raten 0. */
  sofort?: number | null;
  /** Saisonnummer der ersten Rate (die laufende, wenn deren Mitte noch aussteht, sonst die naechste). */
  ersteRateSaison: number;
};

export type AbloeseZerlegung = { sofort: number; raten: AbloeseRate[]; gesamt: number };

/** Begrenzt Raten (0 bis 5) und Sofortbetrag (0 bis Preis); ohne Raten, oder wenn der Sofortbetrag den Preis deckt, zahlt der Sofortbetrag alles. */
export function abloeseRatenBegrenzen(
  raten: number | null | undefined,
  sofort: number | null | undefined,
  betrag: number,
): { raten: number; sofort: number } {
  const preis = Math.max(0, r2(betrag));
  const n = Math.max(0, Math.min(ABLOESE_RATEN_MAX, Math.floor(Number.isFinite(raten ?? NaN) ? (raten as number) : 0)));
  if (n === 0) return { raten: 0, sofort: preis };
  const s = r2(Math.max(0, Math.min(preis, Number.isFinite(sofort ?? NaN) ? (sofort as number) : 0)));
  if (preis - s < 0.01) return { raten: 0, sofort: preis };
  return { raten: n, sofort: s };
}

/**
 * Zerlegt eine Ablöse in Sofortbetrag und Raten. Die Raten sind gleich hoch, die letzte nimmt den Rundungsrest.
 * Beispiel 70, Sofortbetrag 30, drei Raten: sofort 30, Raten 13,33 / 13,33 / 13,34 in den Saisons `ersteRateSaison` bis +2.
 */
export function zerlegeAbloese(eingabe: AbloeseRatenEingabe): AbloeseZerlegung {
  const betrag = Math.max(0, r2(eingabe.betrag));
  const { raten: n, sofort } = abloeseRatenBegrenzen(eingabe.raten, eingabe.sofort, betrag);
  if (n === 0 || betrag <= 0) return { sofort: betrag, raten: [], gesamt: betrag };
  const rest = r2(betrag - sofort);
  const je = r2(rest / n);
  const raten: AbloeseRate[] = [];
  for (let i = 0; i < n; i += 1) {
    raten.push({ saison: eingabe.ersteRateSaison + i, betrag: i === n - 1 ? r2(rest - je * (n - 1)) : je });
  }
  return { sofort, raten, gesamt: r2(sofort + raten.reduce((s, r) => s + r.betrag, 0)) };
}

/** Steht der Mittelspieltag der laufenden Saison noch aus? Dann faellt die erste Rate in diese Saison, sonst in die naechste. */
export function mitteStehtNochAus(gameState: Pick<GameState, "season" | "matchdayState">): boolean {
  const mitte = mittelSpieltagNummer(gameState);
  if (mitte == null) return false;
  const aktuell = gameState.season.currentMatchday ?? spieltagNr(gameState.matchdayState?.matchdayId) ?? 1;
  return aktuell <= mitte;
}

/** Saisonnummer, in der die erste Rate eines Kaufs JETZT faellig wuerde. */
export function ersteRateSaisonJetzt(gameState: Pick<GameState, "season" | "matchdayState">): number {
  const jetzt = abloeseSaisonNr(gameState.season.id);
  return mitteStehtNochAus(gameState) ? jetzt : jetzt + 1;
}

/**
 * ZEITVERSATZ-FIX (21.12.): ein ANGEBOT wird im Spieltagsabschluss beantwortet, aber nur im Transferfenster ausgefuehrt (Saisonmitte, Saisonwechsel; beide liegen NACH der Mitte,
 * die erste Rate faellt dort in die naechste Saison). Wer die Raten schon bei der Antwort mit „erste Rate diese Saison“ rechnet (vor der Mitte), bewertet sie anders, als sie
 * spaeter gebucht werden. Diese Saisonnummer gilt fuer Antwort, Reservierung und Anzeige: ist jetzt ein Fenster offen, faellt der Kauf JETZT, sonst im naechsten Fenster
 * (nach der Mitte), also in die naechste Saison.
 */
export function ersteRateSaisonFuerAngebot(gameState: GameState): number {
  const fensterJetzt = istMittelFensterOffen(gameState) || istWechselFensterOffen(gameState);
  return fensterJetzt ? ersteRateSaisonJetzt(gameState) : abloeseSaisonNr(gameState.season.id) + 1;
}

/** Was eine Zerlegung in der Saison `saison` belegt: Anzahlung (nur in der Kaufsaison) plus die Raten dieser Saison. */
export function belegungInSaison(zerlegung: { sofort: number; raten: readonly AbloeseRate[] }, saison: number, kaufSaison: number): number {
  const rate = zerlegung.raten.filter((r) => r.saison === saison).reduce((s, r) => s + r.betrag, 0);
  return r2((saison === kaufSaison ? zerlegung.sofort : 0) + rate);
}

/** Der Teil einer Ablöse, der in der LAUFENDEN Saison vom Topf abgeht (fuer Pruefung, Reservierung und Anzeige eines Angebots). */
export function ratenAnteilDerSaison(
  gameState: Pick<GameState, "season" | "matchdayState">,
  eingabe: { betrag: number; raten?: number | null; sofort?: number | null; ersteRateSaison?: number | null },
): {
  gesamt: number;
  sofort: number;
  dieseSaison: number;
  spaeter: number;
  zerlegung: AbloeseZerlegung;
} {
  const saison = abloeseSaisonNr(gameState.season.id);
  const z = zerlegeAbloese({
    betrag: eingabe.betrag,
    raten: eingabe.raten ?? 0,
    sofort: eingabe.sofort ?? null,
    ersteRateSaison: eingabe.ersteRateSaison ?? ersteRateSaisonJetzt(gameState),
  });
  const dieseSaison = belegungInSaison(z, saison, saison);
  return { gesamt: z.gesamt, sofort: z.sofort, dieseSaison, spaeter: r2(z.gesamt - dieseSaison), zerlegung: z };
}

/** Ein Angebot als Text im Football-Manager-Stil: „60 sofort“, „30 sofort + 40 in 3 Raten“, „80 in 4 Raten“. `zahl` formatiert einen Betrag (Standard eine Nachkommastelle, deutsch). */
export function ratenAngebotText(
  angebot: { betrag: number; sofort?: number | null; raten?: number | null },
  zahl: (wert: number) => string = (wert) => (Math.round(wert * 10) / 10).toLocaleString("de-DE", { maximumFractionDigits: 1 }),
): string {
  const b = abloeseRatenBegrenzen(angebot.raten, angebot.sofort, angebot.betrag);
  if (b.raten === 0) return `${zahl(b.sofort)} sofort`;
  const rest = r2(Math.max(0, angebot.betrag) - b.sofort);
  const ratenTeil = `${zahl(rest)} in ${b.raten} ${b.raten === 1 ? "Rate" : "Raten"}`;
  return b.sofort > 0 ? `${zahl(b.sofort)} sofort + ${ratenTeil}` : ratenTeil;
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// DER VERKAEUFER BEWERTET RATEN
// ---------------------------------------------------------------------------------------------------------------------------------------

/** Die Kassenlage des Verkaeufers: Kasse im Verhaeltnis zum Jahresgehalt seines Kaders. Ohne Jahresgehalt (leerer Kader) zaehlt nur das Vorzeichen der Kasse. */
export function verkaeuferKassenlage(kasse: number, jahresgehalt: number): VerkaeuferKassenlage {
  const reichweite = jahresgehalt > 0 ? kasse / jahresgehalt : kasse > 0 ? 99 : -1;
  if (reichweite < ABLOESE_ABZINSUNG.geldnotUnter) return "geldnot";
  if (reichweite < ABLOESE_ABZINSUNG.normalAb) return "knapp";
  if (reichweite < ABLOESE_ABZINSUNG.komfortabelAb) return "normal";
  return "komfortabel";
}

/** Jaehrlicher Abzinsungssatz des Verkaeufers; bei Geldnot gilt der knappe Satz fuer die Einordnung (die Annahme prueft dort nur den Sofortbetrag). */
export function abzinsungssatz(lage: VerkaeuferKassenlage): number {
  if (lage === "komfortabel") return ABLOESE_ABZINSUNG.satzKomfortabel;
  if (lage === "normal") return ABLOESE_ABZINSUNG.satzNormal;
  return ABLOESE_ABZINSUNG.satzKnapp;
}

/** Barwert einer Zerlegung fuer den Verkaeufer: Sofortbetrag voll, jede Rate abgezinst um ihre Wartezeit in Saisons ab dem Kauf (erste Rate dieser Saison = keine Wartezeit). */
export function ratenBarwert(zerlegung: { sofort: number; raten: readonly AbloeseRate[] }, kaufSaison: number, satz: number): number {
  let wert = zerlegung.sofort;
  for (const rate of zerlegung.raten) wert += rate.betrag / (1 + satz) ** Math.max(0, rate.saison - kaufSaison);
  return r2(wert);
}

/** Wie viel der Verkaeufer fuer 1 C Raten (n gleiche Raten, erste nach `ersteRateSaison - kaufSaison` Saisons) in Sofortgeld bewertet. */
export function ratenFaktor(n: number, satz: number, wartezeitErste: number): number {
  if (n <= 0) return 1;
  let summe = 0;
  for (let i = 0; i < n; i += 1) summe += 1 / (1 + satz) ** (wartezeitErste + i);
  return summe / n;
}

export type VerkaeuferRatenUrteil =
  | { art: "annehmen" }
  | { art: "gegenfordern"; betrag: number; sofort: number; raten: number }
  | { art: "ablehnen" };

/**
 * Das Urteil des Verkaeufers ueber ein Angebot (`betrag` gesamt, `sofort`, `raten`) bei seinem Richtpreis (in Sofortgeld gerechnet):
 *  - Barwert >= Richtpreis: Annahme. In Geldnot zaehlt nur der Sofortbetrag (Raten nimmt er nicht).
 *  - Barwert >= `bandUnten` x Richtpreis: Gegenforderung. In Geldnot „alles sofort“ zum Richtpreis; sonst derselbe Sofortbetrag und dieselbe Ratenzahl, aber eine hoehere
 *    Ratensumme, die zusammen genau den Richtpreis wert ist (je laenger die Raten, desto hoeher die Gesamtforderung).
 *  - sonst Absage.
 */
export function verkaeuferRatenUrteil(
  gameState: Pick<GameState, "season" | "matchdayState">,
  eingabe: { betrag: number; sofort?: number | null; raten?: number | null; richtpreis: number; lage: VerkaeuferKassenlage; bandUnten: number; ersteRateSaison?: number | null },
): VerkaeuferRatenUrteil {
  const kaufSaison = abloeseSaisonNr(gameState.season.id);
  const z = ratenAnteilDerSaison(gameState, { betrag: eingabe.betrag, raten: eingabe.raten, sofort: eingabe.sofort, ersteRateSaison: eingabe.ersteRateSaison }).zerlegung;
  const satz = abzinsungssatz(eingabe.lage);
  const barwert = ratenBarwert(z, kaufSaison, satz);
  const richtpreis = eingabe.richtpreis;
  const eps = 1e-9;
  if (z.raten.length === 0) {
    if (z.sofort >= richtpreis - eps) return { art: "annehmen" };
    if (z.sofort >= richtpreis * eingabe.bandUnten - eps) return { art: "gegenfordern", betrag: r2(richtpreis), sofort: r2(richtpreis), raten: 0 };
    return { art: "ablehnen" };
  }
  if (eingabe.lage === "geldnot") {
    if (z.sofort >= richtpreis - eps) return { art: "annehmen" };
    if (barwert >= richtpreis * eingabe.bandUnten - eps) return { art: "gegenfordern", betrag: r2(richtpreis), sofort: r2(richtpreis), raten: 0 };
    return { art: "ablehnen" };
  }
  if (barwert >= richtpreis - eps) return { art: "annehmen" };
  if (barwert < richtpreis * eingabe.bandUnten - eps) return { art: "ablehnen" };
  const n = z.raten.length;
  const wartezeitErste = Math.max(0, z.raten[0]!.saison - kaufSaison);
  const faktor = ratenFaktor(n, satz, wartezeitErste);
  const ratenSumme = r2((richtpreis - z.sofort) / faktor);
  return { art: "gegenfordern", betrag: r2(z.sofort + ratenSumme), sofort: z.sofort, raten: n };
}

/**
 * Ein KI-KAEUFER, dem Sofortgeld fehlt, bietet Raten. Reicht seine freie Kasse fuer den vollen Preis, zahlt er alles sofort. Sonst gibt er die Haelfte seiner freien Kasse sofort
 * (die andere Haelfte bleibt als Puffer fuer die Rate dieser Saison) und verteilt den Rest auf so wenige Raten wie noetig (1 bis 5), sodass jede Rate in sein Jahresbudget
 * (`jahresRahmen`, z. B. das freie Transferbudget je Saison) passt. Die Ratensumme ist um den Abschlag des Verkaeufers (`satz`) erhoeht, der Verkaeufer steht also nicht
 * schlechter als bei Sofortzahlung. Passt auch 5 Raten nicht, gibt es kein Gebot (null).
 */
export function kiRatenGebot(
  gameState: GameState,
  eingabe: { preis: number; kasseFrei: number; jahresRahmen: number; satz: number },
): { betrag: number; sofort: number; raten: number } | null {
  const preis = r2(eingabe.preis);
  const kasse = Math.max(0, eingabe.kasseFrei);
  if (kasse >= preis - 1e-9) return { betrag: preis, sofort: preis, raten: 0 };
  const rahmen = Math.max(0, eingabe.jahresRahmen);
  // ZEITVERSATZ-FIX (S6): die erste Rate faellt dort, wo der Kauf wirklich ausgefuehrt wird (`ersteRateSaisonFuerAngebot`), nicht dort, wo das Gebot gerade entsteht.
  const wartezeitErste = Math.max(0, ersteRateSaisonFuerAngebot(gameState) - abloeseSaisonNr(gameState.season.id));
  const sofort = r2(kasse * 0.5);
  for (let n = 1; n <= ABLOESE_RATEN_MAX; n += 1) {
    const ratenSumme = r2((preis - sofort) / ratenFaktor(n, eingabe.satz, wartezeitErste));
    if (ratenSumme / n <= rahmen + 1e-9) return { betrag: r2(sofort + ratenSumme), sofort, raten: n };
  }
  return null;
}

/** Alle Ratenplaene eines Kaeufers mit noch offenen oder in dieser Saison gebuchten Raten. */
export function ratenPlaeneFuer(gameState: Pick<GameState, "seasonState">, teamId: string, rolle: "kaeufer" | "verkaeufer" = "kaeufer"): AbloeseRatenPlan[] {
  return (gameState.seasonState?.abloeseRatenPlaene ?? []).filter((p) => (rolle === "kaeufer" ? p.kaeuferTeamId === teamId : p.verkaeuferTeamId === teamId));
}

export type RatenBelegung = {
  /** Raten, die in der laufenden Saison faellig sind und noch nicht gebucht wurden (Kasse gehoert noch dem Team). */
  offenDieseSaison: number;
  /** Raten, die in der laufenden Saison schon gebucht sind (Kasse ist schon gesunken). */
  gebuchtDieseSaison: number;
  /** Alle noch nicht gebuchten Raten spaeterer Saisons, je Saisonnummer. */
  spaeter: Array<{ saison: number; betrag: number }>;
  /** Alles, was das Team noch schuldet (offen, alle Saisons). */
  offenGesamt: number;
};

/**
 * Wer in einem Plan Kaeufer und Verkaeufer ist. Die Rueckzahlung eines geplatzten Wechsels (TRANSFER_GELD_SOFORT, `vorab.gegenbuchung`) zaehlt nicht als
 * neuer Kauf und Verkauf, sondern nimmt die urspruengliche Zahlung mit Minuszeichen zurueck.
 */
function planRollen(plan: AbloeseRatenPlan): { kaeufer: string; verkaeufer: string; vorzeichen: 1 | -1 } {
  return plan.vorab?.gegenbuchung
    ? { kaeufer: plan.verkaeuferTeamId, verkaeufer: plan.kaeuferTeamId, vorzeichen: -1 }
    : { kaeufer: plan.kaeuferTeamId, verkaeufer: plan.verkaeuferTeamId, vorzeichen: 1 };
}

/** Was beim VERKAEUFER von einer Zahlung ankommt: bei der Einigung geht die Vermittlergebuehr gleich ab (der Kaeufer zahlt voll). */
export function verkaeuferBetrag(plan: AbloeseRatenPlan, rate: AbloeseRate): number {
  return r2(rate.betrag - (plan.vorab?.gebuehr ?? 0));
}

/** Die Belegung des Transferbudgets durch Raten eines Teams. Alte Saisons mit ungebuchten Raten zaehlen als faellig in der laufenden. */
export function ratenBelegung(gameState: Pick<GameState, "season" | "seasonState">, teamId: string): RatenBelegung {
  const jetzt = abloeseSaisonNr(gameState.season.id);
  let offenDieseSaison = 0;
  let gebuchtDieseSaison = 0;
  let offenGesamt = 0;
  const spaeter = new Map<number, number>();
  for (const plan of gameState.seasonState?.abloeseRatenPlaene ?? []) {
    const rollen = planRollen(plan);
    if (rollen.kaeufer !== teamId) continue;
    for (const rate of plan.raten) {
      if (rate.gebucht) {
        if (abloeseSaisonNr(rate.gebucht.seasonId) === jetzt) gebuchtDieseSaison += rollen.vorzeichen * rate.betrag;
        continue;
      }
      offenGesamt += rate.betrag;
      if (rate.saison <= jetzt) offenDieseSaison += rate.betrag;
      else spaeter.set(rate.saison, (spaeter.get(rate.saison) ?? 0) + rate.betrag);
    }
  }
  return {
    offenDieseSaison: r2(offenDieseSaison),
    gebuchtDieseSaison: r2(gebuchtDieseSaison),
    spaeter: [...spaeter.entries()].sort((a, b) => a[0] - b[0]).map(([saison, betrag]) => ({ saison, betrag: r2(betrag) })),
    offenGesamt: r2(offenGesamt),
  };
}

/**
 * Jede noch nicht gebuchte Rate, die bis Saisonende faellig wird, aus Sicht des Teams (minus = es zahlt, plus = es bekommt), mit dem Spieltag, an dem
 * `bucheFaelligeAbloeseRaten` sie bucht: die der laufenden Saison am Mittelspieltag (bzw. am naechsten offenen danach), aeltere am naechsten offenen.
 * `abgeschlossen` = Zahl der gebuchten Spieltage. Fuer die Vorschau der Finanzseite.
 */
export function offeneRatenBisSaisonende(
  gameState: Pick<GameState, "season" | "seasonState">,
  teamId: string,
  abgeschlossen: number,
): Array<{ spieltag: number; betrag: number }> {
  const jetzt = abloeseSaisonNr(gameState.season.id);
  const mitte = mittelSpieltagNummer(gameState);
  const gesamt = gameState.season.matchdayIds?.length ?? 0;
  const posten: Array<{ spieltag: number; betrag: number }> = [];
  for (const plan of gameState.seasonState?.abloeseRatenPlaene ?? []) {
    const vorzeichen = plan.kaeuferTeamId === teamId ? -1 : plan.verkaeuferTeamId === teamId ? 1 : 0;
    if (vorzeichen === 0) continue;
    for (const rate of plan.raten) {
      if (rate.gebucht || rate.saison > jetzt) continue;
      if (rate.saison === jetzt && mitte == null) continue;
      const spieltag = rate.saison < jetzt ? abgeschlossen + 1 : Math.max(mitte!, abgeschlossen + 1);
      if (spieltag <= gesamt) posten.push({ spieltag, betrag: r2(vorzeichen * rate.betrag) });
    }
  }
  return posten;
}

/** Raten, die ein Team als VERKAEUFER in der laufenden Saison schon bekommen hat (Verkaufserloes, der erst nach dem Verkauf eintraf). */
export function ratenErloeseDerSaison(gameState: Pick<GameState, "season" | "seasonState">, teamId: string): number {
  const jetzt = abloeseSaisonNr(gameState.season.id);
  let summe = 0;
  for (const plan of gameState.seasonState?.abloeseRatenPlaene ?? []) {
    const rollen = planRollen(plan);
    if (rollen.verkaeufer !== teamId) continue;
    for (const rate of plan.raten) if (rate.gebucht && abloeseSaisonNr(rate.gebucht.seasonId) === jetzt) summe += rollen.vorzeichen * verkaeuferBetrag(plan, rate);
  }
  return r2(summe);
}

/** Gebuchte Raten einer bestimmten Saison, als Kaeufer (Ausgabe) und als Verkaeufer (Erloes). Fuer das Betriebsergebnis der Vorsaison. */
export function ratenGebuchtInSaison(gameState: Pick<GameState, "seasonState">, teamId: string, seasonId: string): { ausgabe: number; erloes: number } {
  let ausgabe = 0;
  let erloes = 0;
  for (const plan of gameState.seasonState?.abloeseRatenPlaene ?? []) {
    for (const rate of plan.raten) {
      if (!rate.gebucht || rate.gebucht.seasonId !== seasonId) continue;
      const rollen = planRollen(plan);
      if (rollen.kaeufer === teamId) ausgabe += rollen.vorzeichen * rate.betrag;
      if (rollen.verkaeufer === teamId) erloes += rollen.vorzeichen * verkaeuferBetrag(plan, rate);
    }
  }
  return { ausgabe: r2(ausgabe), erloes: r2(erloes) };
}

/** Was bei einem Kauf wirklich bar gezahlt wurde (`abloeseSofort`, sonst der volle Preis). */
export function barBezahltBeiKauf(eintrag: { fee: number; abloeseSofort?: number | null }): number {
  return typeof eintrag.abloeseSofort === "number" && Number.isFinite(eintrag.abloeseSofort) ? eintrag.abloeseSofort : eintrag.fee;
}

/** Legt einen Plan an (Kauf mit Raten ausgefuehrt). Rein; ohne Raten dieselbe Referenz. */
export function fuegeRatenplanHinzu(
  gameState: GameState,
  plan: { id: string; playerId: string; playerName?: string | null; kaeuferTeamId: string; verkaeuferTeamId: string; zerlegung: AbloeseZerlegung },
): GameState {
  if (plan.zerlegung.raten.length === 0) return gameState;
  if ((gameState.seasonState.abloeseRatenPlaene ?? []).some((p) => p.id === plan.id)) return gameState;
  const eintrag: AbloeseRatenPlan = {
    id: plan.id,
    playerId: plan.playerId,
    ...(plan.playerName ? { playerName: plan.playerName } : {}),
    kaeuferTeamId: plan.kaeuferTeamId,
    verkaeuferTeamId: plan.verkaeuferTeamId,
    kaufSeasonId: gameState.season.id,
    kaufSaison: abloeseSaisonNr(gameState.season.id),
    gesamt: plan.zerlegung.gesamt,
    sofort: plan.zerlegung.sofort,
    raten: plan.zerlegung.raten.map((r) => ({ ...r })),
  };
  return { ...gameState, seasonState: { ...gameState.seasonState, abloeseRatenPlaene: [...(gameState.seasonState.abloeseRatenPlaene ?? []), eintrag] } };
}

/**
 * Bucht zum Abschluss des Spieltags `matchdayId` jede Rate, die faellig ist: Saisonnummer der Rate <= laufende Saison, und der Mittelspieltag dieser Saison ist erreicht (oder die Rate
 * stammt aus einer frueheren Saison). Kasse des Kaeufers runter (auch unter 0, die Notbremsen der Kasse greifen wie sonst), Kasse des Verkaeufers rauf. Idempotent je Rate.
 * Ohne Plaene dieselbe Referenz.
 */
export function bucheFaelligeAbloeseRaten(gameState: GameState, matchdayId: string, jetzt: string = new Date().toISOString()): GameState {
  const plaene = gameState.seasonState.abloeseRatenPlaene ?? [];
  if (plaene.length === 0) return gameState;
  const saison = abloeseSaisonNr(gameState.season.id);
  const mitte = mittelSpieltagNummer(gameState);
  const index = spieltagNr(matchdayId);
  const mitteErreicht = mitte != null && index >= mitte;
  const delta = new Map<string, number>();
  let geaendert = false;
  const neu = plaene.map((plan) => {
    let planGeaendert = false;
    const raten = plan.raten.map((rate) => {
      if (rate.gebucht) return rate;
      const faellig = rate.saison < saison || (rate.saison === saison && mitteErreicht);
      if (!faellig) return rate;
      planGeaendert = true;
      delta.set(plan.kaeuferTeamId, (delta.get(plan.kaeuferTeamId) ?? 0) - rate.betrag);
      delta.set(plan.verkaeuferTeamId, (delta.get(plan.verkaeuferTeamId) ?? 0) + rate.betrag);
      return { ...rate, gebucht: { seasonId: gameState.season.id, matchdayId, createdAt: jetzt } };
    });
    if (!planGeaendert) return plan;
    geaendert = true;
    return { ...plan, raten };
  });
  if (!geaendert) return gameState;
  // Ein Auslandsklub als Verkaeufer (Direktkauf) steht nicht in `teams`; seine Rate geht in die Klubkasse.
  return mitAuslandKasse(
    {
      ...gameState,
      teams: gameState.teams.map((team) => (delta.has(team.teamId) ? { ...team, cash: r2(team.cash + (delta.get(team.teamId) ?? 0)) } : team)),
      seasonState: { ...gameState.seasonState, abloeseRatenPlaene: neu },
    },
    delta,
  );
}

/** Alle gebuchten Raten als flache Liste (fuer Kontoauszug, Kontobuch und Pruefung der Kasse). */
export function gebuchteRaten(gameState: Pick<GameState, "seasonState">): Array<{
  plan: AbloeseRatenPlan;
  rate: AbloeseRate;
  seasonId: string;
  matchdayId: string;
  createdAt: string;
}> {
  const liste: Array<{ plan: AbloeseRatenPlan; rate: AbloeseRate; seasonId: string; matchdayId: string; createdAt: string }> = [];
  for (const plan of gameState.seasonState?.abloeseRatenPlaene ?? []) {
    for (const rate of plan.raten) {
      if (rate.gebucht) liste.push({ plan, rate, seasonId: rate.gebucht.seasonId, matchdayId: rate.gebucht.matchdayId, createdAt: rate.gebucht.createdAt });
    }
  }
  return liste;
}
