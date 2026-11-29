/**
 * HOCKEY-MODUS JE SAISON: FELDSPIEL ODER SHOOTOUT (29.11., Konzept docs/design/hockey-shootout-konzept-29-11.md, Bau und
 * Messung docs/design/hockey-shootout-bau-29-11.md).
 *
 * Chris am 29.11. zum Shootout-Konzept: „bau das, alles mit deinen Empfehlungen“. Empfohlen (Konzept 6.2): der Spielplan
 * entscheidet je Saison fuer die ganze Liga (ligaweite Ereignisse treffen alle Teams gleich), Saison 1 eines neuen Spiels
 * bleibt Feldspiel, der Shootout kommt ab Saison 2 etwa jede zweite bis dritte Saison.
 *
 * WELCHE SAISON: deterministisch aus der Saisonnummer (aus der Saison-Id "season-N", sonst Zahl der Saison-Abbilder + 1):
 * Shootout in den Saisons N >= 2 mit N mod 5 = 2 oder 4 -- also Saison 2, 4, 7, 9, 12, 14 ... (Abstand abwechselnd 2 und 3).
 * WERTUNGSMODUS IM SHOOTOUT: Team-Score ist der Standard; jede dritte Shootout-Saison (7, 14, ...) laeuft als Solo-Duelle
 * (Schuetze i gegen Schuetze i nach Toren, Torwart gegen Torwart nach Gegentoren). Hockey ist damit im Shootout die
 * Disziplin mit beiden Modi; im Feldspiel bleibt es fest Team-Score (lib/resolve/wertungs-modus.ts).
 *
 * UMSTELLUNG WIE BEI DEN ANDEREN STEMPELN: ein NEUES Spiel bekommt die Regel ab Saison 1 (dort ist sie „Feld“, s. oben); ein
 * laufender Spielstand behaelt das Feldspiel bis zum naechsten Saisonwechsel. Der Stempel `seasonState.hockeyModus` ist eine
 * Wechselliste, damit die NOTBREMSE (`aus-sofort`) ab dem naechsten gewerteten Spieltag zurueckschalten kann; gebuchte
 * Spieltage behalten ihren Modus fuer immer (gezeigt = gebucht).
 *
 * EINE QUELLE FUER ALLE WEGE: `hockeyModusFuer(gameState, matchdayId)`. Im Kader-Umschlag reist der Shootout als
 * `formatByDisciplineId.hockeyModus = "shootout"` (nur dann -- ein Feldspiel-Umschlag bleibt byte-gleich), der Solo-Modus als
 * `formatByDisciplineId.wertungsModus.hockey = "solo"`; der Eingabe-Hash bekommt `hockeyModus: "shootout"` nur im Shootout.
 * `hockeyRegelFuer()` verbindet Modus und Torwart-/Rollen-Regel zu dem Wert, den PP-Referenz, C2-/E1-Anker und HUD lesen.
 *
 * SCHALTER `OLY_HOCKEY_MODUS` (Server; im Browser `NEXT_PUBLIC_OLY_HOCKEY_MODUS`):
 *   nicht gesetzt | "spielplan" | "an"      Spielplan wie oben (Standard seit 29.11.)
 *   "feld" | "spiel" | "aus" | "alt" | "0"  Rueckweg: neue Saisons nie Shootout; die laufende Saison bleibt, wie sie gestempelt ist
 *   "aus-sofort" | "feld-sofort"            Notbremse: ab dem naechsten gewerteten Spieltag Feldspiel
 *   "shootout"                              Testhebel: JEDE neue Saison Shootout (auch Saison 1), Wertung Team-Score
 * Messhebel im Motor: `window.__arena.hockeyModus("shootout"|"feld"|obj|null)`.
 *
 * FORMAT-VARIANTEN JE SPIEL (29.11., lib/resolve/format-varianten.ts, docs/design/format-varianten-bau-29-11.md): in einer Saison,
 * die je Spiel zieht (`seasonState.formatVarianten.quelle === "spiel"`), ersetzt die Ziehung je Spiel den Saisonplan oben:
 * `hockeyModusFuer` liest `formatVarianteFuer(gameState, "hockey", matchdayId)`, der Shootout-Modus (Team/Solo) kommt aus dem
 * Saison-Modus des Format-Stempels. `seasonState.hockeyModus` wird in solchen Saisons nicht mehr gestempelt; in einer Saison
 * ohne Ziehung (laufende Saison beim Einfuehren, Schalter `OLY_FORMAT_VARIANTEN=aus`) gilt alles hier unveraendert.
 *
 * Rein, synchron, ohne node:-Importe (laeuft auch im Browser).
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import { hockeyFormatFuer, type HockeyFormat } from "@/lib/resolve/hockey-rollen";
import { formatSaisonWertung, formatVarianteFuer, formatVariantenSaison } from "@/lib/resolve/format-varianten";

export type HockeyModus = "feld" | "shootout";
export type HockeyShootoutWertung = "team" | "solo";
/** Der Wert fuer PP-Referenz, C2-/E1-Anker und HUD: die Regel des Feldspiels oder "shootout". */
export type HockeyRegel = HockeyFormat | "shootout";

export type HockeyModusWechsel = { ab: string | null; modus: HockeyModus };

export type HockeyModusStempel = {
  /** Die Saison, fuer die der Stempel gilt. Ein Stempel einer anderen Saison zaehlt nicht. */
  seasonId: string;
  /** `wechsel[0].ab` ist null (ab Saisonbeginn); jeder weitere Eintrag gilt ab seinem Spieltag (nur Notbremse). */
  wechsel: HockeyModusWechsel[];
  /** Wertungsmodus der Shootout-Spieltage dieser Saison. */
  wertung: HockeyShootoutWertung;
};

export type HockeyModusSchalter = { art: "spielplan" | "feld" | "shootout"; sofort: boolean };

function leseSchalter(wert: string | undefined): HockeyModusSchalter | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "aus-sofort" || w === "feld-sofort" || w === "spiel-sofort" || w === "alt-sofort") return { art: "feld", sofort: true };
  if (w === "feld" || w === "spiel" || w === "aus" || w === "alt" || w === "0" || w === "false" || w === "nein" || w === "off") {
    return { art: "feld", sofort: false };
  }
  if (w === "shootout" || w === "immer") return { art: "shootout", sofort: false };
  return { art: "spielplan", sofort: false };
}

/** Was der Schalter verlangt. Browser-Variante zuerst, dann Server. */
export function hockeyModusSchalter(): HockeyModusSchalter {
  return (
    leseSchalter(process.env.NEXT_PUBLIC_OLY_HOCKEY_MODUS) ??
    leseSchalter(process.env.OLY_HOCKEY_MODUS) ?? { art: "spielplan", sofort: false }
  );
}

/** Saisonnummer aus "season-N"; sonst `null`. */
export function saisonNummerAusId(seasonId: string | null | undefined): number | null {
  const m = /season-(\d+)/.exec(String(seasonId ?? ""));
  if (!m) return null;
  const n = Number.parseInt(m[1]!, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Ist Saison N laut Spielplan eine Shootout-Saison? N >= 2 und N mod 5 in {2, 4}: 2, 4, 7, 9, 12, 14 ... */
export function istShootoutSaison(nummer: number | null | undefined): boolean {
  if (typeof nummer !== "number" || !Number.isFinite(nummer) || nummer < 2) return false;
  const r = Math.round(nummer) % 5;
  return r === 2 || r === 4;
}

/** Die wievielte Shootout-Saison (1-basiert) Saison N ist; 0, wenn sie keine ist. */
export function shootoutSaisonZaehler(nummer: number | null | undefined): number {
  if (!istShootoutSaison(nummer)) return 0;
  let k = 0;
  for (let n = 2; n <= Math.round(nummer as number); n += 1) if (istShootoutSaison(n)) k += 1;
  return k;
}

/** Wertungsmodus einer Shootout-Saison: Team-Score, jede dritte Shootout-Saison Solo-Duelle. */
export function shootoutWertungFuerSaison(nummer: number | null | undefined): HockeyShootoutWertung {
  const k = shootoutSaisonZaehler(nummer);
  return k > 0 && k % 3 === 0 ? "solo" : "team";
}

type ModusQuelle =
  | {
      seasonState?:
        | (Pick<SeasonState, "seasonId" | "matchdayResults"> & {
            hockeyModus?: HockeyModusStempel | null;
            seasonSnapshots?: readonly unknown[] | null;
          })
        | null;
      season?: { id?: string; matchdayIds?: readonly string[] } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: ModusQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

/** Saisonnummer des Spielstands: aus der Saison-Id, sonst Zahl der Saison-Abbilder + 1. */
export function saisonNummerVon(gameState: ModusQuelle): number | null {
  const ausId = saisonNummerAusId(saisonIdVon(gameState));
  if (ausId != null) return ausId;
  const snaps = gameState?.seasonState?.seasonSnapshots;
  return Array.isArray(snaps) ? snaps.length + 1 : null;
}

function gueltigerStempel(gameState: ModusQuelle): HockeyModusStempel | null {
  const stempel = gameState?.seasonState?.hockeyModus;
  const seasonId = saisonIdVon(gameState);
  if (!stempel || !seasonId || stempel.seasonId !== seasonId || !Array.isArray(stempel.wechsel) || stempel.wechsel.length === 0) {
    return null;
  }
  return stempel;
}

/**
 * Der Stempel, den der Spielstand nach dem Laden bzw. Buchen traegt. Rein; `null` ohne bekannte Saison.
 *   - kein Stempel dieser Saison, nichts gewertet (neues Spiel / Saisonwechsel): Spielplan bzw. Schalter ab Saisonbeginn
 *   - kein Stempel, aber schon gewertet (laufender Spielstand von vor dem 29.11.): "feld" fuer die ganze Saison
 *   - vorhandener Stempel: bleibt; nur die Notbremse haengt ab dem naechsten ungewerteten Spieltag "feld" an
 */
export function hockeyModusStempelNachLaden(
  gameState: ModusQuelle,
  schalter: HockeyModusSchalter = hockeyModusSchalter(),
): HockeyModusStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const gebucht = new Set(
    (gameState?.seasonState?.matchdayResults ?? []).filter((r) => r.seasonId === seasonId).map((r) => r.matchdayId),
  );
  const ids = gameState?.season?.matchdayIds ?? [];
  const naechster = ids.find((id) => !gebucht.has(id)) ?? null;
  const vorhanden = gueltigerStempel(gameState);
  if (!vorhanden) {
    const nummer = saisonNummerVon(gameState);
    if (gebucht.size > 0 || schalter.art === "feld") return { seasonId, wechsel: [{ ab: null, modus: "feld" }], wertung: "team" };
    if (schalter.art === "shootout") return { seasonId, wechsel: [{ ab: null, modus: "shootout" }], wertung: "team" };
    const shootout = istShootoutSaison(nummer);
    return { seasonId, wechsel: [{ ab: null, modus: shootout ? "shootout" : "feld" }], wertung: shootout ? shootoutWertungFuerSaison(nummer) : "team" };
  }
  const letzter = vorhanden.wechsel[vorhanden.wechsel.length - 1]!;
  if (!schalter.sofort || letzter.modus === "feld" || !naechster) return vorhanden;
  if (letzter.ab === naechster || (letzter.ab === null && gebucht.size === 0)) {
    return { ...vorhanden, wechsel: [...vorhanden.wechsel.slice(0, -1), { ab: letzter.ab, modus: "feld" }] };
  }
  return { ...vorhanden, wechsel: [...vorhanden.wechsel, { ab: naechster, modus: "feld" }] };
}

/**
 * LADE-MIGRATION und BUCHUNG (save-repository.ts, legacy-matchday-result-apply-service.ts): setzt bzw. ergaenzt
 * `seasonState.hockeyModus`. Rein und idempotent; gibt dasselbe Objekt zurueck, wenn sich nichts aendert. Nur Battle-Spielstaende.
 */
export function stempleHockeyModus<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(
  gameState: T,
): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  // FORMAT-VARIANTEN (29.11.): eine Saison mit Ziehung je Spiel braucht keinen Hockey-Saisonplan.
  if (formatVariantenSaison(gameState as Parameters<typeof formatVariantenSaison>[0])) return gameState;
  const neu = hockeyModusStempelNachLaden(gameState as ModusQuelle);
  if (!neu) return gameState;
  const alt = (gameState.seasonState as { hockeyModus?: HockeyModusStempel | null }).hockeyModus;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, hockeyModus: neu } };
}

/**
 * DER HOCKEY-MODUS EINES SPIELTAGS -- die einzige Abfrage. Mit gueltigem Stempel: der letzte Wechsel, dessen Spieltag nicht
 * nach `matchdayId` liegt (ohne `matchdayId`: der zuletzt gueltige). Ohne Stempel: der Stempel, den die Migration setzen
 * wuerde. Nur Battle-Spielstaende kennen den Shootout.
 */
export function hockeyModusFuer(gameState: ModusQuelle, matchdayId?: string | null): HockeyModus {
  if (gameState?.scenarioMeta?.gameMode !== "battle") return "feld";
  // FORMAT-VARIANTEN (29.11.): in einer Saison mit Ziehung je Spiel entscheidet die Ziehung (inkl. Notbremse).
  if (formatVariantenSaison(gameState as Parameters<typeof formatVariantenSaison>[0])) {
    return formatVarianteFuer(gameState as Parameters<typeof formatVarianteFuer>[0], "hockey", matchdayId) === "shootout" ? "shootout" : "feld";
  }
  const stempel = gueltigerStempel(gameState) ?? hockeyModusStempelNachLaden(gameState);
  if (!stempel) return "feld";
  const ids = gameState?.season?.matchdayIds ?? [];
  const hier = matchdayId ? ids.indexOf(matchdayId) : -1;
  let modus = stempel.wechsel[0]!.modus;
  for (const w of stempel.wechsel.slice(1)) {
    const ab = w.ab ? ids.indexOf(w.ab) : -1;
    if (hier < 0 || (ab >= 0 && hier >= ab)) modus = w.modus;
  }
  return modus;
}

/** Der Wertungsmodus des Hockeys an diesem Spieltag: im Shootout laut Stempel, im Feldspiel immer Team-Score. */
export function hockeyWertungFuer(gameState: ModusQuelle, matchdayId?: string | null): HockeyShootoutWertung {
  if (hockeyModusFuer(gameState, matchdayId) !== "shootout") return "team";
  // FORMAT-VARIANTEN (29.11.): der Saison-Modus des Shootouts steht im Format-Stempel (einmal je Saison gezogen).
  if (formatVariantenSaison(gameState as Parameters<typeof formatVariantenSaison>[0])) {
    return formatSaisonWertung(gameState as Parameters<typeof formatSaisonWertung>[0], "hockey");
  }
  const stempel = gueltigerStempel(gameState) ?? hockeyModusStempelNachLaden(gameState);
  return stempel?.wertung === "solo" ? "solo" : "team";
}

/**
 * DER TEIL DES KADER-UMSCHLAGS: `{ hockeyModus: "shootout" }` nur im Shootout (ein Feldspiel-Umschlag bleibt byte-gleich).
 * Der Solo-Modus reist ueber `wertungsModus.hockey` (lib/resolve/wertungs-modus.ts, `wertungsModusFuer`).
 */
export function hockeyModusUmschlag(gameState: ModusQuelle, matchdayId?: string | null): { hockeyModus?: "shootout" } {
  return hockeyModusFuer(gameState, matchdayId) === "shootout" ? { hockeyModus: "shootout" } : {};
}

/**
 * DIE REGEL FUER PP-REFERENZ, C2-/E1-ANKER UND HUD: "shootout" im Shootout, sonst die Torwart-/Rollen-Regel des Feldspiels
 * (`hockeyFormatFuer`, wird hereingereicht, damit diese Datei ohne Zyklus bleibt).
 */
export function hockeyRegelAus(modus: HockeyModus, format: HockeyFormat): HockeyRegel {
  return modus === "shootout" ? "shootout" : format;
}

/** `hockeyRegelAus(hockeyModusFuer(...), hockeyFormatFuer(...))` in einem Aufruf -- fuer Buchung, Vorschau und HUD. */
export function hockeyRegelFuer(
  gameState: ModusQuelle & Parameters<typeof hockeyFormatFuer>[0],
  matchdayId?: string | null,
): HockeyRegel {
  return hockeyRegelAus(hockeyModusFuer(gameState, matchdayId), hockeyFormatFuer(gameState, matchdayId));
}
