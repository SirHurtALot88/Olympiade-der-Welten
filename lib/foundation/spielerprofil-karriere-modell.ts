/**
 * KARRIERESEITE (22.12.): die Datenseite des Reiters „Karriere“ im Spielerprofil. Vorlage `public/mockups/karriereseite-22-12.html`,
 * Doku `docs/design/karriereseite-22-12.md`.
 *
 * Läuft auf dem SERVER (`app/api/player/karriere`), weil dem Browser die Schnappschüsse früherer Saisons fehlen; ohne sie ist es
 * dieselbe Rechnung mit weniger Zeilen. Nur Anzeige: nichts hier schreibt oder rechnet eine Wertung neu.
 * GRUNDSATZ: Unbekanntes ist `null` (auf der Seite „–“), nie 0. Eine 0 steht nur, wo die Quelle die Saison wirklich erfasst hat.
 */
import { verpasstBisher } from "@/lib/verletzung/verletzungs-anzeige";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { marktwertModellAktivFuer } from "@/lib/resolve/marktwert-modell";
import { ligaDesKlubs } from "@/lib/schatten/ausland-liga";
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import { ehemaligerVon } from "@/lib/alter/ehemalige";
import { alterVonSpieler, lebenslaufFuerSpieler } from "@/lib/alter/lebenslauf";
import { vertragsEndSaisonFuerSpieler } from "@/lib/contracts/vertragsende";
import { awardDef } from "@/lib/awards/awards-katalog";
import { getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState, Player, PlayerInjuryHistoryRecord, SeasonSnapshotPlayerPerformanceRecord, SeasonSnapshotRecord, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import type { PlayerRatingContractRow } from "@/lib/foundation/player-rating-contract";
import { resolveArchivedSeasonPlayerMarketValue } from "@/lib/foundation/player-display-market-value";
import { saisonMarktwertFuer } from "@/lib/foundation/saison-marktwert";
import { schnappschuesseFuerSpielerhistorie } from "@/lib/foundation/player-discipline-rank-core";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { buildPlayerInjuryHistoryFromEvents, resolveInjuryMatchdayDisciplines } from "@/lib/foundation/player-injury-history";
import { spielBesteEintraege } from "@/lib/season/karriere-archiv";
import { buildSeasonPointsLedger, type SeasonPlayerPointLedgerEntry } from "@/lib/foundation/season-points-ledger";
import { getSnapshotPlayerPerformances } from "@/lib/foundation/snapshot-player-performance";
import { gegenHaelfte, klubName, saisonStationen, wechselKlubs, wechselZeit } from "@/lib/foundation/wechsel-wege";
import { istErsteSaison } from "@/lib/foundation/spielerprofil-geschichte";
import { achseVonKategorie, type AchseId } from "@/lib/foundation/spielerprofil-modell";
import { stufeFuer, type StufenErgebnis } from "@/lib/foundation/stufen-farbe";
import type {
  KarriereAttributFolge,
  KarriereAward,
  KarriereDaten,
  KarriereDisziplin,
  KarriereKarten,
  KarriereStationZeile,
  KarriereVerletzung,
  KarriereWechsel,
  KarriereWegStation,
  KarriereZeile,
} from "@/lib/foundation/spielerprofil-karriere-typen";
import { auslandKlubName, istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { schiriAktivFuer } from "@/lib/resolve/schiri-regel";
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import { SCHATTEN_KONTINENTE, SCHATTEN_STAMM } from "@/lib/schatten/schatten-spielstand";
import { schattenPlaetze } from "@/lib/schatten/schatten-wertung-spielstand";
import { buildHistoricalLeagueTierLookup } from "@/lib/season/league-history";
import { leseOvrLiga } from "@/lib/season/ovr-liga-festschreiben";
import { staerkeSkalaFuer } from "@/lib/foundation/spielerprofil-potenzial-modell";
import { trainingJeSpieltagFuer } from "@/lib/training/training-je-spieltag-schalter";
import { verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";
import { mittelDerZwoelfAttribute } from "@/lib/resolve/staerke-anker";
import { buildPlayerSupport } from "@/lib/season/player-support";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { resolveSeasonSnapshotTeamRecords } from "@/lib/season/season-snapshot-helpers";

/** Name unserer Welt in der Spalte „Welt“. */
export const EIGENE_WELT = "Olympiade";

const zehntel = (x: number) => Math.round(x * 10) / 10;
const zahl = (x: number | null | undefined): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const spieltagAus = spieltagNummer;
/** Summe, die Unbekanntes nicht als 0 zählt: ein einziges `null` macht die Summe unbekannt. */
const summeVoll = (werte: Array<number | null>): number | null =>
  werte.some((w) => w == null) ? null : (werte as number[]).reduce((s, w) => s + w, 0);

export type KarriereQuellen = {
  ledger?: ReadonlyArray<SeasonPlayerPointLedgerEntry>;
  ratingsById?: ReadonlyMap<string, PlayerRatingContractRow>;
  /** Spielergeschichte und Beziehungs-Gründe aus der Lore. Nur der Server liefert sie, damit die Texte nie in ein Browser-Stück wandern. */
  geschichte?: string | null;
  beziehungsGruende?: Record<string, string>;
};

const leereDisziplin = (id: string): KarriereDisziplin => ({
  id,
  starts: 0,
  rangSumme: 0,
  bestRang: null,
  pp: 0,
  gold: 0,
  silber: 0,
  bronze: 0,
  podium: 0,
  top10: 0,
  top25: 0,
  top50: 0,
  sds: 0,
  tage: [],
  sdsTage: [],
  tageBis: 50,
});

/** Disziplinen aus gebuchten Einzelzeilen (laufende Saison): alles exakt. */
function disziplinenAusZeilen(
  zeilen: ReadonlyArray<{ disciplineId: string; matchdayId?: string | null; points: number; rankInDiscipline: number }>,
  spieltagNr: (matchdayId: string | null | undefined) => number | null,
  spielBeste: ReadonlySet<object>,
): KarriereDisziplin[] {
  const je = new Map<string, KarriereDisziplin>();
  for (const e of zeilen) {
    const d = je.get(e.disciplineId) ?? leereDisziplin(e.disciplineId);
    je.set(e.disciplineId, d);
    const rang = e.rankInDiscipline >= 1 ? e.rankInDiscipline : null;
    d.starts! += 1;
    d.pp = zehntel(d.pp! + e.points);
    if (spielBeste.has(e)) {
      d.sds! += 1;
      const sdsTag = spieltagNr(e.matchdayId);
      if (sdsTag != null) d.sdsTage.push(sdsTag);
    }
    if (rang == null) continue;
    d.rangSumme! += rang;
    d.bestRang = d.bestRang == null ? rang : Math.min(d.bestRang, rang);
    d.gold! += rang === 1 ? 1 : 0;
    d.silber! += rang === 2 ? 1 : 0;
    d.bronze! += rang === 3 ? 1 : 0;
    d.top10! += rang <= 10 ? 1 : 0;
    d.top25! += rang <= 25 ? 1 : 0;
    d.top50! += rang <= 50 ? 1 : 0;
    const tag = spieltagNr(e.matchdayId);
    if (tag != null) d.tage.push({ spieltag: tag, platz: rang });
  }
  for (const d of je.values()) {
    d.tage.sort((a, b) => a.spieltag - b.spieltag);
    d.sdsTage.sort((a, b) => a - b);
  }
  return [...je.values()];
}

/** Disziplinen einer abgeschlossenen Saison aus dem Schnappschuss (Laufbahn-Zähler; Spieltage aus Einzelzeilen oder Podest-Archiv). */
function disziplinenAusSchnappschuss(snapshot: SeasonSnapshotRecord, row: SeasonSnapshotPlayerPerformanceRecord, playerId: string): KarriereDisziplin[] {
  const einzel = (snapshot.playerDisciplinePerformances ?? []).filter((e) => e.playerId === playerId);
  const podeste = (snapshot.karriereArchiv?.podeste ?? []).filter((p) => p[0] === playerId);
  const spieltagVonErgebnis = new Map((snapshot.matchdayResults ?? []).map((m) => [m.id, spieltagAus(m.matchdayId)] as const));
  // Spieler des Spiels kennt nur das Karriere-Archiv; ältere Saisons bleiben unbekannt.
  const beste = snapshot.karriereArchiv?.spielBeste?.filter((p) => p[0] === playerId) ?? null;
  return (row.disciplineBreakdown ?? []).map((b) => {
    const sdsTage = beste ? beste.filter((p) => p[2] === b.disciplineId).map((p) => p[1]).sort((a, z) => a - z) : [];
    const c = b.laufbahn;
    const erfasst = c?.top50 != null;
    const siege = c ? c.siege ?? 0 : null;
    let tage: KarriereDisziplin["tage"] = [];
    let tageBis: KarriereDisziplin["tageBis"] = 0;
    const eigene = einzel.filter((e) => e.disciplineId === b.disciplineId && typeof e.rankInDiscipline === "number");
    if (eigene.length > 0) {
      tage = eigene
        .map((e) => ({ spieltag: spieltagVonErgebnis.get(e.matchdayResultId) ?? null, platz: e.rankInDiscipline as number }))
        .filter((t): t is { spieltag: number; platz: number } => t.spieltag != null)
        .sort((a, z) => a.spieltag - z.spieltag);
      tageBis = 50;
    } else if (snapshot.karriereArchiv) {
      tage = podeste.filter((p) => p[2] === b.disciplineId).map((p) => ({ spieltag: p[1], platz: p[3] })).sort((a, z) => a.spieltag - z.spieltag);
      tageBis = 3;
    }
    return {
      id: b.disciplineId,
      starts: b.appearances,
      rangSumme: c ? zahl(c.rangSumme) : null,
      bestRang: c ? zahl(c.bestRang) : null,
      pp: zahl(b.totalContribution),
      gold: siege,
      silber: erfasst ? c!.silber ?? 0 : null,
      bronze: erfasst ? c!.bronze ?? 0 : null,
      podium: c && !erfasst ? Math.max(0, (c.podien ?? 0) - (siege ?? 0)) : 0,
      top10: erfasst ? c!.top10 ?? 0 : null,
      top25: erfasst ? c!.top25 ?? 0 : null,
      top50: erfasst ? c!.top50 ?? 0 : null,
      sds: beste ? sdsTage.length : null,
      sdsTage,
      tage,
      tageBis,
    };
  });
}

type Plaetze = Pick<KarriereZeile, "gold" | "silber" | "bronze" | "podium" | "top10" | "top25" | "top50" | "sds">;

const plaetzeAusDisziplinen = (d: KarriereDisziplin[]): Plaetze => ({
  gold: summeVoll(d.map((x) => x.gold)),
  silber: summeVoll(d.map((x) => x.silber)),
  bronze: summeVoll(d.map((x) => x.bronze)),
  podium: d.reduce((s, x) => s + x.podium, 0),
  top10: summeVoll(d.map((x) => x.top10)),
  top25: summeVoll(d.map((x) => x.top25)),
  top50: summeVoll(d.map((x) => x.top50)),
  sds: summeVoll(d.map((x) => x.sds)),
});

const keinePlaetze: Plaetze = { gold: null, silber: null, bronze: null, podium: 0, top10: null, top25: null, top50: null, sds: null };
const nullPlaetze: Plaetze = { gold: 0, silber: 0, bronze: 0, podium: 0, top10: 0, top25: 0, top50: 0, sds: 0 };

/**
 * Attributschaden einer Verletzung. Heute rechnet das Spiel keinen (`docs/regeln/verletzung-folgen.md`, Bauschritt V4 fehlt): immer leer.
 * Wer V4 baut, liefert hier je betroffenem Attribut „vorher, jetzt, bleibend“.
 */
export function attributFolgenVon(_verletzung: PlayerInjuryHistoryRecord): KarriereAttributFolge[] {
  return [];
}

export function baueKarriereSeite(gameState: GameState, playerId: string, quellen: KarriereQuellen = {}): KarriereDaten | null {
  const player = gameState.players.find((p) => p.id === playerId);
  if (!player) return null;
  const aktId = gameState.season.id;
  const aktNr = parseSeasonNumber(aktId) || 1;
  const seasonIdVon = (nr: number) => (nr === aktNr ? aktId : aktId.replace(/\d+(?=\D*$)/, String(nr)));
  const spieltagIds = gameState.season.matchdayIds ?? [];
  const spieltagNrAktuell = (id: string | null | undefined) => {
    const i = id ? spieltagIds.indexOf(id) : -1;
    return i >= 0 ? i + 1 : spieltagAus(id);
  };

  const teamById = new Map(gameState.teams.map((t) => [t.teamId, t] as const));
  const stammById = new Map(SCHATTEN_STAMM.map((s) => [s.id, s] as const));
  const weltName = new Map(SCHATTEN_KONTINENTE.map((k) => [k.id, k.name] as const));
  const teamName = (id: string | null | undefined): string | null =>
    !id ? null : teamById.get(id)?.name ?? auslandKlubName(id) ?? id;
  const logoVon = (id: string | null | undefined): string | null => {
    if (!id) return null;
    if (istAuslandKlubId(id)) return auslandLogoUrl(id);
    const t = teamById.get(id);
    return t ? getTeamLogoBrowserUrl(t.teamId, (t as { logoPath?: string | null }).logoPath) : null;
  };
  const disziplinById = new Map((gameState.disciplines ?? []).map((d) => [d.id, d] as const));
  const achseVon = (id: string): AchseId => achseVonKategorie(disziplinById.get(id)?.category);

  const snapshots = new Map(
    schnappschuesseFuerSpielerhistorie(gameState)
      .filter((s) => s.seasonId !== aktId)
      .map((s) => [parseSeasonNumber(s.seasonId), s] as const),
  );
  const snapshotZeile = new Map<number, SeasonSnapshotPlayerPerformanceRecord>();
  for (const [nr, s] of snapshots) {
    const row = getSnapshotPlayerPerformances(s).find((r) => r.playerId === playerId);
    if (row) snapshotZeile.set(nr, row);
  }

  const ledger = (quellen.ledger ?? buildSeasonPointsLedger(gameState).pointEntries).filter((e) => e.seasonId === aktId);
  const eigene = ledger.filter((e) => e.playerId === playerId && Number.isFinite(e.points));
  const ratings = quellen.ratingsById ?? new Map<string, PlayerRatingContractRow>();
  const rating = ratings.get(playerId) ?? null;

  const welt = gameState.schattenWelt ?? null;
  const wertung = welt?.wertung && welt.wertung.saison === aktNr ? welt.wertung : null;
  const weltKlub = welt?.teams.find((t) => t.spieler.some((v) => v.p === playerId)) ?? null;
  const weltVertrag = weltKlub?.spieler.find((v) => v.p === playerId) ?? null;
  const weltPp = wertung?.spieler.find((z) => z[0] === playerId) ?? null;
  const kader = gameState.rosters.find((r) => r.playerId === playerId) ?? null;

  // Beide Haelften eines Klubwechsels und der Kaeufer im Ausland kommen aus derselben Stelle wie in den uebrigen Anzeigen.
  const transfers = gameState.transferHistory
    .filter((t) => t.playerId === playerId)
    .map((t) => {
      const klubs = wechselKlubs(gameState, t);
      return { ...t, fromTeamId: klubs.vonId, toTeamId: klubs.anId } as TransferHistoryEntry;
    });
  const transferNr = (t: TransferHistoryEntry) => parseSeasonNumber(t.seasonId) || parseSeasonNumber(t.seasonLabel) || aktNr;
  const transferOrdnung = (t: TransferHistoryEntry) => transferNr(t) * 1000 + (spieltagAus(t.matchdayId) ?? 0);
  const transfersGeordnet = [...transfers].sort((a, b) => transferOrdnung(a) - transferOrdnung(b) || (a.happenedAt ?? "").localeCompare(b.happenedAt ?? ""));

  const injuries = buildPlayerInjuryHistoryFromEvents({ playerId, gameState, persistedHistory: player.injuryHistory });
  // Eine laufende Verletzung zählt nur bis heute: die gebuchte Dauer wird nirgends gezeigt.
  const verpasstVon = (v: PlayerInjuryHistoryRecord) => verpasstBisher(gameState, { seasonId: v.seasonId, playerId, matchdayId: v.matchdayId, dauer: v.matchdaysMissed });
  const saisonenMitVerletzungsWurf = new Set((gameState.seasonState.injuryEvents ?? []).map((e) => parseSeasonNumber(e.seasonId)));
  const konto = gameState.seasonState.kartenKonto ?? null;
  const kontoSpieler = konto?.spieler[playerId] ?? null;
  const saisonenMitKarten = new Set(Object.values(konto?.spieler ?? {}).flatMap((s) => Object.keys(s.saisons ?? {}).map((id) => parseSeasonNumber(id))));

  const leben = lebenslaufFuerSpieler(gameState, playerId);
  const fruehere = leben?.fruehere ?? [];
  const fruehesEnde = fruehere.reduce((max, f) => Math.max(max, f.saison), 0);
  const alterHeute = alterVonSpieler(gameState, playerId);

  /* ---- Saisonen: von der ersten mit irgendeinem Beleg bis heute, nur das laufende Leben ---- */
  const belege: number[] = [aktNr, ...snapshotZeile.keys()];
  for (const [nr, s] of snapshots) {
    const a = s.karriereArchiv;
    if (a?.ausland.some((z) => z[0] === playerId) || a?.bank.some((z) => z[0] === playerId) || leseOvrLiga(s, playerId) != null) belege.push(nr);
  }
  for (const t of transfers) belege.push(transferNr(t));
  for (const v of injuries) belege.push(parseSeasonNumber(v.seasonId));
  for (const id of Object.keys(kontoSpieler?.saisons ?? {})) belege.push(parseSeasonNumber(id));
  const ersteNr = Math.max(fruehesEnde + 1, Math.min(...belege.filter((n) => n >= 1 && n <= aktNr)));

  // STÄRKE wie oben im Profil (Mittel der zwölf Attribute, am Anker der Welt gestreckt); der echte Schnitt steht im Hover.
  const skala = staerkeSkalaFuer(gameState);
  const staerkeStufe = (wert: number | null): StufenErgebnis | null => (wert == null || !skala ? null : stufeFuer({ wert, skala: "absolut", feld: skala.feld }));
  /** Echter Attribut-Schnitt am Ende einer abgeschlossenen Saison: aus der Entwicklung am Saisonende, sonst aus dem Archiv (Ausland, Bank). */
  const schnittAmEnde = (nr: number): number | null => {
    const ereignis = [...(gameState.playerProgressionEvents ?? [])]
      .filter((e) => e.playerId === playerId && parseSeasonNumber(e.seasonId) === nr)
      .sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)))
      .pop();
    const stand = ereignis?.progressionSnapshotAfter?.attributes ?? ereignis?.progressionSnapshotBefore?.attributes;
    const ausEreignis = stand ? mittelDerZwoelfAttribute({ attributeSheetStats: stand as Player["attributeSheetStats"] }) : null;
    if (ausEreignis != null) return ausEreignis;
    const archiv = snapshots.get(nr)?.karriereArchiv;
    return archiv?.ausland.find((a) => a[0] === playerId)?.[7] ?? archiv?.bank.find((b) => b[0] === playerId)?.[4] ?? null;
  };
  const ligaLookup = buildHistoricalLeagueTierLookup(gameState);
  const ligaKurz = (seasonId: string, teamId: string | null): "L1" | "L2" | null => {
    const stufe = teamId ? ligaLookup(seasonId, teamId) : null;
    return stufe === "liga1" ? "L1" : stufe === "liga2" ? "L2" : null;
  };

  const ppJeSpieler = new Map<string, number>();
  for (const e of ledger) if (Number.isFinite(e.points)) ppJeSpieler.set(e.playerId, (ppJeSpieler.get(e.playerId) ?? 0) + e.points);
  const ppVonAktuell = [...ppJeSpieler.values()].filter((x) => x > 0).length;
  const mvsVonAktuell = [...ratings.values()].filter((r) => r.mvsRank != null).length;

  // „Beste Disziplin“ heißt in jeder Zeile dasselbe wie in der Laufbahn-Zeile: die meisten Player Points. Ohne PP je
  // Disziplin (alte Stände) bleibt die gespeicherte Disziplin des stärksten Einzelauftritts.
  const meistePp = (d: KarriereDisziplin[]): KarriereZeile["beste"] => {
    const top = [...d].filter((x) => x.pp != null).sort((a, b) => b.pp! - a.pp!)[0];
    return top ? { id: top.id, label: disziplinById.get(top.id)?.name ?? top.id } : null;
  };
  const bereiche = (d: KarriereDisziplin[] | null): Pick<KarriereZeile, "pow" | "spe" | "men" | "soc"> => {
    if (!d) return { pow: null, spe: null, men: null, soc: null };
    const summe = (achse: AchseId) => {
      const s = summeVoll(d.filter((x) => achseVon(x.id) === achse).map((x) => x.pp));
      return s == null ? null : zehntel(s);
    };
    return { pow: summe("pow"), spe: summe("spe"), men: summe("men"), soc: summe("soc") };
  };

  const awardsAus = (vergabe: GameState["seasonState"]["awardsVergabe"]): KarriereAward[] =>
    (vergabe?.spieler ?? [])
      .filter((z) => z.playerId === playerId)
      .map((z) => ({ id: z.awardId, label: awardDef(z.awardId)?.label ?? z.awardId, stufe: z.stufe as 1 | 2 | 3 }));
  const awardsDer = (nr: number): KarriereAward[] | null => {
    if (nr === aktNr) {
      const v = gameState.seasonState.awardsVergabe;
      return v?.seasonId === aktId ? awardsAus(v) : [];
    }
    const s = snapshots.get(nr);
    if (!s) return null;
    if (s.awardsVergabe) return awardsAus(s.awardsVergabe);
    if (s.seasonAwards) {
      return s.seasonAwards.filter((a) => a.winnerType === "player" && a.winnerId === playerId).map((a) => ({ id: a.awardId, label: a.label, stufe: null }));
    }
    return null;
  };

  const verletzungenDer = (nr: number, ort: KarriereZeile["ort"]): { verletzungen: number | null; verpasst: number | null } => {
    if (ort === "ausland") {
      const liste =
        nr === aktNr
          ? wertung
            ? (wertung.verletzungen ?? []).filter((v) => v[0] === playerId).map((v) => v[2])
            : null
          : snapshots.get(nr)?.karriereArchiv
            ? snapshots.get(nr)!.karriereArchiv!.ausfaelle.filter((v) => v[0] === playerId).map((v) => v[2])
            : null;
      return liste ? { verletzungen: liste.length, verpasst: liste.reduce((s, d) => s + d, 0) } : { verletzungen: null, verpasst: null };
    }
    const liste = injuries.filter((v) => parseSeasonNumber(v.seasonId) === nr);
    if (liste.length === 0 && nr !== aktNr && !saisonenMitVerletzungsWurf.has(nr)) return { verletzungen: null, verpasst: null };
    return { verletzungen: liste.length, verpasst: liste.reduce((s, v) => s + verpasstVon(v), 0) };
  };

  const kartenDer = (nr: number, ort: KarriereZeile["ort"]): KarriereKarten | null => {
    if (ort === "ausland") return null; // Im Ausland gibt es keine Schiedsrichter-Karten.
    const eigeneKarten = Object.entries(kontoSpieler?.saisons ?? {}).find(([id]) => parseSeasonNumber(id) === nr)?.[1];
    if (eigeneKarten) return { gelb: eigeneKarten.gelb, zeit: eigeneKarten.zeit, rot: eigeneKarten.rot };
    return saisonenMitKarten.has(nr) || (nr === aktNr && schiriAktivFuer(gameState)) ? { gelb: 0, zeit: 0, rot: 0 } : null;
  };

  const basis = (nr: number, ort: KarriereZeile["ort"], teamId: string | null): KarriereZeile => {
    const stamm = teamId ? stammById.get(teamId) : undefined;
    const seasonId = seasonIdVon(nr);
    return {
      key: `${nr}-${ort}`,
      saisonNr: nr,
      seasonId,
      laeuft: nr === aktNr,
      ort,
      alter: alterHeute == null ? null : alterHeute - (aktNr - nr),
      welt: ort === "liga" ? EIGENE_WELT : ort === "ausland" && stamm ? weltName.get(stamm.kontinent) ?? null : null,
      teamId,
      teamName: teamName(teamId),
      logoUrl: logoVon(teamId),
      teamTeile: null,
      liga: ort === "liga" ? ligaKurz(seasonId, teamId) : stamm ? `L${ligaDesKlubs(gameState.schattenWelt, stamm, nr)}` : null,
      platz: null,
      einsaetze: null,
      pp: null,
      ppRang: null,
      ppRangVon: null,
      mvs: null,
      mvsRang: null,
      mvsRangVon: null,
      ...keinePlaetze,
      awards: awardsDer(nr),
      pow: null,
      spe: null,
      men: null,
      soc: null,
      staerke: null,
      staerkeRoh: null,
      staerkeStufe: null,
      marktwert: null,
      gehalt: null,
      ...verletzungenDer(nr, ort),
      karten: kartenDer(nr, ort),
      beste: null,
      disziplinen: [],
    };
  };

  const mitStaerke = (z: KarriereZeile, schnitt: number | null): KarriereZeile => {
    z.staerkeRoh = schnitt == null || !skala ? null : zehntel(schnitt);
    z.staerke = schnitt == null || !skala ? null : zehntel(skala.relativ(schnitt));
    z.staerkeStufe = staerkeStufe(z.staerke);
    return z;
  };

  /* ---- Laufende Saison ---- */
  const aktuelleZeilen = (): KarriereZeile[] => {
    const zeilen: KarriereZeile[] = [];
    // Wechsel in der Saison (Chris 26.12.): je Verein eine Zeile, Einsaetze und PP dort, wo sie geholt wurden.
    const wege = saisonStationen(gameState, playerId, aktId, [...new Set(eigene.map((e) => e.teamId))], kader?.teamId ?? weltKlub?.id ?? (welt ? null : undefined));
    const beiUns = wege.filter((w, i) => w.klubId != null && teamById.has(w.klubId) && !wege.slice(i + 1).some((x) => x.klubId === w.klubId));
    const inLiga = Boolean(kader) || eigene.length > 0 || (wege.length > 1 && beiUns.length > 0);
    const imAusland = Boolean(weltKlub) || Boolean(weltPp);
    const jetztFrei = !kader && !weltKlub && wege.length > 1 && wege[wege.length - 1]!.klubId == null;
    // Marktwert, Gehalt und Staerke von heute stehen in der Zeile, in der er heute ist.
    const werteBeiUns = Boolean(kader) || (!weltKlub && !jetztFrei);
    const zeitraum = (klubId: string | null) => {
      const w = [...wege].reverse().find((x) => x.klubId === klubId);
      return w ? [w.ab, w.bis].filter(Boolean).join(", ") || null : null;
    };
    const schnittHeute = mittelDerZwoelfAttribute(player);
    // Dieselbe Zahl wie im Kopf der Akte: mit Marktwertmodell der Wert aus dem Buch (im Browser als `marktwertAnzeige`), sonst der gespeicherte.
    const marktwertHeute = player.marktwertAnzeige?.von ?? (marktwertModellAktivFuer(gameState) ? marktwertFuer(gameState, player) : player.marketValue);
    if (inLiga) {
      const klubs: Array<string | null> = beiUns.length > 0 ? beiUns.map((w) => w.klubId) : [kader?.teamId ?? eigene[eigene.length - 1]?.teamId ?? null];
      const beste = new Set(spielBesteEintraege(ledger, gameState.seasonState.disciplineResults ?? []));
      const verletzt = injuries.filter((v) => parseSeasonNumber(v.seasonId) === aktNr);
      klubs.forEach((teamId, i) => {
        const haupt = i === klubs.length - 1;
        const hier = klubs.length > 1 ? eigene.filter((e) => e.teamId === teamId) : eigene;
        const z = basis(aktNr, "liga", teamId);
        if (!haupt) z.key = `${aktNr}-liga-${teamId}`;
        z.zeitraum = zeitraum(teamId);
        z.teilzeile = !haupt || !werteBeiUns;
        z.platz = teamId ? zahl(gameState.seasonState.standings?.[teamId]?.rank) : null;
        if (ledger.length === 0) z.platz = null;
        z.disziplinen = disziplinenAusZeilen(hier, spieltagNrAktuell, beste);
        z.einsaetze = hier.length;
        z.pp = zehntel(hier.reduce((s, e) => s + e.points, 0));
        if (hier.length > 0) {
          const top = hier.reduce((a, b) => (b.finalPlayerScore > a.finalPlayerScore ? b : a));
          z.beste = meistePp(z.disziplinen) ?? { id: top.disciplineId, label: disziplinById.get(top.disciplineId)?.name ?? top.disciplineId };
        }
        Object.assign(z, hier.length > 0 ? plaetzeAusDisziplinen(z.disziplinen) : nullPlaetze, bereiche(z.disziplinen));
        if (klubs.length > 1) {
          const hierVerletzt = verletzt.filter((v) => (haupt ? !klubs.slice(0, -1).includes(v.teamId) : v.teamId === teamId));
          z.verletzungen = hierVerletzt.length;
          z.verpasst = hierVerletzt.reduce((s, v) => s + verpasstVon(v), 0);
        }
        if (!haupt) {
          z.karten = null;
          z.awards = [];
        } else {
          if (eigene.length > 0) {
            z.ppRang = zahl(rating?.ppsSeasonRank);
            z.ppRangVon = z.ppRang == null ? null : Math.max(ppVonAktuell, z.ppRang);
          }
          // Vor dem ersten gewerteten Spieltag stünden alle mit 0 auf „Platz 1“: dann gibt es noch keinen MVS.
          z.mvs = ledger.length > 0 ? zahl(rating?.mvs) : null;
          z.mvsRang = ledger.length > 0 ? zahl(rating?.mvsRank) : null;
          z.mvsRangVon = z.mvsRang == null ? null : Math.max(mvsVonAktuell, z.mvsRang);
        }
        if (haupt && werteBeiUns) {
          const vertrag = resolvePlayerEconomyContract({ playerId, player, rosterEntry: kader });
          z.marktwert = zahl(marktwertHeute);
          z.gehalt = kader ? zahl(vertrag.salary ?? kader.salary) : null;
          mitStaerke(z, schnittHeute);
        }
        zeilen.push(z);
      });
    }
    if (jetztFrei) {
      const z = basis(aktNr, "frei", null);
      z.zeitraum = zeitraum(null);
      z.einsaetze = 0;
      z.pp = 0;
      Object.assign(z, nullPlaetze, bereiche([]));
      z.verletzungen = null;
      z.verpasst = null;
      z.karten = null;
      z.awards = [];
      z.marktwert = zahl(marktwertHeute);
      mitStaerke(z, schnittHeute);
      zeilen.push(z);
    }
    if (imAusland) {
      const zurueck = weltKlub ? null : transfersGeordnet.find((t) => transferNr(t) === aktNr && istAuslandKlubId(t.fromTeamId));
      const klubId = weltKlub?.id ?? zurueck?.fromTeamId ?? null;
      const z = basis(aktNr, "ausland", klubId);
      z.zeitraum = zeitraum(klubId);
      const index = klubId ? SCHATTEN_STAMM.findIndex((s) => s.id === klubId) : -1;
      z.platz = index >= 0 ? zahl(schattenPlaetze(gameState)?.[index] || null) : null;
      z.einsaetze = wertung ? weltPp?.[2] ?? 0 : null;
      z.pp = wertung ? zehntel(weltPp?.[1] ?? 0) : null;
      z.gehalt = zahl(weltVertrag?.g);
      const hierHeute = !inLiga || !werteBeiUns;
      z.marktwert = hierHeute && (Boolean(weltKlub) || !inLiga) ? zahl(marktwertHeute) : null;
      mitStaerke(z, z.marktwert == null ? null : schnittHeute);
      // Zurückgeholt: die Auslandsmonate liegen vor denen bei uns, sonst danach.
      if (weltKlub) zeilen.push(z);
      else zeilen.unshift(z);
    }
    if (zeilen.length === 0) {
      const z = basis(aktNr, "frei", null);
      z.einsaetze = 0;
      z.pp = 0;
      Object.assign(z, nullPlaetze, bereiche([]));
      z.marktwert = zahl(marktwertHeute);
      mitStaerke(z, schnittHeute);
      zeilen.push(z);
    }
    return zeilen;
  };

  /* ---- Abgeschlossene Saison ---- */
  const fruehereZeilen = (nr: number): KarriereZeile[] => {
    const snapshot = snapshots.get(nr) ?? null;
    const archiv = snapshot?.karriereArchiv;
    const row = snapshotZeile.get(nr) ?? null;
    const bank = archiv?.bank.find((b) => b[0] === playerId) ?? null;
    const ausland = archiv?.ausland.find((a) => a[0] === playerId) ?? null;
    const zeilen: KarriereZeile[] = [];
    const schnitt = schnittAmEnde(nr);
    const records = snapshot ? resolveSeasonSnapshotTeamRecords(snapshot) : [];
    const platzVon = (teamId: string | null) => zahl(records.find((t) => t.teamId === teamId)?.rank);
    // Im Marktwert-Modell nur der echte, mitgeschriebene Marktwert; sonst wie bisher (dort ist Leistungswert = Marktwert).
    const marktwert = (snapshotWert: number | null) =>
      zahl(saisonMarktwertFuer(gameState, snapshot, playerId, resolveArchivedSeasonPlayerMarketValue({ gameState, seasonId: seasonIdVon(nr), playerId, snapshotMarketValue: snapshotWert })));

    if (row && snapshot) {
      const z = basis(nr, "liga", row.teamId);
      z.platz = platzVon(row.teamId);
      z.einsaetze = row.appearances;
      z.pp = zahl(row.pps ?? row.totalPoints ?? row.totalContribution);
      const alle = getSnapshotPlayerPerformances(snapshot);
      const ppWert = (r: SeasonSnapshotPlayerPerformanceRecord) => r.pps ?? r.totalPoints ?? r.totalContribution ?? 0;
      const rang = row.ppsRank ?? (z.pp == null ? null : alle.filter((r) => ppWert(r) > z.pp!).length + 1);
      z.ppRang = zahl(rang);
      z.ppRangVon = z.ppRang == null ? null : Math.max(alle.filter((r) => ppWert(r) > 0).length, z.ppRang);
      z.mvs = zahl(row.mvs);
      z.mvsRang = zahl(row.mvsRank);
      z.mvsRangVon = z.mvsRang == null ? null : Math.max(alle.filter((r) => r.mvsRank != null).length, z.mvsRang);
      z.disziplinen = disziplinenAusSchnappschuss(snapshot, row, playerId);
      if (z.disziplinen.length > 0) {
        const p = plaetzeAusDisziplinen(z.disziplinen);
        // Ältere Saisons ohne Laufbahn-Zähler: die Saisonzeile selbst kennt Siege und Top 10.
        p.gold ??= row.mvpCount;
        p.top10 ??= row.top10Count;
        Object.assign(z, p, bereiche(z.disziplinen));
      } else {
        Object.assign(z, { gold: row.mvpCount, top10: row.top10Count });
      }
      z.teamTeile =
        row.teamBreakdown && row.teamBreakdown.length > 1
          ? row.teamBreakdown.map((t) => ({ name: t.teamName ?? teamName(t.teamId) ?? "–", einsaetze: t.appearances, pp: zehntel(t.totalPoints ?? 0) }))
          : null;
      z.beste = meistePp(z.disziplinen) ?? (row.bestDisciplineId ? { id: row.bestDisciplineId, label: row.bestDisciplineLabel ?? disziplinById.get(row.bestDisciplineId)?.name ?? row.bestDisciplineId } : null);
      z.marktwert = marktwert(row.marketValue ?? null);
      z.gehalt = zahl(row.salary);
      mitStaerke(z, schnitt);
      zeilen.push(z);
    } else if (bank) {
      const z = basis(nr, "liga", bank[1]);
      z.platz = platzVon(bank[1]);
      z.einsaetze = 0;
      z.pp = 0;
      Object.assign(z, nullPlaetze, bereiche([]));
      z.gehalt = zahl(bank[2]);
      z.marktwert = marktwert(bank[3]);
      mitStaerke(z, schnitt);
      zeilen.push(z);
    }

    if (ausland) {
      const [, klubId, platz, pp, einsaetze, gehalt, wert] = ausland;
      const z = basis(nr, "ausland", klubId);
      z.platz = zahl(platz);
      z.pp = zahl(pp);
      z.einsaetze = zahl(einsaetze);
      z.gehalt = zahl(gehalt);
      if (zeilen.length === 0) {
        z.marktwert = zahl(saisonMarktwertFuer(gameState, snapshot, playerId, wert));
        mitStaerke(z, schnitt);
        zeilen.push(z);
      } else if (klubId && zeilen[0]!.teamId && transfersGeordnet.some((t) => transferNr(t) === nr && t.fromTeamId === klubId)) {
        zeilen.unshift(z);
      } else {
        zeilen.push(z);
      }
    }
    if (zeilen.length > 0) return zeilen;

    // Keine gespeicherte Zeile: nur ableiten, was die Transfers sicher hergeben.
    const letzter = [...transfersGeordnet].reverse().find((t) => transferNr(t) <= nr);
    const ziel = letzter?.toTeamId ?? null;
    let z: KarriereZeile;
    if (ziel && teamById.has(ziel) && letzter!.transferType === "buy") {
      z = basis(nr, "liga", ziel);
      z.platz = platzVon(ziel);
      // Gibt es den Schnappschuss, hatte er bei uns wirklich keinen Einsatz (jeder Einsatz hat eine Zeile).
      if (snapshot) {
        z.einsaetze = 0;
        z.pp = 0;
        Object.assign(z, nullPlaetze, bereiche([]));
      }
    } else if (ziel && istAuslandKlubId(ziel)) {
      z = basis(nr, "ausland", ziel);
    } else if (letzter && !ziel && transferNr(letzter) < nr) {
      z = basis(nr, "frei", null);
    } else {
      z = basis(nr, "unbekannt", null);
      z.verletzungen = null;
      z.verpasst = null;
    }
    if (snapshot) z.marktwert = marktwert(null);
    mitStaerke(z, schnitt);
    return [z];
  };

  const zeilen: KarriereZeile[] = [];
  for (let nr = ersteNr; nr < aktNr; nr += 1) zeilen.push(...fruehereZeilen(nr));
  zeilen.push(...aktuelleZeilen());
  if (marktwertModellAktivFuer(gameState)) for (const z of zeilen) if (!z.laeuft && z.marktwert == null) z.marktwertFehlt = true;
  /* Nachfolger statt Wiedergeburt: keine Zeilen vor dem Einstieg bzw. nach dem Karriereende. */
  const vonNr = gameState.players.find((p) => p.id === playerId)?.nachfolge?.saison ?? 0;
  const bisNr = ehemaligerVon(gameState, playerId)?.saison ?? Number.MAX_SAFE_INTEGER;
  for (let i = zeilen.length - 1; i >= 0; i -= 1) if (zeilen[i]!.saisonNr < vonNr || zeilen[i]!.saisonNr > bisNr) zeilen.splice(i, 1);

  /* ---- Verletzungen (bei uns und im Ausland) ---- */
  const spieltageJeSaison = spieltagIds.length || 20;
  const spieltageZahl = (n: number) => (n === 1 ? "1 Spieltag" : `${n} Spieltage`);
  const rueckkehrText = (spieltag: number | null, dauer: number): string | null =>
    spieltag == null ? null : spieltag + dauer + 1 > spieltageJeSaison ? "nächste Saison" : `ST ${spieltag + dauer + 1}`;
  const gewertetBis = Math.max(
    0,
    ...(gameState.seasonState.matchdayResults?.filter((r) => r.seasonId === aktId).map((r) => spieltagNrAktuell(r.matchdayId) ?? 0) ?? []),
    ...ledger.map((e) => spieltagNrAktuell(e.matchdayId) ?? 0),
  );
  const laufend = verletzungsAngabeFuer(gameState, playerId);
  const laufendSeit = laufend
    ? gameState.seasonState.playerAvailabilityState?.find((e) => e.playerId === playerId && e.injuryStatus === "injured")?.injuredAtMatchdayId ?? null
    : null;
  const trainiertNichtWennVerletzt = trainingJeSpieltagFuer(gameState);
  const folgenEinerVerletzung = (v: PlayerInjuryHistoryRecord) => {
    const heute = v.seasonId === aktId && v.matchdayId === laufendSeit ? laufend : null;
    const spieltag = v.seasonId === aktId ? spieltagNrAktuell(v.matchdayId) : spieltagAus(v.matchdayId);
    return {
      ursache: v.ursache ?? null,
      halbiert: !v.ohneAbzug,
      rueckkehr: v.karriereAus ? "keine, Karriereende" : heute ? (heute.zurueckText ?? "nächste Saison") : rueckkehrText(spieltag, v.matchdaysMissed),
      ...(heute ? { dauerText: heute.restText } : {}),
      aktuell: heute ? { restText: heute.restText, trainiertNicht: trainiertNichtWennVerletzt } : null,
      attributFolgen: attributFolgenVon(v),
    };
  };
  const verletzungen: KarriereVerletzung[] = injuries
    .filter((v) => parseSeasonNumber(v.seasonId) > fruehesEnde)
    .map((v) => ({
      id: v.eventId,
      saisonNr: parseSeasonNumber(v.seasonId),
      spieltag: parseSeasonNumber(v.seasonId) === aktNr ? spieltagNrAktuell(v.matchdayId) : spieltagAus(v.matchdayId),
      diagnose: v.diagnose ?? null,
      schwere: v.schwere ?? null,
      disziplinId: v.disziplinId ?? resolveInjuryMatchdayDisciplines({ gameState, teamId: v.teamId, playerId, matchdayId: v.matchdayId, seasonId: v.seasonId })[0]?.disciplineId ?? null,
      dauer: verpasstVon(v),
      ausland: false,
      ...folgenEinerVerletzung(v),
    }));
  const auslandAusfaelle = (nr: number, liste: ReadonlyArray<readonly [string, number, number, (string | null)?]>) => {
    liste
      .filter((v) => v[0] === playerId)
      .forEach((v, i) =>
        verletzungen.push({
          id: `ausland-${nr}-${i}`,
          saisonNr: nr,
          spieltag: v[1],
          diagnose: v[3] ?? null,
          schwere: null,
          disziplinId: null,
          dauer: v[2],
          ausland: true,
          ursache: null,
          halbiert: null,
          rueckkehr: rueckkehrText(v[1], v[2]),
          aktuell: nr === aktNr && v[1] + v[2] > gewertetBis ? { restText: `noch ${spieltageZahl(v[1] + v[2] - gewertetBis)}`, trainiertNicht: false } : null,
          attributFolgen: [],
        }),
      );
  };
  for (const [nr, s] of snapshots) if (nr > fruehesEnde && s.karriereArchiv) auslandAusfaelle(nr, s.karriereArchiv.ausfaelle);
  if (wertung) auslandAusfaelle(aktNr, wertung.verletzungen ?? []);
  verletzungen.sort((a, b) => b.saisonNr * 1000 + (b.spieltag ?? 0) - (a.saisonNr * 1000 + (a.spieltag ?? 0)));

  /* ---- Stationen ---- */
  const stationen: KarriereStationZeile[] = [];
  for (const z of zeilen) {
    if (stationen.some((s) => s.saisonNr === z.saisonNr && s.art === "award")) continue;
    for (const [i, a] of (z.awards ?? []).entries()) {
      stationen.push({ id: `award-${z.saisonNr}-${a.id}-${i}`, art: "award", stufe: a.stufe, titel: a.label, zusatz: null, saisonNr: z.saisonNr, spieltag: null, draft: false, sortierung: z.saisonNr * 1000 + 999 });
    }
  }
  for (const z of zeilen) {
    if (z.laeuft || z.ort !== "liga" || z.platz !== 1) continue;
    stationen.push({ id: `titel-${z.saisonNr}`, art: "titel", stufe: 1, titel: z.liga === "L2" ? "Meister Liga 2" : "Meisterschale", zusatz: z.teamName, saisonNr: z.saisonNr, spieltag: null, draft: false, sortierung: z.saisonNr * 1000 + 998 });
  }
  const betrag = (x: number | null | undefined) =>
    typeof x === "number" && x > 0 ? `${x.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C` : null;
  const kaeufe = new Set(transfers.filter((t) => t.transferType === "buy" && t.fromTeamId).map((t) => `${transferNr(t)}|${t.fromTeamId}|${t.toTeamId}`));
  for (const t of transfers) {
    const nr = transferNr(t);
    if (nr <= fruehesEnde) continue;
    if (t.transferType === "sell" && t.toTeamId && kaeufe.has(`${nr}|${t.fromTeamId}|${t.toTeamId}`)) continue;
    const draft = /draft/i.test(`${t.phase ?? ""} ${t.source ?? ""}`);
    const art = t.transferType === "buy" ? (t.fromTeamId ? "wechsel" : "verpflichtet") : t.transferType === "sell" ? "wechsel" : "ende";
    const titel = draft ? "Draft" : t.transferType === "buy" ? (t.fromTeamId ? "Wechsel" : "Verpflichtet") : t.transferType === "sell" ? "Verkauf" : "Vertragsende";
    const wohin = t.transferType === "buy" ? teamName(t.toTeamId) : t.transferType === "sell" ? teamName(t.toTeamId) ?? teamName(t.fromTeamId) : teamName(t.fromTeamId);
    const spieltag = spieltagAus(t.matchdayId);
    stationen.push({
      id: t.id,
      art,
      stufe: null,
      titel,
      zusatz: [wohin, betrag(t.fee)].filter(Boolean).join(" · ") || null,
      saisonNr: nr,
      spieltag,
      draft,
      sortierung: nr * 1000 + (spieltag ?? 0),
    });
  }
  /* Liste „Wechsel“: ein Eintrag je Wechsel; Verkauf und Kauf desselben Wechsels zählen einmal (der Kauf nennt das Ziel). */
  const wechsel: KarriereWechsel[] = [];
  transfersGeordnet.forEach((t, i) => {
    const nr = transferNr(t);
    if (nr <= fruehesEnde) return;
    if (t.transferType === "sell" && (gegenHaelfte(gameState, t) || (t.toTeamId && kaeufe.has(`${nr}|${t.fromTeamId}|${t.toTeamId}`)))) return;
    const { vonId, anId } = wechselKlubs(gameState, t);
    const draft = /draft/i.test(`${t.phase ?? ""} ${t.source ?? ""}`);
    const art = draft ? "draft" : t.transferType === "contract_exit" ? "vertragsende" : vonId ? "wechsel" : t.transferType === "buy" ? "verpflichtet" : "wechsel";
    const nachId = t.transferType === "buy" ? t.toTeamId : anId;
    wechsel.push({
      id: t.id,
      saisonNr: nr,
      zeit: draft ? "Draft" : wechselZeit(gameState, t),
      von: vonId ? klubName(gameState, vonId) : t.transferType === "buy" ? "vertragslos" : null,
      nach: nachId ? klubName(gameState, nachId) : t.transferType === "contract_exit" ? "vertragslos" : null,
      abloese: t.transferType === "contract_exit" ? 0 : (zahl(t.fee) ?? null),
      art,
      sortierung: nr * 100000 + i,
    });
  });

  /* Wechsel von und zu Auslandsklubs: der Kauf beim Pool nennt oft keinen Abgeber, und zwischen den Auslandsklubs gibt es keinen
     Transfer-Eintrag. Die Saisonzeilen zeigen den Wechsel trotzdem, dann steht er hier und zählt mit. */
  let vorher: KarriereZeile | null = null;
  for (const z of zeilen) {
    if (z.ort === "frei" || z.ort === "unbekannt") vorher = null;
    if (!z.teamId || (z.ort !== "liga" && z.ort !== "ausland")) continue;
    const von = vorher;
    vorher = z;
    if (!von?.teamId || von.teamId === z.teamId || (von.ort !== "ausland" && z.ort !== "ausland")) continue;
    const eintrag = transfers.find(
      (t) => [von.saisonNr, z.saisonNr].includes(transferNr(t)) && t.toTeamId === z.teamId && (!t.fromTeamId || t.fromTeamId === von.teamId),
    );
    if (eintrag?.fromTeamId) continue;
    if (!eintrag && transfers.some((t) => [von.saisonNr, z.saisonNr].includes(transferNr(t)) && t.fromTeamId === von.teamId && t.transferType === "sell")) continue;
    const zusatz = [`${teamName(von.teamId)} → ${teamName(z.teamId)}`, betrag(eintrag?.fee)].filter(Boolean).join(" · ");
    const listenEintrag = eintrag ? wechsel.find((w) => w.id === eintrag.id) : null;
    if (listenEintrag) listenEintrag.von = teamName(von.teamId);
    else wechsel.push({ id: `wechsel-${z.saisonNr}-${z.teamId}`, saisonNr: z.saisonNr, zeit: null, von: teamName(von.teamId), nach: teamName(z.teamId), abloese: null, art: "wechsel", sortierung: z.saisonNr * 100000 });
    const station = eintrag ? stationen.find((s) => s.id === eintrag.id) : null;
    if (station) Object.assign(station, { art: "wechsel", titel: "Wechsel", zusatz });
    else {
      stationen.push({ id: `wechsel-${z.saisonNr}-${z.teamId}`, art: "wechsel", stufe: null, titel: "Wechsel", zusatz, saisonNr: z.saisonNr, spieltag: null, draft: false, sortierung: z.saisonNr * 1000 });
    }
  }
  for (const e of gameState.seasonState.contractEvents ?? []) {
    if (e.playerId !== playerId) continue;
    const nr = parseSeasonNumber(e.seasonId);
    if (nr <= fruehesEnde) continue;
    if (e.eventType === "contract_renewed") {
      const gehalt = betrag(e.newSalary);
      stationen.push({
        id: e.eventId,
        art: "verlaengert",
        stufe: null,
        titel: "Verlängert",
        zusatz: [teamName(e.teamId), e.newLength ? `${e.newLength} ${e.newLength === 1 ? "Saison" : "Saisons"}` : null].filter(Boolean).join(" · ") || null,
        gehaltText: gehalt ? `${gehalt} je Saison` : null,
        saisonNr: nr,
        spieltag: null,
        draft: false,
        sortierung: nr * 1000 + 990,
      });
    } else if (e.decisionReason === "karriere_ende") {
      stationen.push({ id: e.eventId, art: "ende", stufe: null, titel: "Karriereende", zusatz: teamName(e.teamId), saisonNr: nr, spieltag: null, draft: false, sortierung: nr * 1000 + 997 });
    }
  }
  stationen.sort((a, b) => b.sortierung - a.sortierung || a.id.localeCompare(b.id));

  /* ---- Weg durch die Vereine (Kopf) ---- */
  const weg: KarriereWegStation[] = [];
  for (const z of zeilen) {
    if (z.ort === "unbekannt") continue;
    const letzte = weg[weg.length - 1];
    if (letzte && letzte.teamId === z.teamId && letzte.ort === z.ort && z.saisonNr <= letzte.bis + 1) {
      letzte.bis = z.saisonNr;
      letzte.jetzt = z.laeuft;
      continue;
    }
    const zu = z.teamId ? transfersGeordnet.find((t) => t.toTeamId === z.teamId && [z.saisonNr, z.saisonNr - 1].includes(transferNr(t)) && t.transferType !== "contract_exit") : undefined;
    const draft = zu ? /draft/i.test(`${zu.phase ?? ""} ${zu.source ?? ""}`) : false;
    weg.push({
      key: `${z.saisonNr}-${z.ort}-${z.teamId ?? "frei"}`,
      teamId: z.teamId,
      teamName: z.teamName,
      logoUrl: z.logoUrl,
      ort: z.ort,
      von: z.saisonNr,
      bis: z.saisonNr,
      jetzt: z.laeuft,
      wie: !zu ? (weg.length > 0 && z.teamId ? "wechsel" : null) : draft ? "draft" : zu.fromTeamId || zu.transferType === "sell" ? "wechsel" : "verpflichtet",
      abloese: typeof zu?.fee === "number" && zu.fee > 0 ? zu.fee : null,
      verlaengertIn: [],
      vertragBis: null,
    });
  }
  for (const e of gameState.seasonState.contractEvents ?? []) {
    if (e.playerId !== playerId || e.eventType !== "contract_renewed") continue;
    const nr = parseSeasonNumber(e.seasonId);
    const station = weg.find((w) => w.teamId === e.teamId && nr >= w.von && nr <= w.bis);
    if (station && !station.verlaengertIn.includes(nr)) station.verlaengertIn.push(nr);
  }
  const heutige = weg[weg.length - 1];
  if (heutige?.jetzt && heutige.ort === "liga" && kader && heutige.teamId === kader.teamId) {
    heutige.vertragBis = vertragsEndSaisonFuerSpieler(gameState, playerId, kader.teamId) ?? aktNr + Math.max(1, kader.contractLength || 1) - 1;
  }

  /* ---- Disziplin-Stammdaten ---- */
  const starter = new Map<string, Map<string, number>>();
  for (const e of ledger) {
    const je = starter.get(e.disciplineId) ?? new Map<string, number>();
    starter.set(e.disciplineId, je);
    je.set(e.matchdayId ?? "", (je.get(e.matchdayId ?? "") ?? 0) + 1);
  }
  const disziplinen: KarriereDaten["disziplinen"] = {};
  for (const id of new Set([...disziplinById.keys(), ...zeilen.flatMap((z) => z.disziplinen.map((d) => d.id))])) {
    const je = [...(starter.get(id)?.values() ?? [])];
    disziplinen[id] = {
      label: disziplinById.get(id)?.name ?? id,
      achse: achseVon(id),
      teilnehmer: je.length > 0 ? Math.round(je.reduce((s, n) => s + n, 0) / je.length) : 200,
    };
  }

  const support = buildPlayerSupport(gameState, playerId)?.karriere ?? null;
  const gewertet = gameState.seasonState.matchdayResults?.filter((r) => r.seasonId === aktId).map((r) => spieltagNrAktuell(r.matchdayId) ?? 0) ?? [];

  return {
    version: 1,
    playerId,
    aktuelleSaisonNr: aktNr,
    spieltage: spieltagIds.length,
    gewerteterSpieltag: Math.max(0, ...gewertet, ...ledger.map((e) => spieltagNrAktuell(e.matchdayId) ?? 0)),
    zeilen,
    disziplinen,
    verletzungen,
    karten: konto
      ? { karriere: kontoSpieler?.karriere ?? { gelb: 0, zeit: 0, rot: 0 }, sperren: kontoSpieler?.sperren ?? 0, gelbOffen: kontoSpieler && parseSeasonNumber(kontoSpieler.gelbOffenSaisonId ?? "") === aktNr ? kontoSpieler.gelbOffen : 0 }
      : null,
    support: support ? { hilfen: support.hilfen, bekommen: support.hilfenBekommen } : null,
    stationen,
    weg,
    wechsel: wechsel.sort((a, b) => b.sortierung - a.sortierung),
    tage: eigene
      .map((e) => ({
        spieltag: spieltagNrAktuell(e.matchdayId) ?? 0,
        disziplinId: e.disciplineId,
        pp: zehntel(e.points),
        platz: e.rankInDiscipline >= 1 ? e.rankInDiscipline : null,
        von: starter.get(e.disciplineId)?.get(e.matchdayId ?? "") ?? 0,
      }))
      .filter((t) => t.spieltag > 0)
      .sort((a, b) => a.spieltag - b.spieltag),
    fruehere: fruehere.map((f) => ({ leben: f.leben, saisonNr: f.saison, alterEnde: f.alterEnde, teamName: teamName(f.teamId) })),
    ersteSaison: istErsteSaison(gameState, playerId),
    geschichte: quellen.geschichte ?? (player.flavorDe?.trim() || null),
    beziehungsGruende: quellen.beziehungsGruende ?? {},
  };
}
