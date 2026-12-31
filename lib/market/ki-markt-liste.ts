/**
 * KI_MARKT_LISTE, WEN DIE KLUBS ANBIETEN (22.12., Doku `docs/regeln/ki-markt-liste.md`).
 *
 * Chris 22.12.: „alle KI-Teams … sollen diese Liste nutzen, um zu signalisieren, ich möchte einen Spieler loswerden. Hat jemand Interesse?“
 * Unsere KI-Klubs und die 160 Auslandsklubs rechnen am Spieltagsabschluss ihre Angebote neu (gerechnet, nie gewuerfelt). Kein fester Hoechstwert:
 * jeder weitere Spieler braucht einen etwas staerkeren Grund als der vorige. Die Liste ist unverbindlich; den Mindestkader schuetzt erst der Verkauf.
 */
import { haltefristSperrt } from "@/lib/market/haltefrist";
import { istFrischVerlaengert } from "@/lib/market/verlaengert-sperre";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { klubPlanVon } from "@/lib/ai/klub-plan-lesen";
import { abgabeMerker } from "@/lib/contracts/vertrags-mitte-merker";
import { vertragsMitteAktivFuer } from "@/lib/resolve/vertrags-mitte";
import { verkaeuferKassenlage } from "@/lib/finance/abloese-raten";
import { nachwuchsSchutzIds } from "@/lib/ai/ki-nachwuchs";
import { resolvePlannerRosterTargets } from "@/lib/foundation/roster-limits";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { marktwertFuer, preisVertragFuer } from "@/lib/marktwert/marktwert-spielstand";
import { abloeseFuer, inGeldnot, KI_LISTE_GELDNOT_AB, restSaisonenMitBruchteil } from "@/lib/market/abloese-modell";
import { auslandDirektkaufMoeglich, istAuslandKlubId, sichtFuerVerein } from "@/lib/market/ausland-direktkauf";
import { gmVerkaufslust, listenKaderFrei, listenKaderZiel } from "@/lib/market/ki-markt-annahme";
import { KI_NOTBREMSE_WERTE, notbremseAbgaben } from "@/lib/market/ki-notbremse";
import { TRANSFERLISTE_KERN, alleTransferlisten, steuertKiTeam, transferlisteAktiv, type TransferlisteEintrag, type TransferlisteGrund } from "@/lib/market/transferliste";
import { starVerkaeufe } from "@/lib/market/stars-halten";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { LISTE_VW_MAX, LISTE_VW_MAX_GEFRAGT, LISTE_VW_MIN } from "@/lib/market/verkaufs-chance";
import { kiMarktListeAktivFuer } from "@/lib/resolve/ki-markt-liste";
import { verkaufsWegeAktivFuer } from "@/lib/resolve/verkaufs-wege";
import { verkaufsChancen } from "@/lib/schatten/auslands-angebote";
import { eignungVon, schattenSpielerPp } from "@/lib/schatten/schatten-wertung-spielstand";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";

export const KI_LISTE = {
  /** Ab so vielen Einsaetzen urteilt der Klub ueber die Leistung. */
  mindestEinsaetze: 3,
  /** Gehaltsrang minus Leistungsrang (beide 0 bis 1): ab diesem Abstand ist der Klub unzufrieden. */
  leistungsLuecke: 0.35,
  /** Gehalt je Marktwert ueber diesem Vielfachen des Ueblichen gilt als zu teuer. */
  gehaltZuHoch: 1.4,
  /** Leistungsrang, ab dem ein Spieler gerade hoch im Kurs steht. */
  hochImKursAb: 0.9,
  /** Weiche Bremse: der erste Spieler braucht diese Dringlichkeit, jeder weitere `schritt` mehr. */
  schwelle: 0.35,
  schritt: 0.08,
  /** VERTRAGS_MITTE: der Klub verlaengert ihn nicht; dringender als jedes „letzte Jahr“, sonst verliert er ihn abloesefrei. */
  nichtVerlaengertDrang: 0.7,
  /** Ein Fehlkauf ist dringend, aber kein Notfall: zum Vermittler erst, wenn nach einigen Spieltagen niemand kommt. */
  fehlkaufDrang: 0.7,
  /** Star-Verkauf: keine Eile, erst soll jemand den vollen Preis zahlen. */
  starDrang: 0.4,
} as const;

/**
 * Preisvorstellung als Anteil vom Verkaufswert, in den Preisen der Verkaufswege (`verkaufs-chance.ts`, keine eigenen Zahlen);
 * `null` = „Preis offen“.
 */
const PREIS: Record<TransferlisteGrund, number | null> = {
  ueberzaehlig: LISTE_VW_MAX,
  "letztes-jahr": null,
  // STARS_HALTEN: mit zwei Saisons Vertrag zum vollen Preis.
  "star-verkauf": LISTE_VW_MAX,
  // KI_NOTBREMSE: schnell los, also zum unteren Ende.
  notbremse: LISTE_VW_MIN,
  leistung: LISTE_VW_MAX,
  gehalt: LISTE_VW_MIN,
  geld: LISTE_VW_MIN,
  "hoch-im-kurs": LISTE_VW_MAX_GEFRAGT,
  ersatz: null,
  fehlkauf: null,
};

export type ListenSpieler = {
  activePlayerId: string;
  playerId: string;
  mw: number;
  gehalt: number;
  /** Restlaufzeit in Saisons; `null` = unbekannt. */
  rest: number | null;
  entwicklung: boolean;
  unverkaeuflich: boolean;
  /** Leistungsrang 0 bis 1 in seiner Welt (Punkte je Einsatz); `null` = zu wenig Einsaetze. */
  leistungsRang: number | null;
  gehaltsRang: number;
};

export type ListenKlub = {
  spieler: ListenSpieler[];
  kasse: number;
  wunschKader: number;
  /** Verkaufslust des Managers (1 = neutral). */
  lust: number;
  /** Gehalt je Marktwert, wie es in seiner Welt ueblich ist (Median). */
  ueblichesGehaltJeMw: number;
  /** Eine der restlichen Disziplinen ist zu duenn besetzt: der Klub braucht Geld fuer Verstaerkung. */
  luecke: boolean;
  /** Der Klub verhandelt gerade um einen Zugang (oder sein Plan muss dafür erst verkaufen). */
  wunschspielerImBlick: boolean;
  /** KLUB_PLAN (K2): wen der Plan abgeben will (Spieler-Kennungen). */
  planAbgeben?: ReadonlySet<string>;
};

export type ListenWunsch = { activePlayerId: string; playerId: string; grund: TransferlisteGrund; drang: number; preisAnteil: number | null };

const r1 = (wert: number) => Math.round(wert * 10) / 10;
const r2 = (wert: number) => Math.round(wert * 100) / 100;

/** Wen dieser Klub anbieten will, mit Grund, Dringlichkeit und Preisvorstellung (Anteil am Verkaufswert). Rein. */
export function listenWuensche(klub: ListenKlub): ListenWunsch[] {
  const nachMw = [...klub.spieler].sort((a, b) => b.mw - a.mw || a.activePlayerId.localeCompare(b.activePlayerId));
  const kern = new Set(nachMw.slice(0, TRANSFERLISTE_KERN).map((s) => s.activePlayerId));
  const rand = nachMw.filter((s) => !kern.has(s.activePlayerId));
  const gruende = new Map<string, { s: ListenSpieler; grund: TransferlisteGrund; drang: number }>();
  const merke = (s: ListenSpieler, grund: TransferlisteGrund, drang: number) => {
    if (s.unverkaeuflich) return;
    const bisher = gruende.get(s.activePlayerId);
    if (!bisher || drang > bisher.drang) gruende.set(s.activePlayerId, { s, grund, drang: r2(Math.min(1, drang)) });
  };

  // Uebrig im Kader: die schwaechsten ausserhalb des Kerns, so viele, wie ueber dem Wunschkader stehen.
  const zuViele = Math.max(0, klub.spieler.filter((s) => !s.entwicklung).length - klub.wunschKader);
  const schwaechsteZuerst = [...rand].reverse().filter((s) => !s.entwicklung && !s.unverkaeuflich);
  schwaechsteZuerst.slice(0, zuViele).forEach((s) => merke(s, "ueberzaehlig", 0.65));

  for (const s of klub.spieler) {
    const imKern = kern.has(s.activePlayerId);
    if (!imKern && s.rest != null && s.rest <= 1) merke(s, "letztes-jahr", 0.45);
    if (s.leistungsRang != null && s.gehaltsRang - s.leistungsRang >= KI_LISTE.leistungsLuecke) merke(s, "leistung", Math.min(0.8, s.gehaltsRang - s.leistungsRang));
    if (!imKern && s.mw > 0 && klub.ueblichesGehaltJeMw > 0 && s.gehalt / s.mw >= klub.ueblichesGehaltJeMw * KI_LISTE.gehaltZuHoch) merke(s, "gehalt", 0.45);
    // Starke Form bei hohem Marktwert: nur wer gern handelt (oder den Spieler sonst bald verliert) bietet seinen Besten an.
    if (s.leistungsRang != null && s.leistungsRang >= KI_LISTE.hochImKursAb && (klub.lust >= 1.1 || (s.rest != null && s.rest <= 1))) merke(s, "hoch-im-kurs", 0.4);
  }

  // Geldbedarf: der wertvollste Spieler ausserhalb des Kerns bringt am meisten.
  const jahresgehalt = klub.spieler.reduce((summe, s) => summe + s.gehalt, 0);
  const lage = verkaeuferKassenlage(klub.kasse, jahresgehalt);
  const verkaeuflich = rand.filter((s) => !s.unverkaeuflich);
  if (lage === "geldnot") verkaeuflich.slice(0, 2).forEach((s) => merke(s, "geld", 0.8));
  else if (lage === "knapp") verkaeuflich.slice(0, 1).forEach((s) => merke(s, "geld", klub.luecke ? 0.65 : 0.45));

  // KLUB_PLAN (K2): wen der Plan abgeben will, bietet er an (ob er es wirklich tut, entscheidet wie immer die Verkaufslust).
  for (const s of klub.spieler) if (klub.planAbgeben?.has(s.playerId)) merke(s, "ersatz", 0.55);

  // Wunschspieler im Blick und kein Platz frei: der schwaechste macht Platz.
  if (klub.wunschspielerImBlick && zuViele === 0 && klub.spieler.length >= klub.wunschKader && schwaechsteZuerst[0]) merke(schwaechsteZuerst[0], "ersatz", 0.55);

  const sortiert = [...gruende.values()].sort((a, b) => b.drang - a.drang || a.s.mw - b.s.mw || a.s.activePlayerId.localeCompare(b.s.activePlayerId));
  const ergebnis: ListenWunsch[] = [];
  let freiwillig = 0;
  for (const { s, grund, drang } of sortiert) {
    if (grund !== "ueberzaehlig") {
      if (drang * klub.lust < KI_LISTE.schwelle + KI_LISTE.schritt * freiwillig) continue;
      freiwillig += 1;
    }
    ergebnis.push({ activePlayerId: s.activePlayerId, playerId: s.playerId, grund, drang, preisAnteil: PREIS[grund] });
  }
  return ergebnis;
}

/** Rang jedes Werts innerhalb seiner Menge, 0 (kleinster) bis 1 (groesster). */
function raenge(werte: ReadonlyMap<string, number>): Map<string, number> {
  const sortiert = [...werte.entries()].sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
  return new Map(sortiert.map(([id], i) => [id, sortiert.length > 1 ? i / (sortiert.length - 1) : 0.5]));
}

function median(werte: number[]): number {
  if (werte.length === 0) return 0;
  const s = [...werte].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/** Fehlt in den restlichen Spieltagen der Saison irgendwo die Besetzung? Gezaehlt werden Spieler ab dem Ligamittel der Disziplin. */
function lueckenPruefer(gameState: GameState, spielerJeId: ReadonlyMap<string, Player>): (teamId: string) => boolean {
  const jetzt = (gameState.season.matchdayIds ?? []).indexOf(gameState.matchdayState.matchdayId ?? "");
  const rest = (gameState.seasonState.disciplineSchedule ?? [])
    .filter((e) => e.seasonId === gameState.season.id && (gameState.season.matchdayIds ?? []).indexOf(e.matchdayId) > jetzt)
    .flatMap((e) => [e.discipline1, e.discipline2])
    .filter((slot): slot is NonNullable<typeof slot> => Boolean(slot?.playerCount));
  const bedarf = new Map<string, number>();
  for (const slot of rest) bedarf.set(slot.disciplineId, Math.max(bedarf.get(slot.disciplineId) ?? 0, slot.playerCount ?? 0));
  const mittel = new Map<string, number>();
  for (const disziplinId of bedarf.keys()) mittel.set(disziplinId, median(gameState.rosters.map((r) => eignungVon(spielerJeId.get(r.playerId), disziplinId))));
  return (teamId) => {
    const kader = gameState.rosters.filter((r) => r.teamId === teamId);
    return [...bedarf].some(([disziplinId, plaetze]) => kader.filter((r) => eignungVon(spielerJeId.get(r.playerId), disziplinId) >= (mittel.get(disziplinId) ?? 0)).length < plaetze);
  };
}

/** Die Angebote unserer KI-Klubs. */
function unsereWuensche(gameState: GameState, spielerJeId: ReadonlyMap<string, Player>): Array<ListenWunsch & { teamId: string }> {
  const teams = gameState.teams.filter((t) => steuertKiTeam(gameState, t.teamId));
  if (teams.length === 0) return [];
  const punkte = new Map<string, { n: number; pp: number }>();
  for (const e of buildSeasonPointsLedger(gameState, gameState.season.id).pointEntries) {
    if (e.seasonId !== gameState.season.id) continue;
    const bisher = punkte.get(e.playerId) ?? { n: 0, pp: 0 };
    punkte.set(e.playerId, { n: bisher.n + 1, pp: bisher.pp + e.points });
  }
  const leistungsRang = raenge(new Map([...punkte].filter(([, p]) => p.n >= KI_LISTE.mindestEinsaetze).map(([id, p]) => [id, p.pp / p.n])));
  const werte = new Map(gameState.rosters.map((r) => {
    const spieler = spielerJeId.get(r.playerId);
    return [r.id, spieler ? (preisVertragFuer(gameState, spieler, r).marketValue ?? 0) : 0] as const;
  }));
  const gehaltsRang = raenge(new Map(gameState.rosters.map((r) => [r.playerId, r.salary ?? 0])));
  const ueblich = median(gameState.rosters.flatMap((r) => ((werte.get(r.id) ?? 0) > 0 ? [(r.salary ?? 0) / werte.get(r.id)!] : [])));
  const luecke = lueckenPruefer(gameState, spielerJeId);
  const umZugang = new Set((gameState.seasonState.angebote ?? []).filter((a) => a.seasonId === gameState.season.id && (a.status === "offen" || a.status === "angenommen")).map((a) => a.kaeuferTeamId));
  return teams.flatMap((team) => {
    const entwicklung = nachwuchsSchutzIds(gameState, team.teamId); // Entwicklungsplaetze und, mit Regel `kiNachwuchs`, die Talente
    const plan = klubPlanVon(gameState, team.teamId);
    const klub: ListenKlub = {
      kasse: team.cash ?? 0,
      wunschKader: resolvePlannerRosterTargets(gameState, team.teamId).playerOpt,
      lust: gmVerkaufslust(gameState, team.teamId),
      ueblichesGehaltJeMw: ueblich,
      luecke: luecke(team.teamId),
      wunschspielerImBlick: umZugang.has(team.teamId) || (plan?.wuensche.some((w) => w.weg === "erst_verkaufen") ?? false),
      planAbgeben: new Set(plan?.kader.filter((z) => z.urteil === "abgeben").map((z) => z.playerId) ?? []),
      spieler: gameState.rosters.filter((r) => r.teamId === team.teamId && spielerJeId.has(r.playerId)).map((r) => ({
        activePlayerId: r.id,
        playerId: r.playerId,
        mw: werte.get(r.id) ?? 0,
        gehalt: r.salary ?? 0,
        rest: restSaisonenMitBruchteil(gameState, r),
        entwicklung: entwicklung.has(r.playerId),
        unverkaeuflich: istUnverkaeuflich(gameState, r.playerId) || istFrischVerlaengert(gameState, r.playerId) || haltefristSperrt(gameState, r.teamId, r.playerId),
        leistungsRang: leistungsRang.get(r.playerId) ?? null,
        gehaltsRang: gehaltsRang.get(r.playerId) ?? 0,
      })),
    };
    // KI_FEHLKAUF (lib/ai/ki-fehlkauf.ts): wer in dieser Saison als Fehlkauf abgegeben wird, bleibt bis zum Wechsel auf der Liste.
    const buch = gameState.seasonState.kiFehlkaufBuch;
    const fehlkauf = new Set(buch && buch.seasonId === gameState.season.id ? buch.liste.filter((e) => e.teamId === team.teamId).map((e) => e.playerId) : []);
    const fehlkaeufe: ListenWunsch[] = klub.spieler.filter((s) => fehlkauf.has(s.playerId)).map((s) => ({ activePlayerId: s.activePlayerId, playerId: s.playerId, grund: "fehlkauf", drang: KI_LISTE.fehlkaufDrang, preisAnteil: PREIS.fehlkauf }));
    // VERTRAGS_MITTE (lib/contracts/vertrags-mitte.ts): wen er nicht verlaengert, bietet er an, auch einen der Besten.
    const nichtVerlaengert = new Set(vertragsMitteAktivFuer(gameState) ? abgabeMerker(gameState).filter((e) => e.teamId === team.teamId).map((e) => e.playerId) : []);
    const offen: ListenWunsch[] = klub.spieler
      .filter((s) => nichtVerlaengert.has(s.playerId) && !fehlkauf.has(s.playerId) && !s.unverkaeuflich && s.rest != null && s.rest <= 1)
      .map((s) => ({ activePlayerId: s.activePlayerId, playerId: s.playerId, grund: "letztes-jahr", drang: KI_LISTE.nichtVerlaengertDrang, preisAnteil: PREIS["letztes-jahr"] }));
    // STARS_HALTEN (lib/market/stars-halten.ts): Stars, die nicht verlaengern, gehen mit zwei Saisons Vertrag zum vollen Preis.
    const stars: ListenWunsch[] = starVerkaeufe(gameState, team.teamId)
      .filter((v) => !fehlkauf.has(v.playerId))
      .map((v) => ({ ...v, grund: "star-verkauf", drang: KI_LISTE.starDrang, preisAnteil: PREIS["star-verkauf"] }));
    // KI_NOTBREMSE (lib/market/ki-notbremse.ts): teure Klubs geben alte Stars und im schwachen Winter teure Spieler ab.
    const frei = klub.spieler.length - resolvePlannerRosterTargets(gameState, team.teamId).playerMin;
    const bremse: ListenWunsch[] = notbremseAbgaben(gameState, team.teamId, klub.spieler, frei)
      .filter((v) => !fehlkauf.has(v.playerId) && !stars.some((w) => w.playerId === v.playerId) && !offen.some((w) => w.playerId === v.playerId))
      .map((v) => ({ ...v, grund: "notbremse", drang: KI_NOTBREMSE_WERTE.drang, preisAnteil: PREIS.notbremse }));
    const vorweg = new Set([...fehlkauf, ...offen.map((w) => w.playerId), ...stars.map((w) => w.playerId), ...bremse.map((w) => w.playerId)]);
    return [...fehlkaeufe, ...offen, ...stars, ...bremse, ...listenWuensche(klub).filter((w) => !vorweg.has(w.playerId))].map((w) => ({ ...w, teamId: team.teamId }));
  });
}

/** Die Angebote der Auslandsklubs (neutrale Manager, bis sie eigene haben). Nur, wenn man sie dort auch kaufen kann. */
function auslandsWuensche(gameState: GameState, spielerJeId: ReadonlyMap<string, Player>): Array<ListenWunsch & { teamId: string }> {
  const welt = gameState.schattenWelt;
  if (!welt || !auslandDirektkaufMoeglich(gameState)) return [];
  const saison = parseSeasonNumber(gameState.season.id);
  const vertraege = welt.teams.flatMap((klub) => klub.spieler.filter((v) => !v.lh));
  const mwVon = new Map(vertraege.map((v) => [v.p, marktwertFuer(gameState, spielerJeId.get(v.p))]));
  const punkte = new Map<string, number>();
  for (const v of vertraege) {
    const pp = schattenSpielerPp(gameState, v.p);
    if (pp && pp.einsaetze >= KI_LISTE.mindestEinsaetze) punkte.set(v.p, pp.schnitt);
  }
  const leistungsRang = raenge(punkte);
  const gehaltsRang = raenge(new Map(vertraege.map((v) => [v.p, v.g])));
  const ueblich = median(vertraege.flatMap((v) => ((mwVon.get(v.p) ?? 0) > 0 ? [v.g / mwVon.get(v.p)!] : [])));
  return welt.teams.flatMap((klub) =>
    listenWuensche({
      kasse: klub.kasse,
      wunschKader: Math.ceil(listenKaderZiel(gameState, klub.id)),
      lust: 1,
      ueblichesGehaltJeMw: ueblich,
      luecke: false,
      wunschspielerImBlick: false,
      spieler: klub.spieler.filter((v) => !v.lh && spielerJeId.has(v.p)).map((v) => ({
        activePlayerId: `ausland:${klub.id}:${v.p}`,
        playerId: v.p,
        mw: mwVon.get(v.p) ?? 0,
        gehalt: v.g,
        rest: Math.max(0, v.e - saison + 1),
        entwicklung: false,
        unverkaeuflich: false,
        leistungsRang: leistungsRang.get(v.p) ?? null,
        gehaltsRang: gehaltsRang.get(v.p) ?? 0,
      })),
    }).map((w) => ({ ...w, teamId: klub.id })),
  );
}

/** Gilt fuer diesen Spieltag die neue Liste? */
export function kiMarktListeGilt(gameState: GameState, matchdayId?: string | null): boolean {
  return transferlisteAktiv(gameState, matchdayId) && kiMarktListeAktivFuer(gameState, matchdayId);
}

/** Die Preisvorstellung in C: Anteil am Verkaufswert von heute; `null` = Preis offen. */
function preisVorstellung(gameState: GameState, teamId: string, activePlayerId: string, spieler: Player | undefined, anteil: number | null, geldnot: boolean): number | null {
  if (anteil == null || !spieler) return null;
  const sicht = istAuslandKlubId(teamId) ? sichtFuerVerein(gameState, teamId) : gameState;
  const platz = sicht.rosters.find((r) => r.id === activePlayerId);
  const vw = platz ? abloeseFuer(sicht, spieler, platz, { ohneStempel: true, ...(geldnot || inGeldnot(sicht, teamId) ? {} : { abgabedruck: 0 }) })?.richtpreis : null;
  return vw != null && vw > 0 ? r1(vw * anteil) : null;
}

/**
 * SPIELTAGSABSCHLUSS. Rein. Ersetzt alle KI-Eintraege durch die gerechneten Wuensche beider Welten; Menschen-Eintraege bleiben. Wer mit demselben
 * Grund draufbleibt, behaelt Datum und Preisvorstellung. Ohne Regel dieselbe Referenz.
 */
export function kiMarktListeAbschluss(gameState: GameState, matchdayId?: string | null): GameState {
  if (!kiMarktListeGilt(gameState, matchdayId)) return gameState;
  const bisher = alleTransferlisten(gameState);
  const altVon = new Map(bisher.map((e) => [`${e.teamId}|${e.activePlayerId}`, e]));
  const behalten = bisher.filter((e) => e.quelle === "mensch" || (!steuertKiTeam(gameState, e.teamId) && !istAuslandKlubId(e.teamId)));
  const spielerJeId = new Map(gameState.players.map((p) => [p.id, p] as const));
  // Wer unter seine Verkaufs-Obergrenze fiele (`listenKaderFrei`), bietet niemanden mehr an.
  const frei = new Map<string, boolean>();
  const hatPlatz = (teamId: string) => {
    let wert = frei.get(teamId);
    if (wert == null) frei.set(teamId, (wert = listenKaderFrei(gameState, teamId)));
    return wert;
  };
  const wuensche = [...unsereWuensche(gameState, spielerJeId), ...auslandsWuensche(gameState, spielerJeId)].filter((w) => w.grund === "fehlkauf" || hatPlatz(w.teamId));
  const neu: TransferlisteEintrag[] = wuensche.map((w) => {
    const alt = altVon.get(`${w.teamId}|${w.activePlayerId}`);
    const gleicherGrund = alt?.quelle === "ki" && alt.grund === w.grund;
    return {
      id: `transferliste-${w.teamId}-${w.activePlayerId}`,
      teamId: w.teamId,
      activePlayerId: w.activePlayerId,
      playerId: w.playerId,
      seasonId: alt?.seasonId ?? gameState.season.id,
      seit: alt ? alt.seit : (gameState.matchdayState.matchdayId ?? null),
      quelle: "ki" as const,
      grund: w.grund,
      drang: w.drang,
      chance: null,
      wunschpreis: gleicherGrund ? (alt.wunschpreis ?? null) : preisVorstellung(gameState, w.teamId, w.activePlayerId, spielerJeId.get(w.playerId), w.preisAnteil, w.grund === "geld" && w.drang >= KI_LISTE_GELDNOT_AB),
    };
  });
  // Die Chance, dass sich ein Kaeufer findet (Verkaufswege, dieselbe wie im Verkaufsfenster, gerechnet MIT der neuen Liste): sie entscheidet ueber Vermittler und Nachgeben.
  const unsereNeu = neu.filter((e) => !istAuslandKlubId(e.teamId));
  if (verkaufsWegeAktivFuer(gameState, matchdayId) && unsereNeu.length > 0) {
    const mitListe = { ...gameState, seasonState: { ...gameState.seasonState, transferliste: [...behalten, ...neu] } };
    const chancen = verkaufsChancen(mitListe, unsereNeu.map((e) => e.playerId));
    for (const e of unsereNeu) e.chance = chancen.get(e.playerId)?.vermittler ?? null;
  }
  const alle = [...behalten, ...neu];
  const marke = (e: TransferlisteEintrag) => `${e.id}|${e.quelle}|${e.grund ?? ""}|${e.drang ?? ""}|${e.chance ?? ""}|${e.wunschpreis ?? ""}`;
  const marken = new Set(bisher.map(marke));
  const gleich = alle.length === bisher.length && (gameState.seasonState.transferliste?.length ?? 0) === bisher.length && alle.every((e) => marken.has(marke(e)));
  return gleich ? gameState : { ...gameState, seasonState: { ...gameState.seasonState, transferliste: alle } };
}
