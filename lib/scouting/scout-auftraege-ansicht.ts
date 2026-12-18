/**
 * SCOUTING-AUFTRÄGE, ANSICHT (13.12., PR 2 von 4; Kern `scout-auftraege.ts`, Doku docs/design/scouting-auftraege-kern-13-12.md).
 * Baut aus dem Spielstand EIN Anzeigemodell für die Seite „Aufträge“: Karten, Fundlisten, Gebühren. Rein, ohne Zustand.
 *
 * Gezeigt = gebucht: Plätze, Tempo und Gebühr kommen aus derselben Tabelle und `scoutAuftragStand(...)` wie die Buchung im Spieltag.
 * NEBEL: verdeckte Werte (Disziplinen, Attribute) erscheinen nur als Bereich aus `scoutZielAnzeigen`, nie als „~Zahl“; die vier Achsen,
 * Klasse, Rasse, Marktwert und Gehalt sind für jeden sichtbar. Sortiert wird nach dem GEZEIGTEN Wert (Untergrenze des Bereichs).
 * MEHRSPIELER: alles für genau das übergebene Team (aktives Team des Aufrufers), nie ein festes.
 */
import type { GameState, Player, ScoutAuftrag, ScoutAuftragBereich, ScoutAuftragStaerke, ScoutFund } from "@/lib/data/olyDataTypes";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import {
  scoutAuftraegeAktivFuer,
  scoutAuftragPlaetze,
  scoutAuftragStand,
  scoutFundWissensStufe,
  sichtbarerBereich,
  scoutSuchfeldGroesse,
  scoutTempoNeuFuer,
  scoutZielAnzeigen,
  type ScoutZielAnzeige,
} from "@/lib/scouting/scout-auftraege";
import { SCOUT_AUFTRAG_STUFEN, scoutAuftragStufe } from "@/lib/scouting/scout-auftrag-tabelle";
import { computeCurrentAbilityScore } from "@/lib/scouting/current-ability-score";
import { scoutPotenzialFuer, type ScoutPotenzial } from "@/lib/scouting/scout-potenzial";
import { scoutWissenSicherheit } from "@/lib/scouting/scout-wissen";
import { getLeagueOf, getLeagueTeamIds } from "@/lib/season/league-split";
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
export type ScoutAchsenWert = { von: number; bis: number; exakt: boolean; mitte: number; text: string };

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
  /** Wissensstufe 0 bis 5 und die Sicherheit des Records in % (0 bis 100). */
  wissensStufe: number;
  wissenProzent: number;
  achsen: Record<"pow" | "spe" | "men" | "soc", ScoutAchsenWert>;
  /** Potenzial als Spanne, so breit wie die Wissensstufe es erlaubt (bis 25 % Wissen etwa 30 Punkte, ab 95 % genau); `null` ohne Potenzialwert im Spielstand. */
  potenzial: ScoutPotenzial | null;
  ziele: ScoutZielZeile[];
  marktwert: number | null;
  gehalt: number | null;
  note: number;
  /** Steht in einem Kader (nicht frei). */
  vergeben: boolean;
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
  /** Erster laufender Auftrag: gratis. */
  gratis: boolean;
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

export type ScoutAuftraegeAnsicht = {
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

/** Kurzer Name der Karte: der Suchbereich (der Spieler nennt Aufträge nicht selbst). */
export function auftragTitel(gameState: GameState, auftrag: Pick<ScoutAuftrag, "bereich" | "staerken">): string {
  return auftrag.bereich.art === "offen" && auftrag.staerken[0] ? staerkeText(gameState, auftrag.staerken[0]) : bereichText(gameState, auftrag.bereich);
}

function geldText(wert: number): string {
  return wert.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function auftragKriterien(gameState: GameState, auftrag: Pick<ScoutAuftrag, "bereich" | "staerken" | "filter">): ScoutKriterium[] {
  const liste: ScoutKriterium[] = [];
  const achse = auftrag.bereich.art === "achse" ? auftrag.bereich.achse : undefined;
  liste.push({ art: "bereich", titel: "Bereich", text: bereichText(gameState, auftrag.bereich), ...(achse ? { achse } : {}) });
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
export function scoutLeitachse(auftrag: Pick<ScoutAuftrag, "bereich" | "staerken">): ScoutAchse | null {
  if (auftrag.bereich.art === "achse") return auftrag.bereich.achse;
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
    aus[achse] = { von: bereich.von, bis: bereich.bis, exakt: bereich.exakt, mitte: (bereich.von + bereich.bis) / 2, text: bereich.exakt ? String(bereich.von) : `${bereich.von}–${bereich.bis}` };
  }
  return aus;
}

/** Stärke heute (CA) als Spanne aus den gezeigten Achsen-Bereichen: Untergrenzen gegen Obergrenzen. */
function heuteSpanne(achsen: ScoutFundZeile["achsen"]): { von: number; bis: number } {
  const ca = (feld: "von" | "bis") => Math.round(computeCurrentAbilityScore({ pow: achsen.pow[feld], spe: achsen.spe[feld], men: achsen.men[feld], soc: achsen.soc[feld] }) ?? 0);
  return { von: ca("von"), bis: ca("bis") };
}

function fundZeile(gameState: GameState, teamId: string, auftrag: ScoutAuftrag, fund: ScoutFund, knapp: boolean, spieler: ReadonlyMap<string, Player>, vergeben: ReadonlySet<string>, wunschliste: ReadonlySet<string>, kader: KaderWerte): ScoutFundZeile | null {
  const player = spieler.get(fund.playerId);
  if (!player) return null;
  const record = gameState.seasonState.scoutIntelByTeamId?.[teamId]?.find((r) => r.playerId === fund.playerId);
  const wissenProzent = Math.max(0, Math.min(100, record ? scoutWissenSicherheit(gameState, record) : 0));
  const wissensStufe = scoutFundWissensStufe(gameState, teamId, player.id);
  const eigen = (gameState.rosters ?? []).some((r) => r.teamId === teamId && r.playerId === player.id);
  const achsen = achsenWerte(gameState, player, wissensStufe, eigen);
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
    wissensStufe,
    wissenProzent,
    achsen,
    potenzial: scoutPotenzialFuer(gameState, teamId, player, wissenProzent, heuteSpanne(achsen)),
    ziele: scoutZielAnzeigen(gameState, teamId, auftrag, player).map((ziel) => zielZeile(gameState, ziel)),
    marktwert: player.marketValue ?? null,
    gehalt: player.salaryDemand ?? null,
    note: fund.note,
    vergeben: vergeben.has(player.id),
    aufWunschliste: wunschliste.has(player.id),
    vergleich: (() => {
      const achse = scoutLeitachse(auftrag);
      return vergleichFuer(kader, achse, achse ? achsen[achse].mitte : 0);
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
  const tempoNeu = scoutTempoNeuFuer(gameState);
  const stufe = scoutAuftragStufe(buero, tempoNeu);
  const stand = scoutAuftragStand(gameState, teamId);
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const spieler = new Map<string, Player>(gameState.players.map((p) => [p.id, p] as const));
  const vergeben = new Set<string>((gameState.rosters ?? []).map((r) => r.playerId));
  const wunschliste = new Set<string>(getScoutingWatchlistForTeam(gameState, teamId).map((e) => e.playerId));
  const plaetze = scoutAuftragPlaetze(gameState, teamId);
  const kader = baueKaderWerte(gameState, teamId, spieler);

  const laufende = stand.auftraege.filter((a) => !a.pausiert).slice(0, plaetze);
  const erster = laufende[0]?.id ?? null;
  const laeuft = new Set(laufende.map((a) => a.id));

  const karten: ScoutAuftragKarte[] = stand.auftraege.map((auftrag) => {
    const funde = auftrag.funde.map((f) => fundZeile(gameState, teamId, auftrag, f, false, spieler, vergeben, wunschliste, kader)).filter((z): z is ScoutFundZeile => z != null);
    const knapp = auftrag.knappDaneben.map((f) => fundZeile(gameState, teamId, auftrag, f, true, spieler, vergeben, wunschliste, kader)).filter((z): z is ScoutFundZeile => z != null);
    return {
      id: auftrag.id,
      titel: auftragTitel(gameState, auftrag),
      quelle: auftrag.quelle,
      pausiert: Boolean(auftrag.pausiert),
      laeuft: laeuft.has(auftrag.id),
      gratis: auftrag.id === erster,
      ruhte: Boolean(auftrag.letzterLauf?.ruhte),
      kriterien: auftragKriterien(gameState, auftrag),
      gesichtet: auftrag.gesichtet.length,
      suchfeld: scoutSuchfeldGroesse(gameState, teamId, auftrag),
      fundeAnzahl: funde.length,
      neueFunde: funde.filter((z) => z.neu).length,
      funde,
      knapp,
    };
  });

  const inListe = new Set(stand.auftraege.flatMap((a) => [...a.funde, ...a.knappDaneben].map((f) => f.playerId)));
  const kurzberichte = (gameState.seasonState.scoutIntelByTeamId?.[teamId] ?? [])
    .filter((r) => r.source === "auftrag" && !inListe.has(r.playerId) && scoutWissenSicherheit(gameState, r) > 0 && spieler.has(r.playerId))
    .sort((a, b) => scoutWissenSicherheit(gameState, b) - scoutWissenSicherheit(gameState, a) || (spieler.get(a.playerId)!.name < spieler.get(b.playerId)!.name ? -1 : 1))
    .flatMap((r) => {
      const auftrag = stand.auftraege.find((a) => a.id === r.auftragId) ?? stand.auftraege[0];
      if (!auftrag) return [];
      const zeile = fundZeile(gameState, teamId, auftrag, { playerId: r.playerId, note: 0, seit: `${gameState.season.id}:md${r.sichtSpieltag ?? ""}` }, true, spieler, vergeben, wunschliste, kader);
      return zeile ? [zeile] : [];
    });

  const bezahlte = Math.max(0, laufende.length - 1);
  const gebuehrenBisher = stand.gebuehren.filter((g) => g.seasonId === gameState.season.id).reduce((summe, g) => summe + g.betrag, 0);
  const naechste = buero < SCOUT_AUFTRAG_STUFEN.length - 1 ? SCOUT_AUFTRAG_STUFEN[buero + 1]! : null;
  return {
    aktiv,
    teamId,
    buero,
    plaetze,
    tempo: stufe.tempo,
    tempoJeStufe: SCOUT_AUFTRAG_STUFEN.map((_, i) => scoutAuftragStufe(i, tempoNeu).tempo),
    gebuehrJeSpieltag: stufe.gebuehrJeSpieltag,
    gebuehrJeSaison: Math.round(stufe.gebuehrJeSpieltag * 20 * 10) / 10,
    gebuehrHeute: Math.round(stufe.gebuehrJeSpieltag * bezahlte * 100) / 100,
    gebuehrenBisher: Math.round(gebuehrenBisher * 10) / 10,
    kasse: team?.cash ?? 0,
    naechsteStufe: naechste ? { stufe: buero + 1, plaetze: naechste.plaetze, tempo: scoutAuftragStufe(buero + 1, tempoNeu).tempo, gebuehrJeSpieltag: naechste.gebuehrJeSpieltag } : null,
    nebelAus: isScoutingNebelAus(gameState),
    kaderSchnitt: { pow: top6Schnitt(kader.nachAchse.pow), spe: top6Schnitt(kader.nachAchse.spe), men: top6Schnitt(kader.nachAchse.men), soc: top6Schnitt(kader.nachAchse.soc) },
    karten,
    neueFundeGesamt: karten.reduce((summe, k) => summe + k.neueFunde, 0),
    kurzberichte,
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Formular: Entwurf <-> Eingabe (rein, damit die Seite nur anzeigt und der Test die Umrechnung prüft)
// ---------------------------------------------------------------------------------------------------------------------------------

export type ScoutEntwurf = {
  bereichArt: ScoutAuftragBereich["art"];
  achse: "pow" | "spe" | "men" | "soc";
  ab: number;
  disziplinId: string;
  stufe: "solide" | "stark" | "spitze";
  className: string;
  race: string;
  staerken: ScoutAuftragStaerke[];
  /** Zahlenfelder als Text („10,5“), leer = kein Filter. */
  marktwertVon: string;
  marktwertBis: string;
  gehaltBis: string;
  auchAndereTeams: boolean;
};

export function leererScoutEntwurf(gameState: GameState): ScoutEntwurf {
  return {
    bereichArt: "achse", achse: "pow", ab: 60,
    disziplinId: gameState.disciplines[0]?.id ?? "", stufe: "stark",
    className: gameState.players[0]?.className ?? "", race: gameState.players[0]?.race ?? "",
    staerken: [], marktwertVon: "", marktwertBis: "", gehaltBis: "", auchAndereTeams: false,
  };
}

/** Zahl aus einem Textfeld: Komma oder Punkt; leer oder unlesbar = `null`. */
export function entwurfZahl(text: string): number | null {
  const roh = text.trim().replace(",", ".");
  if (roh === "") return null;
  const wert = Number(roh);
  return Number.isFinite(wert) && wert >= 0 ? wert : null;
}

export function entwurfZuEingabe(entwurf: ScoutEntwurf): { bereich: ScoutAuftragBereich; staerken: ScoutAuftragStaerke[]; filter: ScoutAuftrag["filter"] } {
  let bereich: ScoutAuftragBereich;
  switch (entwurf.bereichArt) {
    case "achse": bereich = { art: "achse", achse: entwurf.achse, ab: entwurf.ab }; break;
    case "disziplin": bereich = { art: "disziplin", disziplinId: entwurf.disziplinId, stufe: entwurf.stufe }; break;
    case "klasse": bereich = { art: "klasse", className: entwurf.className }; break;
    case "rasse": bereich = { art: "rasse", race: entwurf.race }; break;
    default: bereich = { art: "offen" };
  }
  const filter: ScoutAuftrag["filter"] = {};
  const von = entwurfZahl(entwurf.marktwertVon);
  const bis = entwurfZahl(entwurf.marktwertBis);
  const gehalt = entwurfZahl(entwurf.gehaltBis);
  if (von != null) filter.marktwertVon = von;
  if (bis != null) filter.marktwertBis = bis;
  if (gehalt != null) filter.gehaltBis = gehalt;
  if (entwurf.auchAndereTeams) filter.auchAndereTeams = true;
  return { bereich, staerken: [...entwurf.staerken], filter };
}

export function auftragZuEntwurf(gameState: GameState, auftrag: Pick<ScoutAuftrag, "bereich" | "staerken" | "filter">): ScoutEntwurf {
  const entwurf = leererScoutEntwurf(gameState);
  const { bereich, filter } = auftrag;
  entwurf.bereichArt = bereich.art;
  if (bereich.art === "achse") { entwurf.achse = bereich.achse; entwurf.ab = bereich.ab; }
  if (bereich.art === "disziplin") { entwurf.disziplinId = bereich.disziplinId; entwurf.stufe = bereich.stufe; }
  if (bereich.art === "klasse") entwurf.className = bereich.className;
  if (bereich.art === "rasse") entwurf.race = bereich.race;
  entwurf.staerken = [...auftrag.staerken];
  entwurf.marktwertVon = filter.marktwertVon != null ? String(filter.marktwertVon).replace(".", ",") : "";
  entwurf.marktwertBis = filter.marktwertBis != null ? String(filter.marktwertBis).replace(".", ",") : "";
  entwurf.gehaltBis = filter.gehaltBis != null ? String(filter.gehaltBis).replace(".", ",") : "";
  entwurf.auchAndereTeams = Boolean(filter.auchAndereTeams);
  return entwurf;
}
