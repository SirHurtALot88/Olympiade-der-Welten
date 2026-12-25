/**
 * SCOUTING-AUFTRÄGE, ANSICHT (13.12., PR 2 von 4; Kern `scout-auftraege.ts`, Doku docs/design/scouting-auftraege-kern-13-12.md).
 * Baut aus dem Spielstand EIN Anzeigemodell für die Seite „Aufträge“: Karten, Fundlisten, Gebühren. Rein, ohne Zustand.
 *
 * Gezeigt = gebucht: Plätze, Tempo und Gebühr kommen aus derselben Tabelle und `scoutAuftragStand(...)` wie die Buchung im Spieltag.
 * NEBEL: verdeckte Werte (Disziplinen, Attribute) erscheinen nur als Bereich aus `scoutZielAnzeigen`, nie als „~Zahl“; die vier Achsen,
 * Klasse, Rasse, Marktwert und Gehalt sind für jeden sichtbar. Sortiert wird nach dem GEZEIGTEN Wert (Untergrenze des Bereichs).
 * MEHRSPIELER: alles für genau das übergebene Team (aktives Team des Aufrufers), nie ein festes.
 */
import { achsenWert } from "@/lib/foundation/achsen-schnitt";
import { bereichSkalaFuer, bereichSpanneRelativ } from "@/lib/foundation/bereich-relativ";
import { grundGehaltFuer } from "@/lib/contracts/grund-gehalt";
import { marktwertSichtText, marktwertSichtVon } from "@/lib/marktwert/marktwert-sicht";
import { scoutPotenzialAnzeige } from "@/lib/foundation/potenzial-anzeige";
import { spanneMitte } from "@/lib/scouting/scout-spanne";
import { scoutPotenzialWert } from "@/lib/scouting/scout-potenzial-wert";
import { alterAnzeigeFuerSpieler, type AlterWorte } from "@/lib/alter/alter-anzeige";
import type { GameState, Player, ScoutAuftrag, ScoutAuftragAchse, ScoutAuftragBereich, ScoutAuftragStaerke, ScoutAuftragSuche, ScoutFund, ScoutProfilArt, ScoutProfilSuche, ScoutStaerkeStufe } from "@/lib/data/olyDataTypes";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { scoutNurSpannen, scoutSichtFuer } from "@/lib/scouting/scout-sicht";
import { SCOUT_PROFIL_ALTER } from "@/lib/scouting/scout-profil";
import { SCOUT_TALENT_ABSTAND } from "@/lib/scouting/scout-potenzial";
import {
  scoutAuftraegeAktivFuer,
  scoutAuftragPlaetze,
  scoutSuchfeldIds,
  scoutAuftragStand,
  scoutFundWissensStufe,
  scoutTruppAktivFuer,
  scoutTruppVerteilung,
  sichtbarerBereich,
  scoutSuchfeldGroesse,
  scoutTempoModusFuer,
  scoutZielAnzeigen,
  type ScoutZielAnzeige,
} from "@/lib/scouting/scout-auftraege";
import {
  SCOUT_AUFTRAG_STUFEN,
  SCOUT_SICHTUNGEN_JE_SCOUT,
  SCOUT_TRUPP_GEBUEHR_JE_SCOUT,
  SCOUT_TRUPP_GRATIS,
  SCOUT_VORSCHAU_SPIELTAGE,
  SCOUT_KURZBERICHT_MAX_NEU,
  scoutAuftragStufe,
  scoutTruppGebuehr,
  scoutTruppGroesse,
} from "@/lib/scouting/scout-auftrag-tabelle";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";
import { scoutPotenzialFuer, type ScoutPotenzial } from "@/lib/scouting/scout-potenzial";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { scoutKraftBekannte, scoutKraftProzent, scoutWeltstars } from "@/lib/scouting/scout-kraft";
import { scoutDuellSicherheit } from "@/lib/scouting/scout-duell-wissen";
import { scoutWissenSicherheit } from "@/lib/scouting/scout-wissen";
import { getLeagueOf, getLeagueTeamIds } from "@/lib/season/league-split";
import { teamNameDesSpielers } from "@/lib/scouting/scout-spieler-team";
import { getScoutingOfficeLevel } from "@/lib/scouting/scouting-reveal-state";
import { getScoutingWatchlistForTeam } from "@/lib/scouting/scouting-watchlist-service";

export const SCOUT_ACHSEN_NAME = { pow: "POW", spe: "SPE", men: "MEN", soc: "SOC" } as const;
export const SCOUT_ATTRIBUT_NAME: Record<string, string> = {
  power: "Power", health: "Health", stamina: "Stamina", intelligence: "Intelligence", awareness: "Awareness", determination: "Determination",
  speed: "Speed", dexterity: "Dexterity", charisma: "Charisma", will: "Will", spirit: "Spirit", torment: "Torment",
};
export const SCOUT_STUFE_NAME = { solide: "solide", stark: "stark", spitze: "Spitze" } as const;

export type ScoutKriterium = { art: "bereich" | "staerke" | "marktwert" | "gehalt" | "wer"; titel: string; text: string; achse?: "pow" | "spe" | "men" | "soc" };

/**
 * Eine Achse (POW/SPE/MEN/SOC) so, wie der Scout sie JETZT sieht (Chris, 18.12.: „wie im Spiel üblich als Bereich, solange nicht voll gescoutet“):
 * 10er-Bereich bei Wissensstufe 0, 5er-Bereich bei Stufe 1 bis 4, genau ab Stufe 5 (oder eigener Kader, oder Nebel aus). `mitte` ist die Mitte
 * des Bereichs (für alle Spieler im selben Bereich gleich, verrät also nichts Verdecktes) und dient Farbe, Vergleich und Sortierung.
 */
export type ScoutAchsenWert = { von: number; bis: number; exakt: boolean; mitte: number; text: string; /** Wert, nach dem gefärbt wird: bei Scouting-Spannen die Mitte, sonst die Untergrenze. */ farbe: number };

export type ScoutZielZeile = { label: string; text: string; exakt: boolean; untergrenze: number; schwelle: number };

export type ScoutFundZeile = {
  auftragId: string;
  playerId: string;
  name: string;
  className: string;
  race: string;
  /** Spieltag-Schlüssel der Sichtung (Saison:Spieltag) und die kurze Anzeige „ST 7“. */
  seit: string;
  seitAnzeige: string;
  neu: boolean;
  knapp: boolean;
  /** Alter in Jahren (immer sichtbar, Regel `alterRegel`); `null` ohne Lebenslauf. */
  alter: number | null;
  /** Verlaufs- und Risiko-Wort zum Alter: nur bei voller Aufdeckung (100 %) oder eigenem Spieler gefuellt, nie eine Zahl aus dem verdeckten Lebenslauf. */
  alterWorte: AlterWorte;
  /** Wissensstufe 0 bis 5 und die Sicherheit des Records in % (0 bis 100). */
  wissensStufe: number;
  wissenProzent: number;
  achsen: Record<"pow" | "spe" | "men" | "soc", ScoutAchsenWert>;
  /** Potenzial als Spanne, so breit wie die Wissensstufe es erlaubt (bis 25 % Wissen etwa 30 Punkte, ab 95 % genau); `null` ohne Potenzialwert im Spielstand. */
  potenzial: ScoutPotenzial | null;
  ziele: ScoutZielZeile[];
  /** Sortierwert: was das Team sieht (bei einer Spanne der untere Rand), nie der verdeckte Leistungswert. */
  marktwert: number | null;
  /** Anzeige: „6,4 C“ oder „6 bis 12 C“. */
  marktwertText: string;
  gehalt: number | null;
  note: number;
  /** Steht in einem Kader (nicht frei). */
  vergeben: boolean;
  /** Team, in dem er jetzt spielt (21.12., Chris); `null` = ohne Team. */
  teamName: string | null;
  /** Schon auf der Wunschliste dieses Teams. */
  aufWunschliste: boolean;
  /** Vergleich mit dem EIGENEN Kader (öffentliche Achsen, exakt) auf der Leitachse des Auftrags; `null` ohne Leitachse. */
  vergleich: ScoutKaderVergleich | null;
};

export type ScoutAchse = "pow" | "spe" | "men" | "soc";

export type ScoutKaderVergleich = {
  achse: ScoutAchse;
  /** Platz, den der Fund in der Rangliste deines Kaders auf dieser Achse hätte (1 = bester). */
  rang: number;
  kaderGroesse: number;
  /** Wie sich der Schnitt deiner besten sechs ändern würde (0, wenn er nicht unter die ersten sechs käme). */
  top6Plus: number;
  besterName: string | null;
  besterWert: number | null;
  sechsterWert: number | null;
};

export type ScoutAuftragKarte = {
  id: string;
  titel: string;
  quelle: ScoutAuftrag["quelle"];
  pausiert: boolean;
  /** Läuft gerade (Platz frei vorn in der Liste und nicht pausiert). */
  laeuft: boolean;
  /** Erster laufender Auftrag: gratis. Mit Trupp (`scoutTrupp`) gibt es keine Gebühr je Auftrag, dann immer `true`. */
  gratis: boolean;
  /** Scouts des Trupps, die diesem Auftrag zugeteilt sind; `null` ohne Stempel `scoutTrupp`. */
  scouts: number | null;
  /** Spieler, die dieser Auftrag je Spieltag sichtet (mit Trupp: Scouts mal Sichtungen je Scout). */
  tempo: number;
  /** An diesem Spieltag wegen leerer Kasse geruht. */
  ruhte: boolean;
  kriterien: ScoutKriterium[];
  gesichtet: number;
  suchfeld: number;
  fundeAnzahl: number;
  neueFunde: number;
  funde: ScoutFundZeile[];
  knapp: ScoutFundZeile[];
};

/** Der Scout-Trupp (Stempel `scoutTrupp`): Größe, Verteilung, Gebühr. `aktiv: false` = alte Regel (Plätze und Tempo nach Office-Stufe, Gebühr je Auftrag). */
export type ScoutTruppAnsicht = {
  aktiv: boolean;
  groesse: number;
  /** Scouts, die Aufträgen zugeteilt sind. */
  eingesetzt: number;
  /** Nicht zugeteilt. */
  frei: number;
  sichtungenJeScout: number;
  gratisBis: number;
  gebuehrJeScout: number;
  /** Gebühr des ganzen Trupps je Spieltag (Scouts über der gratis Grenze). */
  gebuehrJeSpieltag: number;
  /** Nächste Office-Stufe: so groß wäre der Trupp. */
  naechsteGroesse: number | null;
};

export type ScoutAuftraegeAnsicht = {
  /** Scout-Trupp (Scheibe 1 von „Scouts verteilen“). */
  trupp: ScoutTruppAnsicht;
  /** Die Regel gilt für diesen Spielstand (sonst zeigt die Seite einen Hinweis). */
  aktiv: boolean;
  teamId: string;
  buero: number;
  plaetze: number;
  tempo: number;
  /** Tempo (Spieler je Spieltag) für Büro-Stufe 0 bis 5, mit dem Stempel `scoutTempo`. */
  tempoJeStufe: number[];
  gebuehrJeSpieltag: number;
  /** Was ein weiterer (bezahlter) Auftrag je Saison kostet, bei 20 Spieltagen. */
  gebuehrJeSaison: number;
  /** Gebühr, die heute für die laufenden Aufträge je Spieltag anfällt. */
  gebuehrHeute: number;
  gebuehrenBisher: number;
  kasse: number;
  naechsteStufe: { stufe: number; plaetze: number; tempo: number; gebuehrJeSpieltag: number } | null;
  nebelAus: boolean;
  /** Schnitt der besten sechs deines Kaders je Achse (öffentlich, exakt): der Strich in den Balken des Kurzberichts. */
  kaderSchnitt: { pow: number; spe: number; men: number; soc: number };
  karten: ScoutAuftragKarte[];
  neueFundeGesamt: number;
  /**
   * Wissen für alle Gesichteten (14.12.): Spieler, die der Scout gesichtet hat und die in keiner Fundliste stehen (sie passten nicht). Sie bringen
   * trotzdem den Kurzbericht; die Spalte „Gesucht“ zeigt, warum sie nicht passten. Sortiert nach Sicherheit, dann Name; höchstens `SCOUT_KURZBERICHT_MAX`.
   */
  kurzberichte: ScoutFundZeile[];
};

export function disziplinName(gameState: GameState, disziplinId: string): string {
  return gameState.disciplines.find((d) => d.id === disziplinId)?.name ?? disziplinId;
}

export function bereichText(gameState: GameState, bereich: ScoutAuftragBereich): string {
  switch (bereich.art) {
    case "achse": return `${SCOUT_ACHSEN_NAME[bereich.achse]} ab ${bereich.ab}`;
    case "disziplin": return `${disziplinName(gameState, bereich.disziplinId)} ${SCOUT_STUFE_NAME[bereich.stufe]}`;
    case "klasse": return bereich.className;
    case "rasse": return bereich.race;
    default: return "offen, alle Spieler";
  }
}

export function staerkeText(gameState: GameState, staerke: ScoutAuftragStaerke): string {
  switch (staerke.art) {
    case "achse": return `${SCOUT_ACHSEN_NAME[staerke.achse]} ab ${staerke.ab}`;
    case "disziplin": return `${disziplinName(gameState, staerke.disziplinId)} ${SCOUT_STUFE_NAME[staerke.stufe]}`;
    default: return `${SCOUT_ATTRIBUT_NAME[staerke.attribut] ?? staerke.attribut} ${SCOUT_STUFE_NAME[staerke.stufe]}`;
  }
}

/**
 * Wie lange ein Auftrag braucht (Chris, 19.12.: „143 Spieltage“ war unlesbar). Die Saison hat 20 Spieltage: was länger dauert, wird nicht als
 * Zahl gezeigt, sondern als „mehr als eine Saison“ plus das, was der Scout in 5 Spieltagen schafft (die vielversprechendsten zuerst).
 */
export type ScoutDauer = { spieltage: number; langer: boolean; nachFuenf: number };

export function scoutDauer(offen: number, tempo: number): ScoutDauer {
  const rest = Math.max(0, offen);
  const schnitt = Math.max(1, tempo);
  const spieltage = Math.ceil(rest / schnitt);
  return { spieltage, langer: spieltage > SCOUT_SAISON_SPIELTAGE, nachFuenf: Math.min(rest, schnitt * SCOUT_VORSCHAU_SPIELTAGE) };
}

const SCOUT_SAISON_SPIELTAGE = 20;

/** Der kombinierte Suchbereich (19.12.) als Textteile: Achsen, Klassen, Rassen, Disziplinen. Leer = „Alle“. */
export function sucheTeile(gameState: GameState, filter: ScoutAuftrag["filter"] | undefined): Array<{ text: string; achse?: ScoutAuftragAchse }> {
  const suche = filter?.suche;
  const teile: Array<{ text: string; achse?: ScoutAuftragAchse }> = [];
  if (!suche) return teile;
  for (const a of suche.achsen ?? []) teile.push({ text: `${SCOUT_ACHSEN_NAME[a.achse]} ab ${a.ab}`, achse: a.achse });
  if (suche.klassen?.length) teile.push({ text: suche.klassen.join(", ") });
  if (suche.rassen?.length) teile.push({ text: suche.rassen.join(", ") });
  if (suche.disziplinen?.ids.length) teile.push({ text: `${suche.disziplinen.ids.map((id) => disziplinName(gameState, id)).join(", ")} ${SCOUT_STUFE_NAME[suche.disziplinen.stufe]}` });
  return teile;
}

/** Kurzer Name der Karte: der Suchbereich (der Spieler nennt Aufträge nicht selbst). */
export function auftragTitel(gameState: GameState, auftrag: Pick<ScoutAuftrag, "bereich" | "staerken"> & Partial<Pick<ScoutAuftrag, "filter">>): string {
  if (auftrag.filter?.profil) return scoutProfilText(gameState, auftrag.filter.profil);
  const teile = sucheTeile(gameState, auftrag.filter);
  if (auftrag.bereich.art === "offen" && teile.length > 0) return teile.map((t) => t.text).join(" · ");
  return auftrag.bereich.art === "offen" && auftrag.staerken[0] ? staerkeText(gameState, auftrag.staerken[0]) : bereichText(gameState, auftrag.bereich);
}

function geldText(wert: number): string {
  return wert.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

const PROFIL_ART_NAME: Record<ScoutProfilArt, string> = { sofort: "Sofort-Verstärkung", talent: "Talent", schnaeppchen: "Schnäppchen", soeldner: "Söldner" };

/** Ein Suchprofil in Worten: „U21 · Talent · POW/SPE · Football“; ohne jede Auswahl „alle Spieler“. */
export function scoutProfilText(gameState: GameState, profil: ScoutProfilSuche): string {
  const teile = [
    (profil.alter ?? []).map((id) => SCOUT_PROFIL_ALTER.find((b) => b.id === id)?.label ?? id).join("/"),
    (profil.art ?? []).map((a) => PROFIL_ART_NAME[a]).join("/"),
    (profil.bereiche ?? []).map((a) => a.toUpperCase()).join("/"),
    (profil.disziplinen ?? []).map((id) => disziplinName(gameState, id)).join("/"),
    (profil.klassen ?? []).join("/"),
    profil.mwBis != null ? `MW ${geldText(profil.mwVon ?? 0)}–${geldText(profil.mwBis)}` : profil.mwVon != null ? `MW ab ${geldText(profil.mwVon)}` : "",
    profil.gehaltBis != null ? `Gehalt bis ${geldText(profil.gehaltBis)}` : "",
  ].filter(Boolean);
  return teile.length > 0 ? teile.join(" · ") : "alle Spieler";
}

export function auftragKriterien(gameState: GameState, auftrag: Pick<ScoutAuftrag, "bereich" | "staerken" | "filter">): ScoutKriterium[] {
  if (auftrag.filter.profil) return [{ art: "bereich", titel: "Profil", text: scoutProfilText(gameState, auftrag.filter.profil) }];
  const liste: ScoutKriterium[] = [];
  const achse = auftrag.bereich.art === "achse" ? auftrag.bereich.achse : undefined;
  const teile = sucheTeile(gameState, auftrag.filter);
  if (auftrag.bereich.art !== "offen" || teile.length === 0) liste.push({ art: "bereich", titel: "Bereich", text: bereichText(gameState, auftrag.bereich), ...(achse ? { achse } : {}) });
  for (const teil of teile) liste.push({ art: "bereich", titel: "Bereich", text: teil.text, ...(teil.achse ? { achse: teil.achse } : {}) });
  for (const staerke of auftrag.staerken) {
    liste.push({ art: "staerke", titel: "Stärke", text: staerkeText(gameState, staerke), ...(staerke.art === "achse" ? { achse: staerke.achse } : {}) });
  }
  const { marktwertVon: von, marktwertBis: bis, gehaltBis } = auftrag.filter;
  if (von != null && bis != null) liste.push({ art: "marktwert", titel: "Marktwert", text: `${geldText(von)} bis ${geldText(bis)} C` });
  else if (bis != null) liste.push({ art: "marktwert", titel: "Marktwert", text: `bis ${geldText(bis)} C` });
  else if (von != null) liste.push({ art: "marktwert", titel: "Marktwert", text: `ab ${geldText(von)} C` });
  if (gehaltBis != null) liste.push({ art: "gehalt", titel: "Gehalt", text: `bis ${geldText(gehaltBis)} C` });
  liste.push({ art: "wer", titel: "Wer", text: auftrag.filter.auchAndereTeams ? "auch Spieler anderer Teams" : "nur freie Spieler" });
  return liste;
}

function zielZeile(gameState: GameState, ziel: ScoutZielAnzeige): ScoutZielZeile {
  const label = ziel.art === "disziplin" ? disziplinName(gameState, ziel.schluessel) : SCOUT_ATTRIBUT_NAME[ziel.schluessel] ?? ziel.schluessel;
  const { von, bis, exakt } = ziel.bereich;
  return { label, text: exakt ? String(von) : `${von}–${bis}`, exakt, untergrenze: von, schwelle: ziel.schwelle };
}

/** „ST 7“ aus dem Schlüssel „saison:matchday-7“ (oder „…:md7“); unbekannte Form bleibt leer. */
function seitAnzeige(schluessel: string): string {
  const treffer = /(?:matchday|md)-?(\d+)$/.exec(schluessel);
  return treffer ? `ST ${treffer[1]}` : "";
}


const ACHSEN_LISTE = ["pow", "spe", "men", "soc"] as const;

type KaderWerte = { namen: Map<string, string>; nachAchse: Record<ScoutAchse, Array<{ id: string; wert: number }>> };

function baueKaderWerte(gameState: GameState, teamId: string, spieler: ReadonlyMap<string, Player>): KaderWerte {
  const nachAchse = { pow: [], spe: [], men: [], soc: [] } as KaderWerte["nachAchse"];
  const namen = new Map<string, string>();
  for (const eintrag of gameState.rosters ?? []) {
    if (eintrag.teamId !== teamId) continue;
    const player = spieler.get(eintrag.playerId);
    if (!player) continue;
    namen.set(player.id, player.name);
    for (const achse of ACHSEN_LISTE) nachAchse[achse].push({ id: player.id, wert: player.coreStats?.[achse] ?? 0 });
  }
  for (const achse of ACHSEN_LISTE) nachAchse[achse].sort((a, b) => b.wert - a.wert);
  return { namen, nachAchse };
}

function top6Schnitt(werte: ReadonlyArray<{ wert: number }>): number {
  const beste = werte.slice(0, 6);
  return beste.length === 0 ? 0 : beste.reduce((summe, w) => summe + w.wert, 0) / beste.length;
}

/** Leitachse eines Auftrags: die Achse des Suchbereichs, sonst die erste Achsen-Stärke. */
export function scoutLeitachse(auftrag: Pick<ScoutAuftrag, "bereich" | "staerken"> & Partial<Pick<ScoutAuftrag, "filter">>): ScoutAchse | null {
  if (auftrag.bereich.art === "achse") return auftrag.bereich.achse;
  const gewaehlt = auftrag.filter?.suche?.achsen?.[0];
  if (gewaehlt) return gewaehlt.achse;
  const staerke = auftrag.staerken.find((s) => s.art === "achse");
  return staerke && staerke.art === "achse" ? staerke.achse : null;
}

function vergleichFuer(kader: KaderWerte, achse: ScoutAchse | null, wert: number): ScoutKaderVergleich | null {
  if (!achse) return null;
  const liste = kader.nachAchse[achse];
  const rang = liste.filter((w) => w.wert >= wert).length + 1;
  const sechster = liste.length >= 6 ? liste[5]!.wert : null;
  const nachher = [...liste.map((w) => w.wert), wert].sort((a, b) => b - a).slice(0, 6);
  const vorher = liste.slice(0, 6).map((w) => w.wert);
  const mittel = (xs: number[]) => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length);
  return {
    achse,
    rang,
    kaderGroesse: liste.length,
    top6Plus: Math.max(0, Math.round((mittel(nachher) - mittel(vorher)) * 10) / 10),
    besterName: liste[0] ? kader.namen.get(liste[0].id) ?? null : null,
    besterWert: liste[0]?.wert ?? null,
    sechsterWert: sechster,
  };
}

const ACHSEN_NEBEL: ReadonlyArray<ScoutAchse> = ["pow", "spe", "men", "soc"];

function achsenWerte(gameState: GameState, player: Player, wissensStufe: number, eigen: boolean): ScoutFundZeile["achsen"] {
  const nebelAus = isScoutingNebelAus(gameState);
  const aus = {} as ScoutFundZeile["achsen"];
  for (const achse of ACHSEN_NEBEL) {
    const bereich = sichtbarerBereich(player.coreStats?.[achse] ?? 0, eigen ? 5 : wissensStufe, nebelAus);
    aus[achse] = { von: bereich.von, bis: bereich.bis, exakt: bereich.exakt, mitte: (bereich.von + bereich.bis) / 2, farbe: bereich.von, text: bereich.exakt ? String(bereich.von) : `${bereich.von}–${bereich.bis}` };
  }
  return aus;
}

/**
 * Die Bereiche, wie die Fundliste sie ZEIGT: wie im Spielerprofil (Schnitt der Attribute, relativ zur Welt, Chris 25.12.).
 * `roh` (aus `spielerEinschaetzungFuer`) bleibt für Stärke, Potenzial und Kader-Vergleich; das sind Rechnungen.
 */
function achsenAnzeige(gameState: GameState, teamId: string, player: Player, wissensStufe: number, eigen: boolean, roh: ScoutFundZeile["achsen"]): ScoutFundZeile["achsen"] {
  const nebelAus = isScoutingNebelAus(gameState);
  const skala = bereichSkalaFuer(gameState);
  const spannen = !nebelAus && scoutNurSpannen(gameState, teamId, player.id) ? scoutSichtFuer(gameState, teamId, player).attributAchsen : null;
  const aus = {} as ScoutFundZeile["achsen"];
  for (const achse of ACHSEN_NEBEL) {
    const stufe = sichtbarerBereich(achsenWert(player, achse) ?? 0, eigen ? 5 : wissensStufe, nebelAus);
    const spanne = spannen?.[achse];
    const { von, bis } = bereichSpanneRelativ(skala, spanne ?? stufe);
    const exakt = spanne ? spanne.exakt : roh[achse].exakt;
    const mitte = (von + bis) / 2;
    aus[achse] = { von, bis, exakt, mitte, farbe: spanne ? mitte : von, text: exakt ? String(von) : `${von}–${bis}` };
  }
  return aus;
}

/** Stärke heute (CA) als Spanne aus den gezeigten Achsen-Bereichen: Untergrenzen gegen Obergrenzen. */
function heuteSpanne(achsen: ScoutFundZeile["achsen"]): { von: number; bis: number } {
  const ca = (feld: "von" | "bis") => Math.round(computeCurrentAbilityScore({ pow: achsen.pow[feld], spe: achsen.spe[feld], men: achsen.men[feld], soc: achsen.soc[feld] }) ?? 0);
  return { von: ca("von"), bis: ca("bis") };
}

/** Potenzial aus den Scouting-Spannen; „mindestens so viel wie heute“ (Chris, 18.12.). */
function spannenPotenzial(spanne: { von: number; bis: number; exakt: boolean } | null, heute: { von: number; bis: number }): ScoutFundZeile["potenzial"] {
  if (!spanne) return null;
  const von = Math.max(spanne.von, heute.von);
  return { von, bis: Math.max(spanne.bis, von), exakt: spanne.exakt, farbe: spanneMitte({ von, bis: Math.max(spanne.bis, von) }), heute: Math.round((heute.von + heute.bis) / 2), heuteVon: heute.von, heuteBis: heute.bis, talent: von - heute.bis >= SCOUT_TALENT_ABSTAND };
}

/**
 * Was `teamId` über diesen Spieler sagen darf: Wissen, Achsen, Stärke heute und Potenzial (Spannen im Nebel) und Alter. Eine Rechnung für die
 * Fundliste der Aufträge und den Steckbrief am Draft-Tisch.
 */
export function spielerEinschaetzungFuer(gameState: GameState, teamId: string, player: Player) {
  const record = gameState.seasonState.scoutIntelByTeamId?.[teamId]?.find((r) => r.playerId === player.id);
  const wissenProzent = scoutKraftAktivFuer(gameState)
    ? scoutKraftProzent(gameState, teamId, player.id)
    : Math.max(0, Math.min(100, Math.max(record ? scoutWissenSicherheit(gameState, record) : 0, scoutDuellSicherheit(gameState, teamId, player.id))));
  const wissensStufe = scoutFundWissensStufe(gameState, teamId, player.id);
  const eigen = (gameState.rosters ?? []).some((r) => r.teamId === teamId && r.playerId === player.id);
  // SCOUTING-SPANNEN (Chris 22.12.): POW bis SOC und Potenzial wie in Profil und Markt aus dem Attribut-Wissen.
  const spannen =
    !isScoutingNebelAus(gameState) && scoutNurSpannen(gameState, teamId, player.id)
      ? scoutSichtFuer(gameState, teamId, player, { potenzial: scoutPotenzialWert(gameState, player) })
      : null;
  const achsen = achsenWerte(gameState, player, wissensStufe, eigen);
  if (spannen) {
    for (const achse of ACHSEN_NEBEL) {
      const spanne = spannen.achsen[achse];
      if (spanne) achsen[achse] = { von: spanne.von, bis: spanne.bis, exakt: spanne.exakt, mitte: spanneMitte(spanne), farbe: spanneMitte(spanne), text: spanne.exakt ? String(spanne.von) : `${spanne.von}–${spanne.bis}` };
    }
  }
  const alterAnzeige = alterAnzeigeFuerSpieler(gameState, player.id, eigen, wissenProzent);
  return { wissenProzent, wissensStufe, eigen, achsen, potenzial: spannen ? spannenPotenzial(spannen.potenzial, heuteSpanne(achsen)) : scoutPotenzialAnzeige(gameState, player.id, scoutPotenzialFuer(gameState, teamId, player, wissenProzent, heuteSpanne(achsen))), alterAnzeige };
}

function fundZeile(gameState: GameState, teamId: string, auftrag: ScoutAuftrag, fund: ScoutFund, knapp: boolean, spieler: ReadonlyMap<string, Player>, vergeben: ReadonlySet<string>, wunschliste: ReadonlySet<string>, kader: KaderWerte): ScoutFundZeile | null {
  const player = spieler.get(fund.playerId);
  if (!player) return null;
  const { wissenProzent, wissensStufe, eigen, achsen: achsenRoh, potenzial, alterAnzeige } = spielerEinschaetzungFuer(gameState, teamId, player);
  const achsen = achsenAnzeige(gameState, teamId, player, wissensStufe, eigen, achsenRoh);
  return {
    auftragId: auftrag.id,
    playerId: player.id,
    name: player.name,
    className: player.className ?? "",
    race: player.race ?? "",
    seit: fund.seit,
    seitAnzeige: seitAnzeige(fund.seit),
    neu: Boolean(auftrag.letzterLauf && !auftrag.letzterLauf.ruhte && fund.seit === auftrag.letzterLauf.schluessel),
    knapp,
    alter: alterAnzeige.alter,
    alterWorte: alterAnzeige.worte,
    wissensStufe,
    wissenProzent,
    achsen,
    potenzial,
    ziele: scoutZielAnzeigen(gameState, teamId, auftrag, player).map((ziel) => zielZeile(gameState, ziel)),
    marktwert: marktwertSichtVon(gameState, teamId, player).von,
    marktwertText: marktwertSichtText(marktwertSichtVon(gameState, teamId, player)),
    gehalt: grundGehaltFuer(gameState, player),
    note: fund.note,
    vergeben: vergeben.has(player.id),
    teamName: teamNameDesSpielers(gameState, player.id),
    aufWunschliste: wunschliste.has(player.id),
    vergleich: (() => {
      const achse = scoutLeitachse(auftrag);
      // Gerechnet (Rang, Zuwachs) mit den Rohwerten, gezeigt werden die eigenen Spieler auf derselben Skala wie die Funde.
      const v = vergleichFuer(kader, achse, achse ? achsenRoh[achse].mitte : 0);
      if (!v) return null;
      const skala = bereichSkalaFuer(gameState);
      return { ...v, besterWert: v.besterWert == null ? null : skala(v.besterWert), sechsterWert: v.sechsterWert == null ? null : skala(v.sechsterWert) };
    })(),
  };
}

/** Die Spieler-Ids aller Funde (ohne „knapp daneben“) der Aufträge dieses Teams: für die Marke im Transfermarkt. */
export function scoutAuftragFundIds(gameState: GameState, teamId: string | null | undefined): string[] {
  if (!teamId || !scoutAuftraegeAktivFuer(gameState)) return [];
  const ids = new Set<string>();
  for (const auftrag of scoutAuftragStand(gameState, teamId).auftraege) for (const fund of auftrag.funde) ids.add(fund.playerId);
  return [...ids];
}

/**
 * Die Spieler in den Kadern der EIGENEN Liga von `teamId` (ohne Liga-Split: alle Kader): die Vergleichsgruppe der Stufenfarbe auf der Aufträge-Seite
 * (Chris, 18.12.: blau = gehört zu den Topstars der Liga, in der ich gerade bin).
 */
export function scoutLigaSpieler(gameState: GameState, teamId: string): Player[] {
  const tier = getLeagueOf(gameState, teamId);
  const erlaubt = tier ? new Set(getLeagueTeamIds(gameState, tier)) : null;
  const ids = new Set<string>();
  for (const eintrag of gameState.rosters ?? []) if (!erlaubt || erlaubt.has(eintrag.teamId)) ids.add(eintrag.playerId);
  return gameState.players.filter((p) => ids.has(p.id));
}

export function baueScoutAuftraegeAnsicht(gameState: GameState, teamId: string): ScoutAuftraegeAnsicht {
  const aktiv = scoutAuftraegeAktivFuer(gameState);
  const buero = getScoutingOfficeLevel(gameState, teamId);
  const tempoModus = scoutTempoModusFuer(gameState);
  const stufe = scoutAuftragStufe(buero, tempoModus);
  const stand = scoutAuftragStand(gameState, teamId);
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const spieler = new Map<string, Player>(gameState.players.map((p) => [p.id, p] as const));
  const vergeben = new Set<string>((gameState.rosters ?? []).map((r) => r.playerId));
  const wunschliste = new Set<string>(getScoutingWatchlistForTeam(gameState, teamId).map((e) => e.playerId));
  const plaetze = scoutAuftragPlaetze(gameState, teamId);
  const kader = baueKaderWerte(gameState, teamId, spieler);
  const skala = bereichSkalaFuer(gameState);

  const truppAktiv = scoutTruppAktivFuer(gameState);
  const kraft = scoutKraftAktivFuer(gameState);
  const bekannt = kraft ? scoutKraftBekannte(gameState, teamId) : null;
  const laufende = stand.auftraege.filter((a) => !a.pausiert).slice(0, plaetze);
  const erster = laufende[0]?.id ?? null;
  const laeuft = new Set(laufende.map((a) => a.id));
  const verteilung = truppAktiv ? scoutTruppVerteilung(gameState, teamId) : null;

  const karten: ScoutAuftragKarte[] = stand.auftraege.map((auftrag) => {
    const funde = auftrag.funde.map((f) => fundZeile(gameState, teamId, auftrag, f, false, spieler, vergeben, wunschliste, kader)).filter((z): z is ScoutFundZeile => z != null);
    const knapp = auftrag.knappDaneben.map((f) => fundZeile(gameState, teamId, auftrag, f, true, spieler, vergeben, wunschliste, kader)).filter((z): z is ScoutFundZeile => z != null);
    return {
      id: auftrag.id,
      titel: auftragTitel(gameState, auftrag),
      quelle: auftrag.quelle,
      pausiert: Boolean(auftrag.pausiert),
      laeuft: laeuft.has(auftrag.id),
      gratis: kraft || truppAktiv || auftrag.id === erster,
      scouts: verteilung ? (verteilung.jeAuftrag[auftrag.id] ?? 0) : null,
      tempo: verteilung ? (verteilung.jeAuftrag[auftrag.id] ?? 0) * SCOUT_SICHTUNGEN_JE_SCOUT : stufe.tempo,
      ruhte: Boolean(auftrag.letzterLauf?.ruhte),
      kriterien: auftragKriterien(gameState, auftrag),
      // Scout-Kraft führt keine Liste der Gesichteten: gezählt wird, wen das Team aus dem Suchfeld kennt.
      gesichtet: bekannt ? scoutSuchfeldIds(gameState, teamId, auftrag).filter((id) => bekannt.has(id)).length : auftrag.gesichtet.length,
      suchfeld: scoutSuchfeldGroesse(gameState, teamId, auftrag),
      fundeAnzahl: funde.length,
      neueFunde: funde.filter((z) => z.neu).length,
      funde,
      knapp,
    };
  });

  const inListe = new Set(stand.auftraege.flatMap((a) => [...a.funde, ...a.knappDaneben].map((f) => f.playerId)));
  // Scout-Kraft: die Kurzberichte sind die bestbekannten Spieler außerhalb der Fundlisten.
  const kraftBerichte = [...(bekannt ?? [])]
    .filter(([id]) => !inListe.has(id) && spieler.has(id) && !scoutWeltstars(gameState).has(id))
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, SCOUT_KURZBERICHT_MAX_NEU)
    .flatMap(([playerId]) => {
      const auftrag = stand.auftraege[0];
      if (!auftrag) return [];
      const zeile = fundZeile(gameState, teamId, auftrag, { playerId, note: 0, seit: "" }, true, spieler, vergeben, wunschliste, kader);
      return zeile ? [zeile] : [];
    });
  const kurzberichte = (kraft ? [] : gameState.seasonState.scoutIntelByTeamId?.[teamId] ?? [])
    .filter((r) => r.source === "auftrag" && !inListe.has(r.playerId) && scoutWissenSicherheit(gameState, r) > 0 && spieler.has(r.playerId))
    .sort((a, b) => scoutWissenSicherheit(gameState, b) - scoutWissenSicherheit(gameState, a) || (spieler.get(a.playerId)!.name < spieler.get(b.playerId)!.name ? -1 : 1))
    .flatMap((r) => {
      const auftrag = stand.auftraege.find((a) => a.id === r.auftragId) ?? stand.auftraege[0];
      if (!auftrag) return [];
      const zeile = fundZeile(gameState, teamId, auftrag, { playerId: r.playerId, note: 0, seit: `${gameState.season.id}:md${r.sichtSpieltag ?? ""}` }, true, spieler, vergeben, wunschliste, kader);
      return zeile ? [zeile] : [];
    });

  const bezahlte = kraft || truppAktiv ? 0 : Math.max(0, laufende.length - 1);
  const truppGroesse = scoutTruppGroesse(buero);
  const truppGebuehr = scoutTruppGebuehr(truppGroesse);
  // Tempo für einen NEUEN Auftrag (Formular): die Scouts, die ihm bliebe, mal Sichtungen je Scout; ohne Trupp das Tempo der Office-Stufe.
  const tempoNeu = verteilung ? Math.min(Math.max(1, Math.ceil(scoutAuftragStufe(buero, tempoModus).tempo / SCOUT_SICHTUNGEN_JE_SCOUT)), verteilung.frei) * SCOUT_SICHTUNGEN_JE_SCOUT : stufe.tempo;
  const gebuehrenBisher = stand.gebuehren.filter((g) => g.seasonId === gameState.season.id).reduce((summe, g) => summe + g.betrag, 0);
  const naechste = buero < SCOUT_AUFTRAG_STUFEN.length - 1 ? SCOUT_AUFTRAG_STUFEN[buero + 1]! : null;
  return {
    aktiv,
    teamId,
    buero,
    trupp: {
      aktiv: truppAktiv,
      groesse: truppGroesse,
      eingesetzt: verteilung?.verteilt ?? 0,
      frei: verteilung?.frei ?? 0,
      sichtungenJeScout: SCOUT_SICHTUNGEN_JE_SCOUT,
      gratisBis: SCOUT_TRUPP_GRATIS,
      gebuehrJeScout: SCOUT_TRUPP_GEBUEHR_JE_SCOUT,
      gebuehrJeSpieltag: truppGebuehr,
      naechsteGroesse: buero < SCOUT_AUFTRAG_STUFEN.length - 1 ? scoutTruppGroesse(buero + 1) : null,
    },
    plaetze,
    tempo: tempoNeu,
    tempoJeStufe: SCOUT_AUFTRAG_STUFEN.map((_, i) => scoutAuftragStufe(i, tempoModus).tempo),
    gebuehrJeSpieltag: kraft ? 0 : truppAktiv ? truppGebuehr : stufe.gebuehrJeSpieltag,
    gebuehrJeSaison: kraft ? 0 : Math.round((truppAktiv ? truppGebuehr : stufe.gebuehrJeSpieltag) * 20 * 10) / 10,
    gebuehrHeute: truppAktiv ? truppGebuehr : Math.round(stufe.gebuehrJeSpieltag * bezahlte * 100) / 100,
    gebuehrenBisher: Math.round(gebuehrenBisher * 10) / 10,
    kasse: team?.cash ?? 0,
    naechsteStufe: naechste ? { stufe: buero + 1, plaetze: naechste.plaetze, tempo: scoutAuftragStufe(buero + 1, tempoModus).tempo, gebuehrJeSpieltag: naechste.gebuehrJeSpieltag } : null,
    nebelAus: isScoutingNebelAus(gameState),
    kaderSchnitt: { pow: skala(top6Schnitt(kader.nachAchse.pow)), spe: skala(top6Schnitt(kader.nachAchse.spe)), men: skala(top6Schnitt(kader.nachAchse.men)), soc: skala(top6Schnitt(kader.nachAchse.soc)) },
    karten,
    neueFundeGesamt: karten.reduce((summe, k) => summe + k.neueFunde, 0),
    kurzberichte: kraft ? kraftBerichte : kurzberichte,
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Formular: Entwurf <-> Eingabe (rein, damit die Seite nur anzeigt und der Test die Umrechnung prüft)
// ---------------------------------------------------------------------------------------------------------------------------------

export type ScoutEntwurf = {
  /** Suchbereich (19.12.), alles gleichzeitig wählbar; leer = „Alle“. Achsen müssen alle erreicht sein, Klassen, Rassen und Disziplinen sind „eine davon“. */
  achsen: Array<{ achse: ScoutAchse; ab: number }>;
  klassen: string[];
  rassen: string[];
  disziplinen: string[];
  /** Stufe für alle gewählten Disziplinen. */
  stufe: ScoutStaerkeStufe;
  staerken: ScoutAuftragStaerke[];
  /** Zahlenfelder als Text („10,5“), leer = kein Filter. */
  marktwertVon: string;
  marktwertBis: string;
  gehaltBis: string;
  auchAndereTeams: boolean;
};

export function leererScoutEntwurf(_gameState: GameState): ScoutEntwurf {
  void _gameState;
  return { achsen: [], klassen: [], rassen: [], disziplinen: [], stufe: "stark", staerken: [], marktwertVon: "", marktwertBis: "", gehaltBis: "", auchAndereTeams: false };
}

/** Zahl aus einem Textfeld: Komma oder Punkt; leer oder unlesbar = `null`. */
export function entwurfZahl(text: string): number | null {
  const roh = text.trim().replace(",", ".");
  if (roh === "") return null;
  const wert = Number(roh);
  return Number.isFinite(wert) && wert >= 0 ? wert : null;
}

/**
 * Entwurf -> Auftrag. Ist genau EIN Kriterium gewählt, entsteht der klassische Suchbereich (Achse, Disziplin, Klasse oder Rasse; so bleiben
 * Titel, Gerüchte und alte Aufträge unverändert). Bei mehreren oder keinem Kriterium ist der Bereich „offen“ und die Auswahl steht im Filter
 * (`filter.suche`); „Alle“ heißt: nichts gewählt.
 */
export function entwurfZuEingabe(entwurf: ScoutEntwurf): { bereich: ScoutAuftragBereich; staerken: ScoutAuftragStaerke[]; filter: ScoutAuftrag["filter"] } {
  const anzahl = entwurf.achsen.length + entwurf.klassen.length + entwurf.rassen.length + entwurf.disziplinen.length;
  let bereich: ScoutAuftragBereich = { art: "offen" };
  let suche: ScoutAuftragSuche | undefined;
  if (anzahl === 1) {
    if (entwurf.achsen[0]) bereich = { art: "achse", achse: entwurf.achsen[0].achse, ab: entwurf.achsen[0].ab };
    else if (entwurf.klassen[0]) bereich = { art: "klasse", className: entwurf.klassen[0] };
    else if (entwurf.rassen[0]) bereich = { art: "rasse", race: entwurf.rassen[0] };
    else if (entwurf.disziplinen[0]) bereich = { art: "disziplin", disziplinId: entwurf.disziplinen[0], stufe: entwurf.stufe };
  } else if (anzahl > 1) {
    suche = {
      ...(entwurf.achsen.length ? { achsen: entwurf.achsen.map((a) => ({ achse: a.achse, ab: a.ab })) } : {}),
      ...(entwurf.klassen.length ? { klassen: [...entwurf.klassen] } : {}),
      ...(entwurf.rassen.length ? { rassen: [...entwurf.rassen] } : {}),
      ...(entwurf.disziplinen.length ? { disziplinen: { ids: [...entwurf.disziplinen], stufe: entwurf.stufe } } : {}),
    };
  }
  const filter: ScoutAuftrag["filter"] = {};
  const von = entwurfZahl(entwurf.marktwertVon);
  const bis = entwurfZahl(entwurf.marktwertBis);
  const gehalt = entwurfZahl(entwurf.gehaltBis);
  if (von != null) filter.marktwertVon = von;
  if (bis != null) filter.marktwertBis = bis;
  if (gehalt != null) filter.gehaltBis = gehalt;
  if (entwurf.auchAndereTeams) filter.auchAndereTeams = true;
  if (suche) filter.suche = suche;
  return { bereich, staerken: [...entwurf.staerken], filter };
}

export function auftragZuEntwurf(gameState: GameState, auftrag: Pick<ScoutAuftrag, "bereich" | "staerken" | "filter">): ScoutEntwurf {
  const entwurf = leererScoutEntwurf(gameState);
  const { bereich, filter } = auftrag;
  if (bereich.art === "achse") entwurf.achsen = [{ achse: bereich.achse, ab: bereich.ab }];
  if (bereich.art === "disziplin") { entwurf.disziplinen = [bereich.disziplinId]; entwurf.stufe = bereich.stufe; }
  if (bereich.art === "klasse") entwurf.klassen = [bereich.className];
  if (bereich.art === "rasse") entwurf.rassen = [bereich.race];
  const suche = filter.suche;
  if (suche) {
    entwurf.achsen = (suche.achsen ?? []).map((a) => ({ achse: a.achse, ab: a.ab }));
    entwurf.klassen = [...(suche.klassen ?? [])];
    entwurf.rassen = [...(suche.rassen ?? [])];
    if (suche.disziplinen) { entwurf.disziplinen = [...suche.disziplinen.ids]; entwurf.stufe = suche.disziplinen.stufe; }
  }
  entwurf.staerken = [...auftrag.staerken];
  entwurf.marktwertVon = filter.marktwertVon != null ? String(filter.marktwertVon).replace(".", ",") : "";
  entwurf.marktwertBis = filter.marktwertBis != null ? String(filter.marktwertBis).replace(".", ",") : "";
  entwurf.gehaltBis = filter.gehaltBis != null ? String(filter.gehaltBis).replace(".", ",") : "";
  entwurf.auchAndereTeams = Boolean(filter.auchAndereTeams);
  return entwurf;
}
