/**
 * SCHULDEN (29.12., Teil des Klub-Geldplans, Doku `docs/regeln/klub-geldplan.md`).
 *
 * Ist die Kreditrate eines KI-Klubs zu hoch (ueber dem 40-%-Deckel des Saison-Kredits) oder ein Kredit im Verzug, verkauft er im
 * Transferfenster gezielt und zahlt mit dem, was danach uebrig bleibt, Kredite ab. Verkauft wird nur ueber den Spielervermittler
 * (echter Kaeufer, Mindestpreis wie immer, kein Verkauf an den freien Markt). Menschen-Teams fasst die Regel nie an.
 */
import { fuelleNotkaderFuerTeam } from "@/lib/ai/ai-notkader-service";
import { dauerlastZuHoch, klubsMitSchuldenNot, schuldenLage, SCHULDEN_VERKAUF, zaehleDauerlast } from "@/lib/ai/schulden-lage";
import { achsWerte, philosophieFaktor, philosophieFuer } from "@/lib/ai/klub-philosophie";
import type { GameState } from "@/lib/data/olyDataTypes";
import { applyEarlyPayoff, computeEarlyPayoff } from "@/lib/finance/loan-service";
import { kassenPrognose } from "@/lib/finance/saison-kredit";
import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { einsatzBild } from "@/lib/leihe/leihe";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { bucheVermittler, vermittlerAktiv, VERMITTLER_MAX_JE_TEAM } from "@/lib/market/spielervermittler";
import { fuehreVermittlerAuftraegeAus } from "@/lib/market/spielervermittler-markt";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { istFrischVerlaengert } from "@/lib/market/verlaengert-sperre";
import { gesammeltSpeichern } from "@/lib/persistence/gesammelt-speichern";
import type { PersistenceService } from "@/lib/persistence/types";
import { mitRechenMerker } from "@/lib/foundation/rechen-merker";
import { kaderSicherungAktivFuer } from "@/lib/resolve/kader-sicherung";
import { kiNotkaderAktivFuer } from "@/lib/resolve/ki-notkader";

const runde = (wert: number) => Math.round(wert * 100) / 100;
/** Hoechstens so viele Kandidaten bietet ein Klub je Fenster an, bis die Verkaeufe das Ziel decken. */
const ANLAEUFE = 6;

/** Verkaufsreihenfolge: teuer, mit Marktwertgewinn, wenig eingesetzt, nicht zur Klublinie passend. Hoeher = eher weg. */
export function schuldenKandidaten(gameState: GameState, teamId: string): Array<{ activePlayerId: string; playerId: string; punkte: number }> {
  const kader = gameState.rosters.filter((r) => r.teamId === teamId && !r.leihe);
  const hoechstesGehalt = Math.max(1e-9, ...kader.map((r) => r.salary ?? 0));
  const linie = philosophieFuer(gameState, teamId);
  const marktwert = new Map(gameState.players.map((p) => [p.id, p.marketValue ?? p.displayMarketValue ?? 0] as const));
  const hoechsterWert = Math.max(1e-9, ...kader.map((r) => marktwert.get(r.playerId) ?? 0));
  return kader
    .filter(
      (r) =>
        !istUnverkaeuflich(gameState, r.playerId) &&
        !istFrischVerlaengert(gameState, r.playerId) &&
        !istVerletzt(gameState, r.playerId, teamId),
    )
    .map((r) => {
      const bild = einsatzBild(gameState, r.playerId);
      const einsatz = bild ? Math.min(1, bild.einsaetze / Math.max(1, bild.von)) : 0.5;
      const spieler = gameState.players.find((p) => p.id === r.playerId);
      const unpassend = linie && philosophieFaktor(linie, achsWerte(spieler)) < 1 ? 1 : 0;
      // Chris (29.12.): zuerst, wer Gehalt spart UND Geld bringt -- Marktwertgewinn gegen den Kaufpreis.
      const gewinn = Math.max(0, (marktwert.get(r.playerId) ?? 0) - (r.purchasePrice ?? marktwert.get(r.playerId) ?? 0)) / hoechsterWert;
      return { activePlayerId: r.id, playerId: r.playerId, punkte: (r.salary ?? 0) / hoechstesGehalt + gewinn + (1 - einsatz) + 0.5 * unpassend };
    })
    .sort((a, b) => b.punkte - a.punkte || a.activePlayerId.localeCompare(b.activePlayerId));
}

/** So viel Erloes braucht der Klub: Rate zurueck unter den Deckel, dazu das Minus der Vorschau, abzueglich dessen, was schon uebrig ist. */
function erloesZiel(gameState: GameState, teamId: string): number {
  const lage = schuldenLage(gameState, teamId);
  const erlaubt = lage.einnahmen * SCHULDEN_VERKAUF.ratenGrenze;
  const zuViel = lage.rate > 0 ? Math.max(0, lage.rate - erlaubt) / lage.rate : 0;
  const ueberTopf = lage.einnahmen > 0 ? Math.max(0, lage.schuld - lage.einnahmen * SCHULDEN_VERKAUF.topfGrenze) : 0;
  const tilgen = lage.verzug ? lage.schuld : Math.max(lage.schuld * zuViel, ueberTopf);
  return runde(tilgen - (gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0));
}

/** Verkauft Kandidat fuer Kandidat ueber den Vermittler, bis der Erloes das Ziel deckt. Ohne Kaeufer faellt der Auftrag wieder weg. */
function verkaufeFuerKlub(input: { saveId: string; persistence: PersistenceService; teamId: string }): SchuldenVerkaufErgebnis["verkauft"] {
  const { teamId, persistence, saveId } = input;
  const start = persistence.getSaveById(saveId);
  if (!start) return [];
  const verkauft: SchuldenVerkaufErgebnis["verkauft"] = [];
  let rest = erloesZiel(start.gameState, teamId);
  const auffuellbar = kaderSicherungAktivFuer(start.gameState) || kiNotkaderAktivFuer(start.gameState);
  const boden = auffuellbar ? SCHULDEN_VERKAUF.kaderBoden : pflichtKaderFuer(start.gameState);
  for (const kandidat of schuldenKandidaten(start.gameState, teamId).slice(0, ANLAEUFE)) {
    const stand = persistence.getSaveById(saveId)?.gameState;
    if (!stand || (rest <= 0 && !dauerlastZuHoch(stand, teamId)) || verkauft.length >= VERMITTLER_MAX_JE_TEAM) break;
    if (stand.rosters.filter((r) => r.teamId === teamId).length - 1 < boden) break;
    const auftrag = bucheVermittler(stand, { teamId, activePlayerId: kandidat.activePlayerId, quelle: "ki" });
    if (!auftrag.ok) continue;
    persistence.saveSingleplayerState(saveId, auftrag.gameState);
    const [ergebnis] = fuehreVermittlerAuftraegeAus({ saveId, persistence, nur: [kandidat.activePlayerId] });
    if (ergebnis?.ergebnis === "verkauft") {
      const erloes = ergebnis.erloes ?? ergebnis.preis ?? 0;
      verkauft.push({ teamId, playerId: kandidat.playerId, erloes });
      rest -= erloes;
      continue;
    }
    const danach = persistence.getSaveById(saveId)?.gameState;
    if (!danach) break;
    persistence.saveSingleplayerState(saveId, {
      ...danach,
      seasonState: {
        ...danach.seasonState,
        verkaufVormerkungen: (danach.seasonState.verkaufVormerkungen ?? []).filter((v) => v.id !== auftrag.vormerkung.id),
      },
    });
  }
  return verkauft;
}

/**
 * Kredite abzahlen mit dem, was die Vorschau bis Saisonende auch im tiefsten Stand uebrig laesst (Verzug zuerst, dann der hoechste
 * Zins). Reicht es fuer einen Kredit nicht ganz, wird anteilig getilgt. So loest nie ein neuer Kredit den alten ab.
 */
export function tilgeAusUeberschuss(gameState: GameState, teamId: string): { gameState: GameState; getilgt: number } {
  let stand = gameState;
  let frei = runde(Math.min(kassenPrognose(stand, teamId).tief, stand.teams.find((t) => t.teamId === teamId)?.cash ?? 0));
  let getilgt = 0;
  const offen = (stand.seasonState.loans ?? [])
    .filter((l) => l.borrowerTeamId === teamId && (l.status === "active" || l.status === "defaulted"))
    .sort((a, b) => Number(b.status === "defaulted") - Number(a.status === "defaulted") || b.interestRatePerSeason - a.interestRatePerSeason);
  for (const loan of offen) {
    if (frei < 0.5 || !schuldenLage(stand, teamId).zuHoch) break;
    const betrag = Math.min(frei, computeEarlyPayoff(loan, stand).payoff);
    const ergebnis = applyEarlyPayoff(stand, loan.loanId, { execute: true, auchVerzug: true, teilBetrag: betrag });
    if (!ergebnis.ok) continue;
    stand = ergebnis.gameState;
    frei = runde(frei - ergebnis.payoff);
    getilgt = runde(getilgt + ergebnis.payoff);
  }
  return { gameState: stand, getilgt };
}

export type SchuldenVerkaufErgebnis = {
  /** Klubs, die mit zu hoher Rate oder Verzug ins Fenster gingen: sie kaufen in diesem Fenster nicht ueber den Planer ein. */
  klubs: string[];
  verkauft: Array<{ teamId: string; playerId: string; erloes: number }>;
  getilgt: Array<{ teamId: string; betrag: number }>;
};

type SchuldenVerkaufEingabe = {
  saveId: string;
  seasonId: string;
  aiTeamIds: readonly string[];
  persistence: PersistenceService;
};

/** Der ganze Schritt im offenen Fenster: verkaufen, Kader auf den Pflichtkader auffuellen, abzahlen. */
export function fuehreKiSchuldenVerkaufAus(input: SchuldenVerkaufEingabe): SchuldenVerkaufErgebnis {
  // Der Stand bleibt im Speicher und wird einmal geschrieben (sonst je Verkauf drei Schreibvorgaenge, gemessen 525 s statt 135 s).
  return mitRechenMerker(() => gesammeltSpeichern(input.saveId, () => schuldenSchritt(input)));
}

function schuldenSchritt(input: SchuldenVerkaufEingabe): SchuldenVerkaufErgebnis {
  const lese = () => input.persistence.getSaveById(input.saveId);
  let start = lese();
  const ergebnis: SchuldenVerkaufErgebnis = { klubs: [], verkauft: [], getilgt: [] };
  if (!start) return ergebnis;
  const gezaehlt = zaehleDauerlast(start.gameState, input.aiTeamIds);
  if (gezaehlt !== start.gameState) {
    input.persistence.saveSingleplayerState(input.saveId, gezaehlt);
    start = lese()!;
  }
  ergebnis.klubs = klubsMitSchuldenNot(start.gameState, input.aiTeamIds);
  if (ergebnis.klubs.length === 0) return ergebnis;

  if (vermittlerAktiv(start.gameState, start.gameState.matchdayState?.matchdayId ?? null)) {
    for (const teamId of ergebnis.klubs) ergebnis.verkauft.push(...verkaufeFuerKlub({ saveId: input.saveId, persistence: input.persistence, teamId }));
  }

  const nachVerkauf = lese();
  if (nachVerkauf && kaderSicherungAktivFuer(nachVerkauf.gameState)) {
    for (const teamId of new Set(ergebnis.verkauft.map((v) => v.teamId))) {
      fuelleNotkaderFuerTeam({ saveId: input.saveId, seasonId: input.seasonId, teamId, mitKredit: true });
    }
  }

  const nachAuffuellen = lese();
  if (nachAuffuellen) {
    let stand = nachAuffuellen.gameState;
    for (const teamId of ergebnis.klubs) {
      const tilgung = tilgeAusUeberschuss(stand, teamId);
      stand = tilgung.gameState;
      if (tilgung.getilgt > 0) ergebnis.getilgt.push({ teamId, betrag: tilgung.getilgt });
    }
    if (ergebnis.getilgt.length > 0) input.persistence.saveSingleplayerState(input.saveId, stand);
  }
  return ergebnis;
}
