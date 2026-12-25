/**
 * MARKTWERT FUER DEN BROWSER (M3, Stempel `marktwertModell`): der Schritt der Auslieferung (`foundation-browser-state-cache.ts`), der jedem Betrachter SEINEN Marktwert je Spieler
 * mitgibt (`player.marktwertAnzeige`, Regeln in `marktwert-anzeige.ts`) und das Buch (`seasonState.marktwertBuch`: gezeigter Wert, Zielwert, Staerke zu Saisonbeginn) NICHT
 * ausliefert, weil daraus verdeckte Staerken fremder Spieler abzulesen waeren (Nebel). Gerechnet wird auf dem vollen Spielstand; der Browser bekommt nur die Anzeige.
 *
 * Mit Stempel `marktwertNebel` (Chris 21.12.): eigene Spieler exakt, fremde als Spanne je Wissensstufe des Betrachters (je besser gescoutet, desto enger; sehr junge Ungescoutete breiter).
 * Ohne den Stempel (alte Spiele, Rueckweg) sind alle genau (seit #2822). Ohne Stempel `marktwertModell` (oder bei der Notbremse) bleibt alles unveraendert. Reine Funktion; der Rueckweg in den
 * Spielstand streicht das Feld wieder (`rehydrateGameStateAfterCompactPut`), das Buch kommt aus dem Spielstand zurueck.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { fremdeTeamIds } from "@/lib/finance/nebel-kasse-filter";
import { marktwertAnzeigeText, marktwertAnzeigeVon, type MwAnzeige } from "@/lib/marktwert/marktwert-anzeige";
import { marktwertBuchVon, marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";
import { formatTransfermarktCurrency } from "@/lib/market/transfermarkt-formatting-contract";
import { marktwertNebelAktivFuer } from "@/lib/resolve/marktwert-nebel";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";
import { scoutFundWissensStufe } from "@/lib/scouting/scout-auftraege";

export function marktwertFuerBrowser<T extends GameState>(quelle: GameState, gebaut: T, ownerId?: string | null, erstellerId?: string | null): T {
  if (!marktwertModellAktivFuer(quelle as never)) return gebaut;
  const wahre = new Map<string, Player>(quelle.players.map((p) => [p.id, p] as const));
  const ohneBuch = { ...gebaut.seasonState, marktwertBuch: undefined };
  // Der Verlauf je Spieltag fährt nur an Spielern mit, deren Wert dieser Betrachter exakt kennt.
  const buch = marktwertBuchVon(quelle);
  const verlaufVon = (id: string) => {
    const werte = buch && buch.saison === quelle.season.id ? buch.verlauf?.[id] : undefined;
    return werte?.length ? { marktwertVerlauf: { tage: (buch!.tage ?? []).slice(-werte.length), werte } } : {};
  };
  // Ohne Stempel `marktwertNebel`: alle genau (wie seit #2822).
  if (!marktwertNebelAktivFuer(quelle as never)) {
    const players = gebaut.players.map((p) => ({ ...p, ...verlaufVon(p.id), marktwertAnzeige: marktwertAnzeigeVon(marktwertFuer(quelle, wahre.get(p.id) ?? (p as Player))) }));
    return { ...gebaut, players, seasonState: ohneBuch };
  }
  const fremd = new Set(fremdeTeamIds(quelle, ownerId, erstellerId));
  const eigeneTeams = quelle.teams.filter((t) => !fremd.has(t.teamId)).map((t) => t.teamId);
  const eigeneSpieler = new Set((quelle.rosters ?? []).filter((r) => eigeneTeams.includes(r.teamId)).map((r) => r.playerId));
  const nebelAus = isScoutingNebelAus(quelle);
  const players = gebaut.players.map((p) => {
    const w = wahre.get(p.id) ?? (p as Player);
    const exakt = nebelAus || eigeneSpieler.has(p.id);
    // Wissensstufe des Betrachters: das Beste aus seinen eigenen Teams (nie hart `teams[0]`).
    const stufe = exakt ? 0 : eigeneTeams.reduce((m, teamId) => Math.max(m, scoutFundWissensStufe(quelle, teamId, p.id)), 0);
    const alter = exakt ? null : alterVonSpieler(quelle as never, p.id);
    return { ...p, ...(exakt ? verlaufVon(p.id) : {}), marktwertAnzeige: marktwertAnzeigeVon(marktwertFuer(quelle, w), mitSpannenSaat(quelle, p.id), { exakt, stufe, alter }) };
  });
  return { ...gebaut, players, seasonState: ohneBuch };
}

/**
 * DER Marktwert, wie ihn ein Team sieht (Scouting: Fundliste, Report, Wunschliste und der Marktwert-Filter der Auftraege): die ausgelieferte Anzeige (Browser), sonst dieselbe Rechnung
 * wie im Markt (Server). Nie der verdeckte Leistungswert (`player.marketValue`): sonst zeigte oder filterte das Scouting genauer als Markt und Profil. Sortieren und Filtern nehmen `von`.
 */
export function marktwertSichtVon(gameState: GameState, teamId: string | null | undefined, spieler: Player): MwAnzeige {
  if (spieler.marktwertAnzeige) return spieler.marktwertAnzeige;
  const vonTeam = teamId ? marktwertAnzeigeFuerTeam(gameState, teamId, spieler) : null;
  return vonTeam ?? marktwertAnzeigeVon(marktwertFuer(gameState, spieler));
}

/** Die Anzeige mit Einheit: „6,4 C“ oder, verschleiert, „6 bis 12 C“. */
export const marktwertSichtText = (a: MwAnzeige): string => (a.exakt ? formatTransfermarktCurrency(a.von) : `${marktwertAnzeigeText(a, 0)} C`);

/**
 * Die Marktwert-Anzeige EINES Teams fuer EINEN Spieler (Markt-Liste, Draft-Brett, Verhandlung): dieselbe Rechnung wie in `marktwertFuerBrowser`, damit Liste und Profil dieselbe Spanne zeigen.
 * `null` ohne Stempel `marktwertNebel` (dann zeigt die Liste wie bisher die Zahl). Eigene Spieler und „Nebel aus“ exakt, sonst eine Spanne nach der Wissensstufe dieses Teams.
 */
export function marktwertAnzeigeFuerTeam(quelle: GameState, teamId: string, spieler: Player): MwAnzeige | null {
  if (!marktwertModellAktivFuer(quelle as never) || !marktwertNebelAktivFuer(quelle as never)) return null;
  const mw = marktwertFuer(quelle, spieler);
  const eigen = (quelle.rosters ?? []).some((r) => r.teamId === teamId && r.playerId === spieler.id);
  if (eigen || isScoutingNebelAus(quelle)) return marktwertAnzeigeVon(mw);
  return marktwertAnzeigeVon(mw, mitSpannenSaat(quelle, spieler.id), { exakt: false, stufe: scoutFundWissensStufe(quelle, teamId, spieler.id), alter: alterVonSpieler(quelle as never, spieler.id) });
}
