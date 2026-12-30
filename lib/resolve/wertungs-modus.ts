/**
 * WERTUNGSMODUS TEAM-SCORE / SOLO-DUELLE JE DISZIPLIN UND SAISON (28.11., docs/design/wertungsmodus-team-solo-28-11.md).
 *
 * Chris, woertlich: „gewichtheben – bitte auch beide varianten bauen aber klar und transparent immer nennen! das muss auch in
 * der einsatzliste klar sein ob eine diszi team score hat oder solo score 1v1 quasi. weil wenn nur 3 spieler dabei sind kann es
 * ja gar kein unentschieden geben! [...] Und wenn wir das für quasi alle diszis außer die 4er pods machen dann haben wir ne
 * menge variation und man könnte sagen pro season 8 als solo und 8 als team diszis oder so".
 *
 * ZWEI MODI, JE SPIEL GENAU EIN MASS (Regel „ein Mass", lib/resolve/wertung-ein-mass.ts):
 *   team  TEAM-SCORE   die Summe aller Spieler (kg, Punkte, Treffer, Platzpunkte ...); gleiche Summe = Remis.
 *   solo  SOLO-DUELLE  Paarungen 1 gegen 1; jede gewonnene Paarung 1, Gleichstand einer Paarung ½; mehr gewonnene Paarungen
 *                      gewinnt, gleich viele = Remis. Echte Duell-Disziplinen paaren Slot gegen Slot (Brett i gegen Brett i),
 *                      die uebrigen Platz 1 gegen Platz 1 usw. nach der eigenen Leistung im Spiel.
 *
 * EINE QUELLE: diese Datei. Die Tabelle (`WERTUNGS_MODUS_TABELLE`) und die Marken (`WERTUNGS_MODUS_MARKE`) spiegelt der Motor
 * (`WM_HEUTE`/`WM_BEIDE`/`WM_TEXT` in public/mockups/battle-mode.engine.js, ein Browser-Skript ohne Importe); der
 * Waechter-Test tests/wertungsmodus-team-solo.test.ts haelt beide gleich. Jede Anzeige (Einsatzliste, Saisonstand/Spielplan,
 * Spieltagswertung, Arena) liest die Texte ueber `wertungsModusAnzeige()`.
 *
 * GEZEIGT = GEBUCHT: der Modus steht IM SPIELSTAND (`seasonState.wertungsModi`, je Saison), gesetzt beim Anlegen eines Spiels
 * und beim Saisonwechsel (Lade-Migration `stempleWertungsModi`, Buchung). Host, Chromium-Runner und Node-Motor lesen
 * `wertungsModusFuer(gameState, disciplineId)` und reichen einen abweichenden Modus im Kader-Umschlag als
 * `formatByDisciplineId.wertungsModus` an den Motor (lib/resolve/climbing-format.ts `arenaFormatByDisciplineId`); derselbe Wert
 * steht im Eingabe-Hash des Vorlaufs und waehlt die E1-Anker (lib/resolve/ergebnis-skala.ts, Variante `modusAnders`).
 *
 * AB WANN: neues Spiel ab Saison 1; ein laufender Spielstand ab dem NAECHSTEN Saisonwechsel (eine schon begonnene Saison rechnet
 * mit der heutigen festen Zuordnung zu Ende). Rueckweg `OLY_WERTUNGSMODUS=aus` (Server; im Browser `NEXT_PUBLIC_…`): ab der
 * naechsten Saison wieder die heutige feste Zuordnung. Gestempelte Saisons behalten ihre Zuordnung.
 *
 * Rein, synchron, ohne node:-Importe (laeuft auch im Browser).
 */
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import { hockeyWertungFuer } from "@/lib/resolve/hockey-modus";
import {
  FORMAT_VARIANTEN,
  formatEintrag,
  formatErlaubtModus,
  formatSaisonWertung,
  formatVarianteFuer,
  formatVariantenRegieren,
} from "@/lib/resolve/format-varianten";

export type WertungsModus = "team" | "solo";

/** Die beiden Marken -- dieselben Woerter in Einsatzliste, Spielplan, Spieltagswertung und Arena (Motor `WM_TEXT`). */
export const WERTUNGS_MODUS_MARKE: Readonly<Record<WertungsModus, string>> = { team: "Team-Score", solo: "Solo-Duelle" };

export type WertungsModusEintrag = {
  /** Der Modus bis zum 28.11. (= Motor-Vorgabe ohne Umschlag, Fingerabdruck GESAMT). */
  heute: WertungsModus;
  /** Zulaessige Modi (rho >= 0,75 je Spiel UND der Modus ergibt im Motor einen sichtbaren, ehrlichen Stand). */
  zulaessig: readonly WertungsModus[];
  /** Was im Team-Score summiert wird. */
  teamMass: string;
  /** Kurze Einheit des Team-Scores fuer Ergebniszeilen ("kg", "Punkte", "Treffer"). */
  teamEinheit: string;
  /** Wie im Solo-Modus gepaart wird: Slot gegen Slot (echte Duelle) oder Platz gegen Platz (nach eigener Leistung). */
  soloPaarung: "slot" | "platz";
  /** Was eine Solo-Paarung entscheidet. */
  soloMass: string;
  /** Warum ein Modus ausgeschlossen ist (nur bei einem einzigen zulaessigen Modus). */
  ausschluss?: string;
};

/** TDM an einem Spieltag ohne Serie (Dauer-Regel alt/neu): ein Gefecht, gewertet nach dem Ausgang dieses Gefechts. */
const TDM_EINZELGEFECHT = {
  teamEinheit: "Gefecht",
  teamMass: "Ausgang des Gefechts (gespielt wird, bis ein Team ausgeschaltet ist)",
  ausschluss: "Ein gemeinsames Gefecht ohne Einzelwertung: das Ergebnis ist, welches Team das Gefecht gewinnt. Paarungen nach Schaden widersprächen dem sichtbaren Ausgang.",
} as const;

/** TDM im Format Respawn (13.12., lib/resolve/tdm-format.ts): 4:00 Spielzeit, gewertet nach Ausschaltungen. */
const TDM_RESPAWN = {
  teamEinheit: "Ausschaltungen",
  teamMass: "Ausschaltungen in 4:00, Rückkehr nach 5 s",
  ausschluss: "Ein gemeinsames Gefecht ohne Einzelwertung: das Ergebnis ist, welches Team mehr Ausschaltungen hat. Paarungen nach Schaden widersprächen dem sichtbaren Ausgang.",
} as const;

/**
 * Die sechzehn Disziplinen ausserhalb der Vierer-Pods (Mini-DM, Battlefield, Staffel, Takeshi's Castle laufen als Gruppe mit
 * Platzierung und kennen weder Team-Score noch Solo-Duelle gegen EINEN Gegner).
 */
export const WERTUNGS_MODUS_TABELLE: Readonly<Record<string, WertungsModusEintrag>> = {
  tdm: {
    // BEST OF 3 (01.12., Dauer-Regel neu2): drei bis fünf Gefechte, gewertet nach gewonnenen Gefechten (bei Gleichstand K.o.-Bilanz); ein Spieltag mit der aelteren Regel spielt ein Gefecht.
    heute: "team", zulaessig: ["team"], teamEinheit: "Gefechte", teamMass: "gewonnene Gefechte (Serie aus mindestens drei Gefechten, jedes bis ein Team ausgeschaltet ist)", soloPaarung: "platz", soloMass: "—",
    ausschluss: "Eine Serie gemeinsamer Gefechte ohne Einzelwertung: das Ergebnis ist, welches Team mehr Gefechte gewinnt (bei Gleichstand die Ausschaltungen). Paarungen nach Schaden widersprächen dem sichtbaren Ausgang.",
  },
  basketball: {
    heute: "team", zulaessig: ["team"], teamEinheit: "Punkte", teamMass: "Punkte", soloPaarung: "platz", soloMass: "—",
    ausschluss: "Mannschaftsspiel mit einer Anzeigetafel: Paarungen nach Boxscore könnten dem Spielstand widersprechen (87 : 79 gewonnen, Solo 2 : 3 verloren).",
  },
  football: {
    heute: "team", zulaessig: ["team"], teamEinheit: "Punkte", teamMass: "Punkte", soloPaarung: "platz", soloMass: "—",
    ausschluss: "Mannschaftsspiel mit einer Anzeigetafel (wie Basketball).",
  },
  // HOCKEY-SHOOTOUT (29.11., lib/resolve/hockey-modus.ts): im Feldspiel fest Team-Score; in einer Shootout-Saison waehlt der
  // Spielplan Team-Score (Standard) oder Solo-Duelle -- ausserhalb des 8-/8-Topfs der Wertungsmodi (der bleibt unveraendert).
  hockey: {
    heute: "team", zulaessig: ["team"], teamEinheit: "Tore", teamMass: "Tore", soloPaarung: "slot",
    soloMass: "Tore im eigenen 20-s-Fenster (Shootout; Torwart gegen Torwart nach Gegentoren)",
    ausschluss: "Mannschaftsspiel mit einer Anzeigetafel (wie Basketball); Torwart und Feldspieler sind nicht vergleichbar. Solo-Duelle nur im Shootout.",
  },
  breaking: {
    heute: "team", zulaessig: ["team"], teamEinheit: "Verbliebene", teamMass: "besiegte Gegner (K.o.-Kette)", soloPaarung: "slot", soloMass: "—",
    ausschluss: "Tag-Team-K.o.-Kette: wer aufgibt, ist raus; es zählt, welches Team am Ende noch Leute im Ring hat. Feste Paarungen gibt es im Format nicht.",
  },
  "speed-schach": {
    heute: "solo", zulaessig: ["solo"], teamEinheit: "Bretter", teamMass: "—", soloPaarung: "slot", soloMass: "Brett (Sieg 1, Remis ½)",
    ausschluss: "Schach kennt nur das Brettergebnis; eine Mannschaftssumme gäbe es nur aus der unsichtbaren Zugqualität.",
  },
  gewichtheben: { heute: "solo", zulaessig: ["solo", "team"], teamEinheit: "Sinclair", teamMass: "Zweikampf-Summe aller Heber in Sinclair (Hantel; in der Sandsack-Schicht Silo-kg)", soloPaarung: "slot", soloMass: "Zweikampf in Sinclair je Duell (Hantel; in der Sandsack-Schicht Silo-kg)" },
  tennis: { heute: "solo", zulaessig: ["solo", "team"], teamEinheit: "Punkte", teamMass: "gewonnene Ballwechsel aller Plätze", soloPaarung: "slot", soloMass: "Punkte je Platz (Doppel ein Platz)" },
  fechten: { heute: "solo", zulaessig: ["solo", "team"], teamEinheit: "Treffer", teamMass: "Treffer aller Bahnen", soloPaarung: "slot", soloMass: "Treffer je Bahn" },
  showcase: { heute: "team", zulaessig: ["team", "solo"], teamEinheit: "Punkte", teamMass: "Jurypunkte aller Acts", soloPaarung: "platz", soloMass: "Jurypunkte" },
  eiskunstlauf: { heute: "team", zulaessig: ["team", "solo"], teamEinheit: "Punkte", teamMass: "Wertungspunkte aller Läufer", soloPaarung: "platz", soloMass: "Wertungspunkte" },
  wettessen: { heute: "team", zulaessig: ["team", "solo"], teamEinheit: "Punkte", teamMass: "Esspunkte aller Esser", soloPaarung: "platz", soloMass: "Esspunkte" },
  "i-spy": { heute: "team", zulaessig: ["team", "solo"], teamEinheit: "Fundpunkte", teamMass: "Fundpunkte aller Sucher", soloPaarung: "platz", soloMass: "Fundpunkte" },
  spurt: { heute: "team", zulaessig: ["team", "solo"], teamEinheit: "Platzpunkte", teamMass: "Platzpunkte im gemeinsamen Feld", soloPaarung: "platz", soloMass: "Platz im Ziel" },
  climbing: { heute: "team", zulaessig: ["team", "solo"], teamEinheit: "Platzpunkte", teamMass: "Platzpunkte im gemeinsamen Feld", soloPaarung: "platz", soloMass: "Platz an der Wand" },
  "time-trial": { heute: "team", zulaessig: ["team", "solo"], teamEinheit: "Punkte", teamMass: "Punkte aller Fahrer", soloPaarung: "platz", soloMass: "Punkte je Fahrer" },
};

/** Disziplinen, die BEIDE Modi zulassen -- nur fuer sie wird je Saison gewaehlt. */
export const WERTUNGS_MODUS_BEIDE: readonly string[] = Object.entries(WERTUNGS_MODUS_TABELLE)
  .filter(([, e]) => e.zulaessig.length === 2)
  .map(([id]) => id);

/** Solo-Disziplinen, in denen eine einzelne Paarung nie unentschieden endet (eindeutige Plaetze): ungerade Zahl = kein Remis. */
/** Duell-Disziplinen, die "Bester gegen Besten" paaren (Basketball im Dreier-Shootout, Hockey im Shootout). */
const PAARUNG_NACH_STAERKE: ReadonlySet<string> = new Set(["fechten", "tennis", "speed-schach", "basketball", "hockey"]);
export const SOLO_OHNE_HALBE_PAARUNG: ReadonlySet<string> = new Set(["spurt", "climbing"]);

/** Chris: „pro season 8 als solo und 8 als team". Ziel fuer die Zahl der Solo-Disziplinen je Saison (von 16). */
export const WERTUNGS_MODUS_SOLO_ZIEL = 8;

export function wertungsModusHeute(disciplineId: string | null | undefined): WertungsModus | null {
  return (disciplineId && WERTUNGS_MODUS_TABELLE[disciplineId]?.heute) || null;
}

/** Die heutige feste Zuordnung aller sechzehn Disziplinen. */
export function wertungsModiHeute(): Record<string, WertungsModus> {
  return Object.fromEntries(Object.entries(WERTUNGS_MODUS_TABELLE).map(([id, e]) => [id, e.heute]));
}

/** FNV-1a 32 Bit -- stabil, ohne Laufzeitabhaengigkeit. */
function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * DIE ZUORDNUNG EINER SAISON, deterministisch aus der Saison-Id: Disziplinen mit nur einem zulaessigen Modus fest, die
 * uebrigen nach einem Hash aus Saison-Id und Disziplin gereiht; die ersten k werden Solo, der Rest Team -- k so, dass die
 * Saison insgesamt `WERTUNGS_MODUS_SOLO_ZIEL` (8 von 16) Solo-Disziplinen hat.
 */
export function waehleWertungsModi(seasonId: string): Record<string, WertungsModus> {
  const modi = wertungsModiHeute();
  const fest = Object.entries(WERTUNGS_MODUS_TABELLE).filter(([, e]) => e.zulaessig.length === 1);
  const festSolo = fest.filter(([, e]) => e.zulaessig[0] === "solo").length;
  for (const [id, e] of fest) modi[id] = e.zulaessig[0]!;
  const frei = [...WERTUNGS_MODUS_BEIDE].sort((a, b) => fnv1a(`${seasonId}|${a}`) - fnv1a(`${seasonId}|${b}`) || a.localeCompare(b));
  const k = Math.max(0, Math.min(frei.length, WERTUNGS_MODUS_SOLO_ZIEL - festSolo));
  frei.forEach((id, i) => {
    modi[id] = i < k ? "solo" : "team";
  });
  return modi;
}

export type WertungsModiStempel = {
  /** Die Saison, fuer die der Stempel gilt. Ein Stempel einer anderen Saison zaehlt nicht. */
  seasonId: string;
  /** "saison" = gewaehlt aus der Saison-Id; "heute" = die feste Zuordnung (laufende Saison beim Einfuehren, Schalter aus). */
  quelle: "saison" | "heute";
  modi: Record<string, WertungsModus>;
};

/** Ob der Schalter neue Saisons waehlen laesst (Standard) oder bei der heutigen Zuordnung bleibt (`OLY_WERTUNGSMODUS=aus`). */
export function wertungsModusSchalter(): "an" | "aus" {
  const lies = (w: string | undefined): "an" | "aus" | null => {
    const x = (w ?? "").trim().toLowerCase();
    if (x === "") return null;
    return x === "aus" || x === "0" || x === "false" || x === "nein" || x === "off" || x === "alt" || x === "heute" ? "aus" : "an";
  };
  return lies(process.env.NEXT_PUBLIC_OLY_WERTUNGSMODUS) ?? lies(process.env.OLY_WERTUNGSMODUS) ?? "an";
}

type ModusQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId" | "matchdayResults"> & { wertungsModi?: WertungsModiStempel | null }) | null;
      season?: { id?: string } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: ModusQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

function gueltigerStempel(gameState: ModusQuelle): WertungsModiStempel | null {
  const stempel = gameState?.seasonState?.wertungsModi;
  const seasonId = saisonIdVon(gameState);
  if (!stempel || !seasonId || stempel.seasonId !== seasonId || !stempel.modi || typeof stempel.modi !== "object") return null;
  return stempel;
}

/**
 * Der Stempel, den der Spielstand traegt: ein gueltiger Stempel bleibt; sonst neue Saison (nichts gewertet) -> Wahl aus der
 * Saison-Id (Schalter aus: heutige Zuordnung); eine schon begonnene Saison ohne Stempel (Spielstand von vor dem 28.11.) rechnet
 * mit der heutigen Zuordnung zu Ende. Rein; `null` ohne bekannte Saison.
 */
export function wertungsModiStempelNachLaden(
  gameState: ModusQuelle,
  schalter: "an" | "aus" = wertungsModusSchalter(),
): WertungsModiStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const vorhanden = gueltigerStempel(gameState);
  if (vorhanden) return vorhanden;
  const gebucht = (gameState?.seasonState?.matchdayResults ?? []).some((r) => r.seasonId === seasonId);
  if (gebucht || schalter === "aus") return { seasonId, quelle: "heute", modi: wertungsModiHeute() };
  return { seasonId, quelle: "saison", modi: waehleWertungsModi(seasonId) };
}

/**
 * LADE-MIGRATION (save-repository.ts) und Buchung (legacy-matchday-result-apply-service.ts): setzt `seasonState.wertungsModi`.
 * Rein und idempotent; gibt dasselbe Objekt zurueck, wenn sich nichts aendert. Nur Battle-Spielstaende.
 */
export function stempleWertungsModi<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(
  gameState: T,
): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = wertungsModiStempelNachLaden(gameState as ModusQuelle);
  if (!neu) return gameState;
  const alt = (gameState.seasonState as { wertungsModi?: WertungsModiStempel | null }).wertungsModi;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, wertungsModi: neu } };
}

/**
 * DER MODUS EINER DISZIPLIN IN DER LAUFENDEN SAISON -- die einzige Abfrage fuer Motor-Umschlag, Eingabe-Hash, E1-Anker und
 * Anzeige. `null` fuer Vierer-Pods und unbekannte Disziplinen. Nur Battle-Spielstaende waehlen; sonst die heutige Zuordnung.
 */
export function wertungsModusFuer(
  gameState: ModusQuelle,
  disciplineId: string | null | undefined,
  /** Hockey (Shootout) und Format-Varianten je Spiel; ohne: der aktuelle Spieltag bzw. der zuletzt gueltige Modus der Saison. */
  matchdayId?: string | null,
): WertungsModus | null {
  const heute = wertungsModusHeute(disciplineId);
  if (!heute || !disciplineId) return null;
  if (gameState?.scenarioMeta?.gameMode !== "battle") return heute;
  // HOCKEY-SHOOTOUT (29.11.): Solo-Duelle nur in einer Shootout-Saison, die der Spielplan als Solo gestempelt hat.
  if (disciplineId === "hockey") return hockeyWertungFuer(gameState as Parameters<typeof hockeyWertungFuer>[0], matchdayId);
  const stempel = gueltigerStempel(gameState) ?? wertungsModiStempelNachLaden(gameState);
  const m = stempel?.modi?.[disciplineId];
  let saison = m === "team" || m === "solo" ? (WERTUNGS_MODUS_TABELLE[disciplineId]!.zulaessig.includes(m) ? m : heute) : heute;
  // FORMAT-VARIANTEN (29.11., lib/resolve/format-varianten.ts): der Modus bleibt je Saison; erlaubt das gezogene Format dieses
  // Spiels ihn nicht, gilt Team-Score (eine Stelle: `formatErlaubtModus`). Bringt das Format MEHR Modi mit als die Disziplin im
  // Standard (Basketball-Dreier: Team und Solo), gilt der Saison-Modus aus dem Format-Stempel (wie beim Hockey-Shootout).
  const fq = gameState as Parameters<typeof formatVariantenRegieren>[0];
  if (!formatVariantenRegieren(fq, disciplineId, matchdayId)) return saison;
  const format = formatVarianteFuer(fq, disciplineId, matchdayId);
  const eintrag = formatEintrag(disciplineId, format);
  if (eintrag && FORMAT_VARIANTEN[disciplineId]?.soloAnteil && eintrag.modi.length > WERTUNGS_MODUS_TABELLE[disciplineId]!.zulaessig.length) {
    saison = formatSaisonWertung(fq, disciplineId);
  }
  return formatErlaubtModus(disciplineId, format, saison);
}

/**
 * Der Teil fuer den Kader-Umschlag (`formatByDisciplineId.wertungsModus`): NUR Disziplinen, deren Modus von der heutigen
 * Zuordnung abweicht -- ohne Abweichung `undefined`, damit Umschlag und Eingabe-Hash der heutigen Zuordnung byte-gleich bleiben.
 */
export function wertungsModusUmschlag(
  gameState: ModusQuelle,
  disziplinen: readonly string[],
  matchdayId?: string | null,
): Record<string, WertungsModus> | undefined {
  const aus: Record<string, WertungsModus> = {};
  for (const d of disziplinen) {
    const m = wertungsModusFuer(gameState, d, matchdayId);
    if (m && m !== wertungsModusHeute(d)) aus[d] = m;
  }
  return Object.keys(aus).length ? aus : undefined;
}

/** Weicht der Modus einer Disziplin von der heutigen Zuordnung ab (E1-Variante `modusAnders`)? */
export function wertungsModusAnders(gameState: ModusQuelle, disciplineId: string | null | undefined, matchdayId?: string | null): boolean {
  const m = wertungsModusFuer(gameState, disciplineId, matchdayId);
  return m != null && m !== wertungsModusHeute(disciplineId);
}

export type WertungsModusAnzeige = {
  modus: WertungsModus;
  /** "Team-Score" | "Solo-Duelle" (die Marke). */
  marke: string;
  /** Einsatzliste: "Team-Score" bzw. "Solo-Duelle · 1 gegen 1". */
  titel: string;
  /** Eine Zeile: was zaehlt. */
  erklaerung: string;
  /** Eine Zeile: wann es Remis gibt (bei dieser Spielerzahl, falls bekannt). */
  remis: string;
  /**
   * Eine Zeile fuer die Aufstellung (16.12., Chris: „es muss klar sein, wie das Punktesystem ist, bevor ich jemanden einsetze“):
   * was ein schwacher Spieler auf einem Platz kostet und ob Starke ihn ausgleichen koennen. Reine Anzeige.
   */
  folge: string;
  /** true, wenn der Modus diese Saison gewaehlt wurde (die Disziplin kennt beide). */
  wechselnd: boolean;
};

/**
 * DIE ANZEIGE (eine Quelle fuer alle Seiten). `playerCount` = Spieler je Seite, wenn bekannt: dann sagt `remis`, ob bei dieser
 * Zahl ein Remis ueberhaupt moeglich ist (Solo mit ungerader Zahl nur ueber eine ½-Paarung).
 */
export function wertungsModusAnzeige(
  disciplineId: string | null | undefined,
  modus: WertungsModus | null | undefined,
  playerCount?: number | null,
  /** TDM (05.12.): `false` = dieser Spieltag spielt nur ein Einzelgefecht (Dauer-Regel alt/neu), nicht die Serie (`tdmSerieFuer`); `"respawn"` (13.12.) = das Format Respawn mit Ausschaltungen. */
  tdmSerie?: boolean | "respawn" | null,
  /** `true` = an diesem Spieltag paart noch der Slot (`duellPaarungFuer` = "alt"). */
  paarungAlt?: boolean,
): WertungsModusAnzeige | null {
  const eTabelle = disciplineId ? WERTUNGS_MODUS_TABELLE[disciplineId] : undefined;
  const e = eTabelle && disciplineId === "tdm" && tdmSerie === "respawn" ? { ...eTabelle, ...TDM_RESPAWN } : eTabelle && disciplineId === "tdm" && tdmSerie === false ? { ...eTabelle, ...TDM_EINZELGEFECHT } : eTabelle;
  if (!e || !modus) return null;
  const marke = WERTUNGS_MODUS_MARKE[modus];
  const n = typeof playerCount === "number" && Number.isFinite(playerCount) && playerCount > 0 ? Math.round(playerCount) : null;
  if (modus === "team") {
    return {
      modus, marke, titel: marke, wechselnd: e.zulaessig.length === 2,
      erklaerung: `Es zählt die Summe des Teams: ${e.teamMass}.`,
      folge: "Jeder Platz zählt mit: Starke Spieler gleichen einen schwachen aus, der Abstand zählt.",
      remis: disciplineId === "tdm" && tdmSerie === "respawn"
        ? "Kein Unentschieden: bei Gleichstand entscheidet die nächste Ausschaltung, sonst der höhere Team-Impact."
        : "Gleiche Summe = Unentschieden.",
    };
  }
  // BESTER GEGEN BESTEN (29.12., lib/lineups/duell-paarung.ts): diese fuenf paaren nach Staerke; `paarungAlt` = Spieltag vor der Regel.
  const slotPaarung = e.soloPaarung === "slot" && (paarungAlt || !PAARUNG_NACH_STAERKE.has(disciplineId!));
  const paarung = slotPaarung ? "Slot gegen Slot (Platz 1 gegen Platz 1 usw.)" : "Bester gegen Besten, Zweiter gegen Zweiten usw.";
  // Kann ein einzelnes Duell unentschieden enden? Nicht bei Platzierungen (Spurt, Climbing: Plaetze sind eindeutig).
  const halbe = !SOLO_OHNE_HALBE_PAARUNG.has(disciplineId!);
  const remis =
    n == null
      ? "Gleich viele gewonnene Duelle = Unentschieden (bei gerader Spielerzahl möglich)."
      : n % 2 === 0
        ? `Bei ${n} gegen ${n}: ${n / 2} : ${n / 2} ist ein Unentschieden.`
        : halbe
          ? `Bei ${n} gegen ${n}: Unentschieden nur, wenn ein Duell selbst unentschieden endet (½ : ½).`
          : `Bei ${n} gegen ${n}: kein Unentschieden möglich.`;
  return {
    modus, marke, titel: `${marke} · 1 gegen 1`, wechselnd: e.zulaessig.length === 2,
    erklaerung: `${paarung}; je Duell entscheidet: ${e.soloMass}. Mehr gewonnene Duelle gewinnt.`,
    folge: slotPaarung
      ? "Jedes Duell zählt gleich viel: ein schwacher Spieler verliert sein Duell, Starke gleichen das nicht aus."
      : "Jedes Duell zählt gleich viel, gepaart wird nach Leistung: Starke gleichen einen schwachen Spieler nicht aus.",
    remis,
  };
}
