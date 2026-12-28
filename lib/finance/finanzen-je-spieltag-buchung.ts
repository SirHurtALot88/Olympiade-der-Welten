/**
 * FINANZEN JE SPIELTAG — die BUCHUNG (22.11., docs/design/finanzen-je-spieltag-22-11.md).
 *
 * Vier Fluesse plus (22.11.) der Rang-Abschlag auf die Sponsor-Rangpraemie.
 * Laeuft beim Spieltagsabschluss (`lib/season/matchday-progress-service.ts`), nach dem gespielten Spieltag, fuer ALLE
 * Teams gleich — Mensch, KI und delegierte Teams (kein Zweig nach Besitzer). Gebucht wird nur in einer Saison mit
 * Stempel (`istJeSpieltagSaison`), sonst gibt die Funktion den Spielstand unveraendert zurueck.
 *
 * IDEMPOTENT je (Saison, Spieltag, Team): eine zweite Buchung desselben Spieltags findet ihre Zeile im Ledger
 * `seasonState.spieltagFinanzen` und tut nichts. Replay und Re-Apply buchen damit nie doppelt.
 *
 * KASSE = SUMME DER BUCHUNGEN: `team.cash` wird um genau `cashDelta` der Ledger-Zeile veraendert. Die Posten sind auf 0,1 gerundet, die Kasse nur auf
 * 0,01 (Transfers buchen auf 0,01): eine Kassen-Rundung auf 0,1 liess sonst je Spieltag bis zu 0,05 C ungebucht (22.12.).
 * Es gibt keine Saisonpause-Buchung: die Pause nach Spieltag 10 ist kein Spieltag im Spielplan (`season.matchdayIds`).
 */
import type { GameState, SpieltagFinanzBuchung } from "@/lib/data/olyDataTypes";
import { berechneGebaeudeSaisonbetraege } from "@/lib/facilities/facility-season-end-service";
import {
  istJeSpieltagSaison,
  kaderJahresgehaltAmSpieltag,
  runde1,
  spieltageDerSaison,
  teileJahresbetrag,
  tvGeldBuchungsStand,
} from "@/lib/finance/finanzen-je-spieltag";
import { tvGeldSpieltagAktivFuer } from "@/lib/resolve/tv-geld-spieltag";
import { zinsJeSpieltag } from "@/lib/finance/zinsen";
import { leitzinsStandFuer, zinsSaetzeFuer } from "@/lib/finance/zinsen-stand";
import { ligageldLaufendJahr, ligageldWertungAktiv } from "@/lib/sponsors/ligageld-spielstand";
import { bereiteArenaBuchung } from "@/lib/arena/arena-stand";
import { bucheKreditRaten } from "@/lib/finance/kredit-raten";
import { mitAuslandKasse } from "@/lib/market/ausland-direktkauf";
import { bucheAbfindungsRaten } from "@/lib/finance/abfindungs-raten";
import { aktualisiereMarketingStand, marketingJahresbetrag } from "@/lib/marketing/marketing-team";
import type { MoraleLookupIndex } from "@/lib/morale/player-morale-service";
import { spiegleSponsorNotbremse } from "@/lib/resolve/sponsor-regel";
import { sichereSponsorTopf } from "@/lib/sponsors/sponsor-topf-stichtag";
import { sponsorBasisJahr, sponsorRangAbschlag, sponsorRangFuerAbschlag } from "@/lib/sponsor/sponsor-settlement-service";

export function spieltagBuchungsId(seasonId: string, matchdayId: string, teamId: string): string {
  return `spieltag-finanz:${seasonId}:${matchdayId}:${teamId}`;
}

/** Die Jahresbetraege eines Teams zum heutigen Stand (Gehalt am Spieltag `matchdayIndex`); Marketing nur mit gueltiger Regel, sonst 0. */
export function jahresbetraegeEinesTeams(
  gameState: GameState,
  teamId: string,
  matchdayIndex: number | null,
  moralIndex?: MoraleLookupIndex,
): { gehalt: number; sponsorBasis: number; gebaeudeEinnahme: number; gebaeudeUnterhalt: number; marketing: number } {
  const gebaeude = berechneGebaeudeSaisonbetraege(gameState, teamId);
  return {
    gehalt: kaderJahresgehaltAmSpieltag(gameState, teamId, matchdayIndex),
    sponsorBasis: sponsorBasisJahr(gameState, teamId),
    gebaeudeEinnahme: gebaeude.income,
    gebaeudeUnterhalt: gebaeude.upkeep,
    marketing: marketingJahresbetrag(gameState, teamId, moralIndex),
  };
}

/**
 * Bucht den abgeschlossenen Spieltag `matchdayId` fuer alle Teams, die dafuer noch keine Zeile haben.
 * Gibt einen neuen Spielstand zurueck (Eingabe bleibt unveraendert).
 */
export function bucheSpieltagFinanzen(gameState: GameState, matchdayId: string, jetzt: string = new Date().toISOString()): GameState {
  if (!istJeSpieltagSaison(gameState)) return gameState;
  // SPONSOR-TOPF (24.11., lib/sponsors/): die Notbremse (OLY_SPONSOR_REGEL=aus-sofort) wird hier, auf dem Server, in den Stempel gespiegelt; der
  // Stichtag friert den Topf ein, falls ihn der Fensterschluss vor der ersten Wertung noch nicht eingefroren hat (idempotent). Ohne Topf-Stempel
  // geben beide Funktionen dieselbe Referenz zurueck.
  gameState = sichereSponsorTopf(spiegleSponsorNotbremse(gameState));
  const urspruenglich = gameState;
  const seasonId = gameState.season.id;
  const ids = gameState.season.matchdayIds ?? [];
  const index = ids.indexOf(matchdayId) + 1;
  if (index <= 0) return gameState;
  const n = spieltageDerSaison(gameState);
  // MARKETING (22.11.): der Server schreibt den Marketing-Stand (erster Spieltag, geaenderter Kader) und spiegelt die Notbremse in den
  // Stempel, BEVOR gelesen wird; die Buchung bucht damit nie eine Vorschau.
  gameState = aktualisiereMarketingStand(gameState, index);
  // ARENA (22.11., docs/design/arena-tickets-medaillen-22-11.md): Tageskasse je Heimspiel, Dauerkarten-Standard am ersten Spieltag und
  // Fortschreibung von Stimmung und Fanbasis. `null` ohne gueltige Arena-Regel. Der Arena-Stand wird nach der Schleife geschrieben.
  const arena = bereiteArenaBuchung(gameState, matchdayId, index);

  const ledger = gameState.seasonState.spieltagFinanzen ?? [];
  const jeTeam = new Map<string, SpieltagFinanzBuchung[]>();
  for (const zeile of ledger) {
    if (zeile.seasonId !== seasonId) continue;
    (jeTeam.get(zeile.teamId) ?? jeTeam.set(zeile.teamId, []).get(zeile.teamId)!).push(zeile);
  }

  const saetze = zinsSaetzeFuer(gameState, matchdayId);
  const neue: SpieltagFinanzBuchung[] = [];
  const cashDelta = new Map<string, number>();
  for (const team of gameState.teams) {
    const bisher = jeTeam.get(team.teamId) ?? [];
    if (bisher.some((zeile) => zeile.matchdayId === matchdayId)) continue;
    // Rundungsrest der letzten frueheren Buchung dieser Saison (Reihenfolge nach Spieltag, nicht nach Schreibzeit).
    const vorher = bisher.filter((zeile) => zeile.matchdayIndex < index).sort((a, b) => b.matchdayIndex - a.matchdayIndex)[0];
    const rest0 = vorher?.rest ?? { gehalt: 0, sponsorBasis: 0, gebaeudeEinnahme: 0, gebaeudeUnterhalt: 0, marketing: 0, tickets: 0 };
    const j = jahresbetraegeEinesTeams(gameState, team.teamId, index);
    const gehalt = teileJahresbetrag(j.gehalt, n, rest0.gehalt);
    const sponsor = teileJahresbetrag(j.sponsorBasis, n, rest0.sponsorBasis);
    // TV-GELD JE SPIELTAG (22.12., Stempel `tvGeldSpieltag`): der TV-Anteil steckt in `sponsorBasis` und wird hier mit ausgewiesen; am letzten Spieltag kommt die Korrektur auf den
    // Anspruch nach Endtabelle dazu (`ligageldLaufendJahr` vor der Buchung der Korrektur = Anspruch nach der Tabelle dieses Spieltags).
    const tvAktiv = tvGeldSpieltagAktivFuer(gameState, matchdayId) && ligageldWertungAktiv(gameState);
    const tvJahr = tvAktiv ? ligageldLaufendJahr(gameState, team.teamId) : 0;
    const tv = teileJahresbetrag(tvJahr, n, rest0.tvGeld ?? 0);
    let tvKorrektur: number | null = null;
    if (tvAktiv && index === n) {
      const stand = tvGeldBuchungsStand(gameState, team.teamId);
      if (stand.vollstaendig) tvKorrektur = runde1(tvJahr - stand.summe - tv.betrag);
    }
    const einnahme = teileJahresbetrag(j.gebaeudeEinnahme, n, rest0.gebaeudeEinnahme);
    const unterhalt = teileJahresbetrag(j.gebaeudeUnterhalt, n, rest0.gebaeudeUnterhalt);
    // MARKETING (22.11.): Teammarke + Team-Anteile zu 1/N, immer >= 0. Ohne gueltige Regel 0 (die Zeile traegt dann kein Feld).
    const marketing = teileJahresbetrag(j.marketing, n, rest0.marketing ?? 0);
    // RANG-ABSCHLAG (Chris, 22.11.): 80 % der Rangpraemie bei heutigem Tabellenplatz, zu 1/N. Der Schlussausgleich am
    // Saisonende bucht Endrang-Praemie minus Summe der Abschlaege. Ohne Sponsorvertrag 0.
    const rang = sponsorRangFuerAbschlag(gameState, team.teamId);
    const rangAbschlag = sponsorRangAbschlag(gameState, team.teamId, rang, n).abschlag;
    // TICKETS (22.11.): die Tageskasse dieses Heimspiels, auf 0,1 gerundet, der Rundungsrest geht in die naechste Buchung.
    const arenaTeil = arena?.team(team.teamId) ?? null;
    const ticketsRoh = (arenaTeil?.tickets ?? 0) + (rest0.tickets ?? 0);
    const ticketsBetrag = arena ? runde1(ticketsRoh) : 0;
    const ticketsRest = arena ? ticketsRoh - ticketsBetrag : (rest0.tickets ?? 0);
    const dauerkarten = runde1(arenaTeil?.dauerkarten ?? 0);
    // LEIDEN-BEHANDLUNG (24.12., Stempel `leidenBehandlung`): die Kosten dieses Spieltags stehen aus der Leiden-Buchung (lib/leiden/leiden-spieltag.ts).
    const behandlungRoh = (gameState.seasonState.leidenStand?.seasonId === seasonId ? (gameState.seasonState.leidenStand.kosten?.[matchdayId]?.[team.teamId] ?? 0) : 0) + (rest0.leidenBehandlung ?? 0);
    const behandlung = runde1(behandlungRoh);
    // ZINSEN (Stempel `zinsen`, lib/finance/zinsen.ts): auf den Stand, mit dem der Klub in den Spieltag geht. Wer erst durch diese Buchung ins Minus
    // rutscht, hat bis zum naechsten Spieltag Zeit (KI: Saison-Kredit), bevor es kostet.
    const zinsenRoh = saetze ? zinsJeSpieltag(team.cash, n, saetze) + (rest0.zinsen ?? 0) : 0;
    const zinsen = runde1(zinsenRoh);
    const delta = runde1(-gehalt.betrag + sponsor.betrag + einnahme.betrag - unterhalt.betrag + rangAbschlag + marketing.betrag + ticketsBetrag + dauerkarten + (tvKorrektur ?? 0) - behandlung + zinsen);
    neue.push({
      id: spieltagBuchungsId(seasonId, matchdayId, team.teamId),
      seasonId,
      matchdayId,
      matchdayIndex: index,
      matchdayCount: n,
      teamId: team.teamId,
      gehalt: gehalt.betrag === 0 ? 0 : -gehalt.betrag,
      sponsorBasis: sponsor.betrag,
      gebaeudeEinnahme: einnahme.betrag,
      gebaeudeUnterhalt: unterhalt.betrag === 0 ? 0 : -unterhalt.betrag,
      rangAbschlag,
      rang: rangAbschlag === 0 ? null : rang,
      ...(j.marketing > 0 || marketing.betrag !== 0 ? { marketing: marketing.betrag } : {}),
      ...(ticketsBetrag !== 0 ? { tickets: ticketsBetrag } : {}),
      ...(dauerkarten !== 0 ? { dauerkarten } : {}),
      ...(tvAktiv ? { tvGeld: tv.betrag } : {}),
      ...(tvKorrektur != null ? { tvKorrektur } : {}),
      ...(behandlung > 0 ? { leidenBehandlung: -behandlung } : {}),
      ...(zinsen !== 0 ? { zinsen } : {}),
      cashDelta: delta,
      rest: {
        gehalt: gehalt.rest,
        sponsorBasis: sponsor.rest,
        gebaeudeEinnahme: einnahme.rest,
        gebaeudeUnterhalt: unterhalt.rest,
        ...(j.marketing > 0 || marketing.betrag !== 0 ? { marketing: marketing.rest } : {}),
        ...(arena ? { tickets: ticketsRest } : {}),
        ...(tvAktiv ? { tvGeld: tv.rest } : {}),
        ...(behandlungRoh !== 0 ? { leidenBehandlung: behandlungRoh - behandlung } : {}),
        ...(zinsenRoh !== 0 ? { zinsen: zinsenRoh - zinsen } : {}),
      },
      createdAt: jetzt,
    });
    if (delta !== 0) cashDelta.set(team.teamId, delta);
  }
  if (neue.length === 0) return urspruenglich;

  // KREDITRATEN JE SPIELTAG (22.11., lib/finance/kredit-raten.ts): in einer Raten-Saison zahlt jeder laufende Kredit seine Rate. Die Funktion
  // rechnet nur; hier landen Zins, Tilgung und Rueckfluss als Felder der Zeile und in `cashDelta`. Ohne Raten-Saison oder Kredit: nichts.
  const kreditBuchung = bucheKreditRaten(
    gameState,
    new Map(neue.map((zeile) => [zeile.teamId, (gameState.teams.find((t) => t.teamId === zeile.teamId)?.cash ?? 0) + zeile.cashDelta])),
    new Set(neue.map((zeile) => zeile.teamId)),
  );
  const mitKredit = kreditBuchung.jeTeam.size === 0 ? neue : neue.map((zeile) => {
    const k = kreditBuchung.jeTeam.get(zeile.teamId);
    if (!k) return zeile;
    const neuesDelta = runde1(zeile.cashDelta + k.cashDelta);
    if (neuesDelta !== 0) cashDelta.set(zeile.teamId, neuesDelta);
    else cashDelta.delete(zeile.teamId);
    return {
      ...zeile,
      cashDelta: neuesDelta,
      ...(k.kreditZins !== 0 ? { kreditZins: k.kreditZins } : {}),
      ...(k.kreditTilgung !== 0 ? { kreditTilgung: k.kreditTilgung } : {}),
      ...(k.kreditEingang !== 0 ? { kreditEingang: k.kreditEingang } : {}),
      ...(k.posten.length > 0 ? { kredit: k.posten } : {}),
    };
  });

  // ABFINDUNGSRATEN (22.12., lib/finance/abfindungs-raten.ts): wer einen Vertrag ohne volle Kasse aufgeloest hat, zahlt je Spieltag.
  const abfindung = bucheAbfindungsRaten(gameState, new Set(neue.map((zeile) => zeile.teamId)), index, n);
  const mitRaten = abfindung.jeTeam.size === 0 ? mitKredit : mitKredit.map((zeile) => {
    const rate = abfindung.jeTeam.get(zeile.teamId);
    if (!rate) return zeile;
    const neuesDelta = runde1(zeile.cashDelta - rate);
    if (neuesDelta !== 0) cashDelta.set(zeile.teamId, neuesDelta);
    else cashDelta.delete(zeile.teamId);
    return { ...zeile, cashDelta: neuesDelta, abfindungRate: -rate };
  });

  // K1: ein Geber, dessen Zeile fuer diesen Spieltag schon steht, bekommt den Rueckfluss als Posten auf GENAU dieser Zeile (Kasse = Summe der
  // Buchungen). Ohne Zeile dieses Spieltags (kann nur ein Geber ausserhalb der Liga sein) bleibt es bei der Kasse, es gibt nichts zu buchen.
  const ledgerNeu = kreditBuchung.direkterEingang.size === 0
    ? ledger
    : ledger.map((zeile) => {
        const eingang = zeile.seasonId === seasonId && zeile.matchdayId === matchdayId ? kreditBuchung.direkterEingang.get(zeile.teamId) : undefined;
        if (!eingang) return zeile;
        return { ...zeile, kreditEingang: runde1((zeile.kreditEingang ?? 0) + eingang), cashDelta: runde1(zeile.cashDelta + eingang) };
      });

  const gebucht: GameState = {
    ...gameState,
    teams: gameState.teams.map((team) => {
      const delta = cashDelta.get(team.teamId);
      const direkt = kreditBuchung.direkterEingang.get(team.teamId) ?? 0;
      return delta == null && direkt === 0 ? team : { ...team, cash: Math.round((team.cash + (delta ?? 0) + direkt) * 100) / 100 };
    }),
    seasonState: {
      ...gameState.seasonState,
      ...(abfindung.plaene ? { abfindungsRaten: abfindung.plaene } : {}),
      ...(saetze ? { leitzins: leitzinsStandFuer(gameState, saetze) } : {}),
      spieltagFinanzen: [...ledgerNeu, ...mitRaten],
      ...(kreditBuchung.loans ? { loans: kreditBuchung.loans } : {}),
      ...(kreditBuchung.boardConfidence ? { boardConfidence: kreditBuchung.boardConfidence } : {}),
    },
  };
  // KM8: Raten an Auslandsklubs landen auf deren Kasse.
  const mitAusland = mitAuslandKasse(gebucht, kreditBuchung.direkterEingang);
  return arena ? arena.ergebnis(mitAusland) : mitAusland;
}
