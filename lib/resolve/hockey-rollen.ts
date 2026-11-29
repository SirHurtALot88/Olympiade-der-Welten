/**
 * HOCKEY-ROLLEN JE SPIELTAG (28.11., Konzept docs/design/rollen-wirkung-hockey-28-11.md, Bau und Messung
 * docs/design/hockey-rollen-bau-28-11.md).
 *
 * Chris am 28.11.: ab drei Spielern je Team steht ein Torwart, bei zwei gibt es einen Offensiven und einen Defensiven, und
 * jeder Spieler verhaelt sich nach seiner Rolle (Help Defense wie im Basketball) -- „ob ich den als scorer playmaker oder
 * defensive menace einsetze muss sich ja auswirken“. Der Motor fuehrt dafuer ein Paket hinter EINEM Stempel: Abwehr-Kanal im
 * Spielerwert (xGV = verhinderte erwartete Tore, erwartete Vorlagen, Steals/Blocks/Checks halb als Erwartung) und Rollen-
 * Verhalten ueber FELDSPIEL_ROLLEN.hockey. "neu" ist der Stand vom 22.11. (Torwart-Regel ohne Rollen) und bleibt Rueckweg.
 *
 * UMSTELLUNG WIE BEI DER BASKETBALL-REGEL: ein NEUES Spiel bekommt die Regel ab Saison 1; ein laufender Spielstand behaelt
 * "neu" bis zum naechsten Saisonwechsel (die Spieler-Werte und damit PP/E1 aendern sich mit der Regel). Der Stempel
 * `seasonState.hockeyRollen` ist eine Wechselliste, damit die NOTBREMSE (`alt-sofort`) ab dem naechsten gewerteten Spieltag
 * zurueckschalten kann; gebuchte Spieltage behalten ihre Regel fuer immer (gezeigt = gebucht).
 *
 * EINE QUELLE FUER ALLE WEGE: `hockeyFormatFuer(gameState, matchdayId)` verbindet Torwart- und Rollen-Regel zu dem einen
 * Wert, der im Kader-Umschlag als `formatByDisciplineId.hockey` zu Host, Chromium-Runner und Node-Motor reist:
 *   "alt"     Torwart-Regel alt (vor dem 22.11.) -- dann gibt es auch keine Rollen-Regel
 *   "neu"     Torwart-Regel vom 22.11. ohne Rollen
 *   "rollen"  Torwart-Regel plus Rollen-Regel
 * Der Eingabe-Hash des Vorlaufs bekommt `hockeyRollen: "rollen"` nur dann dazu (bestehende Hashes bleiben gleich).
 *
 * SCHALTER `OLY_HOCKEY_ROLLEN` (Server; im Browser `NEXT_PUBLIC_OLY_HOCKEY_ROLLEN`):
 *   nicht gesetzt | "rollen" | "an"         neue Regel fuer neue Spiele/Saisons (Standard seit 28.11.)
 *   "alt" | "neu" | "aus" | "0"             Rueckweg: neue Saisons rechnen wieder ohne Rollen; die laufende Saison bleibt
 *   "alt-sofort" | "aus-sofort"             Notbremse: ab dem naechsten gewerteten Spieltag ohne Rollen
 * Der vorhandene Schalter `OLY_HOCKEY_TORWART=alt` bleibt der zweite Rueckweg (schaltet beides ab).
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import { hockeyTorwartFuer } from "@/lib/resolve/hockey-torwart";

export type HockeyRollenRegel = "neu" | "rollen";
export type HockeyFormat = "alt" | "neu" | "rollen";

export type HockeyRollenWechsel = { ab: string | null; format: HockeyRollenRegel };

export type HockeyRollenStempel = {
  /** Die Saison, fuer die der Stempel gilt. Ein Stempel einer anderen Saison zaehlt nicht. */
  seasonId: string;
  /** `wechsel[0].ab` ist null (ab Saisonbeginn); jeder weitere Eintrag gilt ab seinem Spieltag (nur Notbremse). */
  wechsel: HockeyRollenWechsel[];
};

export const HOCKEY_ROLLEN_VORGABE: HockeyRollenRegel = "rollen";

export type HockeyRollenSchalter = { regel: HockeyRollenRegel; sofort: boolean };

function leseSchalter(wert: string | undefined): HockeyRollenSchalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "alt-sofort" || w === "aus-sofort" || w === "neu-sofort") return { regel: "neu", sofort: true };
  if (w === "alt" || w === "neu" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return { regel: "neu", sofort: false };
  return { regel: "rollen", sofort: false };
}

/** Die Regel, die der Schalter verlangt. Browser-Variante zuerst, dann Server. */
export function hockeyRollenSchalter(): HockeyRollenSchalter {
  return (
    leseSchalter(process.env.NEXT_PUBLIC_OLY_HOCKEY_ROLLEN) ??
    leseSchalter(process.env.OLY_HOCKEY_ROLLEN) ?? { regel: HOCKEY_ROLLEN_VORGABE, sofort: false }
  );
}

type RegelQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId" | "matchdayResults"> & { hockeyRollen?: HockeyRollenStempel | null }) | null;
      season?: { id?: string; matchdayIds?: readonly string[] } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: RegelQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

function gueltigerStempel(gameState: RegelQuelle): HockeyRollenStempel | null {
  const stempel = gameState?.seasonState?.hockeyRollen;
  const seasonId = saisonIdVon(gameState);
  if (!stempel || !seasonId || stempel.seasonId !== seasonId || !Array.isArray(stempel.wechsel) || stempel.wechsel.length === 0) {
    return null;
  }
  return stempel;
}

/**
 * Der Stempel, den der Spielstand nach dem Laden bzw. Buchen traegt. Rein; `null` ohne bekannte Saison.
 *   - kein Stempel dieser Saison, nichts gewertet (neues Spiel / Saisonwechsel): die Schalter-Regel ab Saisonbeginn
 *   - kein Stempel, aber schon gewertet (laufender Spielstand von vor dem 28.11.): "neu" fuer die ganze Saison
 *   - vorhandener Stempel: bleibt; nur die Notbremse haengt ab dem naechsten ungewerteten Spieltag "neu" an
 */
export function hockeyRollenStempelNachLaden(
  gameState: RegelQuelle,
  schalter: HockeyRollenSchalter = hockeyRollenSchalter(),
): HockeyRollenStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const gebucht = new Set(
    (gameState?.seasonState?.matchdayResults ?? []).filter((r) => r.seasonId === seasonId).map((r) => r.matchdayId),
  );
  const ids = gameState?.season?.matchdayIds ?? [];
  const naechster = ids.find((id) => !gebucht.has(id)) ?? null;
  const vorhanden = gueltigerStempel(gameState);
  if (!vorhanden) {
    return { seasonId, wechsel: [{ ab: null, format: gebucht.size === 0 ? schalter.regel : "neu" }] };
  }
  const letzter = vorhanden.wechsel[vorhanden.wechsel.length - 1];
  if (!schalter.sofort || letzter.format === "neu" || !naechster) return vorhanden;
  // Notbremse: kein gewerteter Spieltag seit dem letzten Wechsel -> den letzten Wechsel ersetzen statt stapeln.
  if (letzter.ab === naechster || (letzter.ab === null && gebucht.size === 0)) {
    return { seasonId, wechsel: [...vorhanden.wechsel.slice(0, -1), { ab: letzter.ab, format: "neu" }] };
  }
  return { seasonId, wechsel: [...vorhanden.wechsel, { ab: naechster, format: "neu" }] };
}

/**
 * LADE-MIGRATION und BUCHUNG (save-repository.ts, legacy-matchday-result-apply-service.ts): setzt bzw. ergaenzt
 * `seasonState.hockeyRollen`. Rein und idempotent; gibt dasselbe Objekt zurueck, wenn sich nichts aendert. Nur Battle-Spielstaende.
 */
export function stempleHockeyRollen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(
  gameState: T,
): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = hockeyRollenStempelNachLaden(gameState as RegelQuelle);
  if (!neu) return gameState;
  const alt = gameState.seasonState.hockeyRollen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, hockeyRollen: neu } };
}

/**
 * DIE ROLLEN-REGEL EINES SPIELTAGS. Mit gueltigem Stempel: der letzte Wechsel, dessen Spieltag nicht nach `matchdayId`
 * liegt. Ohne Stempel: dieselbe Regel auf dem Stempel, den die Migration setzen wuerde.
 */
export function hockeyRollenFuer(gameState: RegelQuelle, matchdayId?: string | null): HockeyRollenRegel {
  const stempel = gueltigerStempel(gameState) ?? hockeyRollenStempelNachLaden(gameState);
  if (!stempel) return hockeyRollenSchalter().regel;
  const ids = gameState?.season?.matchdayIds ?? [];
  const hier = matchdayId ? ids.indexOf(matchdayId) : -1;
  let format = stempel.wechsel[0].format;
  for (const w of stempel.wechsel.slice(1)) {
    const ab = w.ab ? ids.indexOf(w.ab) : -1;
    if (hier < 0 || (ab >= 0 && hier >= ab)) format = w.format;
  }
  return format;
}

/**
 * DER WERT IM KADER-UMSCHLAG (`formatByDisciplineId.hockey`): Torwart-Regel und Rollen-Regel in einem. Ohne Torwart-Regel
 * ("alt") gibt es auch keine Rollen-Regel -- der Motor schaltet sie dann ebenfalls ab.
 */
export function hockeyFormatFuer(
  gameState: RegelQuelle & Parameters<typeof hockeyTorwartFuer>[0],
  matchdayId?: string | null,
): HockeyFormat {
  if (hockeyTorwartFuer(gameState, matchdayId) === "alt") return "alt";
  return hockeyRollenFuer(gameState, matchdayId) === "rollen" ? "rollen" : "neu";
}
