/**
 * SPIELERPROFIL, REITER „LEISTUNG“ (diese Saison, Einsatz für Einsatz; 22.12.): die reine Datenseite der sechs Blöcke aus
 * `public/mockups/profilseiten-22-12/leistung.html` samt den Listen für die Hover. Doku `docs/design/profilseiten-22-12.md`.
 *
 * Nur Anzeige, React-frei: alles wird aus gebuchten Zeilen gelesen (Punkte-Ledger, Disziplin-Ergebnisse, Einsatzzeilen,
 * Aufstellungen, Form-Verlauf, Karten). Was es nicht gibt, ist `null` (Anzeige „–“), nichts wird nachträglich geschätzt.
 * Die einzige Schätzung sind die Erwartungen OFFENER Spieltage (`erwartetQuelle`), die es noch nicht gebucht geben kann.
 *
 * NEBEL (fremde Spieler, `nebel = true`): Eignung nur als grobe Spanne; keine erwarteten PP, keine Abweichung, keine Zerlegung,
 * keine Form, kein Anteil am Team-Wert, keine Vorhersage offener Einsätze (verrät die Eignungs-Reihenfolge) und damit keine
 * Hochrechnung. Fremde Aufstellungen offener Spieltage werden nie gezeigt. PP, Plätze, Medaillen und Ergebnisse sind öffentlich.
 */
import type { GameState, PlayerDisciplinePerformanceRecord } from "@/lib/data/olyDataTypes";
import { erwartungImSpieltag, tagesPpQuantile } from "@/lib/foundation/battle-arena/arena-hud-erlebnis";
import { buildSeasonPointsLedger, type SeasonPlayerPointLedgerEntry } from "@/lib/foundation/season-points-ledger";
import { medailleFuerPlatz } from "@/lib/foundation/spielerprofil-leistung-modell";
import { grobBereich, spieltagNummer, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import { entpackeFormVerlauf } from "@/lib/morale/form-moral-modifikator";
import { leseEinsatzWertTeile, type EinsatzZerlegung } from "@/lib/resolve/einsatz-wert-teile";
import { getLeagueOf, isLeagueSplitActive } from "@/lib/season/league-split";
import { buildSeasonDisciplinePlayerCountMap, getSeasonDisciplineSchedule } from "@/lib/season/season-discipline-schedule";
import { nebelStufeFuer } from "@/lib/training/trainings-vorlieben-sicht";

/** Ab so vielen Einsätzen zählt ein Spieler im Rang nach Ø PP je Einsatz. */
export const SCHNITT_RANG_AB_EINSAETZEN = 5;

export type SaisonLeistungVerletzung = {
  seasonId: string;
  matchdayId: string;
  matchdaysMissed: number;
  ausfallSpanne?: { min: number; max: number };
  diagnose?: string | null;
  schwere?: string | null;
  disziplinId?: string | null;
  verursacherName?: string | null;
};

export type SaisonLeistungEingabe = {
  gameState: GameState;
  playerId: string;
  /** Aktives Team des Betrachters (`activeManagerTeamId`), `null` ohne. Nie fest annehmen (Mehrspieler). */
  betrachterTeamId: string | null;
  /** `hatNebel(data)` des Profils. */
  nebel: boolean;
  /** `nebelBreite(data)`: Breite der groben Eignungs-Spanne. */
  nebelBreite?: 0 | 5 | 10;
  achseVon: (disziplinId: string) => AchseId;
  /** `data.injuryHistoryRows` des Profils. */
  verletzungen?: ReadonlyArray<SaisonLeistungVerletzung> | null;
};

export type BilanzArt = "3P" | "2P" | "U" | "N";
export type MedaillenArt = "gold" | "silber" | "bronze";

export type EinsatzVerweis = { spieltag: number; disziplinId: string; pp: number };
export type RangListenZeile = { platz: number; playerId: string; name: string; pp: number; ich: boolean };

export type SaisonZeileTeam = {
  teamId: string;
  /** S / U / N; `null`, wenn die Zeile nicht als Duell gewertet wurde. */
  ergebnis: "S" | "U" | "N" | null;
  bilanz: BilanzArt | null;
  punkte: number | null;
  /** Gegner (bei Vierergruppen und Liga-Rennen mehrere). */
  gegner: Array<{ teamId: string; name: string; teamWert: number | null }>;
  teamWert: number | null;
  /** Anteil des Spielers am Wettkampfwert seines Teams in Prozent; `null` unter Nebel. */
  anteilProzent: number | null;
};

export type SaisonZeileArt = "gespielt" | "verletzt" | "gesperrt" | "nicht_aufgestellt" | "ohne_verein" | "heute" | "kommt";

export type SaisonZeile = {
  /** Eindeutig für die Liste. */
  schluessel: string;
  spieltag: number;
  matchdayId: string;
  art: SaisonZeileArt;
  /** Disziplinen des Spieltags laut Spielplan. */
  disziplinen: string[];
  /** Gespielte bzw. (offen) vorgesehene Disziplin. */
  disziplinId: string | null;
  /** Nur offene Spieltage (ohne Nebel): sein Platz im Kader nach Eignung je Disziplin des Spieltags („Nr. 2 im Kader“). */
  kaderRaenge: Array<{ disziplinId: string; rang: number; plaetze: number | null }> | null;
  /** Nur offene Spieltage: steht er schon in der Aufstellung? `null` = Vorhersage aus dem Stammplatz. */
  aufgestellt: boolean | null;
  /** Plätze je Team in der Disziplin. */
  plaetze: number | null;
  gegner: Array<{ teamId: string; name: string }>;
  team: SaisonZeileTeam | null;
  eignung: number | null;
  /** Grobe Spanne unter Nebel, sonst `null`. */
  eignungSpanne: string | null;
  erwartet: number | null;
  /** Nur offene Spieltage: woraus die Erwartung geschätzt ist. */
  erwartetQuelle: "disziplin" | "saison" | null;
  pp: number | null;
  delta: number | null;
  /** Platz im Starterfeld, wie gebucht (`rankInDiscipline`, Grundlage auch der Medaillen). */
  platz: number | null;
  /** Platz im Starterfeld nach den gebuchten PP (kann bei Arena-Disziplinen von `platz` abweichen). */
  platzNachPp: number | null;
  feld: number | null;
  medaille: MedaillenArt | null;
  platzImTeam: number | null;
  /** Hover „Platz“: die ersten drei des Starterfelds und er selbst. */
  starter: RangListenZeile[];
  /** Hover „im Team“: alle Einsätze seines Teams in der Disziplin. */
  teamListe: RangListenZeile[];
  /** „So kamen die PP zustande“; `null` bei älteren Einsätzen und unter Nebel. */
  zerlegung: EinsatzZerlegung | null;
  form: { vorher: number; nachher: number; delta: number; bremse: { art: "erschoepfung" | "verletzung"; punkte: number } | null } | null;
  karte: { wert: number; farbe: string | null; farbbonus: boolean | null } | null;
  /** Einsatz-PP (lib/resolve/einsatz-pp.ts), Teil von `pp`; fehlt ohne Zuschlag. */
  einsatzPp?: number;
  kapitaen: boolean;
  spielerDesSpieltags: boolean;
  /** An diesem Spieltag ausgelöste Sperre (einzelne gelbe Karten sind je Spieltag nicht gespeichert). */
  sperreAusgeloest: "rot" | "gelb5" | "bestechung" | null;
  support: NonNullable<PlayerDisciplinePerformanceRecord["support"]> | null;
  /** Verletzung, die an diesem Spieltag eingetreten ist. */
  verletzung: { diagnose: string | null; schwere: string | null; spieltage: number; spanne?: { min: number; max: number } } | null;
  /** Größte Abweichung nach oben in dieser Saison. */
  groessteUeberraschung: boolean;
  /** Stand nach diesem Spieltag (nur gebuchte Spieltage). */
  ppGesamt: number | null;
  ppRang: number | null;
  ppRangVon: number | null;
  ppRangVorher: number | null;
  platzImKader: number | null;
};

export type SaisonBilanzZeile = { disziplinen: number; dreiP: number; zweiP: number; u: number; n: number; punkte: number; schnitt: number | null };

export type SaisonKaderZeile = {
  playerId: string;
  name: string;
  klasse: string | null;
  ich: boolean;
  einsaetze: number;
  pp: number;
  schnitt: number | null;
  /** Gegen die Erwartung; `null` ohne Daten oder wenn der Betrachter ihn nicht durchschaut. */
  delta: number | null;
  gold: number;
  silber: number;
  bronze: number;
  ppRang: number;
};

export type SaisonBereich = {
  achse: AchseId;
  pp: number;
  einsaetze: number;
  schnitt: number | null;
  rang: number | null;
  rangVon: number;
  liste: EinsatzVerweis[];
};

export type SaisonLeistung = {
  saisonId: string;
  teamId: string | null;
  nebel: boolean;
  /** Spieltage der Saison laut Spielplan und wie viele davon vollständig gebucht sind. */
  spieltageGesamt: number;
  spieltageGebucht: number;
  kopf: {
    einsaetze: { gespielt: number; vonSpieltagen: number; verletztGefehlt: number[]; gesperrt: number[]; nichtAufgestellt: number[]; offen: number };
    pp: { summe: number; rang: number | null; rangVon: number; jeDisziplin: Array<{ disziplinId: string; pp: number }> };
    schnitt: {
      eigener: number | null;
      kader: number | null;
      liga: number | null;
      ligaStufe: string | null;
      rang: number | null;
      rangVon: number;
      rangAbEinsaetzen: number;
    };
    /** `null` unter Nebel oder ohne Einsatz mit gespeicherter Erwartung. */
    erwartung: {
      erwartet: number;
      gebucht: number;
      delta: number;
      darueber: number;
      von: number;
      /** Einsätze ohne gespeicherte Erwartung (zählen oben nicht mit). */
      ohneErwartung: number;
      groesstesPlus: (EinsatzVerweis & { delta: number }) | null;
      groesstesMinus: (EinsatzVerweis & { delta: number }) | null;
    } | null;
    medaillen: { gold: number; silber: number; bronze: number; liste: Array<EinsatzVerweis & { art: MedaillenArt }> };
    unterDenBesten: { top10: number; top25: number; top50: number; liste: Array<EinsatzVerweis & { platz: number; feld: number }> };
    spielerDesSpieltags: { anzahl: number; liste: Array<{ spieltag: number; pp: number; zweiter: { playerId: string; name: string; pp: number } | null }> };
    besterImTeam: { anzahl: number; von: number; liste: EinsatzVerweis[] };
    hochrechnung: {
      pp: number;
      einsaetze: number;
      gebucht: number;
      offen: Array<{ spieltag: number; disziplinId: string; erwartet: number }>;
    } | null;
  };
  zeilen: SaisonZeile[];
  summe: { einsaetze: number; spieltage: number; teamPunkte: number; bilanz: SaisonBilanzZeile; erwartet: number | null; pp: number; delta: number | null; karten: number; supportGegeben: number; supportBekommen: number; ppRang: number | null };
  schnitt: { teamPunkte: number | null; eignung: number | null; erwartet: number | null; pp: number | null; delta: number | null; platz: number | null; platzImTeam: number | null; form: number | null };
  verlauf: {
    besterTag: EinsatzVerweis | null;
    besteTage: EinsatzVerweis[];
    ueberErwartung: { anzahl: number; von: number; liste: Array<EinsatzVerweis & { delta: number }> } | null;
    /** Einsätze in Folge über der Erwartung, bis zum letzten Einsatz. */
    serie: { laenge: number; liste: Array<EinsatzVerweis & { delta: number }> } | null;
    punkte: Array<{ spieltag: number; art: SaisonZeileArt; disziplinId: string | null; pp: number | null; erwartet: number | null; platz: number | null; feld: number | null; form: number | null }>;
  };
  kader: { schnittPpJeEinsatz: number | null; spieler: SaisonKaderZeile[] };
  bereiche: SaisonBereich[];
  mitOhne: { mit: SaisonBilanzZeile; ohne: SaisonBilanzZeile };
};

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const summeVon = (werte: ReadonlyArray<number>) => werte.reduce((a, b) => a + b, 0);
const mittel = (werte: ReadonlyArray<number | null>, rund: (n: number) => number = r2): number | null => {
  const da = werte.filter((w): w is number => w != null && Number.isFinite(w));
  return da.length > 0 ? rund(summeVon(da) / da.length) : null;
};
const ACHSEN_REIHE: readonly AchseId[] = ["pow", "spe", "men", "soc"];

const leereBilanz = (): SaisonBilanzZeile => ({ disziplinen: 0, dreiP: 0, zweiP: 0, u: 0, n: 0, punkte: 0, schnitt: null });
function zaehleBilanz(ziel: SaisonBilanzZeile, team: Pick<SaisonZeileTeam, "bilanz" | "punkte"> | null) {
  if (!team?.bilanz) return;
  ziel.disziplinen += 1;
  if (team.bilanz === "3P") ziel.dreiP += 1;
  else if (team.bilanz === "2P") ziel.zweiP += 1;
  else if (team.bilanz === "U") ziel.u += 1;
  else ziel.n += 1;
  ziel.punkte = r1(ziel.punkte + (team.punkte ?? 0));
  ziel.schnitt = r2(ziel.punkte / ziel.disziplinen);
}

export function baueSaisonLeistung(eingabe: SaisonLeistungEingabe): SaisonLeistung {
  const { gameState, playerId, betrachterTeamId, nebel, achseVon } = eingabe;
  const saisonId = gameState.season.id;
  const stand = gameState.seasonState;

  /* ---------------------------------------------------------------- Grundlagen */
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const name = (id: string) => spielerVon.get(id)?.name ?? id;
  const teamName = new Map(gameState.teams.map((t) => [t.teamId, t.name] as const));
  const eignungVon = (id: string, disziplinId: string): number | null => {
    const wert = spielerVon.get(id)?.disciplineRatings?.[disziplinId as never] as number | undefined;
    return typeof wert === "number" && Number.isFinite(wert) ? wert : null;
  };
  const teamHeute = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  const teamId = teamHeute.get(playerId) ?? null;
  const eigenerKader = teamId != null && teamId === betrachterTeamId;

  const eintraege = buildSeasonPointsLedger(gameState).pointEntries.filter((e) => Number.isFinite(e.points) && e.matchdayId);
  const zeileVon = new Map((stand.playerDisciplinePerformances ?? []).map((z) => [z.id, z] as const));
  const nummer = (matchdayId: string | null | undefined) => spieltagNummer(matchdayId) ?? 0;

  // Gebuchte Spieltage und ihre Disziplin-Ergebnisse.
  const ergebnisse = (stand.matchdayResults ?? []).filter((r) => r.seasonId === saisonId && r.status === "preview_applied");
  const matchdayVonErgebnis = new Map(ergebnisse.map((r) => [r.id, r.matchdayId] as const));
  const teamZeile = new Map<string, NonNullable<typeof stand.disciplineResults>[number]>();
  const gebuchteDisziplinen = new Map<string, Set<string>>();
  for (const zeile of stand.disciplineResults ?? []) {
    const matchdayId = matchdayVonErgebnis.get(zeile.matchdayResultId);
    if (!matchdayId) continue;
    teamZeile.set(`${matchdayId}|${zeile.disciplineId}|${zeile.teamId}`, zeile);
    gebuchteDisziplinen.set(matchdayId, (gebuchteDisziplinen.get(matchdayId) ?? new Set()).add(zeile.disciplineId));
  }
  for (const e of eintraege) gebuchteDisziplinen.set(e.matchdayId!, (gebuchteDisziplinen.get(e.matchdayId!) ?? new Set()).add(e.disciplineId));

  // Spielplan: alle Spieltage der Saison; fehlt er, die gebuchten.
  const plan = getSeasonDisciplineSchedule(gameState).map((s) => ({
    matchdayId: s.matchdayId,
    spieltag: s.matchdayIndex,
    disziplinen: [s.discipline1?.disciplineId, s.discipline2?.disciplineId].filter((d): d is string => Boolean(d)),
  }));
  for (const [matchdayId, disziplinen] of gebuchteDisziplinen) {
    if (!plan.some((p) => p.matchdayId === matchdayId)) plan.push({ matchdayId, spieltag: nummer(matchdayId), disziplinen: [...disziplinen] });
  }
  plan.sort((a, b) => a.spieltag - b.spieltag);
  const vollGebucht = new Set(
    plan.filter((p) => {
      const da = gebuchteDisziplinen.get(p.matchdayId);
      return Boolean(da) && p.disziplinen.every((d) => da!.has(d));
    }).map((p) => p.matchdayId),
  );
  const gebuchtTage = plan.filter((p) => gebuchteDisziplinen.has(p.matchdayId));

  const plaetzeVon = buildSeasonDisciplinePlayerCountMap(gameState);

  // Gruppen je Spieltag und Disziplin (Starterfeld).
  const felder = new Map<string, SeasonPlayerPointLedgerEntry[]>();
  for (const e of eintraege) {
    const schluessel = `${e.matchdayId}|${e.disciplineId}`;
    felder.set(schluessel, [...(felder.get(schluessel) ?? []), e]);
  }

  // Summen je Spieler.
  const alleIds = new Set<string>([...teamHeute.keys(), ...eintraege.map((e) => e.playerId), playerId]);
  const summe = new Map<string, { pp: number; einsaetze: number; delta: number; mitErwartung: number; gold: number; silber: number; bronze: number }>();
  const summeVonSpieler = (id: string) => {
    const da = summe.get(id) ?? { pp: 0, einsaetze: 0, delta: 0, mitErwartung: 0, gold: 0, silber: 0, bronze: 0 };
    summe.set(id, da);
    return da;
  };
  for (const e of eintraege) {
    const s = summeVonSpieler(e.playerId);
    s.pp += e.points;
    s.einsaetze += 1;
    const erwartet = zeileVon.get(e.performanceId)?.erwartetePp;
    if (erwartet != null) {
      s.delta += e.points - erwartet;
      s.mitErwartung += 1;
    }
    const art = medailleFuerPlatz(e.rankInDiscipline);
    if (art) s[art] += 1;
  }
  const rangIn = (wert: number, werte: ReadonlyArray<number>) => 1 + werte.filter((w) => r2(w) > r2(wert)).length;
  const alleSummen = [...alleIds].map((id) => summe.get(id)?.pp ?? 0);
  const ppRangVon = (id: string) => rangIn(summe.get(id)?.pp ?? 0, alleSummen);

  // Spieler des Spieltags und Stand nach jedem Spieltag.
  const kaderIds = teamId ? gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId) : [];
  const sds = new Map<string, { pp: number; zweiter: { playerId: string; name: string; pp: number } | null }>();
  const standNach = new Map<string, { ppGesamt: number; ppRang: number; kader: number | null }>();
  const laufend = new Map<string, number>([...alleIds].map((id) => [id, 0] as const));
  for (const tag of gebuchtTage) {
    const tagesSumme = new Map<string, number>();
    for (const e of eintraege) {
      if (e.matchdayId !== tag.matchdayId) continue;
      tagesSumme.set(e.playerId, (tagesSumme.get(e.playerId) ?? 0) + e.points);
      laufend.set(e.playerId, (laufend.get(e.playerId) ?? 0) + e.points);
    }
    const eigene = tagesSumme.get(playerId);
    const bester = Math.max(0, ...[...tagesSumme.values()].map(r2));
    if (vollGebucht.has(tag.matchdayId) && eigene != null && bester > 0 && r2(eigene) >= bester) {
      const zweiter = [...tagesSumme.entries()].filter(([id]) => id !== playerId).sort((a, b) => b[1] - a[1])[0];
      sds.set(tag.matchdayId, { pp: r2(eigene), zweiter: zweiter ? { playerId: zweiter[0], name: name(zweiter[0]), pp: r2(zweiter[1]) } : null });
    }
    const meine = laufend.get(playerId) ?? 0;
    standNach.set(tag.matchdayId, {
      ppGesamt: r2(meine),
      ppRang: rangIn(meine, [...laufend.values()]),
      kader: kaderIds.length ? rangIn(meine, kaderIds.map((id) => laufend.get(id) ?? 0)) : null,
    });
  }

  /* ---------------------------------------------------------------- Quellen je Spieltag */
  const formVerlauf = new Map(
    entpackeFormVerlauf((gameState.playerFormState ?? []).find((z) => z.playerId === playerId))
      .filter((f) => f.seasonId === saisonId)
      .map((f) => [f.matchdayId, f] as const),
  );
  const verletzungen = (eingabe.verletzungen ?? []).filter((v) => v.seasonId === saisonId);
  const fehltVerletzt = (spieltag: number) => verletzungen.some((v) => spieltag > nummer(v.matchdayId) && spieltag <= nummer(v.matchdayId) + (v.ausfallSpanne?.max ?? v.matchdaysMissed));
  const sperren = (stand.kartenKonto?.sperren ?? []).filter((s) => s.spielerId === playerId);
  const wechsel = (gameState.transferHistory ?? [])
    .filter((t) => t.playerId === playerId && t.seasonId === saisonId && t.matchdayId)
    .sort((a, b) => nummer(a.matchdayId) - nummer(b.matchdayId));
  /** Verein an einem Spieltag ohne Einsatz: vor einem späteren Wechsel der abgebende Verein, sonst der heutige. */
  const vereinAm = (spieltag: number): string | null => {
    const spaeter = wechsel.find((t) => nummer(t.matchdayId) > spieltag);
    return spaeter ? spaeter.fromTeamId : teamId;
  };
  const aufstellung = (matchdayId: string, team: string | null) =>
    team ? (stand.lineupDrafts ?? []).find((d) => d.seasonId === saisonId && d.matchdayId === matchdayId && d.teamId === team) ?? null : null;
  const kartenNachId = new Map((stand.formCards ?? []).map((k) => [k.id, k] as const));
  const gegnerAusPlan = (matchdayId: string, team: string | null) =>
    (stand.schedule ?? [])
      .filter((f) => f.matchdayId === matchdayId && team && (f.homeTeamId === team || f.awayTeamId === team))
      .map((f) => (f.homeTeamId === team ? f.awayTeamId : f.homeTeamId))
      .map((id) => ({ teamId: id, name: teamName.get(id) ?? id }));

  const teamErgebnis = (matchdayId: string, disziplinId: string, team: string, meinAnteil: number | null): SaisonZeileTeam | null => {
    const z = teamZeile.get(`${matchdayId}|${disziplinId}|${team}`);
    if (!z) return null;
    const gewertet = (z.resolutionSource === "arena" || z.resolutionSource === "pps_duell" || z.resolutionSource === "mini_dm_pod") && typeof z.teamPoints === "number";
    // Dieselbe Einordnung wie die Bilanzspalte der Tabellen (`standings-bilanz.ts`).
    const viertel = z.resolutionSource === "mini_dm_pod" ? z.miniDmPod?.bilanz : undefined;
    const bilanz: BilanzArt | null = !gewertet ? null : viertel ?? (z.teamPoints! >= 3 ? "3P" : z.teamPoints! >= 2 ? "2P" : z.teamPoints! >= 1 ? "U" : "N");
    const gegnerIds = z.miniDmPod ? z.miniDmPod.teamIds.filter((id) => id !== team) : z.opponentTeamId ? [z.opponentTeamId] : [];
    return {
      teamId: team,
      bilanz,
      ergebnis: bilanz == null ? null : bilanz === "U" ? "U" : bilanz === "N" ? "N" : "S",
      punkte: z.teamPoints ?? null,
      gegner: gegnerIds.map((id) => ({ teamId: id, name: teamName.get(id) ?? id, teamWert: teamZeile.get(`${matchdayId}|${disziplinId}|${id}`)?.totalScore ?? null })),
      teamWert: z.totalScore ?? null,
      anteilProzent: meinAnteil,
    };
  };

  /* ---------------------------------------------------------------- offene Spieltage */
  const darfVorhersagen = !nebel && teamId != null;
  const kaderRang = (disziplinId: string) => {
    const meine = eignungVon(playerId, disziplinId);
    return meine == null ? null : rangIn(meine, kaderIds.map((id) => eignungVon(id, disziplinId) ?? 0));
  };
  /** Erwartung eines offenen Einsatzes: dieselbe Funktion, gelesen in der letzten gebuchten Verteilung der Disziplin, sonst der Saison. */
  const schaetze = (disziplinId: string): { pp: number; quelle: "disziplin" | "saison" } | null => {
    const letzter = [...gebuchtTage].reverse().find((t) => felder.has(`${t.matchdayId}|${disziplinId}`));
    let pps: number[];
    let gruppe: number[];
    if (letzter) {
      const feld = felder.get(`${letzter.matchdayId}|${disziplinId}`)!;
      pps = feld.map((e) => e.points);
      gruppe = feld.map((e) => eignungVon(e.playerId, disziplinId)).filter((w): w is number => w != null);
    } else {
      pps = eintraege.map((e) => e.points);
      const slots = plaetzeVon.get(disziplinId) ?? 4;
      const jeTeam = new Map<string, number[]>();
      for (const [id, team] of teamHeute) {
        const w = eignungVon(id, disziplinId);
        if (w != null) jeTeam.set(team, [...(jeTeam.get(team) ?? []), w]);
      }
      gruppe = [...jeTeam.values()].flatMap((w) => w.sort((a, b) => b - a).slice(0, slots));
    }
    const tagQuantile = tagesPpQuantile(pps);
    if (!tagQuantile || gruppe.length < 4) return null;
    const pp = erwartungImSpieltag({ disciplineId: disziplinId, eignung: eignungVon(playerId, disziplinId), gruppe, tagQuantile });
    return { pp: r2(pp), quelle: letzter ? "disziplin" : "saison" };
  };

  /* ---------------------------------------------------------------- Zeilen */
  const leer = {
    aufgestellt: null, plaetze: null, team: null, eignung: null, eignungSpanne: null, erwartet: null, erwartetQuelle: null, pp: null, delta: null,
    platz: null, platzNachPp: null, feld: null, medaille: null, platzImTeam: null, zerlegung: null, form: null, karte: null, kapitaen: false,
    spielerDesSpieltags: false, sperreAusgeloest: null, support: null, verletzung: null, groessteUeberraschung: false, kaderRaenge: null,
  } satisfies Partial<SaisonZeile>;
  const aktuell = gameState.season.currentMatchday ?? 1;
  const formVon = (matchdayId: string): SaisonZeile["form"] => {
    const f = formVerlauf.get(matchdayId);
    return f && !nebel ? { vorher: f.vorher, nachher: f.form, delta: r1(f.form - f.vorher), bremse: f.bremse ?? null } : null;
  };
  const eignungFeld = (wert: number | null) => ({
    eignung: nebel || wert == null ? null : r1(wert),
    eignungSpanne: nebel && wert != null ? grobBereich(wert, eingabe.nebelBreite || 10) : null,
  });

  const zeilen: SaisonZeile[] = [];
  for (const tag of plan) {
    const eigene = eintraege.filter((e) => e.matchdayId === tag.matchdayId && e.playerId === playerId).sort((a, b) => a.disciplineSide.localeCompare(b.disciplineSide));
    const standTag = standNach.get(tag.matchdayId) ?? null;
    const vorTag = [...gebuchtTage].reverse().find((t) => t.spieltag < tag.spieltag);
    const danach = {
      ppGesamt: standTag?.ppGesamt ?? null,
      ppRang: standTag?.ppRang ?? null,
      ppRangVon: standTag ? alleIds.size : null,
      ppRangVorher: standTag && vorTag ? standNach.get(vorTag.matchdayId)?.ppRang ?? null : null,
      platzImKader: standTag?.kader ?? null,
    };
    const verletzt = verletzungen.find((v) => v.matchdayId === tag.matchdayId);
    const sperre = sperren.find((s) => s.gebuchtSaisonId === saisonId && s.gebuchtMatchdayId === tag.matchdayId);
    const gemeinsam = {
      ...leer,
      ...danach,
      spieltag: tag.spieltag,
      matchdayId: tag.matchdayId,
      disziplinen: tag.disziplinen,
      verletzung: verletzt ? { diagnose: verletzt.diagnose ?? null, schwere: verletzt.schwere ?? null, spieltage: verletzt.matchdaysMissed, ...(verletzt.ausfallSpanne ? { spanne: verletzt.ausfallSpanne } : {}) } : null,
      sperreAusgeloest: sperre?.grund ?? null,
      spielerDesSpieltags: sds.has(tag.matchdayId),
    };

    for (const [index, e] of eigene.entries()) {
      const roh = zeileVon.get(e.performanceId);
      const feld = felder.get(`${e.matchdayId}|${e.disciplineId}`) ?? [];
      const nachRang = [...feld].sort((a, b) => a.rankInDiscipline - b.rankInDiscipline || b.points - a.points);
      const imTeam = feld.filter((x) => x.teamId === e.teamId).sort((a, b) => a.rankInTeam - b.rankInTeam || b.points - a.points);
      const alsListe = (x: SeasonPlayerPointLedgerEntry, platz: number): RangListenZeile => ({ platz, playerId: x.playerId, name: name(x.playerId), pp: r2(x.points), ich: x.playerId === playerId });
      const werte = imTeam.map((x) => zeileVon.get(x.performanceId)?.wertTeile?.w);
      const eigenerWert = roh?.wertTeile?.w;
      const teamSumme = werte.every((w): w is number => w != null)
        ? summeVon(werte as number[])
        : summeVon(imTeam.map((x) => x.finalPlayerScore));
      const meinWert = werte.every((w) => w != null) ? eigenerWert! : e.finalPlayerScore;
      const anteil = !nebel && teamSumme > 0 && meinWert >= 0 ? Math.round((meinWert / teamSumme) * 100) : null;
      const erwartet = nebel ? null : roh?.erwartetePp ?? null;
      const entwurf = aufstellung(tag.matchdayId, e.teamId);
      const karteId = entwurf?.modifiers?.[e.disciplineSide]?.primaryFormCardId;
      const karteAusEntwurf = karteId ? kartenNachId.get(karteId) : undefined;
      const karte: SaisonZeile["karte"] = roh?.wertTeile
        ? roh.wertTeile.kw != null
          ? { wert: roh.wertTeile.kw, farbe: roh.wertTeile.kf ?? null, farbbonus: roh.wertTeile.kb === 1 }
          : null
        : karteAusEntwurf
          ? { wert: karteAusEntwurf.cardValue, farbe: karteAusEntwurf.cardColor ?? null, farbbonus: null }
          : null;
      const team = teamErgebnis(tag.matchdayId, e.disciplineId, e.teamId, anteil);
      zeilen.push({
        ...gemeinsam,
        schluessel: `${tag.matchdayId}|${e.disciplineId}`,
        art: "gespielt",
        disziplinId: e.disciplineId,
        plaetze: plaetzeVon.get(e.disciplineId) ?? null,
        gegner: team?.gegner.map(({ teamId: id, name: n }) => ({ teamId: id, name: n })) ?? gegnerAusPlan(tag.matchdayId, e.teamId),
        team,
        ...eignungFeld(Number.isFinite(e.baseValue) ? e.baseValue : null),
        erwartet,
        pp: r2(e.points),
        delta: erwartet == null ? null : r2(e.points - erwartet),
        platz: e.rankInDiscipline > 0 ? e.rankInDiscipline : null,
        platzNachPp: rangIn(e.points, feld.map((x) => x.points)),
        feld: feld.length,
        medaille: medailleFuerPlatz(e.rankInDiscipline),
        platzImTeam: e.rankInTeam > 0 ? e.rankInTeam : null,
        starter: [
          ...nachRang.slice(0, 3).map((x) => alsListe(x, x.rankInDiscipline)),
          ...(e.rankInDiscipline > 3 ? [alsListe(e, e.rankInDiscipline)] : []),
        ],
        teamListe: imTeam.map((x) => alsListe(x, x.rankInTeam)),
        zerlegung: nebel || !roh ? null : leseEinsatzWertTeile(roh),
        form: index === 0 ? formVon(tag.matchdayId) : null,
        karte,
        kapitaen: (roh?.wertTeile?.c ?? 0) > 0 || Boolean(entwurf?.entries.some((x) => x.playerId === playerId && x.disciplineSide === e.disciplineSide && x.isCaptain)),
        support: roh?.support ?? null,
        ...(roh?.einsatzPp ? { einsatzPp: roh.einsatzPp } : {}),
      });
    }
    if (eigene.length > 0) continue;

    const verein = vereinAm(tag.spieltag);
    const offen = !vollGebucht.has(tag.matchdayId) && tag.spieltag >= aktuell;
    const grund: SaisonZeileArt | null = fehltVerletzt(tag.spieltag)
      ? "verletzt"
      : sperren.some((s) => s.sperreSaisonId === saisonId && s.sperreMatchdayId === tag.matchdayId)
        ? "gesperrt"
        : verein == null
          ? "ohne_verein"
          : null;
    const basis: SaisonZeile = {
      ...gemeinsam,
      schluessel: tag.matchdayId,
      art: offen ? (tag.spieltag === aktuell ? "heute" : "kommt") : grund ?? "nicht_aufgestellt",
      disziplinId: null,
      gegner: gegnerAusPlan(tag.matchdayId, verein),
      starter: [],
      teamListe: [],
      form: formVon(tag.matchdayId),
    };
    if (offen && grund) basis.art = grund;
    else if (offen && darfVorhersagen) {
      basis.kaderRaenge = tag.disziplinen.flatMap((d) => {
        const rang = kaderRang(d);
        return rang == null ? [] : [{ disziplinId: d, rang, plaetze: plaetzeVon.get(d) ?? null }];
      });
      // Eigene Aufstellung zählt; fremde Aufstellungen offener Spieltage werden nie gelesen.
      const entwurf = eigenerKader ? aufstellung(tag.matchdayId, teamId) : null;
      const gesetzt = entwurf?.entries.find((x) => x.playerId === playerId && tag.disziplinen.includes(x.disciplineId));
      const stamm = basis.kaderRaenge
        .filter((x): x is { disziplinId: string; rang: number; plaetze: number } => x.plaetze != null && x.rang <= x.plaetze)
        .sort((a, b) => a.rang / a.plaetze - b.rang / b.plaetze);
      const vollAufgestellt = Boolean(entwurf && tag.disziplinen.every((d) => entwurf.entries.filter((x) => x.disciplineId === d).length >= (plaetzeVon.get(d) ?? 1)));
      const disziplinId = gesetzt?.disciplineId ?? (vollAufgestellt ? null : stamm[0]?.disziplinId ?? null);
      if (disziplinId) {
        const schaetzung = schaetze(disziplinId);
        basis.disziplinId = disziplinId;
        basis.aufgestellt = gesetzt ? true : null;
        basis.plaetze = plaetzeVon.get(disziplinId) ?? null;
        Object.assign(basis, eignungFeld(eignungVon(playerId, disziplinId)));
        basis.erwartet = schaetzung?.pp ?? null;
        basis.erwartetQuelle = schaetzung?.quelle ?? null;
      } else if (vollAufgestellt) basis.aufgestellt = false;
    }
    zeilen.push(basis);
  }

  /* ---------------------------------------------------------------- Kopf und Blöcke */
  const gespielt = zeilen.filter((z) => z.art === "gespielt");
  const verweis = (z: SaisonZeile): EinsatzVerweis => ({ spieltag: z.spieltag, disziplinId: z.disziplinId!, pp: z.pp! });
  const tageMit = (art: SaisonZeileArt) => zeilen.filter((z) => z.art === art).map((z) => z.spieltag);
  const meineSumme = summe.get(playerId);
  const ppSumme = r2(meineSumme?.pp ?? 0);
  const mitErwartung = gespielt.filter((z) => z.delta != null);
  const verweisMitDelta = (z: SaisonZeile) => ({ ...verweis(z), delta: z.delta! });
  const nachDelta = [...mitErwartung].sort((a, b) => b.delta! - a.delta!);
  const plus = nachDelta[0] && nachDelta[0].delta! > 0 ? nachDelta[0] : null;
  if (plus) plus.groessteUeberraschung = true;
  const minus = nachDelta.at(-1) && nachDelta.at(-1)!.delta! < 0 ? nachDelta.at(-1)! : null;
  const erwartetSumme = mitErwartung.length > 0 ? r2(summeVon(mitErwartung.map((z) => z.erwartet!))) : null;
  const gebuchtMitErwartung = r2(summeVon(mitErwartung.map((z) => z.pp!)));
  const deltaSumme = erwartetSumme == null ? null : r2(gebuchtMitErwartung - erwartetSumme);
  const ueber = mitErwartung.filter((z) => z.delta! > 0);
  const serie: SaisonZeile[] = [];
  for (const z of [...gespielt].reverse()) {
    if (z.delta == null || z.delta <= 0) break;
    serie.unshift(z);
  }

  const jeDisziplin = new Map<string, number>();
  for (const z of gespielt) jeDisziplin.set(z.disziplinId!, (jeDisziplin.get(z.disziplinId!) ?? 0) + z.pp!);
  const mitRang = gespielt.filter((z) => z.platz != null);
  const offeneMitErwartung = zeilen.filter((z) => (z.art === "heute" || z.art === "kommt") && z.disziplinId && z.erwartet != null);

  const kaderZeilen: SaisonKaderZeile[] = kaderIds
    .map((id) => {
      const s = summe.get(id);
      const durchschaut = !nebel && (betrachterTeamId ? nebelStufeFuer(gameState, betrachterTeamId, id) === 2 : true);
      return {
        playerId: id,
        name: name(id),
        klasse: spielerVon.get(id)?.className ?? null,
        ich: id === playerId,
        einsaetze: s?.einsaetze ?? 0,
        pp: r2(s?.pp ?? 0),
        schnitt: s && s.einsaetze > 0 ? r2(s.pp / s.einsaetze) : null,
        delta: durchschaut && s && s.mitErwartung > 0 ? r2(s.delta) : null,
        gold: s?.gold ?? 0,
        silber: s?.silber ?? 0,
        bronze: s?.bronze ?? 0,
        ppRang: ppRangVon(id),
      };
    })
    .sort((a, b) => b.pp - a.pp || a.name.localeCompare(b.name, "de"));
  const kaderEinsaetze = summeVon(kaderZeilen.map((k) => k.einsaetze));
  const kaderSchnitt = kaderEinsaetze > 0 ? r2(summeVon(kaderZeilen.map((k) => k.pp)) / kaderEinsaetze) : null;

  const ligaStufe = teamId && isLeagueSplitActive(gameState) ? getLeagueOf(gameState, teamId) : null;
  const ligaEintraege = ligaStufe ? eintraege.filter((e) => getLeagueOf(gameState, e.teamId) === ligaStufe) : eintraege;
  const qualifiziert = [...summe.values()].filter((s) => s.einsaetze >= SCHNITT_RANG_AB_EINSAETZEN).map((s) => s.pp / s.einsaetze);
  const meinSchnitt = meineSumme && meineSumme.einsaetze > 0 ? meineSumme.pp / meineSumme.einsaetze : null;

  const bereiche: SaisonBereich[] = ACHSEN_REIHE.map((achse) => {
    const summen = new Map<string, number>();
    for (const e of eintraege) if (achseVon(e.disciplineId) === achse) summen.set(e.playerId, (summen.get(e.playerId) ?? 0) + e.points);
    const liste = gespielt.filter((z) => achseVon(z.disziplinId!) === achse);
    const pp = r2(summen.get(playerId) ?? 0);
    return {
      achse,
      pp,
      einsaetze: liste.length,
      schnitt: liste.length > 0 ? r2(pp / liste.length) : null,
      rang: summen.has(playerId) ? rangIn(pp, [...summen.values()]) : null,
      rangVon: summen.size,
      liste: liste.map(verweis),
    };
  });

  const mit = leereBilanz();
  const ohne = leereBilanz();
  for (const tag of gebuchtTage) {
    const meine = gespielt.filter((z) => z.matchdayId === tag.matchdayId);
    const verein = meine[0]?.team?.teamId ?? eintraege.find((e) => e.matchdayId === tag.matchdayId && e.playerId === playerId)?.teamId ?? vereinAm(tag.spieltag);
    if (!verein) continue;
    for (const disziplinId of gebuchteDisziplinen.get(tag.matchdayId)!) {
      const eigene = meine.find((z) => z.disziplinId === disziplinId);
      zaehleBilanz(eigene ? mit : ohne, eigene ? eigene.team : teamErgebnis(tag.matchdayId, disziplinId, verein, null));
    }
  }

  const teamPunkte = r1(summeVon(gespielt.map((z) => z.team?.punkte ?? 0)));
  const top = (n: number) => mitRang.filter((z) => z.platz! <= n).length;
  const besterImTeam = gespielt.filter((z) => z.platzImTeam === 1);
  const besteTage = [...gespielt].sort((a, b) => b.pp! - a.pp!).slice(0, 3).map(verweis);
  const letzterStand = [...gebuchtTage].reverse().map((t) => standNach.get(t.matchdayId)!)[0] ?? null;

  return {
    saisonId,
    teamId,
    nebel,
    spieltageGesamt: plan.length,
    spieltageGebucht: vollGebucht.size,
    kopf: {
      einsaetze: {
        gespielt: gespielt.length,
        vonSpieltagen: gebuchtTage.length,
        verletztGefehlt: tageMit("verletzt"),
        gesperrt: tageMit("gesperrt"),
        nichtAufgestellt: tageMit("nicht_aufgestellt"),
        offen: plan.length - vollGebucht.size,
      },
      pp: {
        summe: ppSumme,
        rang: meineSumme ? ppRangVon(playerId) : null,
        rangVon: alleIds.size,
        jeDisziplin: [...jeDisziplin].map(([disziplinId, pp]) => ({ disziplinId, pp: r2(pp) })).sort((a, b) => b.pp - a.pp),
      },
      schnitt: {
        eigener: meinSchnitt == null ? null : r2(meinSchnitt),
        kader: kaderSchnitt,
        liga: mittel(ligaEintraege.map((e) => e.points)),
        ligaStufe,
        rang: meineSumme && meineSumme.einsaetze >= SCHNITT_RANG_AB_EINSAETZEN ? rangIn(meinSchnitt!, qualifiziert) : null,
        rangVon: qualifiziert.length,
        rangAbEinsaetzen: SCHNITT_RANG_AB_EINSAETZEN,
      },
      erwartung:
        erwartetSumme == null
          ? null
          : {
              erwartet: erwartetSumme,
              gebucht: gebuchtMitErwartung,
              delta: deltaSumme!,
              darueber: ueber.length,
              von: mitErwartung.length,
              ohneErwartung: gespielt.length - mitErwartung.length,
              groesstesPlus: plus ? verweisMitDelta(plus) : null,
              groesstesMinus: minus ? verweisMitDelta(minus) : null,
            },
      medaillen: {
        gold: gespielt.filter((z) => z.medaille === "gold").length,
        silber: gespielt.filter((z) => z.medaille === "silber").length,
        bronze: gespielt.filter((z) => z.medaille === "bronze").length,
        liste: gespielt.filter((z) => z.medaille).map((z) => ({ ...verweis(z), art: z.medaille! })),
      },
      unterDenBesten: {
        top10: top(10),
        top25: top(25),
        top50: top(50),
        liste: mitRang.filter((z) => z.platz! <= 50).sort((a, b) => a.platz! - b.platz!).map((z) => ({ ...verweis(z), platz: z.platz!, feld: z.feld! })),
      },
      spielerDesSpieltags: { anzahl: sds.size, liste: plan.filter((t) => sds.has(t.matchdayId)).map((t) => ({ spieltag: t.spieltag, ...sds.get(t.matchdayId)! })) },
      besterImTeam: { anzahl: besterImTeam.length, von: gespielt.length, liste: besterImTeam.map(verweis) },
      hochrechnung: darfVorhersagen
        ? {
            gebucht: ppSumme,
            pp: r2(ppSumme + summeVon(offeneMitErwartung.map((z) => z.erwartet!))),
            einsaetze: gespielt.length + offeneMitErwartung.length,
            offen: offeneMitErwartung.map((z) => ({ spieltag: z.spieltag, disziplinId: z.disziplinId!, erwartet: z.erwartet! })),
          }
        : null,
    },
    zeilen,
    summe: {
      einsaetze: gespielt.length,
      spieltage: gebuchtTage.length,
      teamPunkte,
      bilanz: { ...mit },
      erwartet: erwartetSumme,
      pp: ppSumme,
      delta: deltaSumme,
      karten: gespielt.filter((z) => z.karte).length,
      supportGegeben: summeVon(gespielt.map((z) => z.support?.gegeben ?? 0)),
      supportBekommen: summeVon(gespielt.map((z) => z.support?.bekommen ?? 0)),
      ppRang: letzterStand?.ppRang ?? null,
    },
    schnitt: {
      teamPunkte: mittel(gespielt.map((z) => z.team?.punkte ?? null)),
      eignung: mittel(gespielt.map((z) => z.eignung), r1),
      erwartet: mittel(gespielt.map((z) => z.erwartet)),
      pp: meinSchnitt == null ? null : r2(meinSchnitt),
      delta: mittel(gespielt.map((z) => z.delta)),
      platz: mittel(gespielt.map((z) => z.platz), r1),
      platzImTeam: mittel(gespielt.map((z) => z.platzImTeam), r1),
      form: mittel(gespielt.map((z) => z.form?.nachher ?? null), Math.round),
    },
    verlauf: {
      besterTag: besteTage[0] ?? null,
      besteTage,
      ueberErwartung: erwartetSumme == null ? null : { anzahl: ueber.length, von: mitErwartung.length, liste: ueber.map(verweisMitDelta) },
      serie: erwartetSumme == null ? null : { laenge: serie.length, liste: serie.map(verweisMitDelta) },
      punkte: zeilen.map((z) => ({
        spieltag: z.spieltag,
        art: z.art,
        disziplinId: z.disziplinId,
        pp: z.pp,
        erwartet: z.erwartet,
        platz: z.platz,
        feld: z.feld,
        form: z.form?.nachher ?? null,
      })),
    },
    kader: { schnittPpJeEinsatz: kaderSchnitt, spieler: kaderZeilen },
    bereiche,
    mitOhne: { mit, ohne },
  };
}
