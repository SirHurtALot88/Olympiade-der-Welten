/**
 * ARENA IN GUV, PROGNOSE UND SEITE (22.11.): Ticket-Einnahmen der Saison (gebucht plus Erwartung der offenen Heimspiele) und die
 * erwartete Buchung je Spieltag. Die Rechnung ist dieselbe Heimspiel-Formel wie in der Buchung (`rechneHeimspiel`), nur ohne
 * Ereignis und ohne Rundung; gebucht wird in `bereiteArenaBuchung`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { ArenaPlaetze } from "@/lib/arena/arena-typen";
import { summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { geldRestFuer } from "@/lib/resolve/geld-rest";
import { rechneHeimspiel, runde2 } from "@/lib/arena/arena-modell";
import { heimEreignisAussichten, heimSpieltage, holeArenaStand, istLiga1, ligaTabellenAnteil, sponsorStufen, standardDauerkarten } from "@/lib/arena/arena-stand";
import { fanEinnahmenFaktorFuer } from "@/lib/resolve/einnahmen-fans";

/**
 * Erwartete Tageskasse der Heimspiele an den Spieltagen `tage`, beim Stand von heute. `dauerPlaetze`: angenommene Dauerkarten, solange keine gewaehlt sind.
 * Ohne Geldregel: je Spiel das neutrale Ereignis. Mit Geldregel (24.12.): die Ereignisse jedes Heimspiels (`heimEreignisAussichten`).
 * Sonst plante sie ein Fuenftel zu wenig (Derby, Saisoneroeffnung, Finale, Spitzenspiel), und TV und Sponsor zahlten das doppelt.
 * Rechnet den Klub-Stand nur einmal, nicht je Spiel (ohne gespeicherten Arena-Stand ist er teuer).
 */
function erwartungHeimspiele(gameState: GameState, teamId: string, tage: number[], dauerPlaetze?: ArenaPlaetze): number[] {
  const stand = holeArenaStand(gameState, teamId);
  const eingabe = {
    plaetze: stand.plaetze,
    massstab: stand.massstab,
    fanbasis: stand.fanbasis,
    stimmung: stand.stimmung,
    liga1: istLiga1(gameState, teamId),
    sponsorStufe: sponsorStufen(gameState).get(teamId) ?? 0.5,
    tabellenAnteil: ligaTabellenAnteil(gameState, teamId),
    dauer: stand.dauerkarten?.seasonId === stand.seasonId ? stand.dauerkarten.plaetze : dauerPlaetze,
    faktor: fanEinnahmenFaktorFuer(gameState, "arena"),
  };
  if (geldRestFuer(gameState) !== "neu") {
    const neutral = rechneHeimspiel(eingabe).tickets;
    return tage.map(() => neutral);
  }
  return tage.map((i) => heimEreignisAussichten(gameState, teamId, i).reduce((s, a) => s + a.p * rechneHeimspiel({ ...eingabe, ereignis: a.faktor }).tickets, 0));
}

const summe = (werte: number[]) => werte.reduce((s, w) => s + w, 0);

/** Erwartete Tageskasse je Heimspiel: ohne Geldregel das neutrale Spiel, mit ihr das Mittel der Heimspiele dieser Saison samt Ereignissen. */
export function erwartungJeHeimspiel(gameState: GameState, teamId: string, dauerPlaetze?: ArenaPlaetze): number {
  const tage = heimSpieltage(gameState, teamId);
  // Ohne Spielplan gibt es keine Ereignisse zu planen: ein neutrales Spiel.
  if (tage.length === 0) return erwartungHeimspiele(gameState, teamId, [0], dauerPlaetze)[0]!;
  return summe(erwartungHeimspiele(gameState, teamId, tage, dauerPlaetze)) / tage.length;
}

/**
 * Ticket-Einnahmen der Saison, getrennt nach Tageskasse der Spiele (gebucht plus Erwartung der offenen Heimspiele) und Dauerkarten
 * (Chris, 25.12.: „aufteilung spiele / dauerkarten“). `gesamt` ist die eine Zahl, die bisher als „Tickets“ dasteht. 0 ohne Arena-Regel.
 */
export function ticketsSaisonTeile(gameState: GameState, teamId: string): { spiele: number; dauerkarten: number; gesamt: number } {
  if (!arenaAktiv(gameState)) return { spiele: 0, dauerkarten: 0, gesamt: 0 };
  const gebucht = summeSpieltagBuchungen(gameState, teamId);
  const stand = holeArenaStand(gameState, teamId);
  const offen = heimSpieltage(gameState, teamId).filter((i) => i > stand.stand);
  const dauer = stand.dauerkarten?.seasonId === stand.seasonId ? stand.dauerkarten : null;
  // DAUERKARTEN IN DER GELDREGEL (24.12.): ohne Wahl vor Spieltag 1 zaehlt die Wahl, die der erste Spieltag bucht (Geld dazu, dafuer weniger
  // Tageskarten). Sonst zahlten TV-Geld und Sponsor den Aufschlag doppelt. Ohne Geldregel bleibt die Vorschau wie bisher.
  const erwartet = !dauer && stand.stand < 1 && geldRestFuer(gameState) === "neu" ? standardDauerkarten(gameState, teamId) : null;
  // Dauerkarten-Geld: erwartet (s. o.), sofort gutgeschrieben (eigene Wahl) oder am Spieltag 1 gebucht.
  const dauerGeld = erwartet ? erwartet.geld : dauer?.sofort ? dauer.geld : gebucht.dauerkarten;
  const offeneKasse = offen.length === 0 ? 0 : summe(erwartungHeimspiele(gameState, teamId, offen, erwartet?.plaetze));
  const gesamt = runde2(gebucht.tickets + dauerGeld + offeneKasse);
  const dauerkarten = runde2(dauerGeld);
  return { spiele: runde2(gesamt - dauerkarten), dauerkarten, gesamt };
}

/** Ticket-Einnahmen der Saison: Tageskasse gebucht plus die Erwartung der offenen Heimspiele; Dauerkarten-Geld dazu. 0 ohne Arena-Regel. */
export function ticketsSaisonbetrag(gameState: GameState, teamId: string): number {
  return ticketsSaisonTeile(gameState, teamId).gesamt;
}

/** Dauerkarten-Geld dieser Saison, das bei der Wahl sofort in die Kasse ging (nicht in den Spieltagsbuchungen). */
export function dauerkartenSchonInKasse(gameState: GameState, teamId: string): number {
  if (!arenaAktiv(gameState)) return 0;
  const stand = holeArenaStand(gameState, teamId);
  return stand.dauerkarten?.seasonId === stand.seasonId && stand.dauerkarten.sofort ? stand.dauerkarten.geld : 0;
}

/** Erwartete Tageskasse je Spieltag (Mittel ueber die Saison), fuer die erwartete Buchung der Finanzseite. */
export function ticketsErwartungJeSpieltag(gameState: GameState, teamId: string): number {
  if (!arenaAktiv(gameState)) return 0;
  const n = gameState.season?.matchdayIds?.length ?? 0;
  const heim = heimSpieltage(gameState, teamId).length;
  return n > 0 ? (erwartungJeHeimspiel(gameState, teamId) * heim) / n : 0;
}
