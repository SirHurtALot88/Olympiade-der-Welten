/**
 * BASKETBALL-REGEL "DEFENSE" JE SPIELTAG (28.11., Konzept docs/design/basketball-konzept-28-11.md, Bau und Messung
 * docs/design/basketball-bau-28-11.md).
 *
 * Chris am 27.11.: Defense soll gezaehlt werden und zaehlen (Blocks, Steals, enge Deckung), Help Defense soll eine
 * defensive Rolle sein (nicht jeder Dreier von ueberall), Ausdauer soll muede und verwundbar machen. Der Motor fuehrt dafuer
 * ein Paket (xStop-Gutschrift, Rollen mit Primaer-/Nebenweg ueber FELDSPIEL_ROLLEN, Ballverlust-Arten, "ausser Puste" mit
 * Konter) hinter EINEM Stempel; "puste" ist der Stand vom 22.11. (Puste-Regel ohne Defense) und bleibt als Rueckweg.
 *
 * UMSTELLUNG WIE BEI DEN SKALEN (nicht wie bei der Puste): ein NEUES Spiel bekommt die Regel ab Saison 1; ein laufender
 * Spielstand behaelt "puste" bis zum naechsten Saisonwechsel (die Spieler-Werte und damit PP/E1 aendern sich mit der Regel,
 * eine halbe Saison mit zwei Massstaeben waere nicht vergleichbar). Der Stempel `seasonState.basketballRegel` ist trotzdem
 * eine Wechselliste wie `basketballPuste`, damit die NOTBREMSE (`puste-sofort`) ab dem naechsten gewerteten Spieltag
 * zurueckschalten kann; gebuchte Spieltage behalten ihre Regel fuer immer (gezeigt = gebucht).
 *
 * EINE QUELLE FUER ALLE WEGE: `basketballFormatFuer(gameState, matchdayId)` verbindet Puste- und Defense-Regel zu dem einen
 * Wert, der im Kader-Umschlag als `formatByDisciplineId.basketball` zu Host, Chromium-Runner und Node-Motor reist:
 *   "alt"      Puste-Regel alt (vor dem 22.11.) -- dann gibt es auch keine Defense-Regel
 *   "neu"      Puste-Regel vom 22.11. ohne Defense (= Regel "puste")
 *   "defense"  Puste-Regel plus Defense-Regel (Stand 28.11.)
 *   "rang"     Defense-Regel plus Rangtreue-Paket (07.12.); der Motor faehrt es auch, wenn der Wert fehlt (Sonden)
 * Der Eingabe-Hash des Vorlaufs bekommt `basketballRegel: "defense"` nur dann dazu (bestehende Hashes bleiben gleich).
 *
 * SCHALTER `OLY_BASKETBALL_REGEL` (Server; im Browser `NEXT_PUBLIC_OLY_BASKETBALL_REGEL`):
 *   nicht gesetzt | "rang" | "an"           Regel "rang" fuer neue Spiele/Saisons (Standard seit 07.12.)
 *   "defense"                              Rueckweg auf die Regel vom 28.11. (neue Saisons); "defense-sofort" = Notbremse dorthin
 *   "puste" | "alt" | "aus" | "0"           Rueckweg: neue Saisons rechnen wieder "puste"; die laufende Saison bleibt
 *   "puste-sofort" | "aus-sofort"           Notbremse: ab dem naechsten gewerteten Spieltag "puste"
 * Der vorhandene Schalter `OLY_BASKETBALL_PUSTE=alt` bleibt der zweite Rueckweg (schaltet beides ab).
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import { basketballPusteFuer } from "@/lib/resolve/basketball-puste";
import { spielzeitAnkerVariante } from "@/lib/resolve/spielzeit-regel";

export type BasketballRegel = "puste" | "defense" | "rang";
export type BasketballFormat = "alt" | "neu" | "defense" | "rang";

export type BasketballRegelWechsel = { ab: string | null; format: BasketballRegel };

export type BasketballRegelStempel = {
  /** Die Saison, fuer die der Stempel gilt. Ein Stempel einer anderen Saison zaehlt nicht. */
  seasonId: string;
  /** `wechsel[0].ab` ist null (ab Saisonbeginn); jeder weitere Eintrag gilt ab seinem Spieltag (nur Notbremse). */
  wechsel: BasketballRegelWechsel[];
};

/**
 * REGEL "RANG" (07.12., docs/design/basketball-rho-sym-07-12.md): die Defense-Regel plus Rangtreue-Paket (Rebound-Gerangel naeher an der Eignung,
 * Beteiligungsboden der Pass-Lotterie nur fuer Unterbeteiligte). Seitdem die Vorgabe; "defense" ist der Rueckweg.
 */
export const BASKETBALL_REGEL_VORGABE: BasketballRegel = "rang";

export type BasketballRegelSchalter = { regel: BasketballRegel; sofort: boolean };

function leseSchalter(wert: string | undefined): BasketballRegelSchalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "puste-sofort" || w === "aus-sofort" || w === "alt-sofort") return { regel: "puste", sofort: true };
  if (w === "puste" || w === "alt" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return { regel: "puste", sofort: false };
  // REGEL "RANG" (07.12.): "defense" ist der Rueckweg auf die Regel vom 28.11., "defense-sofort" die Notbremse dorthin.
  if (w === "defense-sofort") return { regel: "defense", sofort: true };
  if (w === "defense") return { regel: "defense", sofort: false };
  return { regel: "rang", sofort: false };
}

/** Die Regel, die der Schalter verlangt. Browser-Variante zuerst, dann Server. */
export function basketballRegelSchalter(): BasketballRegelSchalter {
  return (
    leseSchalter(process.env.NEXT_PUBLIC_OLY_BASKETBALL_REGEL) ??
    leseSchalter(process.env.OLY_BASKETBALL_REGEL) ?? { regel: BASKETBALL_REGEL_VORGABE, sofort: false }
  );
}

type RegelQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId" | "matchdayResults"> & { basketballRegel?: BasketballRegelStempel | null }) | null;
      season?: { id?: string; matchdayIds?: readonly string[] } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: RegelQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

function gueltigerStempel(gameState: RegelQuelle): BasketballRegelStempel | null {
  const stempel = gameState?.seasonState?.basketballRegel;
  const seasonId = saisonIdVon(gameState);
  if (!stempel || !seasonId || stempel.seasonId !== seasonId || !Array.isArray(stempel.wechsel) || stempel.wechsel.length === 0) {
    return null;
  }
  return stempel;
}

/**
 * Der Stempel, den der Spielstand nach dem Laden bzw. Buchen traegt. Rein; `null` ohne bekannte Saison.
 *   - kein Stempel dieser Saison, nichts gewertet (neues Spiel / Saisonwechsel): die Schalter-Regel ab Saisonbeginn
 *   - kein Stempel, aber schon gewertet (laufender Spielstand von vor dem 28.11.): "puste" fuer die ganze Saison
 *     (Notbremse ohnehin "puste")
 *   - vorhandener Stempel: bleibt; nur die Notbremse haengt ab dem naechsten ungewerteten Spieltag "puste" an
 */
export function basketballRegelStempelNachLaden(
  gameState: RegelQuelle,
  schalter: BasketballRegelSchalter = basketballRegelSchalter(),
): BasketballRegelStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const gebucht = new Set(
    (gameState?.seasonState?.matchdayResults ?? []).filter((r) => r.seasonId === seasonId).map((r) => r.matchdayId),
  );
  const ids = gameState?.season?.matchdayIds ?? [];
  const naechster = ids.find((id) => !gebucht.has(id)) ?? null;
  const vorhanden = gueltigerStempel(gameState);
  if (!vorhanden) {
    return { seasonId, wechsel: [{ ab: null, format: gebucht.size === 0 ? schalter.regel : "puste" }] };
  }
  const letzter = vorhanden.wechsel[vorhanden.wechsel.length - 1];
  // Notbremse nur RUECKWAERTS: "puste-sofort" auf "puste", "defense-sofort" von "rang" auf "defense" (nie von "puste" auf "defense").
  const ziel = schalter.regel;
  const rueckwaerts = ziel === "puste" ? letzter.format !== "puste" : ziel === "defense" && letzter.format === "rang";
  if (!schalter.sofort || !rueckwaerts || !naechster) return vorhanden;
  // Notbremse: kein gewerteter Spieltag seit dem letzten Wechsel -> den letzten Wechsel ersetzen statt stapeln.
  if (letzter.ab === naechster || (letzter.ab === null && gebucht.size === 0)) {
    return { seasonId, wechsel: [...vorhanden.wechsel.slice(0, -1), { ab: letzter.ab, format: ziel }] };
  }
  return { seasonId, wechsel: [...vorhanden.wechsel, { ab: naechster, format: ziel }] };
}

/**
 * LADE-MIGRATION und BUCHUNG (save-repository.ts, legacy-matchday-result-apply-service.ts): setzt bzw. ergaenzt
 * `seasonState.basketballRegel`. Rein und idempotent; gibt dasselbe Objekt zurueck, wenn sich nichts aendert. Nur Battle-Spielstaende.
 */
export function stempleBasketballRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(
  gameState: T,
): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = basketballRegelStempelNachLaden(gameState as RegelQuelle);
  if (!neu) return gameState;
  const alt = gameState.seasonState.basketballRegel;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, basketballRegel: neu } };
}

/**
 * DIE DEFENSE-REGEL EINES SPIELTAGS. Mit gueltigem Stempel: der letzte Wechsel, dessen Spieltag nicht nach `matchdayId`
 * liegt. Ohne Stempel: dieselbe Regel auf dem Stempel, den die Migration setzen wuerde.
 */
export function basketballRegelFuer(gameState: RegelQuelle, matchdayId?: string | null): BasketballRegel {
  const stempel = gueltigerStempel(gameState) ?? basketballRegelStempelNachLaden(gameState);
  if (!stempel) return basketballRegelSchalter().regel;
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
 * DER WERT IM KADER-UMSCHLAG (`formatByDisciplineId.basketball`): Puste-Regel und Defense-Regel in einem. Ohne Puste-Regel
 * ("alt") gibt es auch keine Defense-Regel -- der Motor schaltet sie dann ebenfalls ab.
 */
export function basketballFormatFuer(
  gameState: RegelQuelle & Parameters<typeof basketballPusteFuer>[0],
  matchdayId?: string | null,
): BasketballFormat {
  if (basketballPusteFuer(gameState, matchdayId) === "alt") return "alt";
  const regel = basketballRegelFuer(gameState, matchdayId);
  return regel === "rang" ? "rang" : regel === "defense" ? "defense" : "neu";
}

/**
 * E1-/PP-ANKER "rangAlt" (07.12.): ein Spieltag mit der Defense-Regel (ohne Rang-Paket) liest die Anker von vor "rang" -- aber nur mit der
 * neuen Spielzeit. "defense" mit der alten Spielzeit bucht wie vor "rang" die `spielzeitAlt`-Anker (laufende Spielstaende aendern ihre
 * Werte nicht). Gleiche Reihenfolge wie die PP-Seite (`arena-pp-referenz.ts`, `battle-mode-arena-team-points.ts`, `ArenaHudErlebnis.tsx`).
 */
export function basketballRangAltAnker(
  gameState: RegelQuelle & Parameters<typeof basketballPusteFuer>[0] & Parameters<typeof spielzeitAnkerVariante>[0],
  matchdayId?: string | null,
): boolean {
  return basketballFormatFuer(gameState, matchdayId) === "defense" && spielzeitAnkerVariante(gameState, "basketball", matchdayId) !== "spielzeitAlt";
}
