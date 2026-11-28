/**
 * WERTUNG "EIN MASS" JE SPIELTAG (0b/0h, 28.11., docs/design/wertung-ein-mass-28-11.md).
 *
 * Chris, woertlich (Fechten, Arena "UNENTSCHIEDEN — 3 : 3 · BAHNEN", gebucht als Sieg nach Treffern): „unentschieden ist
 * unentschieden da gibt es dann keinen sieg nach punkten, gibt ja entweder nach punkten oder nach matchups". Und zum
 * Zeitfahren (5 gegen 6 Fahrer, Sieg ueber die kleinere Zeitsumme): zeitgewertete Team-Disziplinen werden nach der SUMME
 * DER PUNKTE gewertet, Zeiten nur Info, ein fehlender Fahrer zaehlt 0.
 *
 * Regel "neu" (im Motor, `einMassNeu()` in public/mockups/battle-mode.engine.js): je Disziplin genau EIN Wertungsmass, das
 * die Arena zeigt und die Buchung liest; Gleichstand = Remis, kein verdeckter Tiebreak ueber ein zweites Mass.
 *   - Fechten: Bahnen 1/½/0 (Treffergleichstand auf einer Bahn = ½ : ½, keine Degen-Prioritaet), nicht Treffersumme.
 *   - Tennis: Plaetze nach dem sichtbaren Punktestand (Punktgleichstand = ½), Doppel = ein Rubber.
 *   - Zeitfahren: Punktesumme der Fahrer (fehlender Fahrer = 0), Zeitsummen nur Info.
 *   - Gewichtheben: 3 : 3 der Duelle bleibt Remis (kein Gesamt-kg-Tiebreak).
 *   - Breaking (Tag-Team): Gleichstand der Verbliebenen bleibt Remis (kein Rest-HP-Zuschlag).
 * Regel "alt": der Stand vor dem 28.11. (Rueckweg).
 *
 * GEZEIGT = GEBUCHT, AUCH FUER SCHON GEWERTETE SPIELTAGE -- dasselbe Muster wie `breaking-format.ts`: die Regel steht IM
 * SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.wertungEinMass`); gebuchte Spieltage behalten ihre Regel.
 *
 * AB WANN (bewusst konfigurierbar, weil es Fehlerbehebungen sind): neues Spiel ab Saison 1; ein laufender Spielstand
 * standardmaessig AB DEM NAECHSTEN NOCH NICHT GEWERTETEN SPIELTAG (`OLY_WERTUNG_EIN_MASS_AB=spieltag`, Vorgabe). Mit
 * `OLY_WERTUNG_EIN_MASS_AB=saison` rechnet eine schon begonnene Saison in der alten Regel zu Ende, die neue gilt ab dem
 * naechsten Saisonwechsel (Muster der uebrigen Regel-Stempel).
 *
 * EINE QUELLE FUER ALLE WEGE: Host, Chromium-Runner und Node-Motor lesen `wertungEinMassFuer(gameState, matchdayId)` und
 * reichen es im Kader-Umschlag als `formatByDisciplineId.einMass` an den Motor (lib/resolve/climbing-format.ts
 * `arenaFormatByDisciplineId`); der Wert steht ausserdem im Eingabe-Hash des Vorlaufs (lib/battle/arena-eingabe-hash.ts)
 * und waehlt die E1-Anker (Fechten nach Bahnen bzw. nach Treffern, lib/resolve/ergebnis-skala.ts).
 *
 * SCHALTER `OLY_WERTUNG_EIN_MASS` (Server; im Browser `NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS`):
 *   nicht gesetzt | "neu" | "an"                     neue Regel (Standard seit 28.11.)
 *   "alt" | "aus" | "0" | "false"                    ab dem naechsten gewerteten Spieltag (bzw. mit `..._AB=saison` ab der
 *                                                    naechsten Saison) wieder die alte Regel; gebuchte Spieltage bleiben.
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";

export type WertungEinMass = "alt" | "neu";

export type WertungEinMassWechsel = { ab: string | null; regel: WertungEinMass };

export type WertungEinMassStempel = {
  /** Die Saison, fuer die der Stempel gilt. Ein Stempel einer anderen Saison zaehlt nicht. */
  seasonId: string;
  /** `wechsel[0].ab` ist null (ab Saisonbeginn); jeder weitere Eintrag gilt ab seinem Spieltag. */
  wechsel: WertungEinMassWechsel[];
};

/** Ab wann eine geaenderte Regel in einer schon begonnenen Saison greift. */
export type WertungEinMassAb = "spieltag" | "saison";

export const WERTUNG_EIN_MASS_VORGABE: WertungEinMass = "neu";
export const WERTUNG_EIN_MASS_AB_VORGABE: WertungEinMassAb = "spieltag";

/** Disziplinen, deren Mannschaftsergebnis die Regel aendert (sie bekommen `einMass` im Kader-Umschlag). */
export const WERTUNG_EIN_MASS_DISZIPLINEN: ReadonlySet<string> = new Set(["fechten", "tennis", "time-trial", "gewichtheben", "breaking"]);

function leseSchalter(wert: string | undefined): WertungEinMass | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "alt" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return "alt";
  return "neu";
}

function leseAb(wert: string | undefined): WertungEinMassAb | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "saison" || w === "season" || w === "naechste-saison") return "saison";
  return "spieltag";
}

/** Die Regel, die der Schalter fuer kuenftige Spieltage verlangt. Browser-Variante zuerst, dann Server. */
export function wertungEinMassSchalter(): WertungEinMass {
  return (
    leseSchalter(process.env.NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS) ??
    leseSchalter(process.env.OLY_WERTUNG_EIN_MASS) ??
    WERTUNG_EIN_MASS_VORGABE
  );
}

/** Ab wann eine geaenderte Regel in einer laufenden Saison greift (`OLY_WERTUNG_EIN_MASS_AB`). */
export function wertungEinMassAbSchalter(): WertungEinMassAb {
  return (
    leseAb(process.env.NEXT_PUBLIC_OLY_WERTUNG_EIN_MASS_AB) ??
    leseAb(process.env.OLY_WERTUNG_EIN_MASS_AB) ??
    WERTUNG_EIN_MASS_AB_VORGABE
  );
}

type RegelQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId" | "matchdayResults"> & { wertungEinMass?: WertungEinMassStempel | null }) | null;
      season?: { id?: string; matchdayIds?: readonly string[] } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: RegelQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

function gueltigerStempel(gameState: RegelQuelle): WertungEinMassStempel | null {
  const stempel = gameState?.seasonState?.wertungEinMass;
  const seasonId = saisonIdVon(gameState);
  if (!stempel || !seasonId || stempel.seasonId !== seasonId || !Array.isArray(stempel.wechsel) || stempel.wechsel.length === 0) {
    return null;
  }
  return stempel;
}

/**
 * Der Stempel, den der Spielstand nach dem Laden traegt: vorhandener Stempel plus (falls der Schalter etwas anderes
 * verlangt) ein Wechsel ab dem ersten noch nicht gewerteten Spieltag -- oder, mit `ab = "saison"`, erst zur naechsten
 * Saison. Rein; `null`, wenn es fuer diese Saison nichts zu stempeln gibt (keine Saison bekannt).
 */
export function wertungEinMassStempelNachLaden(
  gameState: RegelQuelle,
  schalter: WertungEinMass = wertungEinMassSchalter(),
  ab: WertungEinMassAb = wertungEinMassAbSchalter(),
): WertungEinMassStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const gebucht = new Set(
    (gameState?.seasonState?.matchdayResults ?? []).filter((r) => r.seasonId === seasonId).map((r) => r.matchdayId),
  );
  const ids = gameState?.season?.matchdayIds ?? [];
  const naechster = ids.find((id) => !gebucht.has(id)) ?? null;
  const vorhanden = gueltigerStempel(gameState);
  if (!vorhanden) {
    // Neue Saison (nichts gewertet): die Regel des Schalters ab Saisonbeginn.
    if (gebucht.size === 0) return { seasonId, wechsel: [{ ab: null, regel: schalter }] };
    // Spielstand von vor dem 28.11.: die gebuchten Spieltage liefen "alt".
    if (schalter === "alt" || !naechster || ab === "saison") return { seasonId, wechsel: [{ ab: null, regel: "alt" }] };
    return { seasonId, wechsel: [{ ab: null, regel: "alt" }, { ab: naechster, regel: schalter }] };
  }
  const letzter = vorhanden.wechsel[vorhanden.wechsel.length - 1]!;
  if (letzter.regel === schalter || !naechster) return vorhanden;
  // Kein gewerteter Spieltag seit dem letzten Wechsel: der letzte Wechsel wird ersetzt statt gestapelt.
  if (letzter.ab === naechster || (letzter.ab === null && gebucht.size === 0)) {
    return { seasonId, wechsel: [...vorhanden.wechsel.slice(0, -1), { ab: letzter.ab, regel: schalter }] };
  }
  // Saison schon begonnen und `ab = saison`: die laufende Saison rechnet in ihrer Regel zu Ende.
  if (ab === "saison") return vorhanden;
  return { seasonId, wechsel: [...vorhanden.wechsel, { ab: naechster, regel: schalter }] };
}

/**
 * LADE-MIGRATION (save-repository.ts) und Buchung (legacy-matchday-result-apply-service.ts): setzt bzw. ergaenzt
 * `seasonState.wertungEinMass`. Rein und idempotent; gibt dasselbe Objekt zurueck, wenn sich nichts aendert. Nur
 * Battle-Spielstaende.
 */
export function stempleWertungEinMass<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(
  gameState: T,
): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = wertungEinMassStempelNachLaden(gameState as RegelQuelle);
  if (!neu) return gameState;
  const alt = (gameState.seasonState as { wertungEinMass?: WertungEinMassStempel | null }).wertungEinMass;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, wertungEinMass: neu } };
}

/**
 * DIE REGEL EINES SPIELTAGS. Mit gueltigem Stempel: der letzte Wechsel, dessen Spieltag nicht nach `matchdayId` liegt
 * (unbekannter Spieltag: der zuletzt gueltige). Ohne Stempel (Spielstand vor der Lade-Migration, Manager-Spielstand):
 * dieselbe Regel auf dem Stempel, den die Migration setzen wuerde.
 */
export function wertungEinMassFuer(gameState: RegelQuelle, matchdayId?: string | null): WertungEinMass {
  const stempel = gueltigerStempel(gameState) ?? wertungEinMassStempelNachLaden(gameState);
  if (!stempel) return wertungEinMassSchalter();
  const ids = gameState?.season?.matchdayIds ?? [];
  const hier = matchdayId ? ids.indexOf(matchdayId) : -1;
  let regel = stempel.wechsel[0]!.regel;
  for (const w of stempel.wechsel.slice(1)) {
    const abIdx = w.ab ? ids.indexOf(w.ab) : -1;
    if (hier < 0 || (abIdx >= 0 && hier >= abIdx)) regel = w.regel;
  }
  return regel;
}
