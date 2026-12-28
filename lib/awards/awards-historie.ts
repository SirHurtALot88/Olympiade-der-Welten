/**
 * AWARDS UND HISTORIE: DIE ANSICHTS-MODELLE (29.11., docs/design/awards-historie-24-11.md Abschnitte 4 bis 6 und 12; Bau:
 * docs/design/awards-historie-bau-29-11.md).
 *
 * REIN und ohne React. Alles liest die EINE Quelle der Historie: `leseSaisonSchnappschuesse` (voll auf dem Server, aus der Kurzfassung im
 * Browser) und `buildAllTimeTableModel` fuer die Team-Zeilen (Rang, Liga, Punkte, Marktwert, Kasse je Saison) — keine zweite Zaehlung.
 * Awards und Medaillen kommen aus den archivierten Vergaben (`SeasonSnapshotRecord.awardsVergabe` / `medaillenVergabe`); Saisons ohne
 * Vergabe tragen sie nicht, und das heisst „nicht vergeben“, nicht „null“.
 *
 * Alles hier ist oeffentlich (Punkte, PP, Awards, Medaillen): kein Scouting-Nebel (Chris 24.11., Entscheidung 8).
 */
import { mitEhemaligen } from "@/lib/alter/ehemalige";
import type { GameState, SeasonSnapshotRecord } from "@/lib/data/olyDataTypes";
import { awardDef } from "@/lib/awards/awards-katalog";
import type { AwardsStufe, AwardsZeile } from "@/lib/awards/awards-typen";
import type { AllTimeSeasonPoint, AllTimeTableRow } from "@/lib/foundation/all-time-table";
import { getSnapshotPlayerPerformances } from "@/lib/foundation/snapshot-player-performance";
import { leseSaisonSchnappschuesse } from "@/lib/persistence/foundation-season-history-projection";
import { getLeagueLevel } from "@/lib/season/league-history";
import { resolveSeasonSnapshotTeamRecords } from "@/lib/season/season-snapshot-helpers";
import type { MedaillenZeile } from "@/lib/medaillen/medaillen-typen";

export type LigaNr = 1 | 2;
export const MEDAILLEN_GEWICHT: Record<LigaNr, readonly [number, number, number]> = { 1: [10, 6, 2], 2: [5, 3, 1] };
const FARBE_VON_KATEGORIE: Record<string, "pow" | "spe" | "men" | "soc"> = { power: "pow", speed: "spe", mental: "men", social: "soc" };

const nachSaison = (a: { seasonId: string }, b: { seasonId: string }) => a.seasonId.localeCompare(b.seasonId, "de", { numeric: true });
const nummerVon = (seasonId: string) => {
  const m = /(\d+)\s*$/.exec(seasonId);
  return m ? Number(m[1]) : 0;
};
export const saisonKurz = (seasonId: string) => `S${nummerVon(seasonId) || seasonId}`;

function ligaVon(tier: string | null | undefined): LigaNr {
  return getLeagueLevel(tier) === 2 ? 2 : 1;
}

export function archivierteSaisons(gameState: GameState): SeasonSnapshotRecord[] {
  return leseSaisonSchnappschuesse(gameState)
    .filter((s) => resolveSeasonSnapshotTeamRecords(s).length > 0)
    .sort(nachSaison);
}

/* ================================================================================== Spieler: Achievements */

export type AchievementGruppe = {
  awardId: string;
  label: string;
  emblem: string;
  gold: number;
  silber: number;
  bronze: number;
  /** Beste Stufe, fuer das grosse Emblem. */
  besteStufe: AwardsStufe;
  eintraege: Array<{ seasonId: string; saison: string; stufe: AwardsStufe; text: string }>;
};

export type AchievementsModell = {
  playerId: string;
  gruppen: AchievementGruppe[];
  gesamt: { gold: number; silber: number; bronze: number };
  /** Spieltage als Tagesbester / als Bester seines Teams, ueber alle archivierten Saisons. */
  tagesbester: number;
  teambester: number;
  /** Eine Zeile je Saison der Laufbahn: Team, PP, Einsaetze, Awards der Saison. */
  laufbahn: Array<{
    seasonId: string;
    saison: string;
    teamName: string | null;
    pp: number | null;
    einsaetze: number | null;
    awards: number;
    tag: number;
    team: number;
    /** Liga-relatives OVR des Schnappschusses und Aenderung zur Vorsaison. */
    ovr: number | null;
    ovrAenderung: number | null;
    /** PP nach Farbe der Disziplinen (Archiv: `powPoints` ... `socPoints`), `null` ohne Daten. */
    farben: { pow: number; spe: number; men: number; soc: number } | null;
    icons: Array<{ emblem: string; stufe: AwardsStufe; label: string }>;
  }>;
  /** Eine Karte je Award und Stufe mit Zaehler (x N), Gold zuerst. */
  karten: Array<{ awardId: string; label: string; emblem: string; stufe: AwardsStufe; n: number; saisons: string[]; text: string }>;
  /** Meisterschalen und Disziplin-Medaillen seiner Teams in den Saisons, in denen er dort gespielt hat. */
  mitDemTeam: { meister: number; gold: number; silber: number; bronze: number };
  /** Gibt es ueberhaupt schon eine archivierte Vergabe? false = Altstand oder erste Saison (nicht „nichts gewonnen“). */
  hatVergabe: boolean;
};

export function baueAchievements(gameState: GameState, playerId: string): AchievementsModell {
  const saisons = archivierteSaisons(gameState);
  const gruppen = new Map<string, AchievementGruppe>();
  const gesamt = { gold: 0, silber: 0, bronze: 0 };
  let tagesbester = 0;
  let teambester = 0;
  let hatVergabe = false;
  const laufbahn: AchievementsModell["laufbahn"] = [];
  const kartenMap = new Map<string, AchievementsModell["karten"][number]>();
  let ovrVorher: number | null = null;
  const mitDemTeam = { meister: 0, gold: 0, silber: 0, bronze: 0 };

  for (const s of saisons) {
    const v = s.awardsVergabe;
    if (v) hatVergabe = true;
    const eigene = (v?.spieler ?? []).filter((z) => z.playerId === playerId);
    const tage = v?.tage?.[playerId] ?? { tag: 0, team: 0 };
    tagesbester += tage.tag;
    teambester += tage.team;
    for (const z of eigene) {
      const def = awardDef(z.awardId);
      if (!def) continue;
      const g = gruppen.get(z.awardId) ?? { awardId: z.awardId, label: def.label, emblem: def.emblem, gold: 0, silber: 0, bronze: 0, besteStufe: 3 as AwardsStufe, eintraege: [] };
      if (z.stufe === 1) {
        g.gold += 1;
        gesamt.gold += 1;
      } else if (z.stufe === 2) {
        g.silber += 1;
        gesamt.silber += 1;
      } else {
        g.bronze += 1;
        gesamt.bronze += 1;
      }
      g.besteStufe = Math.min(g.besteStufe, z.stufe) as AwardsStufe;
      g.eintraege.push({ seasonId: s.seasonId, saison: saisonKurz(s.seasonId), stufe: z.stufe, text: z.text });
      gruppen.set(z.awardId, g);
      const kk = `${z.awardId}|${z.stufe}`;
      const k = kartenMap.get(kk) ?? { awardId: z.awardId, label: def.label, emblem: def.emblem, stufe: z.stufe, n: 0, saisons: [], text: z.text };
      k.n += 1;
      k.saisons.push(saisonKurz(s.seasonId));
      k.text = z.text;
      kartenMap.set(kk, k);
    }
    const zeile = getSnapshotPlayerPerformances(s).find((p) => p.playerId === playerId);
    if (zeile) {
      const f = { pow: zeile.powPoints ?? 0, spe: zeile.spePoints ?? 0, men: zeile.menPoints ?? 0, soc: zeile.socPoints ?? 0 };
      const ovr = zeile.ovr ?? null;
      laufbahn.push({
        seasonId: s.seasonId,
        saison: saisonKurz(s.seasonId),
        teamName: zeile.teamName ?? null,
        pp: zeile.totalPoints ?? zeile.pps ?? null,
        einsaetze: zeile.appearances ?? null,
        awards: eigene.length,
        tag: tage.tag,
        team: tage.team,
        ovr,
        ovrAenderung: ovr != null && ovrVorher != null ? Math.round((ovr - ovrVorher) * 10) / 10 : null,
        farben: f.pow + f.spe + f.men + f.soc > 0 ? f : null,
        icons: eigene.flatMap((z) => {
          const d = awardDef(z.awardId);
          return d ? [{ emblem: d.emblem, stufe: z.stufe, label: d.label }] : [];
        }),
      });
      if (ovr != null) ovrVorher = ovr;
      const teamId = zeile.teamId;
      if (teamId) {
        const platz = resolveSeasonSnapshotTeamRecords(s).find((t) => t.teamId === teamId);
        if (platz?.rank === 1) mitDemTeam.meister += 1;
        for (const m of s.medaillenVergabe?.medaillen ?? []) {
          if (m.teamId !== teamId) continue;
          if (m.platz === 1) mitDemTeam.gold++;
          else if (m.platz === 2) mitDemTeam.silber++;
          else mitDemTeam.bronze++;
        }
      }
    }
  }
  const reihe = [...gruppen.values()].sort((a, b) => a.besteStufe - b.besteStufe || b.gold + b.silber + b.bronze - (a.gold + a.silber + a.bronze) || a.label.localeCompare(b.label, "de"));
  return { playerId, gruppen: reihe, karten: [...kartenMap.values()].sort((x, y) => x.stufe - y.stufe || y.n - x.n || x.label.localeCompare(y.label, "de")), gesamt, tagesbester, teambester, laufbahn: laufbahn.reverse(), mitDemTeam, hatVergabe };
}

/* ================================================================================== Team: Medaillen */

export type MedaillenSumme = { gold: number; silber: number; bronze: number };
const leer = (): MedaillenSumme => ({ gold: 0, silber: 0, bronze: 0 });
const addiere = (s: MedaillenSumme, platz: 1 | 2 | 3) => {
  if (platz === 1) s.gold += 1;
  else if (platz === 2) s.silber += 1;
  else s.bronze += 1;
};
const gesamtSumme = (s: MedaillenSumme) => s.gold + s.silber + s.bronze;
export function gewichtetePunkte(l1: MedaillenSumme, l2: MedaillenSumme): number {
  const [g1, s1, b1] = MEDAILLEN_GEWICHT[1];
  const [g2, s2, b2] = MEDAILLEN_GEWICHT[2];
  return l1.gold * g1 + l1.silber * s1 + l1.bronze * b1 + l2.gold * g2 + l2.silber * s2 + l2.bronze * b2;
}

/** Liga je Team und Saison nach dem Archiv (Liga der gespielten Saison). */
function ligaJeTeamUndSaison(s: SeasonSnapshotRecord): Map<string, LigaNr> {
  return new Map(resolveSeasonSnapshotTeamRecords(s).map((t) => [t.teamId, ligaVon((t as { leagueTier?: string | null }).leagueTier)] as const));
}

export type MedaillenSpiegelZeile = {
  teamId: string;
  teamName: string;
  teamCode: string;
  summe: MedaillenSumme;
  meisterschalen: number;
  spielerAwards: number;
  saisons: number;
};

/**
 * Medaillenspiegel einer Liga (Konzept 4): in den Spiegel der Liga zaehlen nur Medaillen aus Saisons, die das Team in DIESER Liga gespielt hat.
 * Geteilte Medaillen zaehlen fuer beide voll. Meisterschalen stehen in eigener Spalte; Spieler-Awards: Awards, die Spieler dieses Teams gewonnen
 * haben (Team bei der Vergabe).
 */
export function baueMedaillenSpiegel(gameState: GameState, liga: LigaNr): MedaillenSpiegelZeile[] {
  const jeTeam = new Map<string, MedaillenSpiegelZeile>();
  const zeile = (teamId: string, name: string, code: string) =>
    jeTeam.get(teamId) ?? (jeTeam.set(teamId, { teamId, teamName: name, teamCode: code, summe: leer(), meisterschalen: 0, spielerAwards: 0, saisons: 0 }), jeTeam.get(teamId)!);
  for (const s of archivierteSaisons(gameState)) {
    const ligen = ligaJeTeamUndSaison(s);
    for (const t of resolveSeasonSnapshotTeamRecords(s)) {
      if (ligen.get(t.teamId) !== liga) continue;
      const z = zeile(t.teamId, t.teamName ?? t.teamId, t.teamCode ?? t.teamId);
      z.saisons += 1;
      if (t.rank === 1 && liga === 1) z.meisterschalen += 1;
    }
    for (const m of s.medaillenVergabe?.medaillen ?? []) {
      if (m.liga !== liga || ligen.get(m.teamId) !== liga) continue;
      const t = resolveSeasonSnapshotTeamRecords(s).find((x) => x.teamId === m.teamId);
      if (!t) continue;
      addiere(zeile(m.teamId, t.teamName ?? m.teamId, t.teamCode ?? m.teamId).summe, m.platz);
    }
    for (const a of s.awardsVergabe?.spieler ?? []) {
      if (!a.teamId || ligen.get(a.teamId) !== liga) continue;
      const t = resolveSeasonSnapshotTeamRecords(s).find((x) => x.teamId === a.teamId);
      if (t) zeile(a.teamId, t.teamName ?? a.teamId, t.teamCode ?? a.teamId).spielerAwards += 1;
    }
  }
  return [...jeTeam.values()].sort(
    (a, b) => b.summe.gold - a.summe.gold || b.summe.silber - a.summe.silber || b.summe.bronze - a.summe.bronze || b.meisterschalen - a.meisterschalen || a.teamName.localeCompare(b.teamName, "de"),
  );
}

export type DisziplinInfo = { id: string; name: string; farbe: "pow" | "spe" | "men" | "soc" };

export function disziplinListe(gameState: GameState): DisziplinInfo[] {
  const ordnung = ["pow", "spe", "men", "soc"] as const;
  return gameState.disciplines
    .map((d, i) => ({ id: d.id, name: d.name, farbe: FARBE_VON_KATEGORIE[d.category] ?? "soc", i: d.displayOrder ?? i }))
    .sort((a, b) => ordnung.indexOf(a.farbe) - ordnung.indexOf(b.farbe) || a.i - b.i)
    .map(({ id, name, farbe }) => ({ id, name, farbe }));
}

export type DisziplinTeamZeile = {
  teamId: string;
  teamName: string;
  l1: MedaillenSumme;
  l2: MedaillenSumme;
  punkte: number;
  saisonsL1: number;
  saisonsL2: number;
  /** Letzte Medaille: Saison und Liga. */
  letzte: { saison: string; liga: LigaNr; platz: 1 | 2 | 3 } | null;
  /** Je Saison (alle archivierten): Liga und Platz, oder `null` ohne Medaille. */
  verlauf: Array<{ seasonId: string; saison: string; liga: LigaNr | null; platz: 1 | 2 | 3 | null }>;
  /** Laengste Gold-Serie innerhalb einer Liga (Chris 24.11.: nur in derselben Liga). */
  serie: number;
};

export type DisziplinSpiegel = {
  disziplin: DisziplinInfo;
  zeilen: DisziplinTeamZeile[];
  rekord: { gold1: DisziplinTeamZeile | null; gold2: DisziplinTeamZeile | null; serie: DisziplinTeamZeile | null; punkte: DisziplinTeamZeile | null };
  /** Sieger je Saison (Gold, Silber, Bronze beider Ligen). */
  siegerliste: Array<{ seasonId: string; saison: string; medaillen: Array<{ liga: LigaNr; platz: 1 | 2 | 3; teamId: string; teamName: string }> }>;
  saisonZahl: number;
};

export function baueDisziplinSpiegel(gameState: GameState, disziplinId: string): DisziplinSpiegel | null {
  const info = disziplinListe(gameState).find((d) => d.id === disziplinId);
  if (!info) return null;
  const saisons = archivierteSaisons(gameState);
  const zeilen = new Map<string, DisziplinTeamZeile>();
  const namen = new Map<string, string>();
  const siegerliste: DisziplinSpiegel["siegerliste"] = [];
  const letzteGoldLiga = new Map<string, LigaNr | null>();
  const lauf = new Map<string, number>();
  saisons.forEach((s) => {
    const ligen = ligaJeTeamUndSaison(s);
    for (const t of resolveSeasonSnapshotTeamRecords(s)) namen.set(t.teamId, t.teamName ?? t.teamId);
    const medaillen = (s.medaillenVergabe?.medaillen ?? []).filter((m: MedaillenZeile) => m.disziplinId === disziplinId);
    siegerliste.push({ seasonId: s.seasonId, saison: saisonKurz(s.seasonId), medaillen: medaillen.map((m) => ({ liga: m.liga, platz: m.platz, teamId: m.teamId, teamName: namen.get(m.teamId) ?? m.teamId })) });
    const goldDieseSaison = new Map(medaillen.filter((m) => m.platz === 1).map((m) => [m.teamId, m.liga] as const));
    for (const [teamId, vorher] of letzteGoldLiga) {
      if (goldDieseSaison.get(teamId) !== vorher) lauf.set(teamId, 0);
    }
    for (const [teamId] of namen) {
      const z =
        zeilen.get(teamId) ??
        (zeilen.set(teamId, { teamId, teamName: namen.get(teamId) ?? teamId, l1: leer(), l2: leer(), punkte: 0, saisonsL1: 0, saisonsL2: 0, letzte: null, verlauf: [], serie: 0 }), zeilen.get(teamId)!);
      const liga = ligen.get(teamId);
      if (liga === 1) z.saisonsL1 += 1;
      else if (liga === 2) z.saisonsL2 += 1;
      const m = medaillen.find((x) => x.teamId === teamId) ?? null;
      z.verlauf.push({ seasonId: s.seasonId, saison: saisonKurz(s.seasonId), liga: liga ?? null, platz: m?.platz ?? null });
      if (m) {
        addiere(m.liga === 1 ? z.l1 : z.l2, m.platz);
        z.letzte = { saison: saisonKurz(s.seasonId), liga: m.liga, platz: m.platz };
      }
      if (m?.platz === 1) {
        const bisher = letzteGoldLiga.get(teamId);
        lauf.set(teamId, bisher === m.liga ? (lauf.get(teamId) ?? 0) + 1 : 1);
        letzteGoldLiga.set(teamId, m.liga);
        z.serie = Math.max(z.serie, lauf.get(teamId) ?? 0);
      } else {
        lauf.set(teamId, 0);
        letzteGoldLiga.set(teamId, null);
      }
    }
  });
  const alle = [...zeilen.values()].filter((z) => gesamtSumme(z.l1) + gesamtSumme(z.l2) > 0);
  for (const z of alle) z.punkte = gewichtetePunkte(z.l1, z.l2);
  alle.sort(
    (a, b) =>
      b.l1.gold - a.l1.gold || b.l1.silber - a.l1.silber || b.l1.bronze - a.l1.bronze || b.l2.gold - a.l2.gold || b.l2.silber - a.l2.silber || b.l2.bronze - a.l2.bronze || a.teamName.localeCompare(b.teamName, "de"),
  );
  const bester = (f: (z: DisziplinTeamZeile) => number) => {
    const v = [...alle].sort((a, b) => f(b) - f(a))[0];
    return v && f(v) > 0 ? v : null;
  };
  return {
    disziplin: info,
    zeilen: alle,
    rekord: { gold1: bester((z) => z.l1.gold), gold2: bester((z) => z.l2.gold), serie: bester((z) => z.serie), punkte: bester((z) => z.punkte) },
    siegerliste,
    saisonZahl: saisons.length,
  };
}

export type TeamDisziplinZeile = {
  disziplin: DisziplinInfo;
  l1: MedaillenSumme;
  l2: MedaillenSumme;
  gesamt: number;
  /** Je archivierter Saison: Platz und Liga oder `null` (ein Feld je Saison, egal wie viele Saisons es gibt). */
  streifen: Array<{ seasonId: string; saison: string; platz: 1 | 2 | 3 | null; liga: LigaNr | null }>;
};

export type TeamMedaillenModell = {
  teamId: string;
  zeilen: TeamDisziplinZeile[];
  summe: { l1: MedaillenSumme; l2: MedaillenSumme };
  meisterschalen: { l1: number; l2: number };
  /** Awards, die Spieler dieses Teams gewonnen haben (Team bei der Vergabe), nach Stufe. */
  spielerAwards: MedaillenSumme;
  saisons: number;
};

/** Medaillen EINES Teams ueber alle archivierten Saisons: 20 feste Zeilen (egal wie viele Saisons), Zaehlstreifen, Meisterschalen, Spieler-Awards. */
export function baueTeamMedaillen(gameState: GameState, teamId: string): TeamMedaillenModell {
  const saisons = archivierteSaisons(gameState);
  const disz = disziplinListe(gameState);
  const zeilen: TeamDisziplinZeile[] = disz.map((d) => ({ disziplin: d, l1: leer(), l2: leer(), gesamt: 0, streifen: [] }));
  const summe = { l1: leer(), l2: leer() };
  const meister = { l1: 0, l2: 0 };
  const awards = leer();
  for (const s of saisons) {
    const rec = resolveSeasonSnapshotTeamRecords(s).find((t) => t.teamId === teamId);
    const liga = rec ? ligaVon((rec as { leagueTier?: string | null }).leagueTier) : null;
    if (rec?.rank === 1) meister[liga === 2 ? "l2" : "l1"] += 1;
    const meine = (s.medaillenVergabe?.medaillen ?? []).filter((m) => m.teamId === teamId);
    for (const z of zeilen) {
      const m = meine.find((x) => x.disziplinId === z.disziplin.id) ?? null;
      z.streifen.push({ seasonId: s.seasonId, saison: saisonKurz(s.seasonId), platz: m?.platz ?? null, liga: m ? m.liga : liga });
      if (m) {
        addiere(m.liga === 1 ? z.l1 : z.l2, m.platz);
        addiere(m.liga === 1 ? summe.l1 : summe.l2, m.platz);
        z.gesamt += 1;
      }
    }
    for (const a of s.awardsVergabe?.spieler ?? []) if (a.teamId === teamId) addiere(awards, a.stufe);
  }
  return { teamId, zeilen, summe, meisterschalen: meister, spielerAwards: awards, saisons: saisons.length };
}

/** Eine Zeile je Disziplin fuer die Uebersicht: Rekordhalter beider Ligen und Gold der letzten Saison. */
export function baueDisziplinUebersicht(gameState: GameState) {
  return disziplinListe(gameState).map((d) => {
    const sp = baueDisziplinSpiegel(gameState, d.id);
    const letzte = sp?.siegerliste[sp.siegerliste.length - 1] ?? null;
    return { disziplin: d, rekord: sp?.rekord ?? null, letzteGold: letzte?.medaillen.filter((m) => m.platz === 1) ?? [], letzteSaison: letzte?.saison ?? null };
  });
}

/* ================================================================================== Teams: Historie je Liga */

export type FarbPunkte = { pow: number; spe: number; men: number; soc: number };
export type TeamHistorieSaison = { seasonId: string; saison: string; rang: number | null; punkte: number | null; marktwert: number | null; kasse: number | null; liga: LigaNr; farben: FarbPunkte | null };

/** Punkte nach Power, Speed, Mental, Social je Team und Saison aus dem Archiv (`disciplinePointsByArea`); Schluessel `seasonId|teamId`. */
export function baueFarbPunkte(gameState: GameState): Map<string, FarbPunkte> {
  const aus = new Map<string, FarbPunkte>();
  for (const s of archivierteSaisons(gameState)) {
    for (const t of resolveSeasonSnapshotTeamRecords(s)) {
      const a = (t as { disciplinePointsByArea?: { pow?: number | null; spe?: number | null; men?: number | null; soc?: number | null } }).disciplinePointsByArea;
      if (!a) continue;
      const f = { pow: a.pow ?? 0, spe: a.spe ?? 0, men: a.men ?? 0, soc: a.soc ?? 0 };
      if (f.pow + f.spe + f.men + f.soc > 0) aus.set(`${s.seasonId}|${t.teamId}`, f);
    }
  }
  return aus;
}

export type TeamHistorieZeile = {
  teamId: string;
  teamName: string;
  teamCode: string;
  liga: LigaNr;
  /** Saisons in dieser Liga, aufsteigend. */
  saisons: TeamHistorieSaison[];
  /** Saisons, die das Team in der anderen Liga gespielt hat (gestrichelt in der Zeile). */
  andereLiga: string[];
  platz1: number;
  platz2: number;
  platz3: number;
  top5: number;
  top10: number;
  punkteGesamt: number;
  /** Punkte je abgeschlossener Saison in dieser Liga. */
  schnitt: number | null;
  marktwert: number | null;
  marktwertAenderung: number | null;
  kasse: number | null;
  /** Kasse + Kaderwert. Gebaeude stehen nicht im Archiv (siehe Bau-Doku). */
  vermoegen: number | null;
  vermoegenVerlauf: Array<{ saison: string; wert: number | null }>;
  laeuft: boolean;
};

/**
 * Team-Historie einer Liga (Konzept 5): zaehlt nur, was ein Team IN DIESER LIGA gespielt hat. Ein Auf- und Absteiger steht in beiden
 * Tabellen. Standard-Sortierung: Punkte je Saison, absteigend. Quelle: die Zeilen des Ewige-Tabelle-Modells (Rang, Punkte, Marktwert,
 * Kasse je Saison), nicht neu gezaehlt.
 */
export function baueTeamHistorieJeLiga(rows: readonly AllTimeTableRow[], liga: LigaNr, farben?: ReadonlyMap<string, FarbPunkte>): TeamHistorieZeile[] {
  const aus: TeamHistorieZeile[] = [];
  for (const row of rows) {
    const eigene = row.seasons.filter((s: AllTimeSeasonPoint) => ligaVon(s.leagueTier) === liga);
    if (eigene.length === 0) continue;
    const andere = row.seasons.filter((s) => ligaVon(s.leagueTier) !== liga).map((s) => saisonKurz(s.seasonId));
    const raenge = eigene.map((s) => s.rank).filter((r): r is number => r != null);
    const punkte = eigene.reduce((sum, s) => sum + (s.points ?? 0), 0);
    const letzte = row.seasons[row.seasons.length - 1];
    const mw0 = row.seasons.find((s) => s.marketValue != null)?.marketValue ?? null;
    const mw = row.mwNow;
    const kasse = row.cashNow;
    aus.push({
      teamId: row.teamId,
      teamName: row.teamName,
      teamCode: row.teamCode,
      liga,
      saisons: eigene.map((s) => ({ seasonId: s.seasonId, saison: saisonKurz(s.seasonId), rang: s.rank, punkte: s.points, marktwert: s.marketValue, kasse: s.cash, liga, farben: farben?.get(`${s.seasonId}|${row.teamId}`) ?? null })),
      andereLiga: andere,
      platz1: raenge.filter((r) => r === 1).length,
      platz2: raenge.filter((r) => r === 2).length,
      platz3: raenge.filter((r) => r === 3).length,
      top5: raenge.filter((r) => r <= 5).length,
      top10: raenge.filter((r) => r <= 10).length,
      punkteGesamt: Math.round(punkte * 10) / 10,
      schnitt: eigene.length > 0 ? Math.round((punkte / eigene.length) * 10) / 10 : null,
      marktwert: mw,
      marktwertAenderung: mw != null && mw0 != null ? Math.round((mw - mw0) * 10) / 10 : null,
      kasse,
      vermoegen: mw != null && kasse != null ? Math.round((mw + kasse) * 10) / 10 : null,
      vermoegenVerlauf: row.seasons.map((s) => ({ saison: saisonKurz(s.seasonId), wert: s.marketValue != null && s.cash != null ? Math.round((s.marketValue + s.cash) * 10) / 10 : null })),
      laeuft: letzte != null && ligaVon(letzte.leagueTier) === liga,
    });
  }
  return aus.sort((a, b) => (b.schnitt ?? -Infinity) - (a.schnitt ?? -Infinity) || a.teamName.localeCompare(b.teamName, "de"));
}

/* ================================================================================== Spieler: Historie */

export type SpielerHistorieZeile = {
  playerId: string;
  name: string;
  teamId: string | null;
  teamName: string | null;
  saisons: Array<{ seasonId: string; saison: string; pp: number | null; einsaetze: number | null }>;
  ppGesamt: number;
  /** PP je abgeschlossener Saison (Standard-Sortierung). */
  schnitt: number | null;
  einsaetze: number;
  ppJeEinsatz: number | null;
  tagesbester: number;
  teambester: number;
  awards: MedaillenSumme;
  ovr: number | null;
  ovrAenderung: number | null;
  marktwert: number | null;
};

/** Spieler-Historie ohne Liga-Trennung (Konzept 6): alle Spieler mit Eintrag in einer archivierten Saison, ueber alle Saisons. */
export function baueSpielerHistorie(gameState: GameState): SpielerHistorieZeile[] {
  gameState = mitEhemaligen(gameState);
  const jeSpieler = new Map<string, SpielerHistorieZeile>();
  const ovrErste = new Map<string, number>();
  for (const s of archivierteSaisons(gameState)) {
    const tage = s.awardsVergabe?.tage ?? {};
    for (const p of getSnapshotPlayerPerformances(s)) {
      const z =
        jeSpieler.get(p.playerId) ??
        (jeSpieler.set(p.playerId, { playerId: p.playerId, name: p.playerName, teamId: null, teamName: null, saisons: [], ppGesamt: 0, schnitt: null, einsaetze: 0, ppJeEinsatz: null, tagesbester: 0, teambester: 0, awards: leer(), ovr: null, ovrAenderung: null, marktwert: null }), jeSpieler.get(p.playerId)!);
      const pp = p.totalPoints ?? p.pps ?? null;
      z.saisons.push({ seasonId: s.seasonId, saison: saisonKurz(s.seasonId), pp, einsaetze: p.appearances ?? null });
      z.ppGesamt += pp ?? 0;
      z.einsaetze += p.appearances ?? 0;
      z.teamId = p.teamId ?? z.teamId;
      z.teamName = p.teamName ?? z.teamName;
      z.tagesbester += tage[p.playerId]?.tag ?? 0;
      z.teambester += tage[p.playerId]?.team ?? 0;
      if (p.ovr != null) {
        if (!ovrErste.has(p.playerId)) ovrErste.set(p.playerId, p.ovr);
        z.ovr = p.ovr;
      }
      z.marktwert = p.marketValue ?? z.marktwert;
    }
    for (const a of s.awardsVergabe?.spieler ?? []) {
      const z = jeSpieler.get(a.playerId);
      if (z) addiere(z.awards, a.stufe);
    }
  }
  // Heutiger Stand: Team und OVR aus dem Spielstand, wo der Spieler noch Vertrag hat.
  const teamHeute = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  const teams = new Map(gameState.teams.map((t) => [t.teamId, t.name] as const));
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  for (const z of jeSpieler.values()) {
    const th = teamHeute.get(z.playerId);
    if (th) {
      z.teamId = th;
      z.teamName = teams.get(th) ?? z.teamName;
    }
    const p = spieler.get(z.playerId);
    if (p && th) {
      z.marktwert = p.displayMarketValue ?? p.marketValue ?? z.marktwert;
    }
    const o0 = ovrErste.get(z.playerId);
    z.ovrAenderung = z.ovr != null && o0 != null ? Math.round((z.ovr - o0) * 10) / 10 : null;
    z.ppGesamt = Math.round(z.ppGesamt * 10) / 10;
    z.schnitt = z.saisons.length > 0 ? Math.round((z.ppGesamt / z.saisons.length) * 10) / 10 : null;
    z.ppJeEinsatz = z.einsaetze > 0 ? Math.round((z.ppGesamt / z.einsaetze) * 100) / 100 : null;
  }
  return [...jeSpieler.values()].sort((a, b) => (b.schnitt ?? -Infinity) - (a.schnitt ?? -Infinity) || a.name.localeCompare(b.name, "de"));
}

export type { AwardsZeile };
