/**
 * REITER „AWARDS“ im Spielerprofil (Chris, 22.12., Mockup `public/mockups/profilseiten-22-12/awards.html`): je Award eine Zeile, je Saison
 * eine Spalte, dazu der Zwischenstand der laufenden Saison, die Vitrine und die Rekorde.
 *
 * REINE ANZEIGE, React-frei und ohne Schreiben in den Spielstand. Quellen:
 *  - vergangene Saisons: die archivierten Vergaben (`awardsVergabe`, Raenge ohne Podest aus `awardsVergabe.ranglisten`, je Award die besten 25),
 *    der Saisonrueckblick (`seasonAwards`, nur Sieger) und die Abschlusstabelle. Nichts wird nachtraeglich geschaetzt: was nicht
 *    gespeichert ist, steht als „–“ mit Grund im Hover.
 *  - laufende Saison: `berechneAwards` (dieselbe Rechnung wie die Buchung) und `rueckblickRangfolgen`.
 *
 * SICHTBARKEIT: Awards sind oeffentlich. Die NEUEN Zahlen, die auf verdeckte Werte schliessen lassen (Gehalt, Werbegeld,
 * Staerke-Zuwachs), stehen fuer fremde Spieler nicht da (`VERDECKBAR`); vergebene Podestplaetze bleiben oeffentlich wie bisher.
 *
 * Die „PP-Krone“ des Saisonrueckblicks misst dasselbe wie der MVP und kommt nicht vor.
 */
import { mvsErsatzFuer } from "@/lib/resolve/mvs-ersatz";
import { saisonAttributZuwachs } from "@/lib/season/statistik-nachlass";
import { mitEhemaligen } from "@/lib/alter/ehemalige";
import { RANGLISTE_LAENGE, berechneAwards, saisonNummerVon, type AwardsRangfolge } from "@/lib/awards/awards-vergabe";
import { awardDef } from "@/lib/awards/awards-katalog";
import { archivierteSaisons } from "@/lib/awards/awards-historie";
import { awardsAktiv } from "@/lib/awards/awards-regel";
import type { AwardsFarbe, AwardsVergabe, AwardsZeile } from "@/lib/awards/awards-typen";
import type { GameState, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import type { LeadersModell } from "@/lib/foundation/leaders-modern";
import { buildLeagueRecordBook } from "@/lib/foundation/league-record-book";
import { getSnapshotPlayerPerformances } from "@/lib/foundation/snapshot-player-performance";
import { marketingAktiv } from "@/lib/marketing/marketing-regel";
import { baueSaisonModell } from "@/lib/medaillen/medaillen-modell";
import { getLeagueLevel } from "@/lib/season/league-history";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";
import { rueckblickRangfolgen } from "@/lib/season/season-review-service";
import { resolveSeasonSnapshotTeamRecords } from "@/lib/season/season-snapshot-helpers";

export type AwardArt = "medaille" | "stern" | "krone" | "pokal";
export type AwardGruppe = "liga" | "rueckblick" | "team";

export const GRUPPEN_NAME: Record<AwardGruppe, string> = { liga: "Liga-Awards", rueckblick: "Saisonrückblick", team: "Mit dem Team" };

type ZeilenDef = { id: string; gruppe: AwardGruppe; label: string; misst: string; art: AwardArt; einheit: string; stellen: number };

/** Die Zeilen der Tabelle. Liga-Awards in der Reihenfolge des Katalogs; der Kapitaen wird nicht vergeben und fehlt. */
const ZEILEN: readonly ZeilenDef[] = [
  { id: "mvp", gruppe: "liga", label: "MVP der Saison", misst: "Player Points der Saison", art: "medaille", einheit: " PP", stellen: 1 },
  { id: "allstar", gruppe: "liga", label: "All-Star-Team", misst: "PP in der stärksten Farbe, sechs Plätze je Farbe", art: "stern", einheit: " PP", stellen: 1 },
  { id: "pow", gruppe: "liga", label: "Bester in Power", misst: "Player Points in den Power-Disziplinen", art: "medaille", einheit: " PP", stellen: 1 },
  { id: "spe", gruppe: "liga", label: "Bester in Speed", misst: "Player Points in den Speed-Disziplinen", art: "medaille", einheit: " PP", stellen: 1 },
  { id: "men", gruppe: "liga", label: "Bester in Mental", misst: "Player Points in den Mental-Disziplinen", art: "medaille", einheit: " PP", stellen: 1 },
  { id: "soc", gruppe: "liga", label: "Bester in Social", misst: "Player Points in den Social-Disziplinen", art: "medaille", einheit: " PP", stellen: 1 },
  { id: "spieltag", gruppe: "liga", label: "Spieler des Spieltags", misst: "Spieltage als Tagesbester beider Ligen", art: "medaille", einheit: " Tage", stellen: 0 },
  { id: "mip", gruppe: "liga", label: "Aufsteiger", misst: "größter Zuwachs der Attribute", art: "medaille", einheit: "", stellen: 1 },
  { id: "rookie", gruppe: "liga", label: "Rookie der Saison", misst: "Player Points in der ersten Saison", art: "medaille", einheit: " PP", stellen: 1 },
  { id: "neuzugang", gruppe: "liga", label: "Neuzugang der Saison", misst: "Player Points im ersten Jahr beim neuen Team", art: "medaille", einheit: " PP", stellen: 1 },
  { id: "schnaeppchen", gruppe: "liga", label: "Schnäppchen", misst: "Player Points je C Gehalt", art: "medaille", einheit: " PP je C", stellen: 2 },
  { id: "allrounder", gruppe: "liga", label: "Allrounder", misst: "Player Points in der schwächsten Farbe", art: "medaille", einheit: " PP", stellen: 1 },
  { id: "comeback", gruppe: "liga", label: "Comeback", misst: "Player Points je Einsatz nach einer Verletzung", art: "medaille", einheit: " PP je Einsatz", stellen: 2 },
  { id: "fanliebling", gruppe: "liga", label: "Fan-Liebling", misst: "eingespieltes Werbegeld", art: "medaille", einheit: " C", stellen: 2 },
  { id: "eisern", gruppe: "liga", label: "Eisernes Herz", misst: "Einsätze ohne Ausfall", art: "medaille", einheit: " Einsätze", stellen: 0 },
  { id: "rb-spieler", gruppe: "rueckblick", label: "Spieler der Saison", misst: "Gesamtwertung des Saisonrückblicks", art: "krone", einheit: "", stellen: 1 },
  { id: "rb-mvs", gruppe: "rueckblick", label: "Medaillen-Krone", misst: "meiste Medaillenpunkte der Saison", art: "krone", einheit: " Punkte", stellen: 1 },
  { id: "rb-monster", gruppe: "rueckblick", label: "Disziplin-Monster", misst: "stärkster Auftritt in einer Disziplin", art: "pokal", einheit: "", stellen: 1 },
  { id: "rb-transfer", gruppe: "rueckblick", label: "Bester Transfer", misst: "bester Kauf: Marktwert je C Ablöse", art: "pokal", einheit: "", stellen: 1 },
  { id: "meister", gruppe: "team", label: "Meisterschale", misst: "Platz 1 der 1. Liga", art: "pokal", einheit: "", stellen: 0 },
];

/** Award-ID des Saisonrueckblicks je Zeile. */
const RUECKBLICK_ID: Record<string, "player_of_the_season" | "mvs_king" | "discipline_monster" | "best_transfer"> = {
  "rb-spieler": "player_of_the_season",
  "rb-mvs": "mvs_king",
  "rb-monster": "discipline_monster",
  "rb-transfer": "best_transfer",
};

/** Messgroessen, deren neue Zahlen bei fremden Spielern verdeckt bleiben (Gehalt, Werbegeld, Staerke-Zuwachs). */
const VERDECKBAR: Record<string, string> = {
  mip: "Attribute sind verdeckt.",
  schnaeppchen: "Gehalt ist verdeckt.",
  fanliebling: "Werbegeld ist verdeckt.",
  // Der Rang haengt am Marktwert, und den kennt man bei Fremden nur als Spanne.
  "rb-transfer": "Marktwert nur als Spanne.",
};

const FARBEN: readonly AwardsFarbe[] = ["pow", "spe", "men", "soc"];
const FARB_NAME: Record<AwardsFarbe, string> = { pow: "Power", spe: "Speed", men: "Mental", soc: "Social" };
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Grenze fuer „Im Rennen“: bis zu diesem Rang zaehlt ein Award als in Reichweite. */
export const IN_REICHWEITE_BIS = 12;

export const zahlText = (v: number, stellen: number) => v.toLocaleString("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

function wertText(def: ZeilenDef, wert: number): string {
  if (def.id === "mip") return `+${zahlText(wert, def.stellen)}`;
  if (def.id === "spieltag") return `${zahlText(wert, 0)} ${wert === 1 ? "Tag" : "Tage"}`;
  return `${zahlText(wert, def.stellen)}${def.einheit}`;
}

/* ================================================================================== Ausgabe-Typen */

export type ReiterSaison = {
  seasonId: string;
  nummer: number;
  kurz: string;
  teamId: string | null;
  teamName: string | null;
  teamCode: string | null;
};

export type Vergleich = { rang: 1 | 2; name: string; team: string | null; wert: string | null };

export type Zelle = {
  art: "gewonnen" | "rang" | "leer";
  /** 1 bis 3 nur bei „gewonnen“ (Krone und Pokal: 1). */
  stufe: 0 | 1 | 2 | 3;
  rang: number | null;
  wert: number | null;
  wertText: string | null;
  team: string | null;
  vergleich: Vergleich | null;
  wirkung: { moral: number; werbewert: number } | null;
  begruendung: string | null;
  /** Warum kein Rang dasteht (nur „leer“). */
  grund: string | null;
};

export type JetztStand = {
  art: "rang" | "aus" | "verdeckt";
  rang: number | null;
  /** So viele stehen in diesem Rennen (Spieler, bei der Meisterschale Teams der Liga); unbekannt = `null`. */
  von: number | null;
  wert: number | null;
  wertText: string | null;
  /** So viele Plaetze vergibt der Award. */
  plaetze: number;
  drin: boolean;
  /** Fehlt bis zum letzten Platz, der noch zaehlt. */
  fehlt: number | null;
  /** Die Grenze zu Platz 3 bzw. 6 haengt an fremden, verdeckbaren Zahlen: weder sie noch der Abstand werden gezeigt. */
  grenzeVerdeckt: boolean;
  /** Vorsprung auf den ersten Platz ohne Award (nur wenn drin). */
  vorsprung: number | null;
  /** Wert des letzten Platzes, der zaehlt (Platz 3, All-Star: 6, Krone: 1), und des Ersten. */
  grenze: number | null;
  spitze: number | null;
  /** Schon gebucht: die Stufe aus der Vergabe dieser Saison. */
  gebucht: 0 | 1 | 2 | 3;
  fuehrt: { name: string; team: string | null; wertText: string | null } | null;
  grund: string | null;
};

export type AwardZeile = {
  id: string;
  gruppe: AwardGruppe;
  label: string;
  misst: string;
  art: AwardArt;
  einheit: string;
  stellen: number;
  /** Je vergangener Saison eine Zelle, in der Reihenfolge von `saisons`. */
  zellen: Zelle[];
  jetzt: JetztStand;
  gewonnen: { gold: number; silber: number; bronze: number; gesamt: number };
  best: { text: string; saison: string } | null;
};

export type Rekord = {
  id: string;
  label: string;
  wert: string;
  wann: string;
  stand: string;
  haelt: boolean;
  details: Array<{ name: string; wert: string }>;
};

export type AwardsReiterModell = {
  playerId: string;
  /** Vergangene Saisons, aelteste zuerst, ab der ersten Saison des Spielers. */
  saisons: ReiterSaison[];
  aktuell: ReiterSaison;
  gespielteSpieltage: number;
  spieltageGesamt: number;
  /** Die laufende Saison ist schon gebucht. */
  gebucht: boolean;
  /** Vergibt die laufende Saison ueberhaupt Awards (Regel-Stempel)? */
  vergabeAktiv: boolean;
  /** Spieler mit Player Points in dieser Saison (Vergleichsfeld der Raenge). */
  feld: number;
  zeilen: AwardZeile[];
  spieltag: { laufbahn: number; teambester: number; zuletzt: string | null; jeSaison: Array<{ kurz: string; tage: number }> };
  wirkung: { moral: number; werbewert: number; eintraege: Array<{ kurz: string; moral: number; werbewert: number }> };
  medaillenMitTeam: { gold: number; silber: number; bronze: number };
  rekorde: Rekord[];
};

/* ================================================================================== Laufende Saison (je Spielstand, nicht je Spieler) */

export type AwardsSaisonStand = {
  modell: LeadersModell;
  rang: AwardsRangfolge;
  live: ReturnType<typeof berechneAwards>;
  rueckblick: ReturnType<typeof rueckblickRangfolgen> | null;
};

/** Der teure Teil: eine Rechnung je Spielstand, fuer alle Spieler gleich (die Route merkt sie sich). */
export function berechneAwardsSaisonStand(gameState: GameState, saveId?: string | null): AwardsSaisonStand {
  const modell = baueSaisonModell(gameState, saveId);
  const rang: AwardsRangfolge = {};
  const live = berechneAwards({ gameState, modell }, { rang });
  return { modell, rang, live, rueckblick: modell.gespielteSpieltage.length > 0 ? rueckblickRangfolgen(gameState) : null };
}

/* ================================================================================== Modell je Spieler */

type Kontext = {
  playerId: string;
  nummer: number;
  verdeckt: boolean;
  eigen: (id: string) => boolean;
  name: (id: string) => string;
  teamName: (teamId: string | null | undefined) => string | null;
};

const leereZelle = (grund: string, team: string | null = null): Zelle => ({
  art: "leer", stufe: 0, rang: null, wert: null, wertText: null, team, vergleich: null, wirkung: null, begruendung: null, grund,
});

function staerksteFarbe(punkte: Record<AwardsFarbe, number> | null): AwardsFarbe | null {
  if (!punkte) return null;
  let beste: AwardsFarbe | null = null;
  for (const f of FARBEN) if (punkte[f] > 0 && (beste == null || punkte[f] > punkte[beste])) beste = f;
  return beste;
}

function vergleichAus(k: Kontext, def: ZeilenDef, zeile: AwardsZeile, rang: 1 | 2): Vergleich {
  return {
    rang,
    name: k.name(zeile.playerId),
    team: k.teamName(zeile.teamId),
    wert: VERDECKBAR[def.id] && !k.eigen(zeile.playerId) && def.id !== "mip" ? null : wertText(def, zeile.wert),
  };
}

type SaisonDaten = {
  s: SeasonSnapshotRecord;
  saison: ReiterSaison;
  zeile: ReturnType<typeof getSnapshotPlayerPerformances>[number] | null;
};

function katalogZelle(k: Kontext, def: ZeilenDef, d: SaisonDaten): Zelle {
  const v = d.s.awardsVergabe;
  const team = d.saison.teamName;
  if (!v) return leereZelle("In dieser Saison wurden keine Awards vergeben.", team);
  const katalog = awardDef(def.id);
  const eigene = v.spieler.find((z) => z.awardId === def.id && z.playerId === k.playerId) ?? null;
  const farbe = def.id === "allstar"
    ? eigene?.farbe ?? staerksteFarbe(d.zeile ? { pow: d.zeile.powPoints ?? 0, spe: d.zeile.spePoints ?? 0, men: d.zeile.menPoints ?? 0, soc: d.zeile.socPoints ?? 0 } : null)
    : null;
  const liste = def.id === "allstar" ? null : v.ranglisten?.[def.id] ?? null;
  const idx = liste ? liste.findIndex(([id]) => id === k.playerId) : -1;
  const gleicheGruppe = v.spieler.filter((z) => z.awardId === def.id && (def.id !== "allstar" || z.farbe === farbe));
  const erster = gleicheGruppe.find((z) => z.stufe === 1) ?? null;
  if (eigene) {
    const anderer = eigene.stufe === 1 ? gleicheGruppe.find((z) => z.playerId !== k.playerId && z.stufe <= 2) ?? null : erster;
    const vorsprung = eigene.stufe === 1 && def.id !== "allstar" && anderer ? r2(eigene.wert - anderer.wert) : null;
    return {
      art: "gewonnen",
      stufe: eigene.stufe,
      rang: idx >= 0 ? idx + 1 : def.id === "allstar" ? null : eigene.stufe,
      wert: eigene.wert,
      wertText: wertText(def, eigene.wert),
      team: k.teamName(eigene.teamId) ?? team,
      vergleich: anderer ? vergleichAus(k, def, anderer, eigene.stufe === 1 ? 2 : 1) : null,
      wirkung: katalog ? { moral: katalog.moral?.[eigene.stufe - 1] ?? 0, werbewert: katalog.werbewert?.[eigene.stufe - 1] ?? 0 } : null,
      begruendung: vorsprung != null && vorsprung > 0 ? `${eigene.text}, ${zahlText(vorsprung, def.stellen)} vor dem Zweiten.` : `${eigene.text}.`,
      grund: null,
    };
  }
  if (katalog?.abSaison && d.saison.nummer < katalog.abSaison) return leereZelle(`Erst ab Saison ${katalog.abSaison} vergeben.`, team);
  if (!d.zeile) return leereZelle("In dieser Saison ohne Einsatz in der Liga.", team);
  if (!v.ranglisten) return leereZelle("Ränge ohne Podest sind für diese Saison nicht gespeichert.", team);
  if (def.id === "allstar") return leereZelle("Beim All-Star-Team sind nur die Ausgezeichneten gespeichert.", team);
  if (idx < 0) {
    if (def.id === "rookie") return leereZelle("Nicht in der Wertung: nur in der ersten Saison.", team);
    if (def.id === "neuzugang") return leereZelle("Nicht in der Wertung: nur im ersten Jahr beim Team.", team);
    return leereZelle(`Nicht in der Wertung oder hinter Rang ${RANGLISTE_LAENGE}.`, team);
  }
  if (k.verdeckt && VERDECKBAR[def.id]) return leereZelle(VERDECKBAR[def.id]!, team);
  const tage = def.id === "spieltag" ? v.tage?.[k.playerId]?.tag ?? null : null;
  return {
    art: "rang",
    stufe: 0,
    rang: idx + 1,
    wert: tage,
    wertText: tage != null ? wertText(def, tage) : null,
    team,
    vergleich: erster ? vergleichAus(k, def, erster, 1) : null,
    wirkung: null,
    begruendung: null,
    grund: null,
  };
}

function rueckblickZelle(k: Kontext, def: ZeilenDef, d: SaisonDaten): Zelle {
  const team = d.saison.teamName;
  const awards = d.s.seasonAwards;
  if (!awards) return leereZelle("Kein Saisonrückblick gespeichert.", team);
  const sieger = awards.find((a) => a.winnerType === "player" && a.awardId === RUECKBLICK_ID[def.id]) ?? null;
  if (!sieger) return leereZelle("In dieser Saison nicht vergeben.", team);
  if (sieger.winnerId !== k.playerId) {
    return { ...leereZelle("Für diesen Award ist nur der Sieger gespeichert.", team), vergleich: { rang: 1, name: sieger.winnerName, team: null, wert: null } };
  }
  return { art: "gewonnen", stufe: 1, rang: 1, wert: null, wertText: null, team, vergleich: null, wirkung: null, begruendung: `${sieger.reason}.`, grund: null };
}

function meisterZelle(d: SaisonDaten): Zelle {
  const team = d.saison.teamName;
  if (!d.saison.teamId) return leereZelle("In dieser Saison ohne Team.", team);
  const platz = resolveSeasonSnapshotTeamRecords(d.s).find((t) => t.teamId === d.saison.teamId) ?? null;
  if (!platz || platz.rank == null) return leereZelle("Kein Tabellenplatz gespeichert.", team);
  const liga = getLeagueLevel((platz as { leagueTier?: string | null }).leagueTier) === 2 ? 2 : 1;
  const meister = platz.rank === 1 && liga === 1;
  return {
    art: meister ? "gewonnen" : "rang",
    stufe: meister ? 1 : 0,
    rang: platz.rank,
    wert: null,
    wertText: `${platz.rank}. der ${liga}. Liga`,
    team,
    vergleich: null,
    wirkung: null,
    begruendung: meister ? `Meister mit ${team}.` : null,
    grund: null,
  };
}

/** Warum der Spieler in der laufenden Saison nicht in der Wertung eines Liga-Awards steht. */
function grundJetzt(def: ZeilenDef, gameState: GameState, k: Kontext, stand: AwardsSaisonStand, vorher: SeasonSnapshotRecord[]): string {
  const id = k.playerId;
  const seasonId = gameState.seasonState.seasonId ?? gameState.season.id;
  const buchungen = stand.modell.buchungen.filter((b) => b.playerId === id);
  const achse = new Map(stand.modell.disziplinen.map((d) => [d.id, d.achse] as const));
  const ppJeFarbe = Object.fromEntries(FARBEN.map((f) => [f, buchungen.filter((b) => achse.get(b.disziplinId) === f).reduce((s, b) => s + b.pp, 0)])) as Record<AwardsFarbe, number>;
  const einsaetzeIn = (f: AwardsFarbe) => buchungen.filter((b) => achse.get(b.disziplinId) === f).length;
  const verletzt = (gameState.players.find((p) => p.id === id)?.injuryHistory ?? []).filter((h) => h.seasonId === seasonId);
  const spieltagNr = (matchdayId: string) => (gameState.season.matchdayIds ?? []).indexOf(matchdayId) + 1;
  const letzte = vorher[vorher.length - 1] ?? null;
  switch (def.id) {
    case "pow":
    case "spe":
    case "men":
    case "soc":
      return einsaetzeIn(def.id) === 0 ? `Kein Einsatz in ${FARB_NAME[def.id]}.` : `Noch keine PP in ${FARB_NAME[def.id]}.`;
    case "spieltag":
      return "Noch nie Tagesbester.";
    case "mip": {
      const spieler = gameState.players.find((p) => p.id === id);
      const zuwachs = spieler ? saisonAttributZuwachs(spieler, seasonId) : null;
      if (zuwachs == null) return "Noch kein Training in dieser Saison.";
      const halb = Math.ceil(Math.max(1, stand.modell.gespielteSpieltage.length) / 2);
      const tage = new Set(buchungen.map((b) => b.spieltag)).size;
      if (tage < halb) return `Ab ${halb} Einsätzen, bisher ${tage}.`;
      return `Attribute diese Saison ${zuwachs > 0 ? "+" : zuwachs < 0 ? "−" : "±"}${zahlText(Math.abs(zuwachs), 1)}.`;
    }
    case "rookie":
      return vorher.some((s) => getSnapshotPlayerPerformances(s).some((z) => z.playerId === id)) ? "Nur in der ersten Saison." : "Noch keine Player Points.";
    case "neuzugang": {
      const alt = letzte ? getSnapshotPlayerPerformances(letzte).find((z) => z.playerId === id) : null;
      const neu = gameState.rosters.find((r) => r.playerId === id)?.teamId ?? null;
      return !alt || (alt.teamId ?? null) === neu ? "Nur im ersten Teamjahr." : "Noch keine Player Points.";
    }
    case "schnaeppchen": {
      if (!(gameState.rosters.find((r) => r.playerId === id)?.salary ?? 0)) return "Ohne Vertrag kein Gehalt.";
      const tage = new Set(buchungen.map((b) => b.spieltag)).size;
      const halb = Math.ceil(Math.max(1, stand.modell.gespielteSpieltage.length) / 2);
      return tage < halb ? `Ab ${halb} Einsätzen, bisher ${tage}.` : "Noch keine Player Points.";
    }
    case "allrounder": {
      const leer = FARBEN.filter((f) => !(ppJeFarbe[f] > 0)).map((f) => f.toUpperCase());
      return leer.length ? `Ohne PP in ${leer.join(", ")}.` : "Noch keine Player Points.";
    }
    case "comeback": {
      if (!verletzt.some((v) => v.matchdaysMissed >= 3)) return "Ohne längere Verletzung.";
      return "Unter 5 Einsätze danach.";
    }
    case "fanliebling":
      return marketingAktiv(gameState) ? "Noch kein Werbegeld." : "Ohne Marketing-Regel.";
    case "eisern": {
      const erste = verletzt[0];
      if (!erste) return "Noch kein Einsatz.";
      const nr = spieltagNr(erste.matchdayId);
      return nr > 0 ? `Verletzt an Spieltag ${nr}.` : "War schon verletzt.";
    }
    default:
      return "Noch keine Player Points.";
  }
}

const leererStand = (art: "aus" | "verdeckt", grund: string, plaetze: number): JetztStand => ({
  art, rang: null, von: null, wert: null, wertText: null, plaetze, drin: false, fehlt: null, grenzeVerdeckt: false, vorsprung: null, grenze: null, spitze: null, gebucht: 0, fuehrt: null, grund,
});

export function baueAwardsReiterModell(
  gameState: GameState,
  playerId: string,
  opts: { saveId?: string | null; betrachterTeamId?: string | null; verdeckt?: boolean; saisonStand?: AwardsSaisonStand } = {},
): AwardsReiterModell {
  gameState = mitEhemaligen(gameState);
  const seasonId = gameState.seasonState.seasonId ?? gameState.season.id;
  const nummer = saisonNummerVon(seasonId);
  const stand = opts.saisonStand ?? berechneAwardsSaisonStand(gameState, opts.saveId);
  const teams = new Map(gameState.teams.map((t) => [t.teamId, t] as const));
  const spielerNamen = new Map(gameState.players.map((p) => [p.id, p.name] as const));
  const rosterTeam = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  const archiv = archivierteSaisons(gameState);
  const vorher = archiv.filter((s) => s.seasonId !== seasonId);
  // Namen von Spielern, die es nicht mehr gibt, kommen aus dem Archiv.
  const archivNamen = new Map<string, string>();
  for (const s of vorher) for (const z of getSnapshotPlayerPerformances(s)) if (z.playerName) archivNamen.set(z.playerId, z.playerName);
  const eigenTeam = opts.betrachterTeamId ?? null;
  const k: Kontext = {
    playerId,
    nummer,
    verdeckt: Boolean(opts.verdeckt),
    eigen: (id) => eigenTeam != null && rosterTeam.get(id) === eigenTeam,
    name: (id) => spielerNamen.get(id) ?? archivNamen.get(id) ?? id,
    teamName: (teamId) => (teamId ? teams.get(teamId)?.name ?? null : null),
  };

  const daten: SaisonDaten[] = vorher.map((s) => {
    const zeile = getSnapshotPlayerPerformances(s).find((z) => z.playerId === playerId) ?? null;
    const teamId = zeile?.teamId ?? s.awardsVergabe?.spieler.find((z) => z.playerId === playerId)?.teamId ?? null;
    const team = teamId ? teams.get(teamId) ?? null : null;
    const n = saisonNummerVon(s.seasonId);
    return {
      s,
      zeile,
      saison: { seasonId: s.seasonId, nummer: n, kurz: `S${n}`, teamId, teamName: zeile?.teamName ?? team?.name ?? null, teamCode: zeile?.teamCode ?? team?.shortCode ?? null },
    };
  });
  // Ab der ersten Saison, in der der Spieler vorkommt.
  const start = daten.findIndex((d) => d.zeile != null || (d.s.awardsVergabe?.spieler ?? []).some((z) => z.playerId === playerId) || Boolean(d.s.awardsVergabe?.tage?.[playerId]));
  const laufbahn = start < 0 ? [] : daten.slice(start);

  const teamJetzt = rosterTeam.get(playerId) ?? null;
  const aktuell: ReiterSaison = {
    seasonId,
    nummer,
    kurz: `S${nummer}`,
    teamId: teamJetzt,
    teamName: k.teamName(teamJetzt),
    teamCode: teamJetzt ? teams.get(teamJetzt)?.shortCode ?? null : null,
  };
  const gespielt = stand.modell.gespielteSpieltage.length;
  const gebucht: AwardsVergabe | null = gameState.seasonState.awardsVergabe?.seasonId === seasonId ? gameState.seasonState.awardsVergabe : null;
  const eigenePunkte = staerksteFarbe(
    (() => {
      const achse = new Map(stand.modell.disziplinen.map((d) => [d.id, d.achse] as const));
      const p: Record<AwardsFarbe, number> = { pow: 0, spe: 0, men: 0, soc: 0 };
      for (const b of stand.modell.buchungen) {
        const a = b.playerId === playerId ? achse.get(b.disziplinId) : null;
        if (a) p[a] += b.pp;
      }
      return p;
    })(),
  );

  const jetztKatalog = (def: ZeilenDef): JetztStand => {
    const plaetze = def.id === "allstar" ? 6 : 3;
    const katalog = awardDef(def.id);
    if (katalog?.abSaison && nummer < katalog.abSaison) return leererStand("aus", `Erst ab Saison ${katalog.abSaison} vergeben.`, plaetze);
    if (gespielt === 0) return leererStand("aus", "Noch kein Spieltag gespielt.", plaetze);
    if (k.verdeckt && VERDECKBAR[def.id]) return leererStand("verdeckt", VERDECKBAR[def.id]!, plaetze);
    const key = def.id === "allstar" ? `allstar-${eigenePunkte}` : def.id;
    const liste = stand.rang[key] ?? [];
    const idx = liste.findIndex((x) => x.id === playerId);
    const spitze = liste[0] ?? null;
    const fuehrt = spitze
      ? {
          name: k.name(spitze.id),
          team: k.teamName(rosterTeam.get(spitze.id)),
          wertText: VERDECKBAR[def.id] && !k.eigen(spitze.id) ? null : wertText(def, spitze.wert),
        }
      : null;
    const grenze = liste[plaetze - 1]?.wert ?? null;
    const oeffentlich = (w: number | null) => (VERDECKBAR[def.id] && spitze && !k.eigen(spitze.id) ? null : w);
    const gebuchtStufe = gebucht?.spieler.find((z) => z.awardId === def.id && z.playerId === playerId)?.stufe ?? 0;
    if (idx < 0) return { ...leererStand("aus", grundJetzt(def, gameState, k, stand, vorher), plaetze), fuehrt: def.id === "allstar" && !eigenePunkte ? null : fuehrt, grenze: oeffentlich(grenze), spitze: oeffentlich(spitze?.wert ?? null) };
    const eintrag = liste[idx]!;
    const rang = idx + 1;
    const drin = rang <= plaetze;
    // Bei verdeckbaren Messgroessen verraten weder Grenze, Abstand noch Spitze fremde Zahlen.
    const grenzeVerdeckt = Boolean(VERDECKBAR[def.id]) && !liste.slice(plaetze - 1, plaetze).every((x) => k.eigen(x.id));
    return {
      art: "rang",
      rang,
      von: liste.length,
      wert: eintrag.wert,
      wertText: wertText(def, eintrag.wert),
      plaetze,
      drin,
      fehlt: !drin && grenze != null && !grenzeVerdeckt ? r2(grenze - eintrag.wert) : null,
      grenzeVerdeckt,
      vorsprung: drin && liste[plaetze] ? r2(eintrag.wert - liste[plaetze]!.wert) : null,
      grenze: grenzeVerdeckt ? null : grenze,
      spitze: oeffentlich(spitze?.wert ?? null),
      gebucht: gebuchtStufe,
      fuehrt,
      grund: null,
    };
  };

  const jetztRueckblick = (def: ZeilenDef): JetztStand => {
    if (gespielt === 0 || !stand.rueckblick) return leererStand("aus", "Noch kein Spieltag gespielt.", 1);
    if (k.verdeckt && VERDECKBAR[def.id]) return leererStand("verdeckt", VERDECKBAR[def.id]!, 1);
    const liste = stand.rueckblick[RUECKBLICK_ID[def.id]!];
    const idx = liste.indexOf(playerId);
    if (idx < 0) {
      const grund = def.id === "rb-transfer" ? "Nur im Jahr eines Kaufs." : def.id === "rb-mvs" ? "Noch keine Medaillenpunkte." : "Noch kein Einsatz.";
      return leererStand("aus", grund, 1);
    }
    return { ...leererStand("aus", "", 1), art: "rang", grund: null, rang: idx + 1, von: liste.length, drin: idx === 0 };
  };

  const jetztMeister = (): JetztStand => {
    if (!teamJetzt) return leererStand("aus", "Ohne Team.", 1);
    if (gespielt === 0 || !stand.rueckblick) return leererStand("aus", "Noch kein Spieltag gespielt.", 1);
    const rang = stand.rueckblick.tabelle.get(teamJetzt) ?? null;
    if (rang == null) return leererStand("aus", "Noch kein Tabellenplatz.", 1);
    const ersteLiga = !isLeagueSplitActive(gameState) || getLeagueOf(gameState, teamJetzt) !== "liga2";
    const meineLiga = isLeagueSplitActive(gameState) ? getLeagueOf(gameState, teamJetzt) : null;
    const von = gameState.teams.filter((t) => meineLiga == null || getLeagueOf(gameState, t.teamId) === meineLiga).length;
    return { ...leererStand("aus", "", 1), art: "rang", grund: ersteLiga ? null : "Nur für die 1. Liga.", rang, von, drin: ersteLiga && rang === 1 };
  };

  const zeilen: AwardZeile[] = ZEILEN.filter((def) => def.id !== "rb-mvs" || mvsErsatzFuer(gameState) === "neu").map((def) => {
    const zellen = laufbahn.map((d) => (def.gruppe === "liga" ? katalogZelle(k, def, d) : def.gruppe === "rueckblick" ? rueckblickZelle(k, def, d) : meisterZelle(d)));
    const jetzt = def.gruppe === "liga" ? jetztKatalog(def) : def.gruppe === "rueckblick" ? jetztRueckblick(def) : jetztMeister();
    const gewonnen = { gold: 0, silber: 0, bronze: 0, gesamt: 0 };
    const zaehle = (stufe: number) => {
      if (stufe === 1) gewonnen.gold++;
      else if (stufe === 2) gewonnen.silber++;
      else if (stufe === 3) gewonnen.bronze++;
      else return;
      gewonnen.gesamt++;
    };
    for (const z of zellen) zaehle(z.stufe);
    zaehle(jetzt.gebucht);
    // Bestwert der abgeschlossenen Saisons: der hoechste gespeicherte Wert, sonst der beste Rang.
    let best: AwardZeile["best"] = null;
    let bestWert = -Infinity;
    zellen.forEach((z, i) => {
      if (z.wert != null && z.wert > bestWert) {
        bestWert = z.wert;
        best = { text: z.wertText ?? zahlText(z.wert, def.stellen), saison: laufbahn[i]!.saison.kurz };
      }
    });
    if (!best) {
      let bestRang = Infinity;
      zellen.forEach((z, i) => {
        if (z.rang != null && z.rang < bestRang) {
          bestRang = z.rang;
          best = { text: `${z.rang}.`, saison: laufbahn[i]!.saison.kurz };
        }
      });
    }
    return { id: def.id, gruppe: def.gruppe, label: def.label, misst: def.misst, art: def.art, einheit: def.einheit, stellen: def.stellen, zellen, jetzt, gewonnen, best };
  });

  /* ---------- Spieler des Spieltags und Teambester ---------- */
  const tageJetzt = (gebucht?.tage ?? stand.live.tage)[playerId] ?? { tag: 0, team: 0 };
  const jeSaison = laufbahn.map((d) => ({ kurz: d.saison.kurz, tage: d.s.awardsVergabe?.tage?.[playerId]?.tag ?? 0 }));
  const teambester = laufbahn.reduce((s, d) => s + (d.s.awardsVergabe?.tage?.[playerId]?.team ?? 0), tageJetzt.team);
  if (gespielt > 0) jeSaison.push({ kurz: aktuell.kurz, tage: tageJetzt.tag });
  const spitzeJeTag = new Map<number, { spitze: number; eigen: number }>();
  const summeJeTag = new Map<string, number>();
  for (const b of stand.modell.buchungen) summeJeTag.set(`${b.spieltag}|${b.playerId}`, (summeJeTag.get(`${b.spieltag}|${b.playerId}`) ?? 0) + b.pp);
  for (const [key, pp] of summeJeTag) {
    const [tag, id] = key.split("|") as [string, string];
    const e = spitzeJeTag.get(Number(tag)) ?? { spitze: 0, eigen: 0 };
    e.spitze = Math.max(e.spitze, r2(pp));
    if (id === playerId) e.eigen = r2(pp);
    spitzeJeTag.set(Number(tag), e);
  }
  const letzterTag = [...spitzeJeTag.entries()].filter(([tag, e]) => tag > 0 && e.eigen > 0 && e.eigen === e.spitze).map(([tag]) => tag).sort((a, b) => b - a)[0] ?? null;
  const letzteSaisonMitTag = [...jeSaison].reverse().find((s) => s.tage > 0)?.kurz ?? null;
  const spieltag = {
    laufbahn: jeSaison.reduce((s, x) => s + x.tage, 0),
    teambester,
    zuletzt: letzterTag != null ? `${aktuell.kurz} · Spieltag ${letzterTag}` : letzteSaisonMitTag,
    jeSaison,
  };

  /* ---------- Wirkung und Medaillen mit dem Team ---------- */
  const wirkungen = [
    ...laufbahn.map((d) => ({ kurz: d.saison.kurz, w: d.s.awardsVergabe?.wirkung?.[playerId] ?? null })),
    { kurz: aktuell.kurz, w: gebucht?.wirkung?.[playerId] ?? null },
  ].filter((x) => x.w != null);
  const wirkung = {
    moral: wirkungen.reduce((s, x) => s + x.w!.moral, 0),
    werbewert: wirkungen.reduce((s, x) => s + x.w!.werbewert, 0),
    eintraege: wirkungen.map((x) => ({ kurz: x.kurz, moral: x.w!.moral, werbewert: x.w!.werbewert })),
  };
  const medaillenMitTeam = { gold: 0, silber: 0, bronze: 0 };
  for (const d of laufbahn) {
    for (const m of d.s.medaillenVergabe?.medaillen ?? []) {
      if (!d.saison.teamId || m.teamId !== d.saison.teamId) continue;
      if (m.platz === 1) medaillenMitTeam.gold++;
      else if (m.platz === 2) medaillenMitTeam.silber++;
      else medaillenMitTeam.bronze++;
    }
  }

  /* ---------- Rekordbuch (laufende Saison) und Zaehler ---------- */
  const buch = buildLeagueRecordBook(gameState);
  const vomSpieler = [...buch.spieltagsSuperlative, ...buch.serien].filter((e) => e.playerId);
  const rekorde: Rekord[] = [...vomSpieler.filter((e) => e.playerId === playerId), ...vomSpieler.filter((e) => e.playerId !== playerId)].map((e) => {
    const haelt = e.playerId === playerId;
    return {
      id: e.id,
      label: e.label,
      wert: e.displayValue,
      wann: aktuell.kurz,
      stand: haelt ? (e.laeuftNoch ? "hält ihn, läuft noch" : "hält den Saisonrekord") : `hält ${e.halter}`,
      haelt,
      details: [
        { name: "Halter", wert: e.halter },
        { name: "Wert", wert: e.displayValue },
        ...(e.kontext ? [{ name: "Wo", wert: e.kontext }] : []),
        { name: "Gemessen wird", wert: e.beschreibung },
      ],
    };
  });

  return {
    playerId,
    saisons: laufbahn.map((d) => d.saison),
    aktuell,
    gespielteSpieltage: gespielt,
    spieltageGesamt: gameState.season.matchdayIds?.length ?? 0,
    gebucht: gebucht != null,
    vergabeAktiv: gebucht != null || awardsAktiv(gameState),
    feld: stand.rang.mvp?.length ?? 0,
    zeilen,
    spieltag,
    wirkung,
    medaillenMitTeam,
    rekorde,
  };
}

/* ================================================================================== Ableitungen fuer Kopf, Fusszeile, Tafeln */

export type Plakette = {
  id: string;
  label: string;
  art: AwardArt;
  stufe: 1 | 2 | 3;
  saisons: string[];
  /** Wert der besten gewonnenen Saison (oder das Team), dazu diese Saison. */
  wert: string | null;
  bestSaison: string;
  eintraege: Array<{ kurz: string; team: string | null; wert: string | null; stufe: 1 | 2 | 3 }>;
  misst: string;
  begruendung: string | null;
};

/** Gewonnene Zellen eines Awards mit Saison, die laufende nur, wenn gebucht. */
export function gewonneneZellen(m: AwardsReiterModell, z: AwardZeile) {
  const aus = z.zellen.flatMap((c, i) => (c.stufe ? [{ kurz: m.saisons[i]!.kurz, c }] : []));
  if (z.jetzt.gebucht) {
    aus.push({
      kurz: m.aktuell.kurz,
      c: {
        art: "gewonnen", stufe: z.jetzt.gebucht, rang: z.jetzt.rang, wert: z.jetzt.wert, wertText: z.jetzt.wertText,
        team: m.aktuell.teamName, vergleich: null, wirkung: null, begruendung: null, grund: null,
      },
    });
  }
  return aus;
}

/** Vitrine: alle ersten Plaetze, Kronen und Titel; im All-Star-Team zaehlt jeder Platz. */
export function vitrine(m: AwardsReiterModell): Plakette[] {
  const aus: Plakette[] = [];
  for (const z of m.zeilen) {
    const siege = gewonneneZellen(m, z).filter((x) => z.art === "stern" || x.c.stufe === 1);
    if (siege.length === 0) continue;
    const beste = siege.reduce((b, x) => ((x.c.wert ?? -Infinity) > (b.c.wert ?? -Infinity) ? x : b), siege[0]!);
    aus.push({
      id: z.id,
      label: z.label,
      art: z.art,
      stufe: Math.min(...siege.map((x) => x.c.stufe)) as 1 | 2 | 3,
      saisons: siege.map((x) => x.kurz),
      wert: beste.c.wert != null ? beste.c.wertText : beste.c.team,
      bestSaison: beste.kurz,
      eintraege: siege.map((x) => ({ kurz: x.kurz, team: x.c.team, wert: x.c.wert != null ? x.c.wertText : null, stufe: x.c.stufe as 1 | 2 | 3 })),
      misst: z.misst,
      begruendung: beste.c.begruendung,
    });
  }
  return aus.sort((a, b) => Number(a.art === "stern") - Number(b.art === "stern"));
}

export type AwardsZusammenfassung = {
  liga: { gold: number; silber: number; bronze: number; gesamt: number; erste: Array<{ label: string; kurz: string }> };
  allStar: { n: number; eintraege: Array<{ kurz: string; team: string | null; stufe: 1 | 2 | 3 }> };
  titel: Array<{ label: string; kurz: string }>;
  besteSaison: { kurz: string; team: string | null; n: number; eintraege: Array<{ label: string; stufe: 1 | 2 | 3; art: AwardArt }> } | null;
  jeSaison: Array<{ kurz: string; eintraege: Array<{ label: string; stufe: 1 | 2 | 3; art: AwardArt }> }>;
  drin: AwardZeile[];
  inReichweite: AwardZeile[];
  nichtImRennen: AwardZeile[];
  rekordeGehalten: Rekord[];
};

export function fasseAwardsZusammen(m: AwardsReiterModell): AwardsZusammenfassung {
  const liga = { gold: 0, silber: 0, bronze: 0, gesamt: 0, erste: [] as Array<{ label: string; kurz: string }> };
  const titel: Array<{ label: string; kurz: string }> = [];
  let allStar: AwardsZusammenfassung["allStar"] = { n: 0, eintraege: [] };
  for (const z of m.zeilen) {
    const siege = gewonneneZellen(m, z);
    if (z.art === "medaille") {
      liga.gold += z.gewonnen.gold;
      liga.silber += z.gewonnen.silber;
      liga.bronze += z.gewonnen.bronze;
      liga.gesamt += z.gewonnen.gesamt;
      for (const x of siege) if (x.c.stufe === 1) liga.erste.push({ label: z.label, kurz: x.kurz });
    } else if (z.art === "stern") {
      allStar = { n: siege.length, eintraege: siege.map((x) => ({ kurz: x.kurz, team: x.c.team, stufe: x.c.stufe as 1 | 2 | 3 })) };
    } else {
      for (const x of siege) titel.push({ label: z.label, kurz: x.kurz });
    }
  }
  const spalten = [...m.saisons.map((s) => s), ...(m.gebucht ? [m.aktuell] : [])];
  const jeSaison = spalten.map((s) => ({
    kurz: s.kurz,
    eintraege: m.zeilen.flatMap((z) => gewonneneZellen(m, z).filter((x) => x.kurz === s.kurz).map((x) => ({ label: z.label, stufe: x.c.stufe as 1 | 2 | 3, art: z.art }))),
  }));
  const beste = jeSaison.reduce<AwardsZusammenfassung["jeSaison"][number] | null>((b, s) => (s.eintraege.length > (b?.eintraege.length ?? 0) ? s : b), null);
  const liste = m.zeilen.filter((z) => z.gruppe === "liga");
  const imRennen = liste.filter((z) => z.jetzt.art === "rang");
  return {
    liga,
    allStar,
    titel,
    besteSaison: beste ? { kurz: beste.kurz, team: spalten.find((s) => s.kurz === beste.kurz)?.teamName ?? null, n: beste.eintraege.length, eintraege: beste.eintraege } : null,
    jeSaison,
    drin: imRennen.filter((z) => z.jetzt.drin).sort((a, b) => a.jetzt.rang! - b.jetzt.rang!),
    inReichweite: imRennen.filter((z) => !z.jetzt.drin && z.jetzt.rang! <= IN_REICHWEITE_BIS).sort((a, b) => a.jetzt.rang! - b.jetzt.rang!),
    nichtImRennen: liste.filter((z) => z.jetzt.art !== "rang"),
    rekordeGehalten: m.rekorde.filter((r) => r.haelt),
  };
}

/* ================================================================================== Sortieren */

export type AwardsSortSchluessel = "gewonnen" | "best" | "rang" | "wert" | "fehlt" | "fuehrt";

/** `null` = Reihenfolge der Gruppen. Fehlende Werte stehen immer unten, auch umgekehrt. */
export function sortiereAwardZeilen(zeilen: readonly AwardZeile[], k: AwardsSortSchluessel, umgekehrt: boolean): AwardZeile[] {
  const wert = (z: AwardZeile): number | string | null => {
    switch (k) {
      case "gewonnen":
        return z.gewonnen.gesamt ? z.gewonnen.gold * 10000 + z.gewonnen.silber * 100 + z.gewonnen.bronze : null;
      case "best": {
        const rang = Math.min(...z.zellen.map((c) => c.rang ?? Infinity));
        return Number.isFinite(rang) ? -rang : null;
      }
      case "rang":
        return z.jetzt.rang != null ? -z.jetzt.rang : null;
      case "wert":
        return z.jetzt.wert;
      case "fehlt":
        return z.jetzt.art === "rang" && z.jetzt.wert != null ? (z.jetzt.drin ? 0 : z.jetzt.fehlt != null ? -z.jetzt.fehlt : null) : null;
      case "fuehrt":
        return z.jetzt.fuehrt?.name ?? null;
    }
  };
  return [...zeilen].sort((a, b) => {
    const x = wert(a);
    const y = wert(b);
    if (x == null || y == null) return x == null && y == null ? 0 : x == null ? 1 : -1;
    const d = typeof x === "string" ? x.localeCompare(y as string, "de") : (y as number) - x;
    return umgekehrt ? -d : d;
  });
}
