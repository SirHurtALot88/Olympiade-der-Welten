/**
 * FINANZ-VERGLEICH: DER EINE SLICE FUER FREMDE KASSEN (Nebel-Kasse, Schritt 1, 07.12.; Plan `docs/design/offene-punkte-backlog.md`
 * „Befund und Plan: fremde Kasse serverseitig", Inventur `docs/design/nebel-kasse-inventur-07-12.md`).
 *
 * `baueFinanzVergleich(gameState, viewerOwnerId, quelle?)` liefert je Team, was ein Betrachter von dessen Kasse (und Gehaltssumme)
 * sehen darf (Muster `baueSponsorUebersicht`):
 *  - EXAKT, wenn der Betrachter das Team steuert (`canOwnerManageTeam`, nie `teams[0]`, nie hart ein Benutzer) oder der Scouting-Nebel
 *    ausgeschaltet ist (`isScoutingNebelAus`);
 *  - sonst die Nebel-Stufe aus den vorhandenen Funktionen: Kasse als Spanne (`kasseSpanne`, Breite je Team und Saison fest),
 *    Gehaltssumme in 10er-Schritten (`gehaltsSpanne10`). Nie „~Zahl“ um den wahren Wert; bei fremden Teams steht der wahre Wert
 *    NICHT im Ergebnis (`wert` ist dort `null`).
 *
 * Sortieren und Filtern: `sortWert` ist bei fremden Teams die Mitte der angezeigten Spanne, also eine reine Funktion der Stufe.
 * Zwei fremde Teams, deren Spannen gleich sind, bleiben beim Sortieren gleich (Gleichstand: Reihenfolge nach Team-Id) und verraten
 * ihre wahre Reihenfolge nicht. `kasseRang` (1 = meiste Kasse, Rangregel) leitet sich aus `sortWert` ab, nie aus dem wahren Wert.
 *
 * Mehrspieler: bis zu drei Menschen; jeder sieht nur die Kassen seiner eigenen Teams exakt. Der Betrachter kommt vom Aufrufer
 * (`effectiveActiveOwnerId`), hier steht kein fester Name.
 *
 * Das Modul liest nur; es bucht nichts und beruehrt die Wertung nicht. Client-sicher (keine Server-Importe).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { canOwnerManageTeam, getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { formatSpanne, gehaltsSpanne10, kasseSpanne, spanneAusStufenwert, type GeldSpanne } from "@/lib/foundation/team-seiten-ansichten";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";

/** Was der Betrachter von EINEM Geldwert eines Teams sehen darf. */
export type GeldSicht = {
  /** true = exakt sichtbar (eigenes Team oder Nebel aus). */
  exakt: boolean;
  /** Der wahre Wert, NUR wenn `exakt`; bei fremden Teams immer `null`. */
  wert: number | null;
  /** Die Nebel-Stufe, NUR wenn nicht `exakt`. */
  spanne: GeldSpanne | null;
  /** Anzeigetext der Spanne („40–55“), `null` bei exakter Sicht (dort formatiert die Seite den Wert wie bisher). */
  spanneText: string | null;
  /** Schluessel zum Sortieren und Filtern: exakt der Wert, sonst die Mitte der Spanne (eine Funktion der Stufe, nie des wahren Werts). */
  sortWert: number;
};

export type FinanzVergleichZeile = {
  teamId: string;
  /** Der Betrachter steuert dieses Team. */
  eigen: boolean;
  kasse: GeldSicht | null;
  /** Summe der Jahresgehaelter, nur wenn die Quelle sie liefert. */
  gehalt: GeldSicht | null;
  /** Rang der Kasse unter allen Teams (1 = meiste Kasse), abgeleitet aus `kasse.sortWert`, Gleichstand nach Team-Id. */
  kasseRang: number | null;
};

export type FinanzVergleich = {
  viewerOwnerId: string | null;
  nebelAus: boolean;
  zeilen: FinanzVergleichZeile[];
  /** Zugriff je Team-Id. */
  byTeamId: ReadonlyMap<string, FinanzVergleichZeile>;
};

/** Eine einzelne Zeile (z. B. fuer eine Detailansicht): gleiche Regel wie `baueFinanzVergleich`, ohne Rang. */
export function finanzSichtFuerTeam(
  gameState: GameState,
  viewerOwnerId: string | null | undefined,
  teamId: string,
  werte: { kasse?: number | null; gehalt?: number | null },
  optionen: { vergangenheit?: boolean } = {},
): FinanzVergleichZeile {
  // Steht das Team im Marker des Servers (`nebelKasse`), hat der Server es fuer diese Sitzung als fremd behandelt: nie exakt anzeigen.
  const serverFremd = gameState.nebelKasse?.seasonId === (gameState.season?.id ?? "") && gameState.nebelKasse.teamIds.includes(teamId);
  const eigen = !serverFremd && steuertTeam(gameState, teamId, viewerOwnerId);
  // Abgeschlossene Saisons bleiben exakt (Chris, 07.12., Entscheidung b); die laufende Saison ist fuer fremde Teams genebelt.
  const exakt = eigen || isScoutingNebelAus(gameState) || optionen.vergangenheit === true;
  const seasonId = gameState.season?.id ?? "";
  // Hat der Server die Kasse dieses Teams schon durch die Stufenzahl ersetzt (`gameState.nebelKasse`), ist der Eingang die Mitte der Spanne.
  const alsStufe = !exakt && gameState.nebelKasse?.seasonId === seasonId && gameState.nebelKasse.teamIds.includes(teamId);
  const kasseSicht = (kasse: number) => nebelSicht(alsStufe ? spanneAusStufenwert(kasse, teamId, seasonId) : kasseSpanne(kasse, teamId, seasonId));
  return {
    teamId,
    eigen,
    kasse: istZahl(werte.kasse) ? (exakt ? exakteSicht(werte.kasse) : kasseSicht(werte.kasse)) : null,
    gehalt: istZahl(werte.gehalt) ? (exakt ? exakteSicht(werte.gehalt) : nebelSicht(gehaltsSpanne10(werte.gehalt))) : null,
    kasseRang: null,
  };
}

/** Woher die Zahlen kommen, wenn nicht `team.cash` (z. B. die Saisonzeile einer archivierten Saison). Liefert `null`/`undefined` = kein Wert. */
export type FinanzVergleichQuelle = {
  /** true: die Zahlen gehoeren zu einer abgeschlossenen Saison und bleiben exakt (Entscheidung Chris 07.12.). */
  vergangenheit?: boolean;
  kasse?: (teamId: string) => number | null | undefined;
  gehalt?: (teamId: string) => number | null | undefined;
};

function istZahl(wert: number | null | undefined): wert is number {
  return typeof wert === "number" && Number.isFinite(wert);
}

function exakteSicht(wert: number): GeldSicht {
  return { exakt: true, wert, spanne: null, spanneText: null, sortWert: wert };
}

function nebelSicht(spanne: GeldSpanne): GeldSicht {
  return { exakt: false, wert: null, spanne, spanneText: formatSpanne(spanne), sortWert: spanne.von + spanne.breite / 2 };
}

/** Darf der Betrachter dieses Team exakt sehen (steuert es)? Gleiche Regel wie Teams-Seiten und Shell-Kopfzeile. */
export function steuertTeam(gameState: GameState, teamId: string, viewerOwnerId: string | null | undefined): boolean {
  if (!viewerOwnerId) return false;
  return canOwnerManageTeam(getTeamControlSettings(gameState, teamId), viewerOwnerId);
}

export function baueFinanzVergleich(
  gameState: GameState,
  viewerOwnerId: string | null | undefined,
  quelle: FinanzVergleichQuelle = {},
): FinanzVergleich {
  const nebelAus = isScoutingNebelAus(gameState);
  const kasseVon = quelle.kasse ?? ((teamId: string) => gameState.teams.find((t) => t.teamId === teamId)?.cash);
  const zeilen = gameState.teams.map((team) =>
    finanzSichtFuerTeam(gameState, viewerOwnerId, team.teamId, { kasse: kasseVon(team.teamId), gehalt: quelle.gehalt?.(team.teamId) }, { vergangenheit: quelle.vergangenheit }),
  );

  // Rang aus der Stufe, nie aus dem wahren Wert: sortWert absteigend, Gleichstand nach Team-Id.
  const mitKasse = zeilen.filter((z) => z.kasse != null).sort((a, b) => (b.kasse as GeldSicht).sortWert - (a.kasse as GeldSicht).sortWert || a.teamId.localeCompare(b.teamId));
  mitKasse.forEach((z, i) => {
    z.kasseRang = i + 1;
  });

  return {
    viewerOwnerId: viewerOwnerId ?? null,
    nebelAus,
    zeilen,
    byTeamId: new Map(zeilen.map((z) => [z.teamId, z] as const)),
  };
}
