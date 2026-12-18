/**
 * REGEL-STEMPEL-KERN (05.12., docs/regeln/regel-stempel-vorlage.md).
 *
 * Fast jede Spielregel mit "alt"/"neu"-Rueckweg trug dieselben rund 120 Zeilen: Wechselliste im Spielstand
 * (`seasonState.<feld>`), Schalter aus der Umgebung, Lade-Migration, Lesefunktion je Spieltag. Hier steht dieser
 * Teil EINMAL. Eine Regel ruft `definiereRegelStempel(...)` und reicht die Funktionen unter ihrem eigenen Namen weiter;
 * nur die Dokumentation und die Regel-Werte bleiben in ihrer Datei.
 *
 * Gleiche Semantik wie `basketball-puste.ts` und `hockey-torwart.ts` vor der Umstellung (Tests unveraendert gruen):
 * `wechsel[0]` gilt ab Saisonbeginn, jeder weitere ab seinem Spieltag `ab`; gebuchte Spieltage behalten ihren Wert.
 *
 * SCHALTER (je Regel `NEXT_PUBLIC_<env>` zuerst, dann `<env>`):
 *   nicht gesetzt        -> `vorgabe`
 *   "alt" | "aus" | "0" | "false" | "nein" | "off" | "standard" (plus `zusatzAltWoerter`) -> `altWert`
 *   alles andere         -> `neuWert` (mit `neuWoerter`: nur diese Woerter -> `neuWert`, alles andere -> `altWert`)
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";

export type RegelWechsel<V extends string> = { ab: string | null; format: V };

export type RegelStempel<V extends string> = {
  /** Die Saison, fuer die der Stempel gilt. Ein Stempel einer anderen Saison zaehlt nicht. */
  seasonId: string;
  /** `wechsel[0].ab` ist null (ab Saisonbeginn); jeder weitere Eintrag gilt ab seinem Spieltag. */
  wechsel: Array<RegelWechsel<V>>;
};

export type RegelStempelQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId" | "matchdayResults"> & Record<string, unknown>) | null;
      season?: { id?: string; matchdayIds?: readonly string[] } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

export type RegelStempelConfig<V extends string> = {
  /** Feldname unter `seasonState`, z. B. "basketballPuste". */
  feld: string;
  /** Server-Variable, z. B. "OLY_BASKETBALL_PUSTE"; im Browser gilt `NEXT_PUBLIC_` davor. */
  envName: string;
  /** Wert der alten Regel (Rueckweg). */
  altWert: V;
  /** Wert der neuen Regel; alles, was kein Rueckweg-Wort ist, bedeutet diesen. */
  neuWert: V;
  /** Wert, wenn kein Schalter gesetzt ist. */
  vorgabe: V;
  /** Weitere Woerter, die den Rueckweg meinen (zusaetzlich zu alt/aus/0/false/nein/off/standard). */
  zusatzAltWoerter?: readonly string[];
  /**
   * Strenge Lesart (18.12., Takeshi-Pool): sind hier Woerter angegeben, bedeuten NUR diese den `neuWert`; jedes andere nicht leere
   * Wort (auch ein Tippfehler) bedeutet den `altWert`. Ohne Angabe gilt die alte Lesart "alles andere = neuWert" (alle bisherigen Regeln).
   */
  neuWoerter?: readonly string[];
  /**
   * Standard false (13.12., Fehler O8): JEDER Spielstand bekommt den Stempel, auch ausserhalb des Battle-Modus; sonst las
   * `fuer()` dort bei jedem Aufruf neu aus dem Schalter und ein gebuchter Spieltag konnte nachtraeglich seinen Wert wechseln.
   * true = die Regel gilt NUR im Battle-Modus: ein Nicht-Battle-Spielstand bekommt den eindeutigen Stempel "gilt nicht"
   * (`altWert` ab Saisonbeginn), und `fuer()` antwortet dort ohne Stempel ebenfalls `altWert` (nie der Schalter).
   */
  nurBattle?: boolean;
  /**
   * Regel greift erst ab dem NAECHSTEN Saisonwechsel (07.12., Transfer-Bilanz): ein laufender Spielstand ohne Stempel
   * bleibt fuer die ganze laufende Saison auf `altWert` und wechselt nie mitten in der Saison auf `neuWert`. Der Rueckweg
   * (`altWert`) und ein schon gesetzter Stempel wirken wie sonst; ein mitten in der Saison gesetzter Rueckweg ("aus") kehrt bei danach
   * leerem Schalter ebenfalls erst am Saisonwechsel zu `neuWert` zurueck (nicht schon am naechsten Spieltag). Standard: false.
   */
  neuErstAbSaisonwechsel?: boolean;
};

const ALT_WOERTER = ["alt", "aus", "0", "false", "nein", "off", "standard"];

export function definiereRegelStempel<V extends string>(cfg: RegelStempelConfig<V>) {
  const altWoerter = new Set([...ALT_WOERTER, ...(cfg.zusatzAltWoerter ?? []).map((w) => w.toLowerCase())]);
  const neuWoerter = cfg.neuWoerter ? new Set(cfg.neuWoerter.map((w) => w.toLowerCase())) : null;
  const nurBattle = cfg.nurBattle === true;
  const istBattle = (gs: RegelStempelQuelle): boolean => gs?.scenarioMeta?.gameMode === "battle";

  function leseSchalter(wert: string | undefined): V | null {
    const w = (wert ?? "").trim().toLowerCase();
    if (w === "") return null;
    if (neuWoerter) return neuWoerter.has(w) && !altWoerter.has(w) ? cfg.neuWert : cfg.altWert;
    return altWoerter.has(w) ? cfg.altWert : cfg.neuWert;
  }

  /** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. Browser-Variante zuerst, dann Server. */
  function schalter(): V {
    return leseSchalter(process.env[`NEXT_PUBLIC_${cfg.envName}`]) ?? leseSchalter(process.env[cfg.envName]) ?? cfg.vorgabe;
  }

  const saisonIdVon = (gs: RegelStempelQuelle): string | null => gs?.seasonState?.seasonId ?? gs?.season?.id ?? null;

  function gueltigerStempel(gs: RegelStempelQuelle): RegelStempel<V> | null {
    const stempel = gs?.seasonState?.[cfg.feld] as RegelStempel<V> | null | undefined;
    const seasonId = saisonIdVon(gs);
    if (!stempel || !seasonId || stempel.seasonId !== seasonId || !Array.isArray(stempel.wechsel) || stempel.wechsel.length === 0) {
      return null;
    }
    return stempel;
  }

  /**
   * Der Stempel, den der Spielstand nach dem Laden traegt: vorhandener Stempel plus (falls der Schalter etwas
   * anderes verlangt) ein Wechsel ab dem ersten noch nicht gewerteten Spieltag. Rein; `null` ohne bekannte Saison.
   */
  function stempelNachLaden(gs: RegelStempelQuelle, sw: V = schalter()): RegelStempel<V> | null {
    const seasonId = saisonIdVon(gs);
    if (!seasonId) return null;
    const gebucht = new Set((gs?.seasonState?.matchdayResults ?? []).filter((r) => r.seasonId === seasonId).map((r) => r.matchdayId));
    const ids = gs?.season?.matchdayIds ?? [];
    const naechster = ids.find((id) => !gebucht.has(id)) ?? null;
    const vorhanden = gueltigerStempel(gs);
    if (!vorhanden) {
      // Neue Saison (nichts gewertet) oder Spielstand von vor der Regel: gebuchte Spieltage liefen "alt".
      if (gebucht.size === 0 || sw === cfg.altWert || cfg.neuErstAbSaisonwechsel) {
        return { seasonId, wechsel: [{ ab: null, format: gebucht.size === 0 ? sw : cfg.altWert }] };
      }
      if (!naechster) return { seasonId, wechsel: [{ ab: null, format: cfg.altWert }] };
      return { seasonId, wechsel: [{ ab: null, format: cfg.altWert }, { ab: naechster, format: sw }] };
    }
    const letzter = vorhanden.wechsel[vorhanden.wechsel.length - 1];
    if (letzter.format === sw || !naechster) return vorhanden;
    // Erst ab Saisonwechsel: ein "alt" aus der Lade-Migration dieser Saison wird mitten in der Saison nie zu "neu".
    if (cfg.neuErstAbSaisonwechsel && sw === cfg.neuWert && gebucht.size > 0) return vorhanden;
    // Kein gewerteter Spieltag seit dem letzten Wechsel: der letzte Wechsel wird ersetzt statt gestapelt.
    if (letzter.ab === naechster || (letzter.ab === null && gebucht.size === 0)) {
      return { seasonId, wechsel: [...vorhanden.wechsel.slice(0, -1), { ab: letzter.ab, format: sw }] };
    }
    return { seasonId, wechsel: [...vorhanden.wechsel, { ab: naechster, format: sw }] };
  }

  /** Stempel "gilt nicht" fuer eine reine Battle-Regel in einem Nicht-Battle-Spielstand (ab Saisonbeginn `altWert`). */
  function giltNichtStempel(gs: RegelStempelQuelle): RegelStempel<V> | null {
    const seasonId = saisonIdVon(gs);
    return seasonId ? { seasonId, wechsel: [{ ab: null, format: cfg.altWert }] } : null;
  }

  /**
   * LADE-MIGRATION / NEUES SPIEL / SAISONWECHSEL: setzt bzw. ergaenzt `seasonState.<feld>`. Rein und idempotent;
   * gibt dasselbe Objekt zurueck, wenn sich nichts aendert.
   */
  function stemple<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
    if (!gameState?.seasonState) return gameState;
    const quelle = gameState as RegelStempelQuelle;
    const neu = nurBattle && !istBattle(quelle) ? giltNichtStempel(quelle) : stempelNachLaden(quelle);
    if (!neu) return gameState;
    const alt = (gameState.seasonState as unknown as Record<string, unknown>)[cfg.feld];
    if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
    return { ...gameState, seasonState: { ...gameState.seasonState, [cfg.feld]: neu } };
  }

  /**
   * DER WERT EINES SPIELTAGS. Mit gueltigem Stempel: der letzte Wechsel, dessen Spieltag nicht nach `matchdayId`
   * liegt (unbekannter Spieltag: der zuletzt gueltige). Ohne Stempel: der Wert auf dem Stempel, den die Migration setzen wuerde.
   */
  function fuer(gs: RegelStempelQuelle, matchdayId?: string | null): V {
    const stempel = gueltigerStempel(gs) ?? (nurBattle && !istBattle(gs) ? giltNichtStempel(gs) : stempelNachLaden(gs));
    if (!stempel) return nurBattle && !istBattle(gs) ? cfg.altWert : schalter();
    const ids = gs?.season?.matchdayIds ?? [];
    const hier = matchdayId ? ids.indexOf(matchdayId) : -1;
    let format = stempel.wechsel[0].format;
    for (const w of stempel.wechsel.slice(1)) {
      const ab = w.ab ? ids.indexOf(w.ab) : -1;
      if (hier < 0 || (ab >= 0 && hier >= ab)) format = w.format;
    }
    return format;
  }

  return { schalter, leseSchalter, stempelNachLaden, stemple, fuer };
}
