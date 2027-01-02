/**
 * CLIMBING-FORMAT JE SPIELTAG (Canyon live, 18.11., docs/design/climbing-canyon-live-18-11.md).
 *
 * Chris am 18.11.: „Ja, Canyon soll live gehen.“ Seitdem rechnet der Arena-Motor Climbing im Format
 * "canyon" (Wand mit drei Wegen, Engstelle, Rangeln, Seilschaften; `baueCanyon()` in
 * public/mockups/battle-mode.engine.js). Das alte Format "standard" bleibt als Rueckweg.
 *
 * GEZEIGT = GEBUCHT, AUCH FUER SCHON GEWERTETE SPIELTAGE. Die Arena spielt einen gebuchten Spieltag aus
 * Saat und Kader nach (Host, Spieltags-Ansicht). Haette der Motor einfach die Vorgabe gewechselt, liefe ein
 * schon im alten Format gebuchter Climbing-Spieltag in der Wiedergabe als Canyon -- mit anderen Zeiten
 * und Raengen als gebucht. Deshalb steht das Format IM SPIELSTAND, als Wechselliste der laufenden Saison
 * (`seasonState.climbingFormat`): `wechsel[0]` gilt ab Saisonbeginn, jeder weitere ab seinem Spieltag
 * `ab`. Ein Wechsel wird nur fuer den ERSTEN NOCH NICHT GEWERTETEN Spieltag angehaengt; gebuchte Spieltage
 * behalten ihr Format fuer immer.
 *
 * EINE QUELLE FUER ALLE WEGE: Host (Anzeige), Chromium-Runner und Node-Motor (Vorlauf, Buchung) lesen
 * `climbingFormatFuer(gameState, matchdayId)` und reichen das Ergebnis im Kader-Umschlag als
 * `formatByDisciplineId.climbing` an den Motor (`climbingFormatWaehlen()`). Das Format steht ausserdem im
 * Eingabe-Hash des Vorlaufs (lib/battle/arena-eingabe-hash.ts): ein Wechsel nach dem Vorlauf verwirft ihn.
 *
 * SCHALTER `OLY_CLIMBING_FORMAT` (Server; im Browser `NEXT_PUBLIC_OLY_CLIMBING_FORMAT`, nur fuer Spielstaende
 * ohne Stempel, s. unten), Muster `OLY_PP_SKALA`:
 *   nicht gesetzt | "canyon" | "an"     Canyon (Standard seit 18.11.)
 *   "standard" | "aus" | "0" | "false"  Abschalten: ab dem naechsten gewerteten Spieltag wieder "standard";
 *                                       schon gebuchte Canyon-Spieltage bleiben Canyon (gezeigt = gebucht).
 *                                       Wieder einschalten haengt den naechsten Wechsel an, ebenso sauber.
 *
 * WANN DER STEMPEL GESETZT WIRD: beim Laden eines Spielstands (`stempleClimbingFormat()` in
 * save-repository.ts, neben den anderen Lade-Migrationen), rein und idempotent. Ein laufender Spielstand
 * ohne Stempel bekommt `standard` fuer alle schon gewerteten Spieltage und ab dem naechsten das Format des
 * Schalters; eine neue Saison (Stempel einer anderen Saison) beginnt mit dem Format des Schalters. Nur
 * Battle-Spielstaende (der Manager-Modus kennt die Arena nicht).
 */
import { bestechungUmschlag, type BestechungsUmschlag } from "@/lib/resolve/bestechung-spieltag";
import { dirtySportFuer, dirtySportUmschlag } from "@/lib/resolve/dirty-sport";
import { streitZeitFuer, streitZeitUmschlag } from "@/lib/resolve/streit-zeit";
import { wettessenKoennenFuer, wettessenKoennenUmschlag } from "@/lib/resolve/wettessen-koennen";
import { wettessenGerichteFuer, wettessenGerichteUmschlag } from "@/lib/resolve/wettessen-gerichte";
import type { GameState, SeasonState } from "@/lib/data/olyDataTypes";
import { hockeyTorwartFuer } from "@/lib/resolve/hockey-torwart";
import { basketballPusteFuer } from "@/lib/resolve/basketball-puste";
import { basketballFormatFuer, type BasketballFormat } from "@/lib/resolve/basketball-regel";
import { hockeyFormatFuer, type HockeyFormat } from "@/lib/resolve/hockey-rollen";
import { hockeyModusUmschlag } from "@/lib/resolve/hockey-modus";
import { breakingFormatFuer, type BreakingFormat } from "@/lib/resolve/breaking-format";
import { basketballFormatUmschlag, footballFormatUmschlag, gewichthebenFormatUmschlag, spurtFormatUmschlag, zeitfahrenTypUmschlag, type SpurtFormat, type ZeitfahrenTyp } from "@/lib/resolve/format-varianten";
import { WERTUNG_EIN_MASS_DISZIPLINEN, wertungEinMassFuer, type WertungEinMass } from "@/lib/resolve/wertung-ein-mass";
import { WERTUNGS_MODUS_BEIDE, wertungsModusUmschlag, type WertungsModus } from "@/lib/resolve/wertungs-modus";
import { kampfRegelFuer, type KampfRegel } from "@/lib/resolve/kampf-regel";
import { zeitfahrenStreckeFuer, type ZeitfahrenStrecke } from "@/lib/resolve/zeitfahren-strecke";
import { zeitfahrenRundfahrtUmschlag, type RundfahrtEtappe } from "@/lib/resolve/zeitfahren-rundfahrt";
import { streckenAbschnitteUmschlag } from "@/lib/resolve/strecken-abschnitte";
import { zeitfahrenEtappenProfilUmschlag } from "@/lib/resolve/zeitfahren-etappen-profil";
import { zeitfahrenKontaktNaeheUmschlag } from "@/lib/resolve/zeitfahren-kontakt-naehe";
import { zeitfahrenEchteKarteUmschlag } from "@/lib/resolve/zeitfahren-echte-karte";
import { bahnKontaktAktivFuer } from "@/lib/resolve/bahn-kontakt";
import { schiriAktivFuer } from "@/lib/resolve/schiri-regel";
import { schiriNachsichtFuer, schiriNachsichtUmschlag } from "@/lib/resolve/schiri-nachsicht";
import { takeshiKursFuer, type TakeshiKurs } from "@/lib/resolve/takeshi-kurs";
import { staffelStreckeUmschlag } from "@/lib/resolve/staffel-strecke";
import { dauerRegelFuer, hatDauerRegel, type DauerRegel } from "@/lib/resolve/dauer-nach-kadergroesse";
import { climbingMauersturmUmschlag } from "@/lib/resolve/climbing-mauersturm";
import { climbingWertungFuer } from "@/lib/resolve/climbing-wertung";
import { climbingRouteFuer, type ClimbingRoute } from "@/lib/resolve/climbing-route";
import { buehneInhaltFuer, buehneInhaltUmschlagAlle, type BuehneInhaltRegel } from "@/lib/resolve/buehne-inhalt";
import { spielzeitRegelFuer, spielzeitUmschlag, spielzeitUmschlagAlle, type SpielzeitRegel } from "@/lib/resolve/spielzeit-regel";
import { arenaKernFuer, arenaKernUmschlag } from "@/lib/resolve/arena-kern";
import { kampfartNachtragFuer, kampfartUmschlag, type KampfartUmschlag } from "@/lib/resolve/kampfart-nachtrag";
import { tdmFormatFuer, tdmFormatUmschlag } from "@/lib/resolve/tdm-format";
import { kampfLeichtFuer, kampfLeichtUmschlag } from "@/lib/resolve/kampf-leicht";
import { kampfRollenFuer, kampfRollenUmschlag } from "@/lib/resolve/kampf-rollen";
import { minidmFallenFuer, minidmFallenUmschlag } from "@/lib/resolve/minidm-fallen";
import { battlefieldBundFuer, battlefieldBundUmschlag } from "@/lib/resolve/battlefield-bund";
import { tdmFaelltFuer, tdmFaelltUmschlag } from "@/lib/resolve/tdm-faellt";
import { tdmAngriffstempoFuer, tdmAngriffstempoUmschlag } from "@/lib/resolve/tdm-angriffstempo";
import { tdmWendigkeitFuer, tdmWendigkeitUmschlag } from "@/lib/resolve/tdm-wendigkeit";
import { tdmSammelnFuer, tdmSammelnUmschlag } from "@/lib/resolve/tdm-sammeln";
import { tdmAnteileFuer, tdmAnteileUmschlag } from "@/lib/resolve/tdm-anteile";
import { tdmRollenAufstellungFuer, tdmRollenAufstellungUmschlag } from "@/lib/resolve/tdm-rollen-aufstellung";
import { showcaseJuryUmschlag, showcaseRegelFuer, showcaseRegelUmschlag } from "@/lib/resolve/showcase-regel";
import { basketballReboundFuer, basketballReboundUmschlag } from "@/lib/resolve/basketball-rebound";
import { ispyRuheFuer, ispyRuheUmschlag } from "@/lib/resolve/ispy-ruhe";
import { ispyGemeinsamFuer, ispyGemeinsamUmschlag } from "@/lib/resolve/ispy-gemeinsam";
import { fechtenPlankeFuer, fechtenPlankeUmschlag } from "@/lib/resolve/fechten-planke";
import { spurtTackleNaeheFuer, spurtTackleNaeheUmschlag } from "@/lib/resolve/spurt-tackle-naehe";
import { spurtDraengelnFuer, spurtDraengelnUmschlag } from "@/lib/resolve/spurt-draengeln";
import { takeshiPoolFuer, takeshiPoolUmschlag } from "@/lib/resolve/takeshi-pool";
import { sozialBausteinFuer, sozialBausteinUmschlag } from "@/lib/resolve/sozial-baustein";
import { eingriffeRegelFuer, eingriffeUmschlag } from "@/lib/resolve/eingriffe-regel";
import { rennRollenUmschlag } from "@/lib/resolve/renn-rollen";
import { zeitfahrenSoloRangUmschlag } from "@/lib/resolve/zeitfahren-solo-rang";
import { charakterAnweisungenFuer, charakterAnweisungenUmschlag } from "@/lib/resolve/charakter-anweisungen";
import { schiriRegelFuer, schiriUmschlag } from "@/lib/resolve/schiri-regel";
import { gastRueckfallFuer, gastRueckfallUmschlag } from "@/lib/resolve/gast-rueckfall";
import { MATRIX_STAND_DISZIPLINEN, matrixStandFuer, type MatrixStand } from "@/lib/player-generator/matrix-stand";

export type ClimbingFormat = "standard" | "canyon";

export type ClimbingFormatWechsel = { ab: string | null; format: ClimbingFormat };

export type ClimbingFormatStempel = {
  /** Die Saison, fuer die der Stempel gilt. Ein Stempel einer anderen Saison zaehlt nicht. */
  seasonId: string;
  /** `wechsel[0].ab` ist null (ab Saisonbeginn); jeder weitere Eintrag gilt ab seinem Spieltag. */
  wechsel: ClimbingFormatWechsel[];
};

export const CLIMBING_FORMAT_VORGABE: ClimbingFormat = "canyon";

function leseSchalter(wert: string | undefined): ClimbingFormat | null {
  const w = (wert ?? "").trim().toLowerCase();
  if (w === "") return null;
  if (w === "standard" || w === "aus" || w === "0" || w === "false" || w === "nein" || w === "off" || w === "alt") return "standard";
  return "canyon";
}

/** Das Format, das der Schalter fuer kuenftige Spieltage verlangt. Browser-Variante zuerst, dann Server. */
export function climbingFormatSchalter(): ClimbingFormat {
  return (
    leseSchalter(process.env.NEXT_PUBLIC_OLY_CLIMBING_FORMAT) ??
    leseSchalter(process.env.OLY_CLIMBING_FORMAT) ??
    CLIMBING_FORMAT_VORGABE
  );
}

type FormatQuelle =
  | {
      seasonState?: (Pick<SeasonState, "seasonId" | "matchdayResults"> & { climbingFormat?: ClimbingFormatStempel | null }) | null;
      season?: { id?: string; matchdayIds?: readonly string[] } | null;
      scenarioMeta?: { gameMode?: string | null } | null;
    }
  | null
  | undefined;

function saisonIdVon(gameState: FormatQuelle): string | null {
  return gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
}

function gueltigerStempel(gameState: FormatQuelle): ClimbingFormatStempel | null {
  const stempel = gameState?.seasonState?.climbingFormat;
  const seasonId = saisonIdVon(gameState);
  if (!stempel || !seasonId || stempel.seasonId !== seasonId || !Array.isArray(stempel.wechsel) || stempel.wechsel.length === 0) {
    return null;
  }
  return stempel;
}

/**
 * Der Stempel, den der Spielstand nach dem Laden traegt: vorhandener Stempel plus (falls der Schalter etwas
 * anderes verlangt) ein Wechsel ab dem ersten noch nicht gewerteten Spieltag. Rein; `null`, wenn es fuer diese
 * Saison nichts zu stempeln gibt (keine Saison bekannt).
 */
export function climbingFormatStempelNachLaden(gameState: FormatQuelle, schalter: ClimbingFormat = climbingFormatSchalter()): ClimbingFormatStempel | null {
  const seasonId = saisonIdVon(gameState);
  if (!seasonId) return null;
  const gebucht = new Set(
    (gameState?.seasonState?.matchdayResults ?? []).filter((r) => r.seasonId === seasonId).map((r) => r.matchdayId),
  );
  const ids = gameState?.season?.matchdayIds ?? [];
  const naechster = ids.find((id) => !gebucht.has(id)) ?? null;
  const vorhanden = gueltigerStempel(gameState);
  if (!vorhanden) {
    // Neue Saison (nichts gewertet) oder Spielstand von vor dem 18.11.: gebuchte Spieltage liefen "standard".
    if (gebucht.size === 0 || schalter === "standard") return { seasonId, wechsel: [{ ab: null, format: gebucht.size === 0 ? schalter : "standard" }] };
    if (!naechster) return { seasonId, wechsel: [{ ab: null, format: "standard" }] };
    return { seasonId, wechsel: [{ ab: null, format: "standard" }, { ab: naechster, format: schalter }] };
  }
  const letzter = vorhanden.wechsel[vorhanden.wechsel.length - 1];
  if (letzter.format === schalter || !naechster) return vorhanden;
  // Kein gewerteter Spieltag seit dem letzten Wechsel: der letzte Wechsel wird ersetzt statt gestapelt.
  if (letzter.ab === naechster || (letzter.ab === null && gebucht.size === 0)) {
    return { seasonId, wechsel: [...vorhanden.wechsel.slice(0, -1), { ab: letzter.ab, format: schalter }] };
  }
  return { seasonId, wechsel: [...vorhanden.wechsel, { ab: naechster, format: schalter }] };
}

/**
 * LADE-MIGRATION (save-repository.ts): setzt bzw. ergaenzt `seasonState.climbingFormat`. Rein und idempotent;
 * gibt dasselbe Objekt zurueck, wenn sich nichts aendert. Nur Battle-Spielstaende.
 */
export function stempleClimbingFormat<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(
  gameState: T,
): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  const neu = climbingFormatStempelNachLaden(gameState as FormatQuelle);
  if (!neu) return gameState;
  const alt = gameState.seasonState.climbingFormat;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, climbingFormat: neu } };
}

/**
 * DAS CLIMBING-FORMAT EINES SPIELTAGS. Mit gueltigem Stempel: der letzte Wechsel, dessen Spieltag nicht nach
 * `matchdayId` liegt (unbekannter Spieltag: der zuletzt gueltige). Ohne Stempel (ein Spielstand, der noch
 * nicht durch die Lade-Migration ging, oder ein Manager-Spielstand): dieselbe Regel auf dem Stempel, den die
 * Migration setzen wuerde.
 */
export function climbingFormatFuer(gameState: FormatQuelle, matchdayId?: string | null): ClimbingFormat {
  const stempel = gueltigerStempel(gameState) ?? climbingFormatStempelNachLaden(gameState);
  if (!stempel) return climbingFormatSchalter();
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
 * Der Teil des Kader-Umschlags fuer den Motor (`formatByDisciplineId`): fuer Climbing das Format, fuer Hockey die
 * Torwart-Regel (22.11., lib/resolve/hockey-torwart.ts), fuer Basketball die Puste-Regel (22.11., lib/resolve/basketball-puste.ts); "alle" (Host, der die Disziplin je Spieltag wechselt)
 * traegt alle drei. Jede andere Disziplin: kein Umschlag.
 */
export type ArenaFormatByDisciplineId = KampfartUmschlag & BestechungsUmschlag & {
  /** GAST-RUECKFALL (07.12., lib/resolve/gast-rueckfall.ts): nur der Rueckweg "alt" reist mit (Gast ohne Aufstellung = erste n im Array). */
  gastRueckfall?: "alt";
  /** MATRIX-STAND (30.12., lib/player-generator/matrix-stand.ts): nur neue Spiele, nur die getauschten Disziplinen und "alle". */
  matrixStand?: Exclude<MatrixStand, "alt">;
  /** ARENA-KERN (13.12., lib/resolve/arena-kern.ts): nur der Rueckweg "alt" reist mit (TDM, Mini-DM, Battlefield, "alle"); fehlt sonst (Umschlag byte-gleich). */
  arenaKern?: "alt";
  /** TDM-FORMAT (13.12., lib/resolve/tdm-format.ts, P7): nur der Rueckweg "serie" (das Best of 3) reist mit; ohne Feld rechnet der Motor das Respawn-Format. Nur TDM und "alle". */
  tdmFormat?: "serie";
  /** FECHTEN PLANKE (15.12., lib/resolve/fechten-planke.ts): nur die neue Regel reist mit; ohne Feld rechnet Fechten wie vorher (Treffer-Treppe mit Mensur). */
  fechtenPlanke?: "planke";
  /** BASKETBALL REBOUND "KRAFT" (19.12., lib/resolve/basketball-rebound.ts, F16): nur die neue Regel reist mit (Rebound-Gerangel mit Power, Health und Groesse); ohne Feld rechnet der Motor die reine Zweitchance. Nur Basketball und "alle". */
  basketballRebound?: "kraft";
  /** ISPY_RUHE (27.12., lib/resolve/ispy-ruhe.ts): nur die neue Regel reist mit (ruhige Schatzsuche mit Fehlversuchen). Nur I-Spy und "alle". */
  ispyRuhe?: "ruhig";
  ispyGemeinsam?: "an";
  climbing?: ClimbingFormat;
  /** MAUERSTURM (30.12., lib/resolve/climbing-mauersturm.ts): nur die neue Regel reist mit (Climbing und "alle"); noch nie, solange die Buehne fehlt. */
  climbingMauersturm?: "neu";
  /** CLIMBING-WERTUNG (01.01., lib/resolve/climbing-wertung.ts): reist nur im Mauersturm und nur unter "neu" mit. */
  climbingWertung?: "neu";
  /** Torwart- und Rollen-Regel in einem Wert (28.11., lib/resolve/hockey-rollen.ts): "alt" | "neu" | "rollen". */
  hockey?: HockeyFormat;
  /** HOCKEY-SHOOTOUT (29.11., lib/resolve/hockey-modus.ts): nur gesetzt, wenn der Spieltag als Shootout laeuft. */
  hockeyModus?: "shootout";
  /** Football (30.11., docs/design/football-goalline-bau-30-11.md): "goalline", wenn der Spieltag als Goal-Line-Stand laeuft (Stempel `formatVarianten`, `footballFormatUmschlag`). */
  footballFormat?: "goalline";
  /** Puste-, Defense- und Rang-Regel in einem Wert (28.11./07.12., lib/resolve/basketball-regel.ts): "alt" | "neu" | "defense" | "rang". */
  basketball?: BasketballFormat;
  breaking?: BreakingFormat;
  /** WERTUNG EIN MASS (0b/0h, 28.11., lib/resolve/wertung-ein-mass.ts): nur fuer Fechten, Tennis, Zeitfahren, Gewichtheben, Breaking. */
  einMass?: WertungEinMass;
  /**
   * WERTUNGSMODUS (28.11., lib/resolve/wertungs-modus.ts): nur Disziplinen, deren Modus diese Saison von der heutigen Zuordnung
   * abweicht ({fechten: "team"}); ohne Abweichung fehlt der Schluessel (Umschlag byte-gleich zur heutigen Zuordnung).
   */
  wertungsModus?: Record<string, WertungsModus>;
  /** KAMPF-REGEL (28.11., lib/resolve/kampf-regel.ts): Zielwahl und Laufwege im TDM-Gefecht und Mini-DM-FFA ("alt" | "neu"). */
  kampf?: KampfRegel;
  /** ZEITFAHREN-STRECKE (28.11., lib/resolve/zeitfahren-strecke.ts): lange Strecke und groesserer Startabstand ("alt" | "lang"). */
  zeitfahrenStrecke?: ZeitfahrenStrecke;
  /** BAHN-KONTAKT (13.12., lib/resolve/bahn-kontakt.ts): Begegnung, Rausschub, Sturz und Support im Zeitfahren; fehlt unter "alt" (Umschlag byte-gleich). */
  bahnKontakt?: "neu";
  /** KAMPF LEICHT (16.12., lib/resolve/kampf-leicht.ts): Ruestung/Durchdringung, Taumeln und Selbstheilung im TDM-Respawn ("an", nur TDM und "alle"); fehlt unter "alt" (Umschlag byte-gleich). */
  kampfLeicht?: "an";
  /** TDM ROLLEN-STAFFEL (20.12., lib/resolve/tdm-rollen-aufstellung.ts): Staffel Nahkampf - Fernkampf - Heiler im TDM-Respawn ("an", nur TDM und "alle", nur mit kampfLeicht wirksam); fehlt unter "alt" (Umschlag byte-gleich). */
  tdmRollen?: "an";
  tdmFaellt?: "an";
  tdmAngriffstempo?: "an";
  tdmWendigkeit?: "an";
  tdmSammeln?: "an";
  tdmAnteile?: "an";
  /** KAMPF-ROLLEN (23.12., lib/resolve/kampf-rollen.ts): Nah-/Fernkaempfer, Heiler und Assassinen stehen und zielen nach Rolle ("an", nur Mini-DM, Battlefield und "alle"); fehlt unter "alt" (Umschlag byte-gleich). */
  kampfRollen?: "an";
  minidmFallen?: "an";
  /** BATTLEFIELD-BUND (23.12., lib/resolve/battlefield-bund.ts): Einnahme durch Ueberzahl, Buendnisse und Verrat ("an", nur Battlefield und "alle"); fehlt unter "alt" (Umschlag byte-gleich). */
  battlefieldBund?: "an";
  /** SHOWCASE DOPPELBUEHNE (18.12., lib/resolve/showcase-regel.ts): nur der Rueckweg "alt" (die alte Talentshow, Acts nacheinander) reist mit, nur Showcase und "alle"; fehlt unter "neu" (der Motor rechnet die Doppelbuehne). */
  showcaseRegel?: "alt";
  /** SHOWCASE JURY-SCHLUSSWERTUNG (20.12., lib/resolve/showcase-regel.ts `showcaseJuryUmschlag`): fuenf Juroren werten am Ende, nur Showcase und "alle", nur mit Doppelbuehne UND `juryRegel` "neu"; fehlt sonst (Umschlag byte-gleich). */
  juryRegel?: "neu";
  /** SCHIRI (15.12., lib/resolve/schiri-regel.ts): ein Schiedsrichter pfeift die Kontakte im Zeitfahren ("neu") bzw. die Fouls im TDM-Respawn ("an", Nur TDM und "alle"); fehlt unter "alt" (Umschlag byte-gleich). */
  schiri?: "an" | "neu";
  /** SCHIRI-NACHSICHT (29.12., lib/resolve/schiri-nachsicht.ts): nur Zeitfahren und TDM (und "alle"); fehlt unter "alt". */
  schiriNachsicht?: "neu";
  /** ZEITFAHREN-STRECKENTYP (14.12., lib/resolve/format-varianten.ts): der gezogene Typ dieses Spiels; fehlt in der Klassik-Strecke (Umschlag byte-gleich). */
  zeitfahrenTyp?: ZeitfahrenTyp;
  /** ZEITFAHREN-RUNDFAHRT (14.12., lib/resolve/zeitfahren-rundfahrt.ts): die drei Etappen des Spiels; fehlt ausser in einer Rundfahrt (Umschlag sonst byte-gleich). */
  zeitfahrenRundfahrt?: RundfahrtEtappe[];
  /** STRECKEN-ABSCHNITTE (14.12., lib/resolve/strecken-abschnitte.ts): groessere Karte und breiter Start der Rundfahrt; fehlt ausser in einer Rundfahrt mit Stempel (Umschlag sonst byte-gleich). */
  streckenAbschnitte?: "abschnitte";
  /** STAFFEL-STRECKE (20.12., lib/resolve/staffel-strecke.ts): Rundkurs mit Steigung, Belag, Engstellen und Gelaende der Grossen Staffel; fehlt unter "alt" (Umschlag byte-gleich). */
  staffelStrecke?: "gelaende";
  /** ZEITFAHREN-ETAPPEN-PROFIL (19.12., lib/resolve/zeitfahren-etappen-profil.ts): eigenes Rezept je Etappe der Rundfahrt; fehlt ausser in einer Rundfahrt mit Stempel (Umschlag sonst byte-gleich). */
  zeitfahrenEtappenProfil?: "neu";
  zeitfahrenEtappenLaenge?: "neu";
  /** ZEITFAHREN-KONTAKT-NAEHE (20.12., lib/resolve/zeitfahren-kontakt-naehe.ts): Kontakt nur bei echter Naehe in der Rundfahrt; fehlt ausser in einer Rundfahrt mit Stempel (Umschlag sonst byte-gleich). */
  zeitfahrenKontaktNaehe?: "neu";
  /** ZEITFAHREN AUF DER ECHTEN KARTE (22.12., lib/resolve/zeitfahren-echte-karte.ts): Buchung und Arena rechnen auf derselben Karte. */
  zeitfahrenKarte?: "echt";
  /** CLIMBING-ROUTE (30.11., lib/resolve/climbing-route.ts): die lange Route in drei Gebieten oder die eine Canyon-Wand ("kurz" | "lang"). */
  climbingRoute?: ClimbingRoute;
  /** TAKESHI-KURS (29.11., lib/resolve/takeshi-kurs.ts): laengerer Parcours mit mehr Fallen ("alt" | "lang"). */
  takeshiKurs?: TakeshiKurs;
  /** TAKESHI-POOL (18.12., lib/resolve/takeshi-pool.ts): nur die neue Regel "pool" reist mit (Takeshi und "alle"); fehlt unter "alt" (Umschlag byte-gleich). */
  takeshiPool?: "pool";
  /** SOZIAL-BAUSTEIN (23.12., lib/resolve/sozial-baustein.ts): nur die neue Regel reist mit (Zeitfahren, Takeshi, "alle"). */
  sozialBaustein?: "neu";
  charakter?: "neu";
  eingriffe?: "neu";
  /** Alle neun Charakterwerte (30.12.), nur zusammen mit `charakter`. */
  charakterNeun?: "neu";
  /** ZURUF_WIRKUNG (30.12.): spuerbare Folgen der Zurufe; nur zusammen mit `eingriffe`. */
  zurufWirkung?: "neu";
  /** ZEITFAHREN_SOLO_RANG (02.01.): Solo-Wertung je Etappe nach Etappenzeit; nur Zeitfahren und "alle". */
  zeitfahrenSoloRang?: "neu";
  /** ZURUF_SCHUTZ (02.01.): Team-Befehl "Schuetzt den Kapitaen"; nur zusammen mit `zurufWirkung`. */
  zurufSchutz?: "neu";
  /** RENN_ROLLEN (02.01., lib/resolve/renn-rollen.ts): Rollen, Helfer und Etappenpunkte im Zeitfahren. */
  rennRollen?: "neu";
  /** BUEHNE MEHR INHALT (29.11., lib/resolve/buehne-inhalt.ts): drei Auftrittsrunden ("neu") oder eine ("alt"). */
  showcase?: BuehneInhaltRegel;
  /** BUEHNE MEHR INHALT (29.11.): drei Gaenge ("neu") oder einer ("alt"). */
  wettessen?: BuehneInhaltRegel;
  /** BUEHNE MEHR INHALT (29.11.): drei Partien je Brett ("neu") oder eine ("alt"). */
  speedSchach?: BuehneInhaltRegel;
  /** SPIELZEIT-REGEL (30.11., lib/resolve/spielzeit-regel.ts): gekuerzte Spielzeit ("kurz") oder wie bis 30.11. ("alt"); Hockey, Basketball, Gewichtheben, Spurt-Hatz. */
  spielzeit?: SpielzeitRegel;
  /** DAUER NACH KADERGROESSE (30.11., lib/resolve/dauer-nach-kadergroesse.ts): Bloecke nach k ("neu"), dazu TDM als Best of 3 ("neu2", 01.12.) oder wie vor dem 30.11. ("alt"). */
  dauer?: DauerRegel;
  /**
   * FORMAT-VARIANTEN (29.11., lib/resolve/format-varianten.ts): das gezogene Spurt-Format dieses Spiels. Fehlt in einer Saison
   * ohne Ziehung -- dann zieht der Motor wie seit 16.11. per Hash aus der Saat (byte-gleich).
   */
  spurtFormat?: SpurtFormat;
  /** SPURT TACKLE NUR BEI NAEHE (23.12., lib/resolve/spurt-tackle-naehe.ts): nur die neue Regel reist mit; ohne Feld tackelt der Spurt wie vorher (bis 7 m und 1,6 Spuren). */
  spurtTackleNaehe?: "nah";
  spurtDraengeln?: "ja";
  /** DIRTY_SPORT (27.12., lib/resolve/dirty-sport.ts): nur fuer angeschlossene Disziplinen neuer Spiele; fehlt sonst. */
  dirtySport?: "neu";
  streitZeit?: "neu";
  /** WETTESSEN_KOENNEN (28.12.): bessere Esser gewinnen öfter; fehlt sonst. */
  wettessenKoennen?: "neu";
  /** AUSWEICHEN (28.12., lib/resolve/ausweichen.ts): reist mit dem Streit-Umschlag. */
  ausweichen?: "neu";
  frust?: "neu";
  wettessenGerichte?: "an";
  /** FORMAT-VARIANTEN (29.11.): Basketball-Spiel als Dreier-Shootout gezogen; fehlt sonst (Standard-Umschlag byte-gleich). */
  basketballFormat?: "dreier";
  /** FORMAT-VARIANTEN (29.11.): Gewichtheben-Spiel als Sandsack-Schicht gezogen; fehlt sonst (Hantel-Umschlag byte-gleich). */
  gewichthebenFormat?: "schicht" | "seil";
};

export function arenaFormatByDisciplineId(
  gameState: FormatQuelle &
    Parameters<typeof hockeyTorwartFuer>[0] &
    Parameters<typeof rennRollenUmschlag>[0] &
    Parameters<typeof dirtySportFuer>[0] &
    Parameters<typeof streitZeitFuer>[0] &
    Parameters<typeof wettessenKoennenFuer>[0] &
    Parameters<typeof wettessenGerichteFuer>[0] &
    Parameters<typeof basketballPusteFuer>[0] &
    Parameters<typeof breakingFormatFuer>[0] &
    Parameters<typeof wertungEinMassFuer>[0] &
    Parameters<typeof wertungsModusUmschlag>[0] &
    Parameters<typeof kampfRegelFuer>[0] &
    Parameters<typeof zeitfahrenStreckeFuer>[0] &
    Parameters<typeof zeitfahrenRundfahrtUmschlag>[0] &
    Parameters<typeof zeitfahrenSoloRangUmschlag>[0] &
    Parameters<typeof streckenAbschnitteUmschlag>[0] &
    Parameters<typeof staffelStreckeUmschlag>[0] &
    Parameters<typeof bahnKontaktAktivFuer>[0] &
    Parameters<typeof schiriAktivFuer>[0] &
    Parameters<typeof takeshiKursFuer>[0] &
    Parameters<typeof climbingRouteFuer>[0] &
    Parameters<typeof climbingMauersturmUmschlag>[0] &
    Parameters<typeof climbingWertungFuer>[0] &
    Parameters<typeof buehneInhaltFuer>[0] &
    Parameters<typeof spielzeitRegelFuer>[0] &
    Parameters<typeof dauerRegelFuer>[0] &
    Parameters<typeof gastRueckfallFuer>[0] &
    Parameters<typeof arenaKernFuer>[0] &
    Parameters<typeof kampfartNachtragFuer>[0] &
    Parameters<typeof kampfartUmschlag>[0] &
    Parameters<typeof tdmFormatFuer>[0] &
    Parameters<typeof fechtenPlankeFuer>[0] &
    Parameters<typeof spurtTackleNaeheFuer>[0] &
    Parameters<typeof spurtDraengelnFuer>[0] &
    Parameters<typeof basketballReboundFuer>[0] &
    Parameters<typeof ispyRuheFuer>[0] &
    Parameters<typeof ispyGemeinsamFuer>[0] &
    Parameters<typeof takeshiPoolFuer>[0] &
    Parameters<typeof sozialBausteinFuer>[0] &
    Parameters<typeof eingriffeRegelFuer>[0] &
    Parameters<typeof charakterAnweisungenFuer>[0] &
    Parameters<typeof kampfLeichtFuer>[0] &
    Parameters<typeof tdmRollenAufstellungFuer>[0] &
    Parameters<typeof tdmFaelltFuer>[0] &
    Parameters<typeof tdmAngriffstempoFuer>[0] &
    Parameters<typeof tdmWendigkeitFuer>[0] &
    Parameters<typeof tdmSammelnFuer>[0] &
    Parameters<typeof tdmAnteileFuer>[0] &
    Parameters<typeof showcaseRegelFuer>[0] &
    Parameters<typeof schiriRegelFuer>[0] &
    Parameters<typeof schiriNachsichtFuer>[0] &
    Parameters<typeof kampfRollenFuer>[0] &
    Parameters<typeof minidmFallenFuer>[0] &
    Parameters<typeof battlefieldBundFuer>[0] &
    Parameters<typeof matrixStandFuer>[0],
  matchdayId: string | null | undefined,
  disziplin: string | null | undefined,
): ArenaFormatByDisciplineId | undefined {
  const ohneMauersturm = arenaFormatOhneRueckfall(gameState, matchdayId, disziplin);
  // MAUERSTURM (30.12.): nur Climbing (und "alle"); nur die neue Regel reist mit, sonst bleibt der Umschlag wie vorher.
  const sturm = disziplin === "climbing" || disziplin === "alle" ? climbingMauersturmUmschlag(gameState, matchdayId) : {};
  const mitModus = sturm.climbingMauersturm ? { ...(ohneMauersturm ?? {}), ...sturm, ...(climbingWertungFuer(gameState, matchdayId) === "neu" ? { climbingWertung: "neu" as const } : {}) } : ohneMauersturm;
  // GAST-RUECKFALL (07.12.): gilt fuer jede Disziplin; nur der Rueckweg "alt" reist mit, unter "neu" bleibt der Umschlag wie vorher.
  const rueckfall = disziplin ? gastRueckfallUmschlag(gameState, matchdayId) : {};
  const mitRueckfall = rueckfall.gastRueckfall ? { ...(mitModus ?? {}), ...rueckfall } : mitModus;
  // ARENA-KERN (13.12.): nur fuer die Kampf-Disziplinen (und "alle"); nur der Rueckweg "alt" reist mit.
  const kern = disziplin && KERN_DISZIPLINEN.has(disziplin) ? arenaKernUmschlag(gameState, matchdayId) : {};
  const mitKern0 = kern.arenaKern ? { ...(mitRueckfall ?? {}), ...kern } : mitRueckfall;
  // KAMPFART-NACHTRAG (30.12.): nur Kampf-Disziplinen und I-Spy; ohne neue Regel und ohne eigene Figuren bleibt der Umschlag wie vorher.
  const art = kampfartUmschlag(gameState, disziplin, matchdayId);
  const mitKern = art.kampfartNachtrag || art.kampfartEigen ? { ...(mitKern0 ?? {}), ...art } : mitKern0;
  // TDM-FORMAT (13.12., P7): nur fuer TDM (und "alle"); nur der Rueckweg "serie" reist mit, ohne Feld rechnet der Motor das Respawn-Format.
  const tdm = disziplin === "tdm" || disziplin === "alle" ? tdmFormatUmschlag(gameState, matchdayId) : {};
  const mitTdm = tdm.tdmFormat ? { ...(mitKern ?? {}), ...tdm } : mitKern;
  // FECHTEN PLANKE (15.12., Scheibe 1): nur fuer Fechten (und "alle"); nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher.
  const planke = disziplin === "fechten" || disziplin === "alle" ? fechtenPlankeUmschlag(gameState, matchdayId) : {};
  const mitPlanke = planke.fechtenPlanke ? { ...(mitTdm ?? {}), ...planke } : mitTdm;
  // BASKETBALL REBOUND "KRAFT" (19.12., F16): nur fuer Basketball (und "alle"); nur die neue Regel reist mit, ohne Feld rechnet der Motor die reine Zweitchance.
  const reb = disziplin === "basketball" || disziplin === "alle" ? basketballReboundUmschlag(gameState, matchdayId) : {};
  const mitReb0 = reb.basketballRebound ? { ...(mitPlanke ?? {}), ...reb } : mitPlanke;
  // ISPY_RUHE (27.12.): nur fuer I-Spy (und "alle"); nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher.
  const ruhe =
    disziplin === "i-spy" || disziplin === "alle"
      ? { ...ispyRuheUmschlag(gameState, matchdayId), ...ispyGemeinsamUmschlag(gameState, matchdayId) }
      : {};
  const mitReb = ruhe.ispyRuhe || ruhe.ispyGemeinsam ? { ...(mitReb0 ?? {}), ...ruhe } : mitReb0;
  // TAKESHI-POOL (18.12., Scheibe 3b): nur fuer Takeshi (und "alle"); nur der Wert "pool" reist mit, ohne Feld rechnet der Motor das heutige Takeshi.
  const pool = disziplin === "takeshis-castle" || disziplin === "alle" ? takeshiPoolUmschlag(gameState, matchdayId) : {};
  const mitPool = pool.takeshiPool ? { ...(mitReb ?? {}), ...pool } : mitReb;
  // SCHIRI (15.12.): nur fuer TDM (und "alle"); nur die neue Regel reist mit, ohne Feld pfeift niemand.
  const schiri = disziplin === "tdm" || disziplin === "alle" ? schiriUmschlag(gameState, matchdayId) : {};
  const mitSchiri = schiri.schiri ? { ...(mitPool ?? {}), ...schiri, ...schiriNachsichtUmschlag(gameState, matchdayId) } : mitPool;
  // KAMPF LEICHT (16.12., K4): nur fuer TDM (und "alle"); nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher.
  const leicht = disziplin === "tdm" || disziplin === "alle" ? kampfLeichtUmschlag(gameState, matchdayId) : {};
  const mitLeicht0 = leicht.kampfLeicht ? { ...(mitSchiri ?? {}), ...leicht } : mitSchiri;
  // TDM ROLLEN-STAFFEL (20.12., T2): nur fuer TDM (und "alle"); nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher.
  const rollen = disziplin === "tdm" || disziplin === "alle" ? tdmRollenAufstellungUmschlag(gameState, matchdayId) : {};
  const mitRollen = rollen.tdmRollen ? { ...(mitLeicht0 ?? {}), ...rollen } : mitLeicht0;
  // TDM FAELLT SCHNELLER / SAMMELN (30.12.): nur TDM (und "alle"); nur die neuen Regeln reisen mit.
  const fs = disziplin === "tdm" || disziplin === "alle" ? { ...tdmAngriffstempoUmschlag(gameState, matchdayId), ...tdmWendigkeitUmschlag(gameState, matchdayId), ...tdmFaelltUmschlag(gameState, matchdayId), ...tdmSammelnUmschlag(gameState, matchdayId), ...tdmAnteileUmschlag(gameState, matchdayId) } : {};
  const mitLeicht = fs.tdmFaellt || fs.tdmSammeln || fs.tdmAngriffstempo ? { ...(mitRollen ?? {}), ...fs } : mitRollen;
  // SHOWCASE DOPPELBUEHNE (18.12., S2): nur fuer Showcase (und "alle"); nur der Rueckweg "alt" reist mit, ohne Feld rechnet der Motor die Doppelbuehne.
  const sc = disziplin === "showcase" || disziplin === "alle" ? showcaseRegelUmschlag(gameState, matchdayId) : {};
  const mitSc = sc.showcaseRegel ? { ...(mitLeicht ?? {}), ...sc } : mitLeicht;
  // SHOWCASE JURY (20.12., S4): nur fuer Showcase (und "alle"); nur die neue Regel reist mit, ohne Feld wertet der Motor wie nach S3 (Publikum-Gunst allein).
  const jury = disziplin === "showcase" || disziplin === "alle" ? showcaseJuryUmschlag(gameState, matchdayId) : {};
  const mitJury = jury.juryRegel ? { ...(mitSc ?? {}), ...jury } : mitSc;
  // KAMPF-ROLLEN (23.12.): nur fuer Mini-DM, Battlefield (und "alle"); SOZIAL-BAUSTEIN (23.12.): nur Zeitfahren, Takeshi (und "alle").
  // Nur die neuen Regeln reisen mit, ohne Feld rechnet der Motor wie vorher. TDM bleibt unberuehrt.
  const kr = disziplin === "mini-dm" || disziplin === "battlefield" || disziplin === "alle" ? kampfRollenUmschlag(gameState, matchdayId) : {};
  const mitKr0 = kr.kampfRollen ? { ...(mitJury ?? {}), ...kr } : mitJury;
  // MINI-DM-FALLEN (28.12.): nur fuer Mini-DM (und "alle"); nur die neue Regel reist mit.
  const mf = disziplin === "mini-dm" || disziplin === "alle" ? minidmFallenUmschlag(gameState, matchdayId) : {};
  const mitKr = mf.minidmFallen ? { ...(mitKr0 ?? {}), ...mf } : mitKr0;
  const sozial = sozialBausteinUmschlag(gameState, disziplin, matchdayId);
  const mitSozial = sozial.sozialBaustein ? { ...(mitKr ?? {}), ...sozial } : mitKr;
  // BATTLEFIELD-BUND (23.12.): nur fuer Battlefield (und "alle"); nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher.
  const bund = disziplin === "battlefield" || disziplin === "alle" ? battlefieldBundUmschlag(gameState, matchdayId) : {};
  const mitBund = bund.battlefieldBund ? { ...(mitSozial ?? {}), ...bund } : mitSozial;
  // CHARAKTER UND ANWEISUNGEN (23.12.): nur TDM, Zeitfahren (und "alle"); nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher.
  const charakter = charakterAnweisungenUmschlag(gameState, disziplin, matchdayId);
  const mitCharakter = charakter.charakter ? { ...(mitBund ?? {}), ...charakter } : mitBund;
  // ZURUFE (30.12.): nur Zeitfahren (und "alle"); nur die neue Regel reist mit.
  const eingriffe = eingriffeUmschlag(gameState, disziplin, matchdayId);
  const mitEingriffe = eingriffe.eingriffe ? { ...(mitCharakter ?? {}), ...eingriffe } : mitCharakter;
  // DIRTY_SPORT (27.12.): nur angeschlossene Disziplinen; ohne Feld bleibt der Umschlag wie vorher.
  const dirty = dirtySportUmschlag(gameState, disziplin, matchdayId);
  const mitDirty = dirty.dirtySport ? { ...(mitEingriffe ?? {}), ...dirty } : mitEingriffe;
  // STREIT_ZEIT (28.12.): nur Wettessen; ohne Feld bleibt der Umschlag wie vorher.
  const streit = streitZeitUmschlag(gameState, disziplin, matchdayId);
  const mitStreit = streit.streitZeit ? { ...(mitDirty ?? {}), ...streit } : mitDirty;
  const gerichte = wettessenGerichteUmschlag(gameState, disziplin, matchdayId);
  const mitGerichten = gerichte.wettessenGerichte ? { ...(mitStreit ?? {}), ...gerichte } : mitStreit;
  const koennen = wettessenKoennenUmschlag(gameState, disziplin, matchdayId);
  const mitKoennen = koennen.wettessenKoennen ? { ...(mitGerichten ?? {}), ...koennen } : mitGerichten;
  // MATRIX-STAND (30.12.): nur die getauschten Disziplinen (und "alle"); nur der neue Stand reist mit, ohne Feld rechnet der Motor die offizielle Matrix.
  const matrix = (disziplin != null && MATRIX_STAND_DISZIPLINEN.has(disziplin)) || disziplin === "alle" ? matrixStandFuer(gameState) : "alt";
  const mitMatrix = matrix === "alt" ? mitKoennen : { ...(mitKoennen ?? {}), matrixStand: matrix };
  // BESTECHUNG (lib/resolve/bestechung-spieltag.ts): nur mit Fall an diesem Spieltag, sonst bleibt der Umschlag wie vorher.
  const beutel = bestechungUmschlag(gameState as unknown as GameState, disziplin, matchdayId);
  return beutel.bestechung ? { ...(mitMatrix ?? {}), ...beutel } : mitMatrix;
}

const KERN_DISZIPLINEN: ReadonlySet<string> = new Set(["tdm", "mini-dm", "battlefield", "alle"]);

function arenaFormatOhneRueckfall(
  gameState: Parameters<typeof arenaFormatByDisciplineId>[0],
  matchdayId: string | null | undefined,
  disziplin: string | null | undefined,
): ArenaFormatByDisciplineId | undefined {
  const ohneDauer = arenaFormatOhneModus(gameState, matchdayId, disziplin);
  // DAUER NACH KADERGROESSE (30.11.): die Regel reist fuer die betroffenen Disziplinen (und "alle") im Umschlag mit.
  const basis = hatDauerRegel(disziplin) || disziplin === "alle" ? { ...(ohneDauer ?? {}), dauer: dauerRegelFuer(gameState, matchdayId) } : ohneDauer;
  // WERTUNGSMODUS: nur ein abweichender Modus reist mit (s. Typ); sonst bleibt der Umschlag wie vorher.
  // HOCKEY-SHOOTOUT (29.11.): Hockey reist im Shootout mit "solo" mit, wenn die Saison Solo-Duelle spielt (wertungsModusFuer).
  const modus = disziplin ? wertungsModusUmschlag(gameState, disziplin === "alle" ? [...WERTUNGS_MODUS_BEIDE, "hockey", "basketball", "football"] : [disziplin], matchdayId) : undefined;
  return modus ? { ...(basis ?? {}), wertungsModus: modus } : basis;
}

function arenaFormatOhneModus(
  gameState: Parameters<typeof arenaFormatByDisciplineId>[0],
  matchdayId: string | null | undefined,
  disziplin: string | null | undefined,
): ArenaFormatByDisciplineId | undefined {
  if (disziplin === "climbing") return { climbing: climbingFormatFuer(gameState, matchdayId), climbingRoute: climbingRouteFuer(gameState, matchdayId) };
  if (disziplin === "tdm" || disziplin === "mini-dm") return { kampf: kampfRegelFuer(gameState, matchdayId) };
  if (disziplin === "hockey") return { hockey: hockeyFormatFuer(gameState, matchdayId), ...hockeyModusUmschlag(gameState, matchdayId), ...spielzeitUmschlag(gameState, matchdayId, disziplin) };
  if (disziplin === "basketball") return { basketball: basketballFormatFuer(gameState, matchdayId), ...basketballFormatUmschlag(gameState, matchdayId), ...spielzeitUmschlag(gameState, matchdayId, disziplin) };
  // FORMAT-VARIANTEN (30.11.): Football nur im Goal-Line-Stand (sonst bleibt der Umschlag wie vorher: kein Eintrag).
  if (disziplin === "football") {
    const fb = footballFormatUmschlag(gameState, matchdayId);
    return fb.footballFormat ? fb : undefined;
  }
  if (disziplin === "breaking") return { breaking: breakingFormatFuer(gameState, matchdayId), einMass: wertungEinMassFuer(gameState, matchdayId) };
  if (disziplin === "time-trial")
    return {
      einMass: wertungEinMassFuer(gameState, matchdayId),
      zeitfahrenStrecke: zeitfahrenStreckeFuer(gameState, matchdayId),
      ...(bahnKontaktAktivFuer(gameState, matchdayId) ? { bahnKontakt: "neu" as const } : {}),
      ...(schiriAktivFuer(gameState, matchdayId) ? { schiri: "neu" as const, ...schiriNachsichtUmschlag(gameState, matchdayId) } : {}),
      ...zeitfahrenTypUmschlag(gameState, matchdayId),
      ...zeitfahrenRundfahrtUmschlag(gameState, matchdayId),
      ...rennRollenUmschlag(gameState, "time-trial", matchdayId),
      ...zeitfahrenSoloRangUmschlag(gameState, matchdayId),
      ...streckenAbschnitteUmschlag(gameState, matchdayId),
      ...zeitfahrenEtappenProfilUmschlag(gameState, matchdayId),
      ...zeitfahrenKontaktNaeheUmschlag(gameState, matchdayId),
      ...zeitfahrenEchteKarteUmschlag(gameState, matchdayId),
    };
  // BUEHNE MEHR INHALT (29.11., lib/resolve/buehne-inhalt.ts): Showcase, Wettessen, Speed-Schach -- die Blockregel der Saison.
  if (disziplin === "showcase") return { showcase: buehneInhaltFuer(gameState, "showcase", matchdayId) };
  if (disziplin === "wettessen") return { wettessen: buehneInhaltFuer(gameState, "wettessen", matchdayId) };
  if (disziplin === "speed-schach") return { speedSchach: buehneInhaltFuer(gameState, "speed-schach", matchdayId) };
  if (disziplin === "gewichtheben") return { einMass: wertungEinMassFuer(gameState, matchdayId), ...gewichthebenFormatUmschlag(gameState, matchdayId), ...spielzeitUmschlag(gameState, matchdayId, disziplin) };
  if (disziplin && WERTUNG_EIN_MASS_DISZIPLINEN.has(disziplin)) return { einMass: wertungEinMassFuer(gameState, matchdayId) };
  if (disziplin === "takeshis-castle") return { takeshiKurs: takeshiKursFuer(gameState, matchdayId) };
  // STAFFEL-STRECKE (20.12.): nur unter dem Stempel ein Eintrag, sonst bleibt der Umschlag wie vorher.
  if (disziplin === "staffel") {
    const st = staffelStreckeUmschlag(gameState, matchdayId);
    return st.staffelStrecke ? st : undefined;
  }
  // FORMAT-VARIANTEN (29.11.): Spurt nur in einer Saison mit Ziehung (sonst bleibt der Umschlag wie vorher: kein Eintrag).
  if (disziplin === "spurt") {
    const spurt = spurtFormatUmschlag(gameState, matchdayId);
    // SPIELZEIT-REGEL (30.11.): Hatz haengt an der Regel, auch wenn der Motor das Format ohne Ziehung per Hash waehlt -- sie reist immer mit.
    return { ...(spurt.spurtFormat ? spurt : {}), ...spurtTackleNaeheUmschlag(gameState, matchdayId), ...spurtDraengelnUmschlag(gameState, matchdayId), ...spielzeitUmschlag(gameState, matchdayId, disziplin) };
  }
  if (disziplin === "alle") {
    return {
      climbing: climbingFormatFuer(gameState, matchdayId),
      climbingRoute: climbingRouteFuer(gameState, matchdayId),
      hockey: hockeyFormatFuer(gameState, matchdayId),
      ...hockeyModusUmschlag(gameState, matchdayId),
      basketball: basketballFormatFuer(gameState, matchdayId),
      ...basketballFormatUmschlag(gameState, matchdayId),
      ...footballFormatUmschlag(gameState, matchdayId),
      ...gewichthebenFormatUmschlag(gameState, matchdayId),
      breaking: breakingFormatFuer(gameState, matchdayId),
      einMass: wertungEinMassFuer(gameState, matchdayId),
      kampf: kampfRegelFuer(gameState, matchdayId),
      zeitfahrenStrecke: zeitfahrenStreckeFuer(gameState, matchdayId),
      ...(bahnKontaktAktivFuer(gameState, matchdayId) ? { bahnKontakt: "neu" as const } : {}),
      ...(schiriAktivFuer(gameState, matchdayId) ? { schiri: "neu" as const, ...schiriNachsichtUmschlag(gameState, matchdayId) } : {}),
      ...zeitfahrenTypUmschlag(gameState, matchdayId),
      ...zeitfahrenRundfahrtUmschlag(gameState, matchdayId),
      ...rennRollenUmschlag(gameState, "time-trial", matchdayId),
      ...zeitfahrenSoloRangUmschlag(gameState, matchdayId),
      ...streckenAbschnitteUmschlag(gameState, matchdayId),
      ...zeitfahrenEtappenProfilUmschlag(gameState, matchdayId),
      ...zeitfahrenKontaktNaeheUmschlag(gameState, matchdayId),
      ...zeitfahrenEchteKarteUmschlag(gameState, matchdayId),
      takeshiKurs: takeshiKursFuer(gameState, matchdayId),
      ...staffelStreckeUmschlag(gameState, matchdayId),
      ...buehneInhaltUmschlagAlle(gameState, matchdayId),
      ...spielzeitUmschlagAlle(gameState, matchdayId),
      ...spurtFormatUmschlag(gameState, matchdayId),
      ...spurtTackleNaeheUmschlag(gameState, matchdayId),
      ...spurtDraengelnUmschlag(gameState, matchdayId),
    };
  }
  return undefined;
}
