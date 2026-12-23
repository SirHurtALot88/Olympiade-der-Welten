/**
 * KASSENSTURZ DES VORSTANDS (13.12., Konzept `docs/design/vorstand-baufreigabe-konzept-13-12.md`, Regel `lib/resolve/vorstand-baufreigabe.ts`).
 *
 * Nach jedem vollen Saisonviertel (bei 20 Spieltagen nach Spieltag 5, 10 und 15; nicht nach dem letzten, dort kommt das Budget-Gespraech) schaut der
 * Vorstand auf die Kasse. Wer im Plus gewirtschaftet hat und dessen Ausblick traegt, bekommt einen Teil des Erwirtschafteten als BAUFREIGABE:
 * Geld nur fuer Gebaeude und Arena (`berechneVorstandBudgetStand().bau`).
 *
 * BEDINGUNGEN (alle muessen gelten):
 *   1. Gut gewirtschaftet: Ergebnis seit Saisonbeginn E (Summe der Spieltag-Buchungen `cashDelta`) ist positiv.
 *   2. Kasse gesund: Kasse ueber dem Sicherheitsboden (Ruecklage-Ziel + Gehaltspuffer), kein Kredit dieser Saison, nicht im Minus.
 *   3. Ausblick gut: Prognose-Endkasse = Kasse + restliche Spieltage x erwartete Spieltag-Buchung liegt ueber dem Sicherheitsboden der NAECHSTEN Saison.
 *   4. Keine Sparauflage (Vertrauen unter 1,5).
 * WIE VIEL: Anspruch = Quote x min(E, S) mit S = Prognose-Endkasse - Sicherheitsboden der naechsten Saison; Freigabe = Anspruch - was diese Saison schon
 * kam (nie unter 0) und nie mehr als die Kasse ueber dem Sicherheitsboden hergibt. Quote = wirksame Transfer-Quote des Teams (hoechstens 100 %).
 *
 * HARTE REGELN: Der Vorstand nimmt nie etwas weg und straft nie mit Geld; einmal freigegeben bleibt freigegeben (verfaellt erst mit der Saison); kein
 * Gummiband (Maß ist allein das eigene Ergebnis); bezahlt wird beim Baubeginn. Fuer Mensch, KI und delegierte Teams dieselbe Funktion.
 *
 * Eine Rechnung: Buchung (`bucheKassensturzNachSpieltag`), Vorschau (`vorschauNaechsterKassensturz`) und KI lesen `rechneKassensturz`.
 */
import type { GameState, VorstandBaufreigabeZustand, VorstandBudgetZustand, VorstandKassensturzEintrag } from "@/lib/data/olyDataTypes";
import { erwarteteSpieltagBuchung } from "@/lib/finance/finanzen-je-spieltag-erwartung";
import { spieltageDerSaison, summeSpieltagBuchungen, spieltagBuchungenNochOffen } from "@/lib/finance/finanzen-je-spieltag";
import { berechneVorstandBudgetStand, lesVorstandZustand, schaetzeFreigabeNaechsteSaison } from "@/lib/finance/vorstand-budgetfreigabe";
import { baufreigabeWirktFuer } from "@/lib/resolve/vorstand-baufreigabe";
import { tvKorrekturStand } from "@/lib/sponsors/tv-geld";

/** Anzahl der Kassenstuerze je Saison (nach dem 1., 2. und 3. Viertel). */
export const KASSENSTURZ_VIERTEL = [1, 2, 3] as const;

/** Kassenstuerze mit weniger als diesem Betrag (C) zaehlen als „nichts“ (Rundung, keine Mini-Freigaben). */
export const KASSENSTURZ_MINDESTBETRAG = 0.1;

/**
 * NUR FUER MESSLAEUFE (Konzept Abschnitt 9, Lauf C „halber Anteil“): Faktor auf die Quote. Im Spiel immer 1; kein Schalter, keine Prozessvariable,
 * keine Spielstand-Regel. Das Messskript setzt ihn im eigenen Prozess (`scripts/miss-teamfinanzen-saison.ts --baufreigabe-faktor 0.5`).
 */
let anteilFaktorFuerMessung = 1;
export function setzeKassensturzAnteilFaktorFuerMessung(faktor: number): void {
  anteilFaktorFuerMessung = Number.isFinite(faktor) && faktor >= 0 ? faktor : 1;
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const zahl = (v: number) => (Math.round(v * 10) / 10).toFixed(1).replace(".", ",");

/** Die Spieltag-Nummern (1-basiert), nach denen der Kassensturz laeuft. Bei 20 Spieltagen: 5, 10, 15. Zu kurze Saisons haben keinen. */
export function kassensturzSpieltage(spieltage: number): number[] {
  if (spieltage < 8) return [];
  return KASSENSTURZ_VIERTEL.map((k) => Math.floor((spieltage * k) / 4));
}

/** Laeuft nach diesem Spieltag ein Kassensturz? Liefert die Nummer des Spieltags (1-basiert) oder null. */
export function kassensturzNachSpieltag(gameState: Pick<GameState, "season">, matchdayId: string): number | null {
  const ids = gameState.season?.matchdayIds ?? [];
  const nr = ids.indexOf(matchdayId) + 1;
  if (nr <= 0) return null;
  return kassensturzSpieltage(ids.length).includes(nr) ? nr : null;
}

export type KassensturzErgebnis = {
  teamId: string;
  /** Freigabe an diesem Termin (C, >= 0). */
  betrag: number;
  /** Anspruch gesamt (Quote x min(E, S)), schon Freigegebenes noch nicht abgezogen. */
  anspruch: number;
  erwirtschaftet: number;
  spielraum: number;
  quote: number;
  prognoseEndkasse: number;
  sicherheitsboden: number;
  bodenNaechsteSaison: number;
  grund: string;
};

type Optionen = {
  /** Vorschau: so viele Spieltage weiter rechnen (Kasse und Ergebnis wachsen um die erwartete Spieltag-Buchung). 0 = Stand jetzt. */
  zusatzSpieltage?: number;
};

function nichts(teamId: string, grund: string, rest: Partial<KassensturzErgebnis> = {}): KassensturzErgebnis {
  return { teamId, betrag: 0, anspruch: 0, erwirtschaftet: 0, spielraum: 0, quote: 0, prognoseEndkasse: 0, sicherheitsboden: 0, bodenNaechsteSaison: 0, grund, ...rest };
}

/**
 * DIE EINE RECHNUNG. Rein, schreibt nichts. `bereitsFreigegeben` kommt aus dem Zustand der Saison.
 * Ohne Topf-Regime (`gedeckelt` falsch: Saison 1 vor den Toepfen) gibt es nichts zu verteilen.
 */
export function rechneKassensturz(gameState: GameState, teamId: string, optionen: Optionen = {}): KassensturzErgebnis {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team) return nichts(teamId, "Team nicht gefunden.");
  const stand = berechneVorstandBudgetStand(gameState, teamId);
  if (!stand.gedeckelt) return nichts(teamId, "Der Vorstand gibt das gesamte Budget ohnehin frei: es gibt keine zusätzliche Baufreigabe.");
  if (stand.stufe === "sparauflage") return nichts(teamId, "Sparauflage: der Vorstand gibt keine Gebäude frei.");

  const n = spieltageDerSaison(gameState);
  const gebucht = summeSpieltagBuchungen(gameState, teamId);
  const zusatz = Math.max(0, optionen.zusatzSpieltage ?? 0);
  const erwartet = erwarteteSpieltagBuchung(gameState, teamId).netto;
  const ergebnisJetzt = gebucht.cashDelta + zusatz * erwartet;
  const kasse = (team.cash ?? 0) + zusatz * erwartet;
  const boden = stand.bau.sicherheitsboden;
  const restTage = Math.max(0, n - gebucht.anzahl - zusatz);
  // TV-Geld je Spieltag: die offene Korrektur am letzten Spieltag gehoert zum Ausblick (plus oder minus).
  const tv = restTage > 0 ? tvKorrekturStand(gameState, teamId) : null;
  const prognose = kasse + restTage * erwartet + (tv && !tv.gebucht ? tv.betrag : 0);
  const naechste = schaetzeFreigabeNaechsteSaison(gameState, teamId, { kasse: Math.max(0, prognose) });
  const bodenNaechste = naechste.ruecklage + naechste.gehaltspuffer;
  const spielraum = prognose - bodenNaechste;
  const quote = Math.min(1, Math.max(0, stand.wirksamerAnteil)) * anteilFaktorFuerMessung;
  const basis = { erwirtschaftet: r1(ergebnisJetzt), spielraum: r1(spielraum), quote, prognoseEndkasse: r1(prognose), sicherheitsboden: r1(boden), bodenNaechsteSaison: r1(bodenNaechste) };

  if (ergebnisJetzt <= 0) return nichts(teamId, `Noch kein Plus: das Ergebnis seit Saisonbeginn liegt bei ${zahl(ergebnisJetzt)} C.`, basis);
  if (kasse <= boden) return nichts(teamId, `Die Kasse (${zahl(kasse)} C) liegt nicht über dem Sicherheitsboden (${zahl(boden)} C).`, basis);
  const kredit = (gameState.seasonState?.loans ?? []).some((l) => l.borrowerTeamId === teamId && l.status === "active" && l.originatedSeasonId === gameState.season.id);
  if (kredit) return nichts(teamId, "Ein Kredit dieser Saison läuft noch: keine Baufreigabe.", basis);
  if (spielraum <= 0) return nichts(teamId, `Der Ausblick trägt nicht: die Prognose-Endkasse (${zahl(prognose)} C) liegt nicht über dem Sicherheitsboden der nächsten Saison (${zahl(bodenNaechste)} C).`, basis);

  const anspruch = quote * Math.min(ergebnisJetzt, spielraum);
  const schon = Math.max(0, stand.zustand.baufreigabe?.summe ?? 0);
  // Nie mehr, als die Kasse ueber dem Sicherheitsboden hergibt (der Vorstand nimmt nichts weg, aber der Bau darf den Boden nie drucken).
  const luft = Math.max(0, kasse - boden);
  const betrag = Math.max(0, Math.min(anspruch - schon, luft));
  if (betrag < KASSENSTURZ_MINDESTBETRAG) {
    return nichts(teamId, schon > 0 && anspruch - schon < KASSENSTURZ_MINDESTBETRAG ? "Nichts Neues: das Erwirtschaftete ist schon freigegeben." : "Zu wenig Spielraum für eine Freigabe.", { ...basis, anspruch: r1(anspruch) });
  }
  const grund = `Im Plus (${zahl(ergebnisJetzt)} C), Ausblick trägt (Spielraum ${zahl(spielraum)} C): ${Math.round(quote * 100)} % davon für Gebäude und Arena.`;
  return { teamId, betrag: r1(betrag), anspruch: r1(anspruch), ...basis, grund };
}

/** Der Zustand eines Teams dieser Saison mit leerer Baufreigabe, falls noch keiner da ist. */
function zustandFuerSchreiben(gameState: GameState, teamId: string): VorstandBudgetZustand {
  return { ...lesVorstandZustand(gameState, teamId), seasonId: gameState.season.id };
}

function gebaeudeAusgabenDerSaison(gameState: GameState, teamId: string): number {
  let summe = 0;
  for (const ev of gameState.seasonState?.facilityEvents ?? []) {
    // GEBAEUDE_UEBERSCHUSS (21.12.): Bauten aus dem Ueberschuss verbrauchen keine Baufreigabe.
    if (ev.seasonId === gameState.season.id && ev.teamId === teamId && Number.isFinite(ev.cost) && !ev.ausUeberschuss) summe += ev.cost;
  }
  return summe;
}

export type KassensturzBuchung = {
  gameState: GameState;
  /** Ergebnisse je Team dieses Termins (leer, wenn kein Termin war oder alles schon gebucht ist). */
  ergebnisse: KassensturzErgebnis[];
};

/**
 * NACH DEM BUCHEN EINES SPIELTAGS (nach `bucheSpieltagFinanzen`, die Kasse steht): ist es ein Kassensturz-Spieltag und gilt die Regel, bucht
 * der Vorstand fuer alle Teams. Idempotent: ein Team mit Eintrag fuer diesen Spieltag wird nie neu gerechnet. Ohne Termin, ohne Regel oder ohne
 * Spieltag-Buchungen dieselbe Referenz. Jeder Termin steht mit Grund im Zustand (auch bei 0), der Postfach-Text liest ihn von dort.
 */
export function bucheKassensturzNachSpieltag(gameState: GameState, matchdayId: string, jetzt: string = new Date().toISOString()): KassensturzBuchung {
  const leer: KassensturzBuchung = { gameState, ergebnisse: [] };
  if (!baufreigabeWirktFuer(gameState, matchdayId)) return leer;
  const nachSpieltag = kassensturzNachSpieltag(gameState, matchdayId);
  if (nachSpieltag == null) return leer;
  const n = spieltageDerSaison(gameState);
  const seasonId = gameState.season.id;
  const ergebnisse: KassensturzErgebnis[] = [];
  let vorstandBudget = { ...(gameState.seasonState.vorstandBudget ?? {}) };
  for (const team of gameState.teams) {
    const teamId = team.teamId;
    if (!spieltagBuchungenNochOffen(gameState, teamId)) continue;
    const bisher = lesVorstandZustand(gameState, teamId);
    if ((bisher.baufreigabe?.termine ?? []).some((t) => t.matchdayId === matchdayId)) continue;
    const erg = rechneKassensturz(gameState, teamId);
    ergebnisse.push(erg);
    const alt: VorstandBaufreigabeZustand = bisher.baufreigabe ?? { summe: 0, gebaeudeBisher: gebaeudeAusgabenDerSaison(gameState, teamId), termine: [] };
    const eintrag: VorstandKassensturzEintrag = {
      matchdayId,
      nachSpieltag,
      spieltage: n,
      betrag: erg.betrag,
      erwirtschaftet: erg.erwirtschaftet,
      spielraum: erg.spielraum,
      quote: erg.quote,
      anspruch: erg.anspruch,
      grund: erg.grund,
      zeit: jetzt,
    };
    const neu: VorstandBaufreigabeZustand = {
      summe: r1(alt.summe + erg.betrag),
      gebaeudeBisher: alt.gebaeudeBisher,
      termine: [...alt.termine, eintrag],
    };
    vorstandBudget = { ...vorstandBudget, [teamId]: { ...zustandFuerSchreiben(gameState, teamId), baufreigabe: neu } };
  }
  if (ergebnisse.length === 0) return leer;
  const frei = ergebnisse.filter((e) => e.betrag > 0);
  const summe = frei.reduce((x, e) => x + e.betrag, 0);
  const logZeile = {
    id: `log-kassensturz-${seasonId}-${matchdayId}`,
    createdAt: jetzt,
    type: "season" as const,
    message: `Kassensturz nach Spieltag ${nachSpieltag}: ${frei.length} von ${ergebnisse.length} Teams bekommen eine Baufreigabe für Gebäude und Arena, zusammen ${zahl(summe)} C.`,
  };
  const logs = gameState.logs ?? [];
  return {
    gameState: {
      ...gameState,
      seasonState: { ...gameState.seasonState, vorstandBudget },
      logs: logs.some((l) => l.id === logZeile.id) ? logs : [...logs, logZeile],
    },
    ergebnisse,
  };
}

/** Der naechste Termin dieser Saison (Spieltag-Nummer) nach den schon gebuchten Spieltagen, oder null. */
export function naechsterKassensturzSpieltag(gameState: GameState, teamId: string): number | null {
  const n = spieltageDerSaison(gameState);
  const k = summeSpieltagBuchungen(gameState, teamId).anzahl;
  const ids = gameState.season?.matchdayIds ?? [];
  const gebucht = new Set((lesVorstandZustand(gameState, teamId).baufreigabe?.termine ?? []).map((t) => t.matchdayId));
  // Ein Termin, dessen Spieltag schon gebucht ist, der Kassensturz aber noch nicht gelaufen ist, zaehlt als naechster (Vorschau direkt vor der Buchung).
  return kassensturzSpieltage(n).find((tag) => tag > k || (tag === k && !gebucht.has(ids[tag - 1] ?? ""))) ?? null;
}

export type KassensturzVorschau = {
  /** Nummer des Spieltags, nach dem der naechste Kassensturz laeuft. */
  nachSpieltag: number;
  /** Noch so viele Spieltage bis dahin (0 = gleich nach dem naechsten gebuchten). */
  inSpieltagen: number;
  /** Voraussichtliche Freigabe (C) und der Grund, falls 0. */
  betrag: number;
  grund: string;
};

/** Vorschau fuer die Gebaeude- und Finanzseite: dieselbe Rechnung wie die Buchung, mit der erwarteten Spieltag-Buchung bis zum Termin. */
export function vorschauNaechsterKassensturz(gameState: GameState, teamId: string): KassensturzVorschau | null {
  if (!baufreigabeWirktFuer(gameState)) return null;
  const tag = naechsterKassensturzSpieltag(gameState, teamId);
  if (tag == null) return null;
  const k = summeSpieltagBuchungen(gameState, teamId).anzahl;
  const inSpieltagen = Math.max(0, tag - k);
  const erg = rechneKassensturz(gameState, teamId, { zusatzSpieltage: inSpieltagen });
  return { nachSpieltag: tag, inSpieltagen, betrag: erg.betrag, grund: erg.grund };
}

/** Postfach-/Anzeigetext eines gebuchten Termins. */
export function kassensturzText(eintrag: VorstandKassensturzEintrag): { titel: string; text: string } {
  if (eintrag.betrag > 0) {
    return {
      titel: `Vorstand: ${zahl(eintrag.betrag)} C für Gebäude und Arena frei`,
      text: `Kassensturz nach Spieltag ${eintrag.nachSpieltag}: ${eintrag.grund} Das Geld gilt nur für Gebäude und Arena, bleibt bis Saisonende freigegeben und wird beim Baubeginn bezahlt.`,
    };
  }
  return { titel: `Vorstand: Kassensturz nach Spieltag ${eintrag.nachSpieltag}, keine neue Baufreigabe`, text: eintrag.grund };
}
