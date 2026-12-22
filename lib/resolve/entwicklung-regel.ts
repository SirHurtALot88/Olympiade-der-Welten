/**
 * ENTWICKLUNGSREGEL JE SAISON (22.11., docs/design/entwicklung-balance-22-11.md).
 *
 * Chris, 22.11.: nur wenige Spieler verbessern oder verschlechtern sich stark, die Masse kaum; das Liga-Mittel der
 * Netto-Summe aller zwoelf Attribute bleibt zwischen -1 und +1; zwischen Trainingspunkten (SP) und Leistung (PP) besteht
 * ein gesundes Verhaeltnis (SP bestimmen, WOHIN ein Spieler waechst, PP, WIE VIEL davon ankommt).
 *
 * Die Regel haengt an der SAISON, nicht am Serverstart: das Training wird je Spieltag gebucht, die PP-Wirkung rechnet am
 * Saisonende. Schaltete ein Neustart mitten in der Saison um, rechnete das Saisonende anders, als die Saison gespielt wurde.
 * Deshalb steht die Regel IM SPIELSTAND (`seasonState.entwicklungsRegel`) und wird genau zweimal gesetzt: beim Anlegen eines
 * Spiels und beim Saisonwechsel (`preseason-workflow-service.ts`). Muster: `formkarten-regel.ts`, `wertungs-skalen.ts`.
 *
 *   "neu"   Entwicklung nach Chris' Vorgaben vom 22.11. (PP-Faktor auf das Training, Ertragskurve, Verfall, mittelwert-
 *           neutrale Potentialdrift)
 *   "neu2"  Entwicklung mit Verteilung 10/20/40/20/10 (Chris, 23.11.): wie "neu", dazu eine Trainingsguete je Spieler (Passung der Intensitaet,
 *           Vorlieben, Wunsch, Fokus, Belastung) und Entfaltung je Saison, die die Gesamtwert-Aenderung (OVR) spreizt
 *           (docs/design/entwicklung-balance-22-11.md, Abschnitt "Verteilung 10/20/40/20/10")
 *   "neu8"  21.12. (Chris: Talente zu Stars, Alte bauen ab, Kopf baut mit ab, ein Weg fuer alle 3.000 Spieler): wie "neu7", dazu Entfaltung x1,5, Potenzialfaktor unten 0,6, weiche
 *           Bremse x1,5 spaeter, Altersabbau x1,5 mit weichem Boden, Kopfwerte bauen mit ab, kein Liga-Thermostat (Faktor 1); Ausland und Pool entwickeln sich mit Training und Leistung
 *           wie die Kader. NUR NEUE SPIELE: `stempleEntwicklungsRegelBeimAnlegen` setzt "neu8", der Saisonwechsel fuehrt "neu8" fort, ein laufendes "neu7"-Spiel bleibt "neu7".
 *           Regeln: lib/training/entwicklung-alter.ts, Doku: docs/design/entwicklung-neu8-21-12.md.
 *   "neu7"  VORGABE seit 20.12. (spaeter am Tag, Generationen) fuer laufende Spiele: wie "neu6", dazu schnellere Entfaltung (kleinere Typ-Abstaende, laengeres Fenster, Faktor nach Potenzial) und Ligafaktor
 *           bis 2,0 statt 1,6. Grund: Wirtschafts-Benchmark 40 Saisons, "neu6" liess die Spitze von 75 auf 50 (Top-100-Marktwert) fallen, weil die Entfaltung viel zu langsam
 *           war (Spieler erreichten nur 72 % ihres Potenzials). Regeln: lib/training/entwicklung-alter.ts, Doku: docs/design/entwicklung-neu7-20-12.md.
 *   "neu6"  Vorgabe am 20.12. frueh (Alter A2, Konzept /mnt/project-files/alter/konzept.md): wie "neu5", dazu Entfaltung junger Talente (Zuwachs nach Typ, Alter und Luft zum
 *           Potenzial, Saison-Deckel 40/30/20 nach Alter) und Altersabbau ab dem Abbaustart (Koerper zuerst, breit gestreut, steiler ab 33, Boden -35); braucht den
 *           Lebenslauf (`alterRegel`), ohne ihn rechnet "neu6" wie "neu5". Rechenmodell: scripts/modell-entwicklung-neu6.ts, Regeln: lib/training/entwicklung-alter.ts.
 *   "neu5"  Vorgabe 14.12. bis 20.12.: wie "neu4", dazu kein negativer Schwung mehr und eine weiche Bremse nach unten (Saison-Netto ab -10 bremst Abbau und negative Leistung, bei -16 null;
 *           Chris 14.12.: kaum jemand unter -15, schwache Spielleistung im Schnitt etwa -6,5); Messung: docs/design/entwicklung-balance-22-11.md Abschnitt 13.
 *   "neu4"  Vorgabe vom 13.12. bis 14.12. (Korridor): wie "neu3", dazu gebremste Spitze und Saison-Deckel 20 (Chris 13.12.: Liga-Schnitt -1..+1, Top-Spieler etwa +15,
 *           +30 ist verrueckt); Messung: docs/design/entwicklung-balance-22-11.md Abschnitt 12.
 *   "neu3"  Vorgabe vom 07.12. bis 13.12.: wie "neu2", aber Training und Abbau mit dem kleineren Tempo `ENTWICKLUNGS_TEMPO_NEU3` (1,5), Leistung und
 *           Schwung wie "neu2" (Chris 07.12.: „wir hatten doch erst
 *           sowas wie 7-10 attributspunkte" und „der durchschnitt der liga nach abzügen [soll] auch immer bei -1 bis +1 liegen! wähle eine
 *           enstprechende trainingsgeschwindigkeit die das gewährleistet"). Die Eignung bleibt ein Rang gegen ALLE Spieler (Option c);
 *           Kalibrierung und Messtabelle: docs/design/entwicklung-balance-22-11.md Abschnitt 10.
 *   "alt"   Stand vor dem 22.11.
 *
 * BESTEHENDE SAVES: ohne Stempel (oder mit dem Stempel einer anderen Saison) gilt "alt"; die Lade-Migration
 * (`stempleEntwicklungsRegelNachLaden`, save-repository.ts) schreibt fuer die laufende Saison "alt" fest, ab dem naechsten
 * Saisonwechsel gilt der Schalter. Kein Prozesszustand: jeder Rechenweg liest den Stempel des Spielstands, den er rechnet.
 *
 * SAISON OHNE GEBUCHTE ENTWICKLUNG (07.12.): steht die laufende Saison auf "neu2" oder "neu3", ist aber noch KEIN Spieltag gewertet und
 * keine Entwicklung gebucht (kein Trainingsverlauf, kein Progressions-Ereignis der Saison), stempelt die Lade-Migration sie auf den Wert des
 * Schalters um (`stempleEntwicklungsRegelNachLaden`). Damit gilt die neue Fassung ab dem naechsten gespielten Spieltag, ohne dass eine gebuchte
 * Entwicklung anders gerechnet wird. Seit 13.12. auch MITTEN in der Saison, solange der aktuelle Spieltag unberuehrt ist (`aktuellerSpieltagUnberuehrt`):
 * gebuchte Spieltage bleiben, der Wechsel gilt ab dem naechsten. Nur zwischen "neu2", "neu3" und "neu4".
 *
 * SCHALTER `OLY_ENTWICKLUNG` (nur Server, deploy/hetzner/docker-compose.yml):
 *   nicht gesetzt                  NEUES SPIEL bekommt "neu8" (Standard seit 21.12.); der Saisonwechsel fuehrt "neu8" fort, ein laufendes Spiel ohne "neu8" bekommt weiter "neu7"
 *   "neu8"                         ALLE Spiele bekommen "neu8" (neues Spiel sofort, laufende Spiele ab dem naechsten Saisonwechsel); eine laufende Saison bleibt, wie gestempelt
 *   "neu7" | "an"                  Rueckweg: neue Spiele und alle kuenftigen Saisons bekommen "neu7" (Standard bis 21.12.); eine laufende Saison bleibt, wie gestempelt
 *   "neu6"                          Rueckweg auf die Fassung vom fruehen 20.12. (Alter mit langsamer Entfaltung); laufende Saisons bleiben, wie gestempelt
 *   "neu5"                          Rueckweg auf die Fassung vom 14.12. (ohne Alter); eine laufende "neu5"-Saison bleibt, neue Saisons bekommen "neu5"; "neu2"/"neu3"/"neu4"-Saisons ab dem naechsten Spieltag "neu5"
 *   "neu4"                          Rueckweg auf die Fassung vom 13.12. (nur Bremse nach oben); laufende "neu5"-Saison ab dem naechsten Spieltag wieder "neu4"
 *   "neu3"                          Rueckweg auf die Fassung vom 07.12. (Tempo 1,5, Deckel 30); laufende "neu4"-Saison ab dem naechsten Spieltag wieder "neu3"
 *   "neu2"                          Rueckweg auf die Fassung vom 23.11. (Tempo 3,9); laufende "neu3"/"neu4"-Saison ab dem naechsten Spieltag wieder "neu2"
 *   "neu"                           Rueckweg auf die Fassung vom 22.11. (Runde 2 ohne Verteilung), nur neue Saisons
 *   "alt" | "aus" | "0"             Rueckweg: neue Saisons bekommen "alt"; gestempelte Saisons rechnen weiter wie gestempelt
 *   (`OLY_TRAINING_JE_SPIELTAG=aus` wirkt wie `OLY_ENTWICKLUNG=alt`, solange `OLY_ENTWICKLUNG` nicht gesetzt ist)
 *   Eine eigene Notbremse mitten in einer gespielten Saison gibt es nicht (wie bisher): eine gebuchte Saison rechnet zu Ende wie gestempelt.
 * Nur Battle-Spielstaende bekommen einen Stempel; der Manager-Modus bleibt "alt".
 */
import type { GameState, Player, SeasonState } from "@/lib/data/olyDataTypes";

export type EntwicklungsRegelVersion = "alt" | "neu" | "neu2" | "neu3" | "neu4" | "neu5" | "neu6" | "neu7" | "neu8";

export type EntwicklungsRegelStempel = { seasonId: string; regel: EntwicklungsRegelVersion };

function leseSchalter(wert: string | undefined): EntwicklungsRegelVersion | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "alt" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off") return "alt";
  // "neu" = die Fassung vom 22.11. (Rueckweg von "neu2" auf den Stand davor); alles andere (an, neu2, ...) = die aktuelle Fassung.
  if (w === "neu" || w === "v2") return "neu";
  // Rueckweg auf die Fassung vom 23.11. (Tempo 3,9) bzw. vom 07.12. (Tempo 1,5, Deckel 30); alles andere (an, neu5, ...) = die aktuelle Fassung "neu5" (14.12.).
  if (w === "neu2") return "neu2";
  if (w === "neu3") return "neu3";
  // Rueckweg auf die Fassung vom 13.12. (Bremse nur nach oben, Minus ungebremst).
  if (w === "neu4") return "neu4";
  // Rueckweg auf die Fassung vom 14.12. (ohne Alter, Entfaltung und Altersabbau).
  if (w === "neu5") return "neu5";
  // Rueckweg auf die Fassung vom fruehen 20.12. (Alter, aber langsame Entfaltung und Ligafaktor bis 1,6).
  if (w === "neu6") return "neu6";
  // 21.12.: "neu8" nur ausdruecklich (laufende Spiele bekommen es sonst nie), neues Spiel ohne Schalter siehe `entwicklungsRegelSchalterNeuesSpiel`.
  if (w === "neu8") return "neu8";
  return ENTWICKLUNGS_REGEL_VORGABE;
}

/** Die aktuelle Fassung fuer neue Saisons (seit 20.12. spaet: "neu7" = "neu6" mit schnellerer Entfaltung; "neu6" = "neu5" plus Alter; "neu5" seit 14.12.: weiche Bremse nach unten; "neu4" seit 13.12.: Spitze etwa +15, Saison-Deckel 20). */
export const ENTWICKLUNGS_REGEL_VORGABE: EntwicklungsRegelVersion = "neu7";

/** Die Fassung fuer ein NEUES Spiel ohne Schalter (21.12.): "neu8". Laufende Spiele bleiben auf `ENTWICKLUNGS_REGEL_VORGABE`. */
export const ENTWICKLUNGS_REGEL_VORGABE_NEUES_SPIEL: EntwicklungsRegelVersion = "neu8";

/**
 * Nur Server-Variable: der Stempel wird auf dem Server gesetzt, der Browser liest ihn aus dem Spielstand.
 * `OLY_TRAINING_JE_SPIELTAG=aus` (der Schalter des 18.11.) ist KEIN eigener Weg mehr: er setzt hier fuer neue Saisons den Stempel "alt",
 * damit es genau einen Rueckweg gibt und nichts mitten in der Saison umschaltet. Ist `OLY_ENTWICKLUNG` gesetzt, gilt sie.
 */
export function entwicklungsRegelSchalter(): EntwicklungsRegelVersion {
  const ausdruecklich = leseSchalter(process.env.OLY_ENTWICKLUNG);
  if (ausdruecklich) return ausdruecklich;
  return leseSchalter(process.env.OLY_TRAINING_JE_SPIELTAG) === "alt" ? "alt" : ENTWICKLUNGS_REGEL_VORGABE;
}

/** Wie `entwicklungsRegelSchalter`, aber fuer ein NEUES Spiel: ohne Schalter "neu8" (nur neue Spiele, Chris 21.12.). `OLY_ENTWICKLUNG=neu7` ist der Rueckweg. */
export function entwicklungsRegelSchalterNeuesSpiel(): EntwicklungsRegelVersion {
  const ausdruecklich = leseSchalter(process.env.OLY_ENTWICKLUNG);
  if (ausdruecklich) return ausdruecklich;
  return leseSchalter(process.env.OLY_TRAINING_JE_SPIELTAG) === "alt" ? "alt" : ENTWICKLUNGS_REGEL_VORGABE_NEUES_SPIEL;
}

export type EntwicklungsRegelQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId"> & { entwicklungsRegel?: EntwicklungsRegelStempel | null }) | null;
      season?: { id?: string } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function istBattle(gameState: EntwicklungsRegelQuelle): boolean {
  return gameState?.scenarioMeta?.gameMode === "battle";
}

/** Der Stempel fuer eine NEU beginnende Saison, aus dem Schalter (laufende Spiele; ein Vorjahr auf "neu8" fuehrt `entwicklungsRegelFuerSpielmodus` fort). */
export function entwicklungsRegelFuerNeueSaison(seasonId: string, vorjahr?: EntwicklungsRegelVersion | null): EntwicklungsRegelStempel {
  const schalter = entwicklungsRegelSchalter();
  // 21.12.: ein "neu8"-Spiel bleibt "neu8", solange der Schalter nicht ausdruecklich etwas anderes verlangt (Rueckweg `OLY_ENTWICKLUNG=neu7` oder `alt`).
  const ausdruecklich = leseSchalter(process.env.OLY_ENTWICKLUNG) != null || leseSchalter(process.env.OLY_TRAINING_JE_SPIELTAG) === "alt";
  return { seasonId, regel: vorjahr === "neu8" && !ausdruecklich ? "neu8" : schalter };
}

/** Der Stempel eines neuen Saisonstands je Spielmodus (Saisonwechsel): Battle bekommt ihn, Manager keinen. */
export function entwicklungsRegelFuerSpielmodus(gameState: EntwicklungsRegelQuelle, seasonId: string): EntwicklungsRegelStempel | undefined {
  if (!istBattle(gameState)) return undefined;
  return entwicklungsRegelFuerNeueSaison(seasonId, gameState?.seasonState?.entwicklungsRegel?.regel ?? null);
}

/** Setzt den Stempel beim ANLEGEN eines Spiels. Idempotent: ein Stempel derselben Saison bleibt. */
export function stempleEntwicklungsRegelBeimAnlegen(gameState: GameState): GameState {
  const seasonId = gameState.seasonState?.seasonId ?? gameState.season?.id;
  if (!seasonId || !istBattle(gameState)) return gameState;
  if (gameState.seasonState?.entwicklungsRegel?.seasonId === seasonId) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, entwicklungsRegel: { seasonId, regel: entwicklungsRegelSchalterNeuesSpiel() } } };
}

/** Fassungen, zwischen denen eine noch ungespielte Saison beim Laden umgestempelt werden darf (dieselbe Form, nur das Tempo). */
const UMSTEMPELBAR: ReadonlySet<EntwicklungsRegelVersion> = new Set(["neu2", "neu3", "neu4", "neu5"]);

type LadeQuelle = NonNullable<EntwicklungsRegelQuelle> &
  Pick<GameState, "seasonState"> & {
    players?: ReadonlyArray<Pick<Player, "seasonTrainingAccumulator">> | null;
    matchdayState?: Pick<GameState["matchdayState"], "matchdayId" | "status" | "resolvedFixtureIds"> | null;
    playerProgressionEvents?: ReadonlyArray<{ seasonId?: string | null }> | null;
    season?: { id?: string; matchdayIds?: readonly string[] } | null;
  };

/**
 * Ist in der laufenden Saison noch NICHTS gebucht, was die Entwicklungsregel rechnet? Streng: Spieltag-Zustand auf dem ersten Spieltag der
 * Saison und ungewertet, kein Trainingsverlauf eines Spielers fuer diese Saison (auch kein offener D1-Teil), kein Progressions-Ereignis der
 * Saison. Fehlt eine dieser Angaben (Teilstand, Test), gilt die Saison als gespielt -- im Zweifel bleibt der Stempel.
 */
export function saisonOhneGebuchteEntwicklung(gameState: LadeQuelle, seasonId: string): boolean {
  const players = gameState.players;
  const md = gameState.matchdayState;
  const ersterSpieltag = gameState.season?.matchdayIds?.[0];
  if (!players || !md || !ersterSpieltag) return false;
  if (md.matchdayId !== ersterSpieltag || md.status === "resolved" || (md.resolvedFixtureIds?.length ?? 0) > 0) return false;
  for (const player of players) {
    const akku = player.seasonTrainingAccumulator;
    if (akku && akku.seasonId === seasonId && ((akku.verlauf?.length ?? 0) > 0 || (akku.matchdaysCounted ?? 0) > 0)) return false;
  }
  return !(gameState.playerProgressionEvents ?? []).some((e) => e?.seasonId === seasonId);
}

/**
 * Ist der AKTUELLE Spieltag noch unberuehrt, also fuer keinen Spieler ein Trainingsverlauf-Eintrag (auch kein offener D1-Teil) dieses Spieltags da?
 * Nur dann darf eine laufende Saison zwischen den Fassungen "neu2" / "neu3" / "neu4" wechseln: gebuchte Spieltage bleiben, wie sie gebucht sind,
 * der Wechsel gilt ab dem naechsten gebuchten Spieltag (Chris 13.12.: Live-Stand lief noch auf "neu2"). Fehlt eine Angabe: nein, der Stempel bleibt.
 */
export function aktuellerSpieltagUnberuehrt(gameState: LadeQuelle, seasonId: string): boolean {
  const players = gameState.players;
  const md = gameState.matchdayState;
  if (!players || !md?.matchdayId) return false;
  if (md.status === "resolved" || (md.resolvedFixtureIds?.length ?? 0) > 0) return false;
  for (const player of players) {
    const akku = player.seasonTrainingAccumulator;
    if (akku && akku.seasonId === seasonId && (akku.verlauf ?? []).some((e) => e?.m === md.matchdayId)) return false;
  }
  // Ein Progressions-Ereignis dieser Saison (Saisonabschluss laeuft) bleibt tabu.
  return !(gameState.playerProgressionEvents ?? []).some((e) => e?.seasonId === seasonId);
}

/**
 * LADE-MIGRATION: ein Battle-Spielstand ohne gueltigen Stempel der laufenden Saison bekommt "alt" -- die Saison rechnet
 * zu Ende wie gespielt, ab dem naechsten Saisonwechsel gilt der Schalter. Steht die Saison auf "neu2", "neu3" oder "neu4" (dieselbe Form, nur
 * Tempo, Spitze und Deckel), gilt der Schalter schon fuer diese Saison: ab dem naechsten gespielten Spieltag, auch wenn schon Spieltage
 * gebucht sind (13.12.; `aktuellerSpieltagUnberuehrt`, gebuchte Spieltage behalten ihre Zahlen). Rein und idempotent.
 */
export function stempleEntwicklungsRegelNachLaden<T extends LadeQuelle>(gameState: T, schalter: EntwicklungsRegelVersion = entwicklungsRegelSchalter()): T {
  if (!gameState?.seasonState || !istBattle(gameState)) return gameState;
  const seasonId = gameState.seasonState.seasonId;
  if (!seasonId) return gameState;
  const stempel = gameState.seasonState.entwicklungsRegel;
  if (stempel?.seasonId === seasonId) {
    // "neu6" und "neu7" gelten erst ab dem naechsten Saisonwechsel (Alter wirkt je Saison): eine laufende Saison wird nie auf sie umgestempelt.
    if (stempel.regel === schalter || !UMSTEMPELBAR.has(stempel.regel) || !UMSTEMPELBAR.has(schalter)) return gameState;
    if (!saisonOhneGebuchteEntwicklung(gameState, seasonId) && !aktuellerSpieltagUnberuehrt(gameState, seasonId)) return gameState;
    return { ...gameState, seasonState: { ...gameState.seasonState, entwicklungsRegel: { seasonId, regel: schalter } } };
  }
  return { ...gameState, seasonState: { ...gameState.seasonState, entwicklungsRegel: { seasonId, regel: "alt" as const } } };
}

/** Die Entwicklungsregel DIESER Saison. Fehlender oder fremder Stempel: "alt". */
export function entwicklungsRegelFuer(gameState: EntwicklungsRegelQuelle): EntwicklungsRegelVersion {
  const stempel = gameState?.seasonState?.entwicklungsRegel;
  const seasonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id;
  if (!stempel || !seasonId || stempel.seasonId !== seasonId) return "alt";
  return stempel.regel;
}

/** Kurzform fuer die Rechenwege: gilt in dieser Saison die neue Entwicklungsregel (je Spieltag, 60/40; "neu" und "neu2")? Ohne Spielstand: nein. */
export function entwicklungNeuFuer(gameState: EntwicklungsRegelQuelle): boolean {
  const regel = entwicklungsRegelFuer(gameState);
  return regel === "neu" || regel === "neu2" || regel === "neu3" || regel === "neu4" || regel === "neu5" || regel === "neu6" || regel === "neu7" || regel === "neu8";
}

/** Gilt in dieser Saison die Verteilungs-Fassung (Chris, 23.11.: 10/20/40/20/10)? Bei Stempel "neu2", "neu3" und "neu4". */
export function entwicklungVerteilungFuer(gameState: EntwicklungsRegelQuelle): boolean {
  const regel = entwicklungsRegelFuer(gameState);
  return regel === "neu2" || regel === "neu3" || regel === "neu4" || regel === "neu5" || regel === "neu6" || regel === "neu7" || regel === "neu8";
}

/** Nur "neu3" (Vorgabe vom 07.12. bis 13.12.): die Fassung mit dem kleineren Tempo. */
export function entwicklungTempoNeu3Fuer(gameState: EntwicklungsRegelQuelle): boolean {
  return entwicklungsRegelFuer(gameState) === "neu3";
}

/** "neu4" (seit 13.12.), "neu5" (seit 14.12.), "neu6" und "neu7": Tempo von "neu3", dazu gebremste Spitze und Saison-Deckel 20. */
export function entwicklungKorridorNeu4Fuer(gameState: EntwicklungsRegelQuelle): boolean {
  const regel = entwicklungsRegelFuer(gameState);
  return regel === "neu4" || regel === "neu5" || regel === "neu6" || regel === "neu7" || regel === "neu8";
}

/** "neu5" (seit 14.12.), "neu6" und "neu7": wie "neu4", dazu eine weiche Bremse nach unten (Chris 14.12.: kaum jemand unter -15, Schwache im Schnitt -6,5). */
export function entwicklungMinusBremseNeu5Fuer(gameState: EntwicklungsRegelQuelle): boolean {
  const regel = entwicklungsRegelFuer(gameState);
  return regel === "neu5" || regel === "neu6" || regel === "neu7" || regel === "neu8";
}

/** "neu6" und "neu7": Alter wirkt (Entfaltung junger Talente, Altersabbau, Saison-Deckel nach Alter). Braucht zusaetzlich den Lebenslauf. */
export function entwicklungAlterNeu6Fuer(gameState: EntwicklungsRegelQuelle): boolean {
  const regel = entwicklungsRegelFuer(gameState);
  return regel === "neu6" || regel === "neu7" || regel === "neu8";
}

/** Welche Stufe der Alters-Entwicklung gilt: "neu6" (langsame Entfaltung), "neu7" (Generationen, schnellere Entfaltung) oder "neu8" (Talente und Altersabbau); `null`, wenn das Alter nicht wirkt. */
export function entwicklungAlterStufeFuer(gameState: EntwicklungsRegelQuelle): "neu6" | "neu7" | "neu8" | null {
  const regel = entwicklungsRegelFuer(gameState);
  return regel === "neu6" || regel === "neu7" || regel === "neu8" ? regel : null;
}
