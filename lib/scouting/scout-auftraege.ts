/**
 * SCOUTING-AUFTRÄGE, KERN (13.12., docs/design/scouting-auftraege-kern-13-12.md; Konzept `scouting-auftraege-konzept-13-12.md`).
 *
 * Chris, 13.12.: Man gibt Scouting-Aufträge, die in einem Bereich oder mit bestimmten Stärken suchen (Filter Marktwert und Gehalt), jeden
 * Spieltag deckt der Scout dort Spieler auf, und gefundene Spieler tauchen trotzdem wie gewohnt im Markt auf. Kosten: ein bisschen, günstiger
 * mit höherer Stufe, einen Auftrag gratis auch ohne Office (Zahlen: `scout-auftrag-tabelle.ts`). Der Spieler kann jederzeit selbst einen
 * Auftrag anlegen und damit einen der KI (Chefscout) überschreiben; danach füllt sie wieder.
 *
 * ABLAUF JE SPIELTAG (`fuehreScoutAuftraegeAus`, vom Spieltagsabschluss gerufen, auch wenn der Mensch nicht da ist):
 *   1. Gebühr: der erste laufende Auftrag ist gratis, jeder weitere kostet `scoutAuftragGebuehr`. Reicht die Kasse nicht, ruhen die
 *      bezahlten Aufträge an diesem Spieltag (die Kasse wird nie negativ gebucht).
 *   2. Reifen: Funde in der Fundliste gewinnen Sicherheit (bis 50), danach werden sie mit dem schärferen Bild neu bewertet.
 *   3. Suchfeld: alle Spieler außerhalb des eigenen Kaders, die die ÖFFENTLICHEN Kriterien erfüllen (Achse, Klasse, Rasse, Marktwert,
 *      Gehalt, frei oder auch andere Teams). Nur diese Zahl zeigt die Vorschau.
 *   4. Reihenfolge: nach der vernebelten Sicht des Teams auf das Suchziel (`kiSichtAufSpieler`), bei Gleichstand der niedrigere Marktwert.
 *      Kein Zufall: gleicher Spielstand, gleiche Reihenfolge.
 *   5. Sichtung: die ersten `tempo` Spieler bekommen +25 Sicherheit (`scoutIntelByTeamId`, Quelle `auftrag`).
 *   6. Fund oder nicht: der GEZEIGTE Bereich entscheidet (10er unbekannt, 5er beobachtet, exakt auf Stufe 5), nie der wahre Wert dahinter.
 *
 * NEBEL: verdeckte Werte erscheinen nur als Bereich (`sichtbarerBereich`), nie als „~Zahl“. Das Suchfeld zählt nur öffentliche Kriterien,
 * sonst ließen sich verdeckte Werte durch Probieren ablesen. Das Gehalt ist immer exakt. Beim Marktwert zählt für Menschen-Teams die GEZEIGTE Zahl (`marktwertSichtVon`, bei Fremden
 * der untere Rand der Spanne), nie der verdeckte Leistungswert: sonst läse der Filter ihn durch Probieren aus.
 * MEHRSPIELER: alles liegt je Team (`seasonState.scoutAuftraegeByTeamId[teamId]`), nie ein hartes Team; der Server rechnet auch für
 * abwesende Menschen. Kein Exklusivrecht: zwei Teams können denselben Spieler finden.
 * STEMPEL: nur mit `scoutAuftragRegelFuer(...) === "neu"` (Rückweg `OLY_SCOUT_AUFTRAEGE=aus`); dann entfallen die passiven Scouts.
 */
import { grundGehaltFuer } from "@/lib/contracts/grund-gehalt";
import { baueKiSichtKontext, kiNebelBreite, kiSichtAufSpieler, kiWissensStufe, type KiSichtKontext } from "@/lib/ai/ki-nebel";
import type {
  GameState,
  Player,
  PlayerScoutIntelRecord,
  ScoutAuftrag,
  ScoutAuftragAchse,
  ScoutAuftragBereich,
  ScoutAuftragFilter,
  ScoutAuftragQuelle,
  ScoutAuftragSuche,
  ScoutProfilSuche,
  ScoutAuftragStaerke,
  ScoutAuftragTeamStand,
  ScoutAttributName,
  ScoutFund,
} from "@/lib/data/olyDataTypes";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { kiScoutZielAktivFuer } from "@/lib/resolve/ki-scout-ziel";
import { mitPreisMerker } from "@/lib/foundation/rechen-merker";
import { kiScoutZielListen } from "@/lib/scouting/scout-ki-draft-ziel";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { marktwertSichtVon } from "@/lib/marktwert/marktwert-sicht";
import type { PlayerGeneratorAttributeKey } from "@/lib/player-generator/official-discipline-weights";
import { attributSpanne, attributWissenFuerAnteil, disziplinSpanne, scoutStufeAusWissen, type AttributWissen } from "@/lib/scouting/scout-spanne";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { disziplinAttribute, oeffneScoutMappe, schreibeScoutEintraege, scoutKraftJeSpieltag, verteileScoutKraft, type ScoutEintrag } from "@/lib/scouting/scout-kraft";
import { SCOUT_KRAFT_ANTEIL, SCOUT_KRAFT_PROFILE_MAX, SCOUT_KRAFT_REGLER, SCOUT_KRAFT_VOR_DRAFT, SCOUT_PROFIL_ZIEL } from "@/lib/scouting/scout-kraft-zahlen";
import { getScoutingWatchlistForTeam } from "@/lib/scouting/scouting-watchlist-service";
import { kommtZuUns, passtInsProfil, profilFokusAttribute, profilReihenfolge, scoutProfilFeld, SCOUT_PROFIL_ALTER, type ScoutProfilFeld } from "@/lib/scouting/scout-profil";
import { scoutNurSpannen, scoutWissenProzentFuer } from "@/lib/scouting/scout-sicht";
import { scoutAuftragRegelFuer } from "@/lib/resolve/scout-auftrag-regel";
import { scoutTempoFuer } from "@/lib/resolve/scout-tempo";
import { scoutTruppFuer } from "@/lib/resolve/scout-trupp";
import { mitSpannenSaat } from "@/lib/resolve/spannen-saat";
import { kampfartNachtragFuer } from "@/lib/resolve/kampfart-nachtrag";
import { waffenKorrekturFuer } from "@/lib/resolve/waffen-korrektur";
import { istScoutRolle, spielerHatScoutRolle } from "@/lib/scouting/scout-rollen";
import {
  SCOUT_AUFTRAEGE_MAX,
  SCOUT_FUNDE_MAX,
  SCOUT_FUND_REIFE_MAX,
  SCOUT_KNAPP_ABSTAND,
  SCOUT_KNAPP_MAX,
  SCOUT_KURZBERICHT_MAX,
  SCOUT_KURZBERICHT_MAX_NEU,
  SCOUT_SICHTUNGEN_JE_SCOUT,
  SCOUT_STAERKEN_MAX,
  SCOUT_STAERKE_SCHWELLE,
  SCOUT_TRUPP_GRATIS,
  scoutAuftragStufe,
  scoutTruppGebuehr,
  scoutTruppGroesse,
  type ScoutTempoModus,
} from "@/lib/scouting/scout-auftrag-tabelle";
import { getEffectiveScoutingLevel, getPlayerRevealConfidence, getScoutingOfficeLevel } from "@/lib/scouting/scouting-reveal-state";
import { scoutDuellSicherheit } from "@/lib/scouting/scout-duell-wissen";
import { scoutEhemaligenStufe, scoutSichtStempel, scoutWissenSicherheit } from "@/lib/scouting/scout-wissen";
import { nebelKorb } from "@/lib/foundation/nebel-korb";
import { matrixStandFuer, type MatrixStand } from "@/lib/player-generator/matrix-stand";

const ACHSEN: readonly ScoutAuftragAchse[] = ["pow", "spe", "men", "soc"];
const ATTRIBUTE: readonly ScoutAttributName[] = [
  "power", "health", "stamina", "intelligence", "awareness", "determination",
  "speed", "dexterity", "charisma", "will", "spirit", "torment",
];

/**
 * Die Aufträge gelten nur, wenn der Spielstand den Stempel trägt UND er für den Spieltag „neu“ sagt (Rückweg `OLY_SCOUT_AUFTRAEGE=aus`).
 * Ohne Stempel (roher Spielstand vor dem Laden, Werkzeuge, alte Tests) bleibt das alte Verhalten mit den passiven Scouts. Neues Spiel:
 * ab Saison 1. Laufender Spielstand: der Lade-Stempel gilt ab dem ersten noch nicht gewerteten Spieltag.
 */
export function scoutAuftraegeAktivFuer(gameState: GameState, matchdayId?: string | null): boolean {
  if (!gameState.seasonState?.scoutAuftragRegel) return false;
  return scoutAuftragRegelFuer(gameState, matchdayId) === "neu";
}

/** Das neue Tempo gilt nur mit dem Stempel `scoutTempo` im Spielstand UND „neu“ für den Spieltag (Rückweg `OLY_SCOUT_TEMPO=alt`). */
export function scoutTempoNeuFuer(gameState: GameState, matchdayId?: string | null): boolean {
  return scoutTempoModusFuer(gameState, matchdayId) !== "alt";
}

/** Welche Tempo-Fassung für den Spieltag gilt: „alt“ ohne Stempel, sonst „neu“ (18.12.) oder „schnell“ (19.12.). */
export function scoutTempoModusFuer(gameState: GameState, matchdayId?: string | null): ScoutTempoModus {
  if (!gameState.seasonState?.scoutTempo) return "alt";
  return scoutTempoFuer(gameState, matchdayId);
}

/**
 * Der Trupp gilt nur mit dem Stempel `scoutTrupp` im Spielstand UND „neu“ für den Spieltag (Rückweg `OLY_SCOUT_TRUPP=alt`) und nur zusammen
 * mit den Aufträgen. Ohne Stempel (roher Stand, Werkzeuge, alte Tests) bleiben Plätze, Tempo und Gebühr je Auftrag wie vorher.
 */
export function scoutTruppAktivFuer(gameState: GameState, matchdayId?: string | null): boolean {
  // Scout-Kraft (22.12.): kein Trupp, keine Zuteilung, keine Gebühren.
  if (!gameState.seasonState?.scoutTrupp || scoutKraftAktivFuer(gameState)) return false;
  return scoutAuftraegeAktivFuer(gameState, matchdayId) && scoutTruppFuer(gameState, matchdayId) === "neu";
}

export function leererScoutAuftragStand(): ScoutAuftragTeamStand {
  return { auftraege: [], chefscout: true, naechsteNr: 1, gebuehren: [], gebuehrRest: 0, letzterSpieltag: null };
}

export function scoutAuftragStand(gameState: GameState, teamId: string): ScoutAuftragTeamStand {
  return gameState.seasonState.scoutAuftraegeByTeamId?.[teamId] ?? leererScoutAuftragStand();
}

/**
 * Löst „Bedarf“ in einen echten Suchbereich auf: der k-te nicht pausierte Bedarfs-Auftrag des Teams nimmt die k-te Lücke aus
 * `stand.bedarf` (vom Chefscout je Spieltag geschrieben, derselben Bedarfsrechnung wie beim KI-Kauf). Alle anderen Bereiche bleiben.
 * Gibt es (noch) keine Lücke, ist das Ergebnis `null`: der Auftrag sichtet an diesem Spieltag nichts.
 */
export function loeseScoutBereichAuf(stand: ScoutAuftragTeamStand, auftrag: ScoutAuftrag): ScoutAuftragBereich | null {
  if (auftrag.bereich.art !== "bedarf") return auftrag.bereich;
  const bedarfsAuftraege = stand.auftraege.filter((a) => a.bereich.art === "bedarf" && !a.pausiert);
  const index = bedarfsAuftraege.findIndex((a) => a.id === auftrag.id);
  const luecke = index >= 0 ? stand.bedarf?.disziplinen[index] : undefined;
  return luecke ? { art: "disziplin", disziplinId: luecke.disziplinId, stufe: luecke.stufe } : null;
}

/** Schreibt den Stand eines Teams in den Spielstand (rein). Für den Chefscout (`scout-chefscout.ts`); die Seite schreibt über die Anlege- und Änderungsfunktionen. */
export function setzeScoutAuftragStand(gameState: GameState, teamId: string, stand: ScoutAuftragTeamStand): GameState {
  return mitStand(gameState, teamId, stand);
}

function mitStand(gameState: GameState, teamId: string, stand: ScoutAuftragTeamStand): GameState {
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      scoutAuftraegeByTeamId: { ...(gameState.seasonState.scoutAuftraegeByTeamId ?? {}), [teamId]: stand },
    },
  };
}

/** Wie viele Aufträge dieses Team gleichzeitig haben darf: mit Trupp höchstens 5 (egal welche Stufe), sonst nach Office-Stufe (auch ohne Office einen). */
export function scoutAuftragPlaetze(gameState: GameState, teamId: string): number {
  if (scoutKraftAktivFuer(gameState)) return SCOUT_KRAFT_PROFILE_MAX;
  if (scoutTruppAktivFuer(gameState)) return SCOUT_AUFTRAEGE_MAX;
  return scoutAuftragStufe(getScoutingOfficeLevel(gameState, teamId)).plaetze;
}

/** Scouts im Trupp dieses Teams (5/7/9/11/13/15 nach Office-Stufe); ohne Stempel `scoutTrupp` 0. */
export function scoutTruppGroesseFuer(gameState: GameState, teamId: string, matchdayId?: string | null): number {
  return scoutTruppAktivFuer(gameState, matchdayId) ? scoutTruppGroesse(getScoutingOfficeLevel(gameState, teamId)) : 0;
}

export type ScoutTruppVerteilung = {
  /** Scouts im Trupp (oder die Zahl, die an dem Spieltag arbeitet). */
  trupp: number;
  /** Scouts je laufendem Auftrag (Schlüssel: Auftrags-Id). */
  jeAuftrag: Record<string, number>;
  /** Davon verteilt. */
  verteilt: number;
  /** Nicht verteilt (Streifzug, kommt mit Scheibe 3). */
  frei: number;
};

/**
 * Wer sichtet wie viel: die laufenden Aufträge (nicht pausiert, Menschen zuerst, höchstens `plaetze`), jeder mit seinen Scouts. Aufträge mit
 * gesetztem `scouts` bekommen sie zuerst (in der Reihenfolge der Liste, nie mehr als übrig sind), alle ohne Wert teilen sich den Rest nach der
 * Standardzuteilung: so viele Scouts, wie das alte Tempo der Office-Stufe an Sichtungen brachte (laufende Aufträge „bekommen Scouts nach altem Tempo“).
 * `trupp` überschreibt die Größe (an einem Spieltag mit leerer Kasse arbeiten nur die gratis Scouts).
 */
export function scoutTruppVerteilung(gameState: GameState, teamId: string, trupp?: number): ScoutTruppVerteilung {
  const buero = getScoutingOfficeLevel(gameState, teamId);
  const groesse = trupp ?? scoutTruppGroesse(buero);
  const stand = scoutAuftragStand(gameState, teamId);
  const laufende = scoutLaufendeAuftraege(gameState, teamId, stand);
  const standard = scoutStandardZuteilung(gameState, buero);
  const jeAuftrag: Record<string, number> = {};
  let rest = groesse;
  for (const auftrag of laufende) {
    if (auftrag.scouts == null) continue;
    const n = Math.min(rest, Math.max(0, Math.floor(auftrag.scouts)));
    jeAuftrag[auftrag.id] = n;
    rest -= n;
  }
  for (const auftrag of laufende) {
    if (auftrag.scouts != null) continue;
    const n = Math.min(rest, standard);
    jeAuftrag[auftrag.id] = n;
    rest -= n;
  }
  return { trupp: groesse, jeAuftrag, verteilt: groesse - rest, frei: rest };
}

/** Standardzuteilung eines Auftrags ohne gesetzten Wert: so viele Scouts, wie das alte Tempo der Office-Stufe an Sichtungen brachte (aufgerundet). */
function scoutStandardZuteilung(gameState: GameState, buero: number): number {
  return Math.max(1, Math.ceil(scoutAuftragStufe(buero, scoutTempoModusFuer(gameState)).tempo / SCOUT_SICHTUNGEN_JE_SCOUT));
}

/**
 * So viele Aufträge füllt der Chefscout (und die KI) höchstens selbst: mit Trupp nur so viele, wie der Trupp mit der Standardzuteilung versorgt
 * (Stufe 0: 3 statt 5), damit keine Aufträge ohne Scout herumstehen. Die Seite erlaubt dem Menschen bis zu 5.
 */
export function scoutChefscoutPlaetze(gameState: GameState, teamId: string): number {
  const plaetze = scoutAuftragPlaetze(gameState, teamId);
  if (!scoutTruppAktivFuer(gameState)) return plaetze;
  const buero = getScoutingOfficeLevel(gameState, teamId);
  return Math.min(plaetze, Math.ceil(scoutTruppGroesse(buero) / scoutStandardZuteilung(gameState, buero)));
}

/** Die Aufträge, die laufen dürfen: nicht pausiert, Aufträge des Menschen zuerst (stabil), die ersten `plaetze`. */
function scoutLaufendeAuftraege(gameState: GameState, teamId: string, stand: ScoutAuftragTeamStand): ScoutAuftrag[] {
  const plaetze = scoutAuftragPlaetze(gameState, teamId);
  return [...stand.auftraege.filter((a) => !a.pausiert && a.quelle === "mensch"), ...stand.auftraege.filter((a) => !a.pausiert && a.quelle !== "mensch")].slice(0, plaetze);
}

/**
 * Teilt einem Auftrag Scouts zu (Plus/Minus auf der Seite, Scheibe 2). Die Summe aller laufenden Aufträge darf den Trupp nicht übersteigen; sonst
 * kommt `zu_viele_scouts`. 0 ist erlaubt (der Auftrag ruht). Das Zuteilen übernimmt der Mensch: der Chefscout fasst gesetzte Werte nicht an.
 */
export function setzeScoutAuftragScouts(gameState: GameState, teamId: string, auftragId: string, anzahl: number): ScoutAuftragErgebnis {
  if (!scoutTruppAktivFuer(gameState)) return { ok: false, fehler: "regel_aus" };
  const stand = scoutAuftragStand(gameState, teamId);
  if (!stand.auftraege.some((a) => a.id === auftragId)) return { ok: false, fehler: "unbekannter_auftrag" };
  if (!Number.isInteger(anzahl) || anzahl < 0 || anzahl > scoutTruppGroesse(getScoutingOfficeLevel(gameState, teamId))) return { ok: false, fehler: "zu_viele_scouts" };
  const probe = mitStand(gameState, teamId, { ...stand, auftraege: stand.auftraege.map((a) => (a.id === auftragId ? { ...a, scouts: anzahl } : a)) });
  const verteilung = scoutTruppVerteilung(probe, teamId);
  const laufende = scoutLaufendeAuftraege(probe, teamId, scoutAuftragStand(probe, teamId));
  // Die Summe der gesetzten Werte (und nur die zählt hier) darf den Trupp nicht übersteigen; die Standardzuteilung der übrigen füllt nur den Rest.
  const gesetzt = laufende.reduce((summe, a) => summe + (a.scouts != null ? Math.max(0, Math.floor(a.scouts)) : 0), 0);
  if (gesetzt > verteilung.trupp) return { ok: false, fehler: "zu_viele_scouts" };
  return { ok: true, gameState: probe, auftragId };
}

/** Schlüssel des Spieltags (Saison:Spieltag), an dem die Aufträge laufen. */
export function scoutSpieltagSchluessel(gameState: GameState, matchdayId?: string | null): string {
  return `${gameState.season.id}:${matchdayId ?? `md${gameState.season.currentMatchday}`}`;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Anlegen, Ändern, Beenden (reine Funktionen auf dem Spielstand; der Schreibweg prüft den Besitzer, nicht dieses Modul)
// ---------------------------------------------------------------------------------------------------------------------------------

export type ScoutAuftragEingabe = {
  quelle?: ScoutAuftragQuelle;
  bereich: ScoutAuftragBereich;
  staerken?: ScoutAuftragStaerke[];
  filter?: ScoutAuftragFilter;
};

export type ScoutAuftragFehler =
  | "regel_aus"
  | "keine_plaetze"
  | "ungueltiger_bereich"
  | "ungueltige_staerke"
  | "zu_viele_staerken"
  | "ungueltiger_filter"
  | "zu_viele_scouts"
  | "unbekannter_auftrag";

export type ScoutAuftragErgebnis =
  | { ok: true; gameState: GameState; auftragId: string; verdraengt?: string }
  | { ok: false; fehler: ScoutAuftragFehler };

function zahlOk(wert: unknown, min: number, max: number): boolean {
  return typeof wert === "number" && Number.isFinite(wert) && wert >= min && wert <= max;
}

function bereichOk(bereich: ScoutAuftragBereich): boolean {
  switch (bereich.art) {
    case "achse": return ACHSEN.includes(bereich.achse) && zahlOk(bereich.ab, 0, 100);
    case "disziplin": return bereich.disziplinId.length > 0 && bereich.stufe in SCOUT_STAERKE_SCHWELLE;
    case "klasse": return bereich.className.length > 0;
    case "rasse": return bereich.race.length > 0;
    case "rolle": return istScoutRolle(bereich.rolle);
    case "bedarf":
    case "offen": return true;
    default: return false;
  }
}

function staerkeOk(staerke: ScoutAuftragStaerke): boolean {
  switch (staerke.art) {
    case "achse": return ACHSEN.includes(staerke.achse) && zahlOk(staerke.ab, 0, 100);
    case "disziplin": return staerke.disziplinId.length > 0 && staerke.stufe in SCOUT_STAERKE_SCHWELLE;
    case "attribut": return ATTRIBUTE.includes(staerke.attribut) && staerke.stufe in SCOUT_STAERKE_SCHWELLE;
    default: return false;
  }
}

function sucheOk(suche: ScoutAuftragSuche | undefined): boolean {
  if (!suche) return true;
  const texte = (liste: unknown): boolean => liste == null || (Array.isArray(liste) && liste.length <= 40 && liste.every((x) => typeof x === "string" && x.length > 0));
  if (!texte(suche.klassen) || !texte(suche.rassen)) return false;
  if (suche.achsen != null && !(Array.isArray(suche.achsen) && suche.achsen.length <= ACHSEN.length && suche.achsen.every((a) => ACHSEN.includes(a.achse) && zahlOk(a.ab, 0, 100)))) return false;
  if (suche.disziplinen != null && !(texte(suche.disziplinen.ids) && suche.disziplinen.stufe in SCOUT_STAERKE_SCHWELLE)) return false;
  return true;
}

function profilOk(profil: ScoutProfilSuche | undefined): boolean {
  if (!profil) return true;
  const teil = (liste: unknown, erlaubt?: readonly string[]): boolean =>
    liste == null || (Array.isArray(liste) && liste.length <= 40 && liste.every((x) => typeof x === "string" && x.length > 0 && (!erlaubt || erlaubt.includes(x))));
  if (!teil(profil.alter, SCOUT_PROFIL_ALTER.map((b) => b.id)) || !teil(profil.art, ["sofort", "talent", "schnaeppchen", "soeldner"])) return false;
  if (!teil(profil.bereiche, ACHSEN) || !teil(profil.disziplinen) || !teil(profil.klassen)) return false;
  for (const zahl of [profil.mwVon, profil.mwBis, profil.gehaltBis]) if (zahl != null && !zahlOk(zahl, 0, Number.MAX_SAFE_INTEGER)) return false;
  return profil.fitAb == null || zahlOk(profil.fitAb, -100, 100);
}

function filterOk(filter: ScoutAuftragFilter): boolean {
  if (!sucheOk(filter.suche) || !profilOk(filter.profil)) return false;
  const { marktwertVon: von, marktwertBis: bis, gehaltBis } = filter;
  if (von != null && !zahlOk(von, 0, Number.MAX_SAFE_INTEGER)) return false;
  if (bis != null && !zahlOk(bis, 0, Number.MAX_SAFE_INTEGER)) return false;
  if (gehaltBis != null && !zahlOk(gehaltBis, 0, Number.MAX_SAFE_INTEGER)) return false;
  return !(von != null && bis != null && von > bis);
}

export function pruefeScoutAuftragEingabe(eingabe: ScoutAuftragEingabe): ScoutAuftragFehler | null {
  if (!bereichOk(eingabe.bereich)) return "ungueltiger_bereich";
  const staerken = eingabe.staerken ?? [];
  if (staerken.length > SCOUT_STAERKEN_MAX) return "zu_viele_staerken";
  if (!staerken.every(staerkeOk)) return "ungueltige_staerke";
  if (!filterOk(eingabe.filter ?? {})) return "ungueltiger_filter";
  return null;
}

/**
 * Legt einen Auftrag an. Ist kein Platz frei, überschreibt ein Auftrag des MENSCHEN den jüngsten Auftrag von Chefscout oder KI (dessen Funde
 * verschwinden mit ihm, ihr Wissen bleibt); Aufträge des Menschen fasst die Automatik nie an. Ein Auftrag der Automatik verdrängt nichts.
 */
export function legeScoutAuftragAn(gameState: GameState, teamId: string, eingabe: ScoutAuftragEingabe, jetzt: string = new Date().toISOString()): ScoutAuftragErgebnis {
  if (!scoutAuftraegeAktivFuer(gameState)) return { ok: false, fehler: "regel_aus" };
  const fehler = pruefeScoutAuftragEingabe(eingabe);
  if (fehler) return { ok: false, fehler };
  const quelle = eingabe.quelle ?? "mensch";
  const stand = scoutAuftragStand(gameState, teamId);
  let auftraege = stand.auftraege;
  let verdraengt: string | undefined;
  if (auftraege.length >= scoutAuftragPlaetze(gameState, teamId)) {
    const automatisch = [...auftraege].reverse().find((auftrag) => auftrag.quelle !== "mensch");
    if (quelle !== "mensch" || !automatisch) return { ok: false, fehler: "keine_plaetze" };
    verdraengt = automatisch.id;
    auftraege = auftraege.filter((auftrag) => auftrag.id !== automatisch.id);
  }
  const id = `scout-auftrag:${teamId}:${stand.naechsteNr}`;
  const auftrag: ScoutAuftrag = {
    id,
    quelle,
    bereich: eingabe.bereich,
    staerken: [...(eingabe.staerken ?? [])],
    filter: { ...(eingabe.filter ?? {}) },
    saisonId: gameState.season.id,
    gestartetAm: jetzt,
    gesichtet: [],
    abgelehnt: [],
    funde: [],
    knappDaneben: [],
    letzterLauf: null,
  };
  const next = mitStand(gameState, teamId, { ...stand, auftraege: [...auftraege, auftrag], naechsteNr: stand.naechsteNr + 1 });
  return { ok: true, gameState: next, auftragId: id, ...(verdraengt ? { verdraengt } : {}) };
}

function fundIds(auftrag: ScoutAuftrag): string[] {
  return [...auftrag.funde, ...auftrag.knappDaneben].map((fund) => fund.playerId);
}

// Wissen bleibt (Chris, 14.12.): Beenden, Ändern, „Passt nicht“ und Verdrängen nehmen den Spieler aus der Fundliste, aber nie sein Wissen. Es
// verblasst nur langsam (`scout-wissen.ts`); ist der Spieler in keiner Fundliste mehr, zählt der Record als Kurzbericht und fällt erst mit dem
// Verblassen oder der Obergrenze `SCOUT_KURZBERICHT_MAX` weg (`kuerzeKurzberichte`).

export function beendeScoutAuftrag(gameState: GameState, teamId: string, auftragId: string): ScoutAuftragErgebnis {
  const stand = scoutAuftragStand(gameState, teamId);
  const auftrag = stand.auftraege.find((a) => a.id === auftragId);
  if (!auftrag) return { ok: false, fehler: "unbekannter_auftrag" };
  const uebrige = stand.auftraege.filter((a) => a.id !== auftragId);
  const next = mitStand(gameState, teamId, { ...stand, auftraege: uebrige });
  return { ok: true, gameState: next, auftragId };
}

/**
 * Ändert einen Auftrag (Seite „Aufträge“, „Ändern“ bzw. „Übernehmen und ändern“): neue Kriterien, gleicher Platz und gleiche Nummer. Die Sichtungen
 * und Funde gehörten zu den alten Kriterien und fangen neu an; „Passt nicht“ und die Pause bleiben. Der Auftrag gehört danach dem Menschen
 * (er überschreibt damit den Chefscout oder die KI). Das Wissen aus Wunschliste und Beobachtung bleibt, wie bei `beendeScoutAuftrag`.
 */
export function aendereScoutAuftrag(gameState: GameState, teamId: string, auftragId: string, eingabe: ScoutAuftragEingabe, jetzt: string = new Date().toISOString()): ScoutAuftragErgebnis {
  if (!scoutAuftraegeAktivFuer(gameState)) return { ok: false, fehler: "regel_aus" };
  const stand = scoutAuftragStand(gameState, teamId);
  const alt = stand.auftraege.find((a) => a.id === auftragId);
  if (!alt) return { ok: false, fehler: "unbekannter_auftrag" };
  const fehler = pruefeScoutAuftragEingabe(eingabe);
  if (fehler) return { ok: false, fehler };
  const neu: ScoutAuftrag = {
    ...alt,
    quelle: "mensch",
    bereich: eingabe.bereich,
    staerken: [...(eingabe.staerken ?? [])],
    filter: { ...(eingabe.filter ?? {}) },
    saisonId: gameState.season.id,
    gestartetAm: jetzt,
    gesichtet: [],
    funde: [],
    knappDaneben: [],
    letzterLauf: null,
  };
  const auftraege = stand.auftraege.map((a) => (a.id === auftragId ? neu : a));
  const next = mitStand(gameState, teamId, { ...stand, auftraege });
  return { ok: true, gameState: next, auftragId };
}

export function pausiereScoutAuftrag(gameState: GameState, teamId: string, auftragId: string, pausiert: boolean): ScoutAuftragErgebnis {
  const stand = scoutAuftragStand(gameState, teamId);
  if (!stand.auftraege.some((a) => a.id === auftragId)) return { ok: false, fehler: "unbekannter_auftrag" };
  const auftraege = stand.auftraege.map((a) => (a.id === auftragId ? { ...a, pausiert } : a));
  return { ok: true, gameState: mitStand(gameState, teamId, { ...stand, auftraege }), auftragId };
}

/** „Passt nicht“: der Spieler verschwindet aus der Fundliste dieses Auftrags und kommt dort nie wieder. */
export function lehneScoutFundAb(gameState: GameState, teamId: string, auftragId: string, playerId: string): ScoutAuftragErgebnis {
  const stand = scoutAuftragStand(gameState, teamId);
  const auftrag = stand.auftraege.find((a) => a.id === auftragId);
  if (!auftrag) return { ok: false, fehler: "unbekannter_auftrag" };
  const neu: ScoutAuftrag = {
    ...auftrag,
    funde: auftrag.funde.filter((f) => f.playerId !== playerId),
    knappDaneben: auftrag.knappDaneben.filter((f) => f.playerId !== playerId),
    abgelehnt: auftrag.abgelehnt.includes(playerId) ? auftrag.abgelehnt : [...auftrag.abgelehnt, playerId],
  };
  const auftraege = stand.auftraege.map((a) => (a.id === auftragId ? neu : a));
  const next = mitStand(gameState, teamId, { ...stand, auftraege });
  return { ok: true, gameState: next, auftragId };
}

export function setzeScoutChefscout(gameState: GameState, teamId: string, an: boolean): GameState {
  const stand = scoutAuftragStand(gameState, teamId);
  return stand.chefscout === an && gameState.seasonState.scoutAuftraegeByTeamId?.[teamId] ? gameState : mitStand(gameState, teamId, { ...stand, chefscout: an });
}

/** Schalter „Beste Funde von selbst auf die Wunschliste“ (Standard an). */
export function setzeScoutAutoWunschliste(gameState: GameState, teamId: string, an: boolean): GameState {
  const stand = scoutAuftragStand(gameState, teamId);
  return (stand.autoWunschliste !== false) === an && gameState.seasonState.scoutAuftraegeByTeamId?.[teamId] ? gameState : mitStand(gameState, teamId, { ...stand, autoWunschliste: an });
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Suchfeld (öffentlich) und Ziele (verdeckt)
// ---------------------------------------------------------------------------------------------------------------------------------

/** Ein verdecktes Ziel: Wert des Spielers, der im Nebel liegt, und die Schwelle. */
type VerdecktesZiel = { art: "disziplin" | "attribut"; schluessel: string; schwelle: number; /** Ziele einer Gruppe gelten als „eines davon“ (ODER), alle anderen müssen erreicht werden. */ gruppe?: string };

function verdeckteZiele(bereich: ScoutAuftragBereich, staerken: readonly ScoutAuftragStaerke[], filter?: ScoutAuftragFilter): VerdecktesZiel[] {
  const ziele: VerdecktesZiel[] = [];
  if (bereich.art === "disziplin") ziele.push({ art: "disziplin", schluessel: bereich.disziplinId, schwelle: SCOUT_STAERKE_SCHWELLE[bereich.stufe] });
  const gewaehlt = filter?.suche?.disziplinen;
  if (gewaehlt && gewaehlt.ids.length > 0) {
    for (const id of gewaehlt.ids) ziele.push({ art: "disziplin", schluessel: id, schwelle: SCOUT_STAERKE_SCHWELLE[gewaehlt.stufe], ...(gewaehlt.ids.length > 1 ? { gruppe: "suche-disziplinen" } : {}) });
  }
  for (const staerke of staerken) {
    if (staerke.art === "disziplin") ziele.push({ art: "disziplin", schluessel: staerke.disziplinId, schwelle: SCOUT_STAERKE_SCHWELLE[staerke.stufe] });
    else if (staerke.art === "attribut") ziele.push({ art: "attribut", schluessel: staerke.attribut, schwelle: SCOUT_STAERKE_SCHWELLE[staerke.stufe] });
  }
  return ziele;
}

function wahrerWert(player: Player, ziel: VerdecktesZiel): number {
  const roh = ziel.art === "disziplin"
    ? player.disciplineRatings?.[ziel.schluessel]
    : (player.attributeSheetStats as Record<string, number | null | undefined> | undefined)?.[ziel.schluessel];
  return typeof roh === "number" && Number.isFinite(roh) ? roh : 0;
}

type SuchfeldKontext = {
  eigeneIds: ReadonlySet<string>;
  /** Spieler, die in irgendeinem Kader stehen (= nicht frei). */
  vergebeneIds: ReadonlySet<string>;
  /** Marktwert für Filter und Reihenfolge, s. `scoutMarktwertFuer`. */
  marktwert: (player: Player) => number;
  /** Erster Eindruck für Suchprofile (faul: nur gerechnet, wenn ein Profil ihn braucht). */
  profilFeld: () => ScoutProfilFeld;
  /** Die eine Gehaltsrechnung (wie beim Kauf). */
  gehalt: (player: Player) => number | null;
  /** Zählen nachgetragene Kampfarten schon (Stempel kampfartNachtrag)? */
  kampfartNachtrag: boolean;
  /** Gilt die Waffen-Korrektur schon (Stempel waffenKorrektur)? */
  waffenKorrektur: boolean;
};

/**
 * Menschen-Teams filtern und ordnen nach dem, was sie SEHEN (bei fremden Spielern der untere Rand der Marktwert-Spanne), nie nach dem verdeckten Leistungswert. KI-Teams sieht niemand
 * scouten, ihre Suche bleibt wie bisher. Je Spieler einmal gerechnet.
 */
function scoutMarktwertFuer(gameState: GameState, teamId: string): (player: Player) => number {
  const team = gameState.teams.find((entry) => entry.teamId === teamId);
  const kiGefuehrt = !team?.humanControlled && (getTeamControlSettings(gameState, teamId)?.controlMode ?? "ai") === "ai";
  if (kiGefuehrt) return (player) => player.marketValue ?? 0;
  const gemerkt = new Map<string, number>();
  return (player) => {
    let wert = gemerkt.get(player.id);
    if (wert === undefined) {
      wert = marktwertSichtVon(gameState, teamId, player).von;
      gemerkt.set(player.id, wert);
    }
    return wert;
  };
}

function baueSuchfeldKontext(gameState: GameState, teamId: string): SuchfeldKontext {
  const eigene = new Set<string>();
  const vergeben = new Set<string>();
  for (const eintrag of gameState.rosters ?? []) {
    vergeben.add(eintrag.playerId);
    if (eintrag.teamId === teamId) eigene.add(eintrag.playerId);
  }
  return { eigeneIds: eigene, vergebeneIds: vergeben, marktwert: scoutMarktwertFuer(gameState, teamId), gehalt: (player: Player) => grundGehaltFuer(gameState, player), profilFeld: () => scoutProfilFeld(gameState, teamId), kampfartNachtrag: kampfartNachtragFuer(gameState) === "neu", waffenKorrektur: Boolean(gameState.seasonState?.waffenKorrektur) && waffenKorrekturFuer(gameState) === "neu" };
}

/** Öffentliche Kriterien: Achse, Klasse, Rasse, Marktwert, Gehalt, frei oder auch andere Teams. Verdeckte Stärken zählen hier nie. */
function erfuelltOeffentliches(player: Player, bereich: ScoutAuftragBereich, staerken: readonly ScoutAuftragStaerke[], filter: ScoutAuftragFilter, kontext: SuchfeldKontext): boolean {
  if (kontext.eigeneIds.has(player.id)) return false;
  if (!filter.auchAndereTeams && kontext.vergebeneIds.has(player.id)) return false;
  if (filter.marktwertVon != null || filter.marktwertBis != null) {
    const marktwert = kontext.marktwert(player);
    if (filter.marktwertVon != null && marktwert < filter.marktwertVon) return false;
    if (filter.marktwertBis != null && marktwert > filter.marktwertBis) return false;
  }
  if (filter.gehaltBis != null && (kontext.gehalt(player) ?? 0) > filter.gehaltBis) return false;
  if (bereich.art === "achse" && (player.coreStats?.[bereich.achse] ?? 0) < bereich.ab) return false;
  if (bereich.art === "klasse" && player.className !== bereich.className) return false;
  if (bereich.art === "rasse" && player.race !== bereich.race) return false;
  if (bereich.art === "rolle" && !spielerHatScoutRolle(player, bereich.rolle, kontext.kampfartNachtrag, kontext.waffenKorrektur)) return false;
  const suche = filter.suche;
  if (suche) {
    if (suche.klassen && suche.klassen.length > 0 && !suche.klassen.includes(player.className)) return false;
    if (suche.rassen && suche.rassen.length > 0 && !suche.rassen.includes(player.race)) return false;
    for (const achse of suche.achsen ?? []) if ((player.coreStats?.[achse.achse] ?? 0) < achse.ab) return false;
  }
  for (const staerke of staerken) {
    if (staerke.art === "achse" && (player.coreStats?.[staerke.achse] ?? 0) < staerke.ab) return false;
  }
  if (filter.profil) {
    const feld = kontext.profilFeld();
    if (!passtInsProfil(feld, filter.profil, player) || !kommtZuUns(feld, filter.profil, player)) return false;
  }
  return true;
}

/** Vorschau („36 Spieler im Suchfeld“): zählt nur öffentliche Kriterien, ändert sich also nie durch verdeckte Stärken. */
export function scoutSuchfeldGroesse(gameState: GameState, teamId: string, eingabe: Pick<ScoutAuftragEingabe, "bereich" | "staerken" | "filter">): number {
  const kontext = baueSuchfeldKontext(gameState, teamId);
  const staerken = eingabe.staerken ?? [];
  const filter = eingabe.filter ?? {};
  // Ein neuer Bedarfs-Auftrag nimmt die Lücke, die als nächste frei ist (hinter den schon laufenden Bedarfs-Aufträgen).
  const stand = scoutAuftragStand(gameState, teamId);
  const belegt = stand.auftraege.filter((a) => a.bereich.art === "bedarf" && !a.pausiert).length;
  const luecke = eingabe.bereich.art === "bedarf" ? stand.bedarf?.disziplinen[belegt] : undefined;
  // Disziplin-Bereiche sind nur im Nebel Kriterien; öffentlich zählen nur Filter. „Bedarf“ ohne Lücke: leeres Suchfeld.
  if (eingabe.bereich.art === "bedarf" && !luecke) return 0;
  const bereich: ScoutAuftragBereich = luecke ? { art: "disziplin", disziplinId: luecke.disziplinId, stufe: luecke.stufe } : eingabe.bereich;
  let anzahl = 0;
  for (const player of gameState.players) if (erfuelltOeffentliches(player, bereich, staerken, filter, kontext)) anzahl += 1;
  return anzahl;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Gezeigter Bereich und Bewertung
// ---------------------------------------------------------------------------------------------------------------------------------

export type SichtbarerBereich = { von: number; bis: number; exakt: boolean };

/** Der Bereich, den der Mensch auf dieser Wissensstufe sieht: 10er unbekannt, 5er beobachtet, exakt auf Stufe 5 oder ohne Nebel. */
export function sichtbarerBereich(wahr: number, stufe: number, nebelAus: boolean): SichtbarerBereich {
  const breite = nebelAus ? 1 : kiNebelBreite(stufe);
  const w = Math.floor(wahr);
  if (breite <= 1) return { von: w, bis: w, exakt: true };
  return { ...nebelKorb(w, breite), exakt: false };
}

function wissensStufeNach(gameState: GameState, teamId: string, playerId: string, sicherheit: number, buero: number): number {
  if (scoutKraftAktivFuer(gameState)) return getEffectiveScoutingLevel(gameState, teamId, playerId);
  const effektiv = Math.max(sicherheit, getPlayerRevealConfidence(gameState, playerId));
  return Math.min(5, Math.max(0, buero + Math.floor(effektiv / 25), scoutEhemaligenStufe(gameState, teamId, playerId)));
}

/** Wissensstufe (0 bis 5), mit der dieses Team den Spieler jetzt sieht; dieselbe Rechnung wie bei der Bewertung des Funds (für die Seite). */
export function scoutFundWissensStufe(gameState: GameState, teamId: string, playerId: string): number {
  const record = gameState.seasonState.scoutIntelByTeamId?.[teamId]?.find((r) => r.playerId === playerId);
  return wissensStufeNach(gameState, teamId, playerId, Math.max(record ? scoutWissenSicherheit(gameState, record) : 0, scoutDuellSicherheit(gameState, teamId, playerId)), getScoutingOfficeLevel(gameState, teamId));
}

/** Ein verdecktes Ziel eines Auftrags, so wie die Seite es zeigt: Schlüssel, Schwelle und der Bereich, den der Scout JETZT zeigt (nie der wahre Wert). */
export type ScoutZielAnzeige = {
  art: "disziplin" | "attribut";
  schluessel: string;
  schwelle: number;
  bereich: SichtbarerBereich;
};

export function scoutZielAnzeigen(gameState: GameState, teamId: string, auftrag: Pick<ScoutAuftrag, "bereich" | "staerken"> & Partial<Pick<ScoutAuftrag, "filter">>, player: Player): ScoutZielAnzeige[] {
  const stufe = scoutFundWissensStufe(gameState, teamId, player.id);
  const nebelAus = isScoutingNebelAus(gameState);
  const spannen = spannenWissen(gameState, teamId, player.id, 0);
  return verdeckteZiele(auftrag.bereich, auftrag.staerken, auftrag.filter).map((ziel) => ({
    art: ziel.art,
    schluessel: ziel.schluessel,
    schwelle: ziel.schwelle,
    bereich: zielBereich(player, ziel, stufe, nebelAus, spannen),
  }));
}

/** Unter den Scouting-Spannen (Regel `scoutSpannen`): das Attribut-Wissen dieses Teams, ohne Büro; `null` = alte Bereiche. */
type SpannenWissen = { saat: string; wissen: AttributWissen; matrixStand: MatrixStand } | null;

function spannenWissen(gameState: GameState, teamId: string, playerId: string, sicherheit: number): SpannenWissen {
  if (isScoutingNebelAus(gameState) || !scoutNurSpannen(gameState, teamId, playerId)) return null;
  const prozent = Math.max(sicherheit, scoutWissenProzentFuer(gameState, teamId, playerId));
  const saat = mitSpannenSaat(gameState, teamId);
  return { saat, wissen: attributWissenFuerAnteil(prozent, playerId, saat), matrixStand: matrixStandFuer(gameState) };
}

/** Der gezeigte Bereich eines Ziels: unter den Spannen dieselbe Rechnung wie in Profil und Markt. */
function zielBereich(player: Player, ziel: VerdecktesZiel, stufe: number, nebelAus: boolean, spannen: SpannenWissen): SichtbarerBereich {
  if (!spannen) return sichtbarerBereich(wahrerWert(player, ziel), stufe, nebelAus);
  if (ziel.art === "disziplin") {
    const wert = player.currentDisciplineValues?.[ziel.schluessel] ?? wahrerWert(player, ziel);
    return disziplinSpanne({ playerId: player.id, saat: spannen.saat, disziplinId: ziel.schluessel, wert, wissen: spannen.wissen, matrixStand: spannen.matrixStand });
  }
  const attribut = ziel.schluessel as PlayerGeneratorAttributeKey;
  const spanne = attributSpanne({ playerId: player.id, saat: spannen.saat, attribut, wert: wahrerWert(player, ziel), stand: spannen.wissen[attribut] ?? "unbekannt" });
  return spanne ?? { von: 0, bis: 100, exakt: false };
}

type Bewertung = { art: "fund" | "knapp" | "nein"; note: number; grund?: string };

/** Entscheidet nach dem GEZEIGTEN Bereich: obere Grenze auf oder über der Schwelle = Fund, höchstens 10 darunter = knapp daneben. */
function bewerte(player: Player, alleZiele: readonly VerdecktesZiel[], stufe: number, nebelAus: boolean, spannen: SpannenWissen = null): Bewertung {
  if (alleZiele.length === 0) return { art: "fund", note: 0 };
  // Eine Gruppe (mehrere gewählte Disziplinen) zählt als EIN Ziel: das mit dem höchsten gezeigten Bereich entscheidet („eine davon“).
  const ziele: VerdecktesZiel[] = [];
  const besteJeGruppe = new Map<string, VerdecktesZiel>();
  for (const ziel of alleZiele) {
    if (!ziel.gruppe) { ziele.push(ziel); continue; }
    const bisher = besteJeGruppe.get(ziel.gruppe);
    if (!bisher || zielBereich(player, ziel, stufe, nebelAus, spannen).bis > zielBereich(player, bisher, stufe, nebelAus, spannen).bis) besteJeGruppe.set(ziel.gruppe, ziel);
  }
  ziele.push(...besteJeGruppe.values());
  let knapp = false;
  let summeVon = 0;
  for (const ziel of ziele) {
    const bereich = zielBereich(player, ziel, stufe, nebelAus, spannen);
    summeVon += bereich.von;
    if (bereich.bis >= ziel.schwelle) continue;
    if (bereich.bis >= ziel.schwelle - SCOUT_KNAPP_ABSTAND) knapp = true;
    else return { art: "nein", note: 0, grund: `${ziel.art}:${ziel.schluessel}:${ziel.schwelle}` };
  }
  return { art: knapp ? "knapp" : "fund", note: Math.round((summeVon / ziele.length) * 10) / 10 };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Spieltag
// ---------------------------------------------------------------------------------------------------------------------------------

function runde1(wert: number): number {
  return Math.round(wert * 10) / 10;
}

function ordneFunde(liste: ScoutFund[], spielerNach: ReadonlyMap<string, Player>, marktwert: (player: Player) => number): ScoutFund[] {
  const wertVon = (playerId: string) => {
    const player = spielerNach.get(playerId);
    return player ? marktwert(player) : 0;
  };
  return [...liste].sort((a, b) => {
    if (b.note !== a.note) return b.note - a.note;
    const marktA = wertVon(a.playerId);
    const marktB = wertVon(b.playerId);
    if (marktA !== marktB) return marktA - marktB;
    return a.playerId < b.playerId ? -1 : 1;
  });
}

/** Kurzschlüssel eines aufgelösten Bereichs (für den Vergleich „hat sich der Bedarf verschoben?“). */
function bereichSchluessel(bereich: ScoutAuftragBereich): string {
  switch (bereich.art) {
    case "disziplin": return `disziplin:${bereich.disziplinId}:${bereich.stufe}`;
    case "achse": return `achse:${bereich.achse}:${bereich.ab}`;
    case "klasse": return `klasse:${bereich.className}`;
    case "rasse": return `rasse:${bereich.race}`;
    case "rolle": return `rolle:${bereich.rolle}`;
    default: return bereich.art;
  }
}

/** Wert, nach dem der Scout das Suchfeld ordnet: die vernebelte Sicht des Teams auf das Suchziel. */
function suchzielWert(player: Player, bereich: ScoutAuftragBereich, ziele: readonly VerdecktesZiel[], sichtKontext: KiSichtKontext | null): number {
  const sicht = sichtKontext ? kiSichtAufSpieler(sichtKontext, player, null).disciplineRatings : player.disciplineRatings ?? {};
  if (ziele.length > 0) {
    const breite = sichtKontext ? kiNebelBreite(kiWissensStufe(sichtKontext, player.id)) : 1;
    // Eine Gruppe zählt mit ihrem besten Mitglied (eines davon genügt).
    const werte = new Map<string, number>();
    ziele.forEach((ziel, i) => {
      const wert = ziel.art === "disziplin" ? sicht[ziel.schluessel] ?? 0 : Math.floor(wahrerWert(player, ziel) / breite) * breite;
      const schluessel = ziel.gruppe ?? `einzel-${i}`;
      werte.set(schluessel, Math.max(werte.get(schluessel) ?? -1, wert));
    });
    return [...werte.values()].reduce((a, b) => a + b, 0) / werte.size;
  }
  if (bereich.art === "achse") return player.coreStats?.[bereich.achse] ?? 0;
  const beste = Object.values(sicht).filter((w): w is number => typeof w === "number").sort((a, b) => b - a).slice(0, 3);
  return beste.length === 0 ? 0 : beste.reduce((a, b) => a + b, 0) / beste.length;
}

function upsertRecord(records: PlayerScoutIntelRecord[], neu: PlayerScoutIntelRecord, bisher: number): PlayerScoutIntelRecord[] {
  const index = records.findIndex((r) => r.playerId === neu.playerId);
  if (index < 0) return [...records, neu];
  const alt = records[index]!;
  // Wissen aus Wunschliste oder Beobachtung bleibt, wie es ist: die Sichtung gibt höchstens die 25 des Kurzberichts.
  if (alt.source !== "auftrag") return records.map((r, i) => (i === index ? { ...alt, certainty: Math.max(alt.certainty, neu.certainty) } : r));
  // Eigenes Wissen aus Aufträgen: das verblasste Wissen von jetzt (`bisher`) bleibt, die Sichtung frischt es auf (Stempel, Saison, Grund).
  const ohneGrund: PlayerScoutIntelRecord = { ...alt };
  delete ohneGrund.grund;
  return records.map((r, i) =>
    i === index
      ? { ...ohneGrund, certainty: Math.max(bisher, neu.certainty), auftragId: neu.auftragId, seasonId: neu.seasonId, sichtJahr: neu.sichtJahr, sichtSpieltag: neu.sichtSpieltag, ...(neu.grund ? { grund: neu.grund } : {}) }
      : r,
  );
}

/** Kurzberichte (Records der Aufträge außerhalb aller Fundlisten): Ganz Verblasstes fällt weg, dann gilt die Obergrenze (schwächste und älteste zuerst). */
function kuerzeKurzberichte(gameState: GameState, records: PlayerScoutIntelRecord[], inListe: ReadonlySet<string>): PlayerScoutIntelRecord[] {
  const stempel = scoutSichtStempel(gameState);
  const angepasst = records.map((r) => (r.source === "auftrag" && r.sichtJahr == null ? { ...r, ...stempel } : r));
  const kurz = angepasst.filter((r) => r.source === "auftrag" && !inListe.has(r.playerId) && scoutWissenSicherheit(gameState, r) > 0);
  const behalten = new Set(
    [...kurz]
      .sort((a, b) => {
        const diff = scoutWissenSicherheit(gameState, b) - scoutWissenSicherheit(gameState, a);
        if (diff !== 0) return diff;
        const jung = ((b.sichtJahr ?? 0) * 1000 + (b.sichtSpieltag ?? 0)) - ((a.sichtJahr ?? 0) * 1000 + (a.sichtSpieltag ?? 0));
        return jung !== 0 ? jung : a.playerId < b.playerId ? -1 : 1;
      })
      .slice(0, scoutTempoNeuFuer(gameState) ? SCOUT_KURZBERICHT_MAX_NEU : SCOUT_KURZBERICHT_MAX)
      .map((r) => r.playerId),
  );
  return angepasst.filter((r) => r.source !== "auftrag" || inListe.has(r.playerId) || behalten.has(r.playerId));
}

export type ScoutAuftragLaufOptionen = {
  /** Der gerade abgeschlossene Spieltag. */
  matchdayId?: string | null;
  /** Standard: alle Teams, die einen Auftrag-Stand haben. */
  teamIds?: string[];
  jetzt?: string;
  /**
   * LORE-MARKT (Stempel `kiLoreMarkt`): Sortierpunkte fuer die Reihenfolge des Suchfelds automatischer Auftraege (Passung zur Team-Geschichte,
   * schon in Punkten). Kommt vom Chefscout; hier nie importiert, weil dieser Kern auch im Browser-Bundle liegt (draft-story liest Dateien).
   */
  loreSichtung?: (teamId: string, player: Player) => number;
};

/**
 * Lässt die Aufträge der Teams einen Spieltag laufen: Gebühr, Reifen, Sichtung. Idempotent je (Saison, Spieltag, Team); ohne Stempel „neu“
 * oder ohne Aufträge gibt die Funktion denselben Spielstand zurück (Referenz).
 */
export function fuehreScoutAuftraegeAus(gameState: GameState, optionen: ScoutAuftragLaufOptionen = {}): GameState {
  // SCOUT-KRAFT (22.12.): Punkte statt Scouts und Gebühren, für alle Teams, auch ohne eigenen Auftrag.
  if (scoutKraftAktivFuer(gameState)) return laufeScoutKraft(gameState, optionen);
  if (!scoutAuftraegeAktivFuer(gameState, optionen.matchdayId)) return gameState;
  const staende = gameState.seasonState.scoutAuftraegeByTeamId;
  if (!staende) return gameState;
  const schluessel = scoutSpieltagSchluessel(gameState, optionen.matchdayId);
  const teamIds = (optionen.teamIds ?? Object.keys(staende)).filter((id) => (staende[id]?.auftraege.length ?? 0) > 0 && staende[id]?.letzterSpieltag !== schluessel);
  if (teamIds.length === 0) return gameState;
  const jetzt = optionen.jetzt ?? new Date().toISOString();
  const nebelAus = isScoutingNebelAus(gameState);
  const spielerNach = new Map<string, Player>(gameState.players.map((p) => [p.id, p] as const));
  let next = gameState;
  const tempoModus = scoutTempoModusFuer(gameState, optionen.matchdayId);
  const truppAktiv = scoutTruppAktivFuer(gameState, optionen.matchdayId);
  for (const teamId of teamIds) next = laufeTeam(next, teamId, schluessel, jetzt, nebelAus, spielerNach, tempoModus, truppAktiv, optionen.loreSichtung);
  return next;
}

function laufeTeam(gameState: GameState, teamId: string, schluessel: string, jetzt: string, nebelAus: boolean, spielerNach: ReadonlyMap<string, Player>, tempoModus: ScoutTempoModus, truppAktiv: boolean, loreSichtung?: (teamId: string, player: Player) => number): GameState {
  const stand = scoutAuftragStand(gameState, teamId);
  const saisonId = gameState.season.id;
  const buero = getScoutingOfficeLevel(gameState, teamId);
  const stufe = scoutAuftragStufe(buero, tempoModus);

  // Neue Saison (Chris, 14.12.): kein Neustart. Das Wissen bleibt und verblasst nur langsam, Funde und „Passt nicht“ bleiben; wer ganz vergessen
  // ist, wird unten wieder aus `gesichtet` genommen und kann neu gesichtet werden.
  let auftraege = stand.auftraege.map((a) => (a.saisonId === saisonId ? a : { ...a, saisonId }));
  const stempel = scoutSichtStempel(gameState);

  // 1. Wer läuft: die ersten `plaetze` nicht pausierten Aufträge; der erste davon ist gratis.
  // Aufträge des Menschen zuerst: der gratis Auftrag gehört ihm, nicht dem Chefscout (stabil, sonst bleibt die Reihenfolge der Liste).
  // Mit Stempel `scoutTrupp`: bis zu 5 Aufträge, keine Gebühr je Auftrag; stattdessen kostet jeder Scout über der gratis Grenze etwas (siehe unten).
  const laufende = [...auftraege.filter((a) => !a.pausiert && a.quelle === "mensch"), ...auftraege.filter((a) => !a.pausiert && a.quelle !== "mensch")].slice(0, truppAktiv ? SCOUT_AUFTRAEGE_MAX : stufe.plaetze);
  const bezahlteLaufende = truppAktiv ? 0 : Math.max(0, laufende.length - 1);
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const kasse = team?.cash ?? 0;
  let k = bezahlteLaufende;
  let betrag = 0;
  let rest = stand.gebuehrRest;
  let truppHeute = 0;
  if (truppAktiv) {
    // Trupp-Gebühr: reicht die Kasse nicht, arbeiten an dem Spieltag nur die gratis Scouts (die Kasse wird nie negativ gebucht).
    const gross = scoutTruppGroesse(buero);
    const roh = Math.round((scoutTruppGebuehr(gross) + stand.gebuehrRest) * 1000) / 1000;
    const gebucht = runde1(roh);
    if (gebucht <= Math.max(0, kasse) + 1e-9) {
      betrag = gebucht;
      rest = Math.round((roh - gebucht) * 1000) / 1000;
      truppHeute = gross;
    } else {
      truppHeute = Math.min(gross, SCOUT_TRUPP_GRATIS);
    }
    k = Math.max(0, truppHeute - SCOUT_TRUPP_GRATIS);
  } else {
    for (; k >= 0; k -= 1) {
      const roh = Math.round((k * stufe.gebuehrJeSpieltag + stand.gebuehrRest) * 1000) / 1000;
      const gebucht = k === 0 ? 0 : runde1(roh);
      if (gebucht <= Math.max(0, kasse) + 1e-9) {
        betrag = gebucht;
        rest = k === 0 ? stand.gebuehrRest : Math.round((roh - gebucht) * 1000) / 1000;
        break;
      }
    }
    if (k < 0) k = 0;
  }
  const laeuftId = new Set((truppAktiv ? laufende : laufende.slice(0, 1 + k)).map((a) => a.id));
  const verteilung = truppAktiv ? scoutTruppVerteilung(gameState, teamId, truppHeute) : null;

  let records = [...(gameState.seasonState.scoutIntelByTeamId?.[teamId] ?? [])];
  const sichtKontext = baueKiSichtKontext(gameState, teamId);
  const suchKontext = baueSuchfeldKontext(gameState, teamId);

  auftraege = auftraege.map((auftragRoh) => {
    if (!laeuftId.has(auftragRoh.id)) return { ...auftragRoh, letzterLauf: { schluessel, ruhte: true } };
    // „Bedarf“ wird für diesen Spieltag in einen echten Bereich aufgelöst; ohne Lücke sichtet der Auftrag nichts (Reifen läuft weiter).
    const bereich = loeseScoutBereichAuf(stand, auftragRoh);
    const bereichKey = bereich ? bereichSchluessel(bereich) : null;
    let auftrag = auftragRoh;
    // Wandert der Bedarf zu einer anderen Disziplin, fängt der Auftrag neu an: die alten Funde passen nicht mehr zum Ziel. Ihr Wissen bleibt
    // (geparkt, wie im Archiv), die Fundliste und die Liste der Gesichteten werden leer.
    if (auftragRoh.bereich.art === "bedarf" && bereichKey && auftragRoh.aufgeloest && auftragRoh.aufgeloest !== bereichKey) {
      const alte = new Set([...auftragRoh.funde, ...auftragRoh.knappDaneben].map((f) => f.playerId));
      records = records.map((r) => (r.source === "auftrag" && r.auftragId === auftragRoh.id && alte.has(r.playerId) ? { ...r, parked: true } : r));
      auftrag = { ...auftragRoh, funde: [], knappDaneben: [], gesichtet: [] };
    }
    const ziele = bereich ? verdeckteZiele(bereich, auftrag.staerken, auftrag.filter) : [];
    const stufeVon = (playerId: string) => {
      const record = records.find((r) => r.playerId === playerId);
      return wissensStufeNach(gameState, teamId, playerId, record ? scoutWissenSicherheit(gameState, record) : 0, buero);
    };

    // 2. Reifen und neu bewerten: Funde in der Liste werden gepflegt (reifen bis 50, frischen den Stempel auf); alles andere verblasst.
    const inDieserListe = new Set([...auftrag.funde, ...auftrag.knappDaneben].map((f) => f.playerId));
    records = records.map((r) => {
      if (r.source !== "auftrag" || r.parked || !inDieserListe.has(r.playerId)) return r;
      const jetztSicher = scoutWissenSicherheit(gameState, r);
      return jetztSicher < SCOUT_FUND_REIFE_MAX
        ? { ...r, certainty: Math.min(SCOUT_FUND_REIFE_MAX, jetztSicher + stufe.reifenJeSpieltag), seasonId: saisonId, ...stempel, lastTickAt: jetzt, ticksCompleted: r.ticksCompleted + 1 }
        : r;
    });
    let funde: ScoutFund[] = [];
    let knapp: ScoutFund[] = [];
    if (!bereich) {
      funde = [...auftrag.funde];
      knapp = [...auftrag.knappDaneben];
    } else {
      for (const fund of [...auftrag.funde, ...auftrag.knappDaneben]) {
        const player = spielerNach.get(fund.playerId);
        if (!player) continue;
        const urteil = bewerte(player, ziele, stufeVon(fund.playerId), nebelAus, spannenWissen(gameState, teamId, player.id, 0));
        if (urteil.art === "fund") funde.push({ ...fund, note: urteil.note });
        else if (urteil.art === "knapp") knapp.push({ ...fund, note: urteil.note });
      }
    }

    // 3. und 4. Suchfeld, Reihenfolge, 5. Sichtung.
    const schon = new Set([...auftrag.gesichtet, ...auftrag.abgelehnt]);
    const kandidaten: Array<{ player: Player; wert: number }> = [];
    if (bereich) {
      for (const player of gameState.players) {
        if (schon.has(player.id)) continue;
        if (!erfuelltOeffentliches(player, bereich, auftrag.staerken, auftrag.filter, suchKontext)) continue;
        // LORE-MARKT (Stempel `kiLoreMarkt`): beim Chefscout und bei der KI sichtet der Scout passende Spieler der Team-Geschichte zuerst
        // (nur die Reihenfolge des Suchfelds; Filter, Ziel und Fund-Urteil bleiben). Eigene Auftraege des Menschen bleiben unberuehrt.
        const lore = auftrag.quelle === "mensch" || !loreSichtung ? 0 : loreSichtung(teamId, player);
        kandidaten.push({ player, wert: suchzielWert(player, bereich, ziele, sichtKontext) + lore });
      }
    }
    kandidaten.sort((a, b) => {
      if (b.wert !== a.wert) return b.wert - a.wert;
      const marktA = suchKontext.marktwert(a.player);
      const marktB = suchKontext.marktwert(b.player);
      if (marktA !== marktB) return marktA - marktB;
      return a.player.id < b.player.id ? -1 : 1;
    });
    // Wissen für alle Gesichteten: wer ganz vergessen ist (kein Record mit Sicherheit), kann wieder gesichtet werden.
    const bekannt = new Set(records.filter((r) => scoutWissenSicherheit(gameState, r) > 0).map((r) => r.playerId));
    const gesichtet = auftrag.gesichtet.filter((id) => bekannt.has(id) || auftrag.abgelehnt.includes(id) || inDieserListe.has(id));
    const tempoAuftrag = verteilung ? (verteilung.jeAuftrag[auftragRoh.id] ?? 0) * SCOUT_SICHTUNGEN_JE_SCOUT : stufe.tempo;
    for (const { player } of kandidaten.slice(0, tempoAuftrag)) {
      gesichtet.push(player.id);
      // 6. Fund oder nicht, nach dem Bereich, den der Scout nach dieser Sichtung zeigt. JEDER Gesichtete bekommt den Kurzbericht (Chris, 14.12.):
      // er zählt für alle Aufträge, auch wenn er hier nicht passt (dann mit Grund). Nur Funde reifen weiter, der Scout geht zügig zum nächsten.
      const alt = records.find((r) => r.playerId === player.id);
      const bisher = alt ? scoutWissenSicherheit(gameState, alt) : 0;
      const neueSicherheit = Math.max(bisher, stufe.sichtSicherheit);
      const urteil = bewerte(player, ziele, wissensStufeNach(gameState, teamId, player.id, neueSicherheit, buero), nebelAus, spannenWissen(gameState, teamId, player.id, neueSicherheit));
      records = upsertRecord(
        records,
        {
          playerId: player.id, teamId, seasonId: saisonId, source: "auftrag", auftragId: auftrag.id,
          certainty: stufe.sichtSicherheit, startedAt: jetzt, lastTickAt: jetzt, ticksCompleted: 0, ...stempel,
          ...(urteil.art === "nein" && urteil.grund ? { grund: urteil.grund } : {}),
        },
        bisher,
      );
      if (urteil.art === "nein") continue;
      (urteil.art === "fund" ? funde : knapp).push({ playerId: player.id, note: urteil.note, seit: schluessel });
    }

    // Fundliste: höchstens 10, beste Note oben; der Überschuss rutscht ins Archiv (Wissen bleibt, geparkt). Knapp daneben höchstens 5.
    funde = ordneFunde(funde, spielerNach, suchKontext.marktwert);
    knapp = ordneFunde(knapp, spielerNach, suchKontext.marktwert);
    const archiv = new Set(funde.slice(SCOUT_FUNDE_MAX).map((f) => f.playerId));
    funde = funde.slice(0, SCOUT_FUNDE_MAX);
    knapp = knapp.slice(0, SCOUT_KNAPP_MAX);
    // Der Überschuss der Fundliste rutscht ins Archiv (Wissen bleibt, geparkt). Alles andere Wissen bleibt als Kurzbericht.
    records = records.map((r) => (r.source === "auftrag" && archiv.has(r.playerId) ? { ...r, parked: true } : r));

    return { ...auftrag, gesichtet, funde, knappDaneben: knapp, letzterLauf: { schluessel, ruhte: false }, ...(bereichKey ? { aufgeloest: bereichKey } : {}) };
  });

  // Obergrenze und Verblassen der Kurzberichte (Records außerhalb aller Fundlisten).
  records = kuerzeKurzberichte(gameState, records, new Set(auftraege.flatMap(fundIds)));

  const gebuehren = betrag > 0 ? [...stand.gebuehren, { seasonId: saisonId, schluessel, betrag, auftraege: k, zeit: jetzt }] : stand.gebuehren;
  const gebucht = mitStand(gameState, teamId, { ...stand, auftraege, gebuehren, gebuehrRest: rest, letzterSpieltag: schluessel });
  return {
    ...gebucht,
    teams: betrag > 0 ? gebucht.teams.map((t) => (t.teamId === teamId ? { ...t, cash: runde1(t.cash - betrag) } : t)) : gebucht.teams,
    seasonState: {
      ...gebucht.seasonState,
      scoutIntelByTeamId: { ...(gebucht.seasonState.scoutIntelByTeamId ?? {}), [teamId]: records },
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// SCOUT-KRAFT (22.12.): die Aufträge sind die Suchprofile, das Büro bringt Punkte (`scout-kraft.ts`)
// ---------------------------------------------------------------------------------------------------------------------------------

/** Die bis zu drei Profile, die laufen: nicht pausiert, die des Menschen zuerst. */
function laufendeProfile(stand: ScoutAuftragTeamStand): ScoutAuftrag[] {
  return [...stand.auftraege.filter((a) => !a.pausiert && a.quelle === "mensch"), ...stand.auftraege.filter((a) => !a.pausiert && a.quelle !== "mensch")].slice(0, SCOUT_KRAFT_PROFILE_MAX);
}

/** Alle Spieler im Suchfeld eines Auftrags (nur öffentliche Kriterien), ohne eigenen Kader und „Passt nicht“. */
export function scoutSuchfeldIds(gameState: GameState, teamId: string, auftrag: ScoutAuftrag): string[] {
  const bereich = loeseScoutBereichAuf(scoutAuftragStand(gameState, teamId), auftrag);
  if (!bereich) return [];
  const kontext = baueSuchfeldKontext(gameState, teamId);
  const abgelehnt = new Set(auftrag.abgelehnt);
  return gameState.players
    .filter((player) => !abgelehnt.has(player.id) && erfuelltOeffentliches(player, bereich, auftrag.staerken, auftrag.filter, kontext))
    .map((player) => player.id);
}

/** Nach dem ersten Eindruck geordnet: der vielversprechendste zuerst. */
function nachEindruck(spieler: readonly Player[], bereich: ScoutAuftragBereich, ziele: readonly VerdecktesZiel[], sicht: KiSichtKontext | null, zusatz?: (player: Player) => number): string[] {
  return spieler
    .map((player) => ({ id: player.id, wert: suchzielWert(player, bereich, ziele, sicht) + (zusatz?.(player) ?? 0), markt: player.marketValue ?? 0 }))
    .sort((a, b) => b.wert - a.wert || a.markt - b.markt || (a.id < b.id ? -1 : 1))
    .map((eintrag) => eintrag.id);
}

/** Welche Attribute ein Profil zuerst ansehen will: die seiner gesuchten Stärken und Disziplinen. */
function profilAttribute(ziele: readonly VerdecktesZiel[], stand: MatrixStand): PlayerGeneratorAttributeKey[] {
  const attribute = ziele.flatMap((ziel) => (ziel.art === "attribut" ? [ziel.schluessel as PlayerGeneratorAttributeKey] : disziplinAttribute(ziel.schluessel, stand)));
  return [...new Set(attribute)];
}

/** Ob den Draft dieses Teams die KI fuehrt: KI-Team oder an die KI abgegebener Draft („Voll KI“). */
function kiLenktDraft(gameState: GameState, teamId: string): boolean {
  const steuerung = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  return steuerung?.controlMode !== "manual" || isBereichDelegiert(steuerung, "draft");
}

function laufeScoutKraft(gameState: GameState, optionen: ScoutAuftragLaufOptionen, vorDraft = false): GameState {
  // Der Lauf vor dem Draft merkt sich je Team (`vorDraft`), nicht je Spieltag: er zählt nicht als Spieltagslauf.
  const schluessel = vorDraft ? `${gameState.season.id}:vor-draft` : scoutSpieltagSchluessel(gameState, optionen.matchdayId);
  if (!vorDraft && gameState.seasonState.scoutWissen?.gelaufen === schluessel) return gameState;
  const jetzt = gameState.seasonState.scoutWissen;
  const nebelAus = isScoutingNebelAus(gameState);
  const spielerNach = new Map<string, Player>(gameState.players.map((p) => [p.id, p] as const));
  const teamIds = optionen.teamIds ?? gameState.teams.map((t) => t.teamId);
  const mappen = new Map<string, ReadonlyMap<string, ScoutEintrag>>();
  let next = gameState;
  let fertig = jetzt?.fertig ?? {};

  for (const teamId of teamIds) {
    const stand = scoutAuftragStand(gameState, teamId);
    const mappe = oeffneScoutMappe(gameState, teamId);
    const sicht = baueKiSichtKontext(gameState, teamId);
    const kontext = baueSuchfeldKontext(gameState, teamId);
    const fremde = gameState.players.filter((p) => !kontext.eigeneIds.has(p.id));

    const profile = laufendeProfile(stand).flatMap((auftrag) => {
      const bereich = loeseScoutBereichAuf(stand, auftrag);
      if (!bereich) return [];
      const ziele = verdeckteZiele(bereich, auftrag.staerken, auftrag.filter);
      const abgelehnt = new Set(auftrag.abgelehnt);
      const feld = gameState.players.filter((p) => !abgelehnt.has(p.id) && erfuelltOeffentliches(p, bereich, auftrag.staerken, auftrag.filter, kontext));
      const lore = auftrag.quelle === "mensch" || !optionen.loreSichtung ? undefined : (player: Player) => optionen.loreSichtung!(teamId, player);
      return [
        {
          auftrag,
          bereich,
          ziele,
          offen: feld.filter((p) => !kontext.eigeneIds.has(p.id)),
          lauf: {
            id: auftrag.id,
            anteil: auftrag.anteil ?? SCOUT_KRAFT_ANTEIL.normal,
            breite: auftrag.breite ?? SCOUT_KRAFT_REGLER.standard,
            ziel: SCOUT_PROFIL_ZIEL[auftrag.ziel ?? "ganz"],
            kandidaten: auftrag.filter.profil
              ? profilReihenfolge(kontext.profilFeld(), auftrag.filter.profil, feld).map((p) => p.id)
              : nachEindruck(feld, bereich, ziele, sicht, lore),
            zuerst: auftrag.filter.profil ? profilFokusAttribute(gameState, auftrag.filter.profil) : profilAttribute(ziele, matrixStandFuer(gameState)),
            funde: auftrag.funde.map((f) => f.playerId),
          },
        },
      ];
    });
    const allgemein: ScoutAuftragBereich = { art: "bedarf" };
    const aehnliche = () => nachEindruck(fremde, allgemein, [], sicht);
    // Ohne Profil sieht sich der Chefscout allgemein um, damit keine Punkte verfallen.
    // KI_SCOUT_ZIEL (23.12.): vor dem Draft suchen KI-gesteuerte Teams ohne eigenes Profil in ihrer Preisklasse, nach Farbe und Geschichte.
    const kiZiel = vorDraft && profile.length === 0 && kiScoutZielAktivFuer(gameState) && kiLenktDraft(gameState, teamId) ? kiScoutZielListen(gameState, teamId) : null;
    const laeufe =
      profile.length > 0
        ? profile.map((p) => p.lauf)
        : (kiZiel ?? [{ id: "allgemein", anteil: 1, breite: SCOUT_KRAFT_REGLER.standard, kandidaten: aehnliche() }]);
    const favoriten = [...new Set([
      ...(gameState.seasonState.transferWishlist ?? []).filter((e) => e.teamId === teamId).map((e) => e.playerId),
      ...getScoutingWatchlistForTeam(gameState, teamId).map((e) => e.playerId),
    ])].filter((id) => !kontext.eigeneIds.has(id));
    const ergebnis = verteileScoutKraft({
      mappe,
      punkte: vorDraft ? SCOUT_KRAFT_VOR_DRAFT : scoutKraftJeSpieltag(getScoutingOfficeLevel(gameState, teamId)),
      profile: laeufe,
      profilAnzahl: profile.length > 0 || kiZiel ? undefined : SCOUT_KRAFT_PROFILE_MAX,
      auffrischen: (jetzt?.auffrischen?.[teamId] ?? []).filter((id) => !kontext.eigeneIds.has(id)),
      favoriten,
      aehnliche,
    });
    mappen.set(teamId, mappe.eintraege);

    // Fertige Suchprofile des Managers (Chris 22.12.: „inbox benachrichtigung als blocker“): je Profil einmal. KI-Aufträge lösen sich selbst,
    // ihre freien Punkte fließen oben schon weiter.
    for (const { auftrag, offen, lauf } of profile) {
      if (auftrag.quelle !== "mensch") continue;
      const sig = scoutProfilSignatur(auftrag);
      if (fertig[teamId]?.[auftrag.id]?.sig === sig) continue;
      if (!offen.every((p) => mappe.wissen(p.id) >= lauf.ziel)) continue;
      const eintrag = { sig, schluessel, saisonId: gameState.season.id, grund: offen.length === 0 ? ("leer" as const) : ("ziel" as const) };
      fertig = { ...fertig, [teamId]: { ...fertig[teamId], [auftrag.id]: eintrag } };
    }

    if (stand.auftraege.length === 0) continue;
    const auftraege = stand.auftraege.map((auftrag) => {
      const profil = profile.find((p) => p.auftrag.id === auftrag.id);
      if (!profil) return { ...auftrag, saisonId: gameState.season.id, gesichtet: [], letzterLauf: { schluessel, ruhte: true } };
      const seit = new Map([...auftrag.funde, ...auftrag.knappDaneben].map((f) => [f.playerId, f.seit] as const));
      let funde: ScoutFund[] = [];
      let knapp: ScoutFund[] = [];
      for (const playerId of new Set([...seit.keys(), ...(ergebnis.angesehen.get(auftrag.id) ?? [])])) {
        const player = spielerNach.get(playerId);
        const prozent = mappe.wissen(playerId);
        if (!player || prozent <= 0 || auftrag.abgelehnt.includes(playerId) || kontext.eigeneIds.has(playerId)) continue;
        const urteil = bewerte(player, profil.ziele, scoutStufeAusWissen(prozent), nebelAus);
        if (urteil.art === "nein") continue;
        (urteil.art === "fund" ? funde : knapp).push({ playerId, note: urteil.note, seit: seit.get(playerId) ?? schluessel });
      }
      funde = ordneFunde(funde, spielerNach, kontext.marktwert).slice(0, SCOUT_FUNDE_MAX);
      knapp = ordneFunde(knapp, spielerNach, kontext.marktwert).slice(0, SCOUT_KNAPP_MAX);
      return { ...auftrag, saisonId: gameState.season.id, gesichtet: [], funde, knappDaneben: knapp, letzterLauf: { schluessel, ruhte: false }, aufgeloest: bereichSchluessel(profil.bereich) };
    });
    next = mitStand(next, teamId, { ...stand, auftraege, letzterSpieltag: schluessel });
  }
  if (vorDraft) {
    const gelaufen = { ...jetzt?.vorDraft, ...Object.fromEntries(teamIds.map((id) => [id, gameState.season.id])) };
    return schreibeScoutEintraege(next, mappen, { vorDraft: gelaufen, fertig });
  }
  return schreibeScoutEintraege(next, mappen, { gelaufen: schluessel, auffrischen: {}, fertig });
}

/** Ob vor dem ersten Draft noch gescoutet werden kann: neue Spiele, erste Saison, kein Spieltag gespielt, Kader noch nicht voll. */
export function scoutVorDraftMoeglich(gameState: GameState, teamId: string): boolean {
  if (!scoutKraftAktivFuer(gameState) || Number(gameState.season.id.match(/(\d+)\D*$/)?.[1] ?? 0) !== 1) return false;
  if (Object.keys(gameState.seasonState.matchdayResults ?? {}).length > 0) return false;
  const kader = (gameState.rosters ?? []).filter((r) => r.teamId === teamId).length;
  return kader < pflichtKaderFuer(gameState);
}

export function scoutVorDraftGelaufen(gameState: GameState, teamId: string): boolean {
  return gameState.seasonState.scoutWissen?.vorDraft?.[teamId] === gameState.season.id;
}

/**
 * DER LAUF VOR DEM DRAFT (Konzept 22.12.; PM: „einmalig 8.000 Punkte, gleich für alle Teams und im selben Moment“). Ein Manager schickt
 * seine Scouts los: sein Team und alle KI-Teams, die noch nicht waren, laufen zusammen. Startet der Draft, holt `alleTeams` die übrigen
 * Menschen nach, damit niemand blind draftet. Je Team einmal.
 */
export function laufeScoutVorDraft(gameState: GameState, ausloeser: string | null, alleTeams = false): GameState {
  if (!scoutKraftAktivFuer(gameState)) return gameState;
  const steuerung = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
  const teamIds = gameState.teams
    .map((t) => t.teamId)
    .filter((id) => !scoutVorDraftGelaufen(gameState, id) && scoutVorDraftMoeglich(gameState, id))
    .filter((id) => alleTeams || id === ausloeser || steuerung[id]?.controlMode === "ai");
  if (teamIds.length === 0) return gameState;
  // Rechen-Merker: 40 Teams sehen dieselben rund 3000 Spieler an; was nur vom Spieler abhängt (Gehaltskurve, Schalter), wird einmal gerechnet.
  return mitPreisMerker(() => laufeScoutKraft(gameState, { teamIds }, true));
}

/** Woran sich ein Profil wiedererkennt: ändert der Manager Suche oder Ziel, darf es sich neu melden. */
export function scoutProfilSignatur(auftrag: ScoutAuftrag): string {
  return JSON.stringify([auftrag.bereich, auftrag.staerken, auftrag.filter, auftrag.ziel ?? "ganz"]);
}

/** Profil-Einstellungen: Anteil (1 wenig, 2 normal, 3 viel), tief bis breit, und das Ziel. */
export function setzeScoutProfil(gameState: GameState, teamId: string, auftragId: string, profil: { anteil?: number; breite?: number; ziel?: ScoutAuftrag["ziel"] }): ScoutAuftragErgebnis {
  const stand = scoutAuftragStand(gameState, teamId);
  if (!stand.auftraege.some((a) => a.id === auftragId)) return { ok: false, fehler: "unbekannter_auftrag" };
  const anteil = profil.anteil == null ? undefined : Math.min(SCOUT_KRAFT_ANTEIL.viel, Math.max(SCOUT_KRAFT_ANTEIL.wenig, Math.round(profil.anteil)));
  const auftraege = stand.auftraege.map((a) => (a.id === auftragId ? { ...a, ...(anteil != null ? { anteil } : {}), ...(profil.breite != null && Number.isFinite(profil.breite) ? { breite: Math.max(0, Math.min(1, profil.breite)) } : {}), ...(profil.ziel === "halb" || profil.ziel === "ganz" ? { ziel: profil.ziel } : {}) } : a));
  return { ok: true, gameState: mitStand(gameState, teamId, { ...stand, auftraege }), auftragId };
}

/** „Auffrischen“: der Spieler kommt beim nächsten Lauf zuerst dran (bis 100 %, aus den Punkten dieses Spieltags). */
export function merkeScoutAuffrischen(gameState: GameState, teamId: string, playerId: string): GameState {
  if (!scoutKraftAktivFuer(gameState)) return gameState;
  const stand = gameState.seasonState.scoutWissen ?? { ids: [], teams: {} };
  const liste = stand.auffrischen?.[teamId] ?? [];
  if (liste.includes(playerId)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, scoutWissen: { ...stand, auffrischen: { ...stand.auffrischen, [teamId]: [...liste, playerId] } } } };
}
