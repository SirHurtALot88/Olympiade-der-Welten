/**
 * ZWEI JA am Spielstand (28.12., Doku `docs/regeln/zwei-ja.md`): baut aus dem Spielstand die Fakten für `zwei-ja.ts` und fragt den Stempel.
 * Teil `zwei-ja` der Spur Menschen (nur neue Spiele, Rückweg `OLY_MENSCHEN_AUS=zwei-ja`). Nichts wird gespeichert; die teuren Ranglisten
 * liegen in WeakMaps am Kader-Array.
 */
import { bandZwischen, familieAktiv, familienWort } from "@/lib/beziehungen/familie";
import { FAMILIE_ZUG } from "@/lib/morale/freundschaft-moral";
import { einsaetzeDieserSaison } from "@/lib/morale/einsaetze-saison";
import { presseAnsehenPlaetze } from "@/lib/morale/presse-kern";
import { istWaehlerisch, LISTE_AUFSTAND } from "@/lib/morale/liste-aufstand";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { auslandVertragVon } from "@/lib/market/ausland-direktkauf";
import { beziehungFuer, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState, Player, RosterEntry, TeamIdentity } from "@/lib/data/olyDataTypes";
import { getFacilityLevel, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { klubBuchVon, klubWert } from "@/lib/klub/klub-buch";
import { getPlayerRosterStrength } from "@/lib/morale/player-morale-service";
import { persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { vertragsCharakterVon } from "@/lib/persoenlichkeit/vertrags-charakter";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { bucheBeziehungPaar } from "@/lib/beziehungen/spieler-beziehungen";
import { ereignisEintraege, istMerkliste } from "@/lib/ereignisse/buch";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";
import { ligaVonAusSpielstand } from "@/lib/season/liga-raenge";
import {
  entscheideKnapp,
  kartenScore,
  klubUrteil,
  spielerUrteil,
  type KlubFakten,
  type SpielerFakten,
  type ZweiJaUrteil,
} from "@/lib/wechsel/zwei-ja";
import { herzAktiv, herzZiehtZu } from "@/lib/wechsel/herz";

export const ZWEI_JA_TEIL = "zwei-ja";
export const ZWEI_JA_SPIELER_NEIN = "zwei_ja_spieler_nein";
export const ZWEI_JA_KLUB_NEIN = "zwei_ja_klub_nein";

/** Startdraft: hier gilt das doppelte Ja nicht (Festlegung 28.12.). */
export function imStartdraft(gameState: GameState): boolean {
  const draft = gameState.seasonState.ligaDraft;
  // Der Rückweg-Blocklauf (`OLY_LIGA_DRAFT_MODUS=block`) hat keinen `ligaDraft`, er ist nur an `leagueSetupStatus` erkennbar.
  if (gameState.seasonState.leagueSetupStatus === "in_progress") return true;
  return draft != null && draft.status !== "fertig";
}

export function zweiJaAktiv(gameState: GameState): boolean {
  return menschenTeilAktiv(gameState, ZWEI_JA_TEIL) && !imStartdraft(gameState);
}

type Index = {
  staerke: Map<string, number>;
  kader: Map<string, RosterEntry[]>;
  /** Rang 0..1 je Spieler (Niveau) und je Klub (Ansehen). */
  niveau: Map<string, number>;
  ansehen: Map<string, number>;
  /** Stärken aller Kaderspieler, aufsteigend (für Vereinslose). */
  alle: number[];
  players: Map<string, Player>;
  seasonId: string;
};

const INDIZES = new WeakMap<GameState["rosters"], Index>();
const STAERKE = new WeakMap<Player, number>();

function staerkeVon(player: Player, eintrag?: RosterEntry | null): number {
  if (eintrag) return getPlayerRosterStrength(player, eintrag);
  let s = STAERKE.get(player);
  if (s == null) STAERKE.set(player, (s = getPlayerRosterStrength(player, null)));
  return s;
}

/** Anteil der Werte darunter, 0..1. */
function rang01(sortiert: readonly number[], wert: number): number {
  if (sortiert.length < 2) return 0.5;
  let lo = 0;
  let hi = sortiert.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (sortiert[m]! < wert) lo = m + 1;
    else hi = m;
  }
  return Math.min(1, lo / (sortiert.length - 1));
}

function indexVon(gameState: GameState): Index {
  const da = INDIZES.get(gameState.rosters);
  if (da && da.seasonId === gameState.season.id) return da;
  const players = new Map(gameState.players.map((p) => [p.id, p] as const));
  const staerke = new Map<string, number>();
  const kader = new Map<string, RosterEntry[]>();
  for (const r of gameState.rosters) {
    const p = players.get(r.playerId);
    if (p) staerke.set(r.playerId, staerkeVon(p, r));
    const liste = kader.get(r.teamId);
    if (liste) liste.push(r);
    else kader.set(r.teamId, [r]);
  }
  const alle = [...staerke.values()].sort((a, b) => a - b);
  const niveau = new Map([...staerke].map(([id, s]) => [id, rang01(alle, s)] as const));

  // Ansehen: Stärke der besten 6, Liga und Tabellenplatz. Kein Dauerspeicher, nur Rang.
  const liga = ligaVonAusSpielstand(gameState);
  const tabelle = gameState.seasonState.standings ?? {};
  const punkte = new Map<string, number>();
  const stark = new Map(
    gameState.teams.map((t) => {
      const beste = (kader.get(t.teamId) ?? []).map((r) => staerke.get(r.playerId) ?? 0).sort((a, b) => b - a).slice(0, 6);
      return [t.teamId, beste.length ? beste.reduce((a, b) => a + b, 0) / beste.length : 0] as const;
    }),
  );
  const starkSortiert = [...stark.values()].sort((a, b) => a - b);
  const teamZahl = Math.max(2, gameState.teams.length);
  for (const t of gameState.teams) {
    const rang = tabelle[t.teamId]?.rank;
    const platz = rang != null && rang > 0 ? 1 - Math.min(1, (rang - 1) / (teamZahl - 1)) : 0.5;
    const oben = liga ? (liga(t.teamId) === "liga2" ? 0 : 1) : 0.5;
    punkte.set(t.teamId, 0.55 * rang01(starkSortiert, stark.get(t.teamId) ?? 0) + 0.3 * oben + 0.15 * platz);
  }
  const punkteSortiert = [...punkte.values()].sort((a, b) => a - b);
  const ansehen = new Map([...punkte].map(([id, v]) => [id, rang01(punkteSortiert, v)] as const));

  const index: Index = { staerke, kader, niveau, ansehen, alle, players, seasonId: gameState.season.id };
  INDIZES.set(gameState.rosters, index);
  return index;
}

const identitaet = (gameState: GameState, teamId: string): TeamIdentity | null => gameState.teamIdentities?.find((t) => t.teamId === teamId) ?? null;

const training = (gameState: GameState, teamId: string) =>
  gameState.seasonState.teamFacilities?.[teamId] ? getFacilityLevel(getTeamFacilityState(gameState, teamId), "training_center") : null;

const mindestKader = (gameState: GameState, teamId: string) => identitaet(gameState, teamId)?.playerMin ?? 0;

/** Freunde minus Rivalen eines Spielers in einem Kader (ohne ihn selbst). */
function umfeldVon(gameState: GameState, index: Index, playerId: string, teamId: string): { freunde: number; rivalen: number; familie: string | null } {
  const stand = spielerBeziehungenVon(gameState);
  let freunde = 0;
  let rivalen = 0;
  let familie: string | null = null;
  const mitFamilie = familieAktiv(gameState);
  if (stand || mitFamilie) {
    for (const r of index.kader.get(teamId) ?? []) {
      if (r.playerId === playerId) continue;
      const wert = beziehungFuer(stand, playerId, r.playerId);
      // Familie zaehlt vor der Stufe und zieht staerker als Freundschaft (2.1.); mit Zoff schreckt sie ab wie ein Rivale.
      const band = mitFamilie ? bandZwischen(playerId, r.playerId)?.band : undefined;
      if (band) {
        if (wert <= -10) rivalen += 1;
        else {
          freunde += FAMILIE_ZUG[band];
          familie ??= familienWort(playerId, r.playerId);
        }
      } else if (wert >= 30) freunde += 1;
      else if (wert <= -30) rivalen += 1;
    }
  }
  return { freunde, rivalen, familie };
}

/** Ansehen eines Klubs, beim Lesen um die laufende Presse gedrückt (der Index ist je Kader gemerkt und wüsste nichts davon). */
function ansehenVon(gameState: GameState, index: Index, teamId: string): number | null {
  const wert = index.ansehen.get(teamId);
  if (wert == null) return null;
  const plaetze = presseAnsehenPlaetze(gameState, teamId);
  return plaetze ? Math.max(0, wert - plaetze / Math.max(1, index.ansehen.size - 1)) : wert;
}

const waehlerischGedrueckt = (gameState: GameState, playerId: string, wert: number | null, bleiben: boolean) =>
  wert != null && !bleiben && istWaehlerisch(gameState, playerId) ? Math.max(0, wert - LISTE_AUFSTAND.waehlerisch) : wert;

function rangIn(index: Index, teamId: string, playerId: string, staerke: number): number {
  let rang = 1;
  for (const r of index.kader.get(teamId) ?? []) if (r.playerId !== playerId && (index.staerke.get(r.playerId) ?? 0) > staerke) rang += 1;
  return rang;
}

/** Gebuchte Spieltage seit dem letzten Abgang (Saisonlänge aus dem Spielplan); nie bei einem Klub = eine Saison. */
function ohneKlubSeit(gameState: GameState, playerId: string): number {
  const eintraege = gameState.transferHistory ?? [];
  const jeSaison = gameState.season.matchdayIds?.length || 20;
  for (let i = eintraege.length - 1; i >= 0; i--) {
    const e = eintraege[i]!;
    if (e.playerId !== playerId || e.toTeamId) continue;
    const saison = (id: string) => Number(/\d+/.exec(id)?.[0] ?? 0);
    const tag = (id: string | null | undefined) => Number(/\d+$/.exec(id ?? "")?.[0] ?? 0);
    return Math.max(0, (saison(gameState.season.id) - saison(e.seasonId)) * jeSaison + tag(gameState.matchdayState?.matchdayId) - tag(e.matchdayId));
  }
  return jeSaison;
}

export type ZweiJaAngebot = {
  playerId: string;
  teamId: string;
  /** Gehalt, das geboten wird, und was er laut Verhandlung verlangt (Marktpreis für diesen Klub). */
  gehaltNeu: number | null;
  gehaltMarkt: number | null;
  /** Ablöse, für die Klubseite. */
  abloese?: number | null;
  laufzeit?: number | null;
  /** Verlängerung beim heutigen Klub. */
  verlaengerung?: boolean;
};

/**
 * DAS WORT DES MANAGERS: gehaltene gegen gebrochene Zusagen (samt Abgängen wegen Wortbruch) verrechnet, zwischen −1,5 und +1.
 * Alles verblasst: diese Saison zählt voll, die vorige halb, ältere nicht mehr. „Neue werden teurer“, nicht „keiner kommt“.
 */
export function wortDesKlubs(gameState: GameState, teamId: string): number | null {
  const nummer = (id: string) => Number(/\d+/.exec(id)?.[0] ?? 0);
  const jetzt = nummer(gameState.season.id);
  const gewicht = (seasonId: string | null | undefined) => {
    const her = seasonId ? jetzt - nummer(seasonId) : 0;
    return her <= 0 ? 1 : her === 1 ? 0.5 : 0;
  };
  let netto = 0;
  for (const e of ereignisEintraege(gameState)) {
    if (e.teamId !== teamId || istMerkliste(e.zusage)) continue;
    if (e.zusage?.status === "gebrochen") netto -= gewicht(e.seasonId);
    else if (e.zusage?.status === "gehalten") netto += gewicht(e.seasonId);
  }
  for (const h of gameState.transferHistory ?? []) if (h.fromTeamId === teamId && h.abgang === "wort") netto -= gewicht(h.seasonId);
  return netto === 0 ? null : Math.max(-1.5, Math.min(1, netto));
}

export function spielerFaktenAus(gameState: GameState, a: ZweiJaAngebot): SpielerFakten | null {
  const index = indexVon(gameState);
  const player = index.players.get(a.playerId);
  if (!player) return null;
  const eintrag = gameState.rosters.find((r) => r.playerId === a.playerId) ?? null;
  const bleiben = Boolean(a.verlaengerung);
  // Ohne Kader bei uns: vereinslos oder (Auslandsklub) kein Datensatz. Im Ausland zählen nur Gründe mit Daten.
  const heutig = eintrag && eintrag.teamId !== a.teamId ? eintrag.teamId : bleiben ? a.teamId : null;
  const staerke = index.staerke.get(a.playerId) ?? staerkeVon(player);
  // Bei einem Auslandsklub: nur sein Gehalt ist bekannt; er ist nicht vereinslos.
  const ausland = !eintrag ? auslandVertragVon(gameState, a.playerId) : null;
  const klubPaare = klubBuchVon(gameState)?.paare[a.playerId] ?? null;
  const paarNeu = klubPaare?.[a.teamId] ?? null;
  const paarJetzt = heutig ? (klubPaare?.[heutig] ?? null) : null;
  const liga = ligaVonAusSpielstand(gameState);
  const moral = heutig ? (gameState.playerMoraleState ?? []).find((m) => m.playerId === a.playerId && m.teamId === heutig)?.morale : null;
  const neu = umfeldVon(gameState, index, a.playerId, a.teamId);
  const jetzt = heutig && !bleiben ? umfeldVon(gameState, index, a.playerId, heutig) : null;
  const alter = alterVonSpieler(gameState, a.playerId);

  let ueberholtVon: string | null = null;
  if (bleiben && eintrag) {
    for (const r of index.kader.get(a.teamId) ?? []) {
      if (r.playerId !== a.playerId && (index.staerke.get(r.playerId) ?? 0) < staerke * 0.9 && (r.salary ?? 0) > (eintrag.salary ?? 0) * 1.15) {
        ueberholtVon = index.players.get(r.playerId)?.name ?? null;
        break;
      }
    }
  }

  // Einsätze beim heutigen Klub (nur laufende Saison, ab 5 gebuchten Spieltagen).
  const form = (gameState.playerFormState ?? []).find((z) => z.playerId === a.playerId);
  const gebucht = gebuchteSpieltage(gameState);
  const einsaetze = einsaetzeDieserSaison(form, gameState.season.id);
  const einsatzAnteil = heutig && einsaetze != null && gebucht >= 5 ? Math.min(1, einsaetze / gebucht) : null;
  const imZiel = (index.kader.get(a.teamId) ?? []).filter((r) => r.playerId !== a.playerId).map((r) => index.staerke.get(r.playerId) ?? 0).sort((x, y) => y - x);
  const sechster = imZiel[5];

  return {
    einsatzAnteil,
    bankVerdient: sechster != null && staerke < sechster * 0.9,
    modus: bleiben ? "bleiben" : "wechsel",
    wesen: persoenlichkeitVon(player).werte,
    alter,
    gehaltNeu: a.gehaltNeu,
    gehaltMarkt: a.gehaltMarkt,
    gehaltJetzt: !bleiben && heutig ? (eintrag?.salary ?? null) : (ausland?.vertrag.g ?? null),
    rangNeu: index.kader.has(a.teamId) ? rangIn(index, a.teamId, a.playerId, staerke) : null,
    rangJetzt: heutig && !bleiben ? rangIn(index, heutig, a.playerId, staerke) : null,
    ueberholtVon,
    // Nach einem ausgesessenen Aufstand sieht er jeden NEUEN Klub etwas kleiner (nie ein pauschales Nein).
    ansehenNeu: waehlerischGedrueckt(gameState, a.playerId, ansehenVon(gameState, index, a.teamId), bleiben),
    ansehenJetzt: heutig ? ansehenVon(gameState, index, heutig) : null,
    niveau: index.niveau.get(a.playerId) ?? rang01(index.alle, staerke),
    ligaNeu: (liga?.(a.teamId) ?? null) as "liga1" | "liga2" | null,
    heimatklub: paarNeu != null && klubWert(paarNeu) >= 40,
    karriereende: alter != null && alter >= 32,
    herz: herzZiehtZu(gameState, a.playerId, a.teamId, bleiben),
    weltenbummler: herzAktiv(gameState) && vertragsCharakterVon(player) === "weltenbummler",
    ohneKlubSeit: !eintrag && !ausland ? ohneKlubSeit(gameState, a.playerId) : null,
    trainingNeu: training(gameState, a.teamId),
    trainingJetzt: heutig && !bleiben ? training(gameState, heutig) : null,
    bindungNeu: paarNeu ? klubWert(paarNeu) : null,
    bindungJetzt: paarJetzt && !bleiben ? klubWert(paarJetzt) : null,
    freundeNeu: neu.freunde - neu.rivalen,
    familieNeu: neu.familie,
    freundeJetzt: jetzt ? jetzt.freunde - jetzt.rivalen : null,
    saisonsAmOrt: bleiben ? (paarNeu?.s ?? null) : (paarJetzt?.s ?? null),
    moral: moral ?? null,
    wort: wortDesKlubs(gameState, a.teamId),
  };
}

export function klubFaktenAus(gameState: GameState, a: ZweiJaAngebot): KlubFakten | null {
  const index = indexVon(gameState);
  const player = index.players.get(a.playerId);
  const team = gameState.teams.find((t) => t.teamId === a.teamId);
  if (!player || !team) return null;
  const id = identitaet(gameState, a.teamId);
  const kader = (index.kader.get(a.teamId) ?? []).filter((r) => r.playerId !== a.playerId);
  const staerke = index.staerke.get(a.playerId) ?? staerkeVon(player);
  const rang = rangIn(index, a.teamId, a.playerId, staerke);
  const bedarf = kader.length === 0 ? 3 : rang <= 3 ? 3 : rang <= 6 ? 2 : rang <= Math.ceil(kader.length / 2) ? 1 : rang <= 10 ? -0.5 : -2;
  const preis = (a.abloese ?? 0) + (a.gehaltNeu ?? 0);
  const umfeld = umfeldVon(gameState, index, a.playerId, a.teamId);
  const paar = klubBuchVon(gameState)?.paare[a.playerId]?.[a.teamId] ?? null;
  const konto = gameState.seasonState.kartenKonto?.spieler[a.playerId];
  const jetzt = Number(/\d+/.exec(gameState.season.id)?.[0] ?? 0);
  const bleiben = Boolean(a.verlaengerung);
  return {
    // Beim eigenen Spieler hat der Klub Bedarf und Preis schon bei der Verlängerung gerechnet.
    bedarf: bleiben ? null : bedarf,
    preisAnteil: bleiben ? null : preis > 0 ? (team.cash > 0 ? preis / team.cash : 1) : null,
    alter: alterVonSpieler(gameState, a.playerId),
    laufzeit: a.laufzeit ?? null,
    harmonie: id?.harmony ?? null,
    manieren: id?.manners ?? null,
    wesen: persoenlichkeitVon(player).werte,
    freunde: umfeld.freunde,
    rivalen: umfeld.rivalen,
    frueher: paar && paar.weg != null ? klubWert(paar) : null,
    karten: konto
      ? kartenScore(Object.entries(konto.saisons).map(([sid, z]) => ({ alterSaisons: jetzt - Number(/\d+/.exec(sid)?.[0] ?? jetzt), ...z })))
      : null,
    luecke: kader.length < mindestKader(gameState, a.teamId),
  };
}

export type ZweiJaPruefung = {
  spieler: ZweiJaUrteil;
  klub: ZweiJaUrteil;
  /** Endergebnis des Spielers (knapp ist je Paar und Saison entschieden). */
  spielerJa: boolean;
  klubJa: boolean;
};

/**
 * Beide Seiten für ein Angebot. `null`, wenn die Regel nicht gilt (dann ändert sich nichts).
 * Der Markt friert nicht ein: wer unter dem Mindestkader liegt, bekommt Vereinslose immer.
 */
export function pruefeZweiJa(gameState: GameState, a: ZweiJaAngebot): ZweiJaPruefung | null {
  if (!zweiJaAktiv(gameState)) return null;
  const sf = spielerFaktenAus(gameState, a);
  const kf = klubFaktenAus(gameState, a);
  if (!sf || !kf) return null;
  const spieler = spielerUrteil(sf);
  const klub = klubUrteil(kf);
  const saat = `${a.playerId}|${a.teamId}|${gameState.season.id}`;
  const notfall = kf.luecke && sf.ohneKlubSeit != null;
  return {
    spieler,
    klub,
    spielerJa: notfall || entscheideKnapp(spieler, saat),
    // Die KI hat den Kandidaten schon gewählt: nur ein klares Nein hält sie auf.
    klubJa: kf.luecke || klub.antwort !== "nein",
  };
}

/** Kurzfassung für Vorschauen und Anzeige: nur Antwort und die stärksten Gründe (nichts davon wird gespeichert). */
export type ZweiJaAnzeige = {
  spieler: Pick<ZweiJaUrteil, "antwort" | "satz"> & { gruende: Array<{ satz: string; dafuer: boolean; staerke: number }> };
  klub: Pick<ZweiJaUrteil, "antwort" | "satz" | "noGo"> & { gruende: Array<{ satz: string; dafuer: boolean; staerke: number }> };
  spielerJa: boolean;
  klubJa: boolean;
};

const kurz = (u: ZweiJaUrteil) => u.staerkste.map((g) => ({ satz: g.satz, dafuer: g.balken > 0, staerke: Math.max(1, Math.min(3, Math.round(Math.abs(g.balken)))) }));

export function zweiJaAnzeige(p: ZweiJaPruefung): ZweiJaAnzeige {
  return {
    spieler: { antwort: p.spieler.antwort, satz: p.spieler.satz, gruende: kurz(p.spieler) },
    klub: { antwort: p.klub.antwort, satz: p.klub.satz, noGo: p.klub.noGo, gruende: kurz(p.klub) },
    spielerJa: p.spielerJa,
    klubJa: p.klubJa,
  };
}

/**
 * Für einen Kauf: Sperrgründe und Hinweise. Ein Mensch hat die Klubseite selbst in der Hand: er wird gewarnt (No-Go), nicht gesperrt.
 * KI-Klubs sagen auch als Klub nein. `null`, wenn die Regel nicht gilt.
 */
export function zweiJaFuerKauf(
  gameState: GameState,
  a: ZweiJaAngebot & { mensch: boolean },
): { sperren: string[]; hinweise: string[]; anzeige: ZweiJaAnzeige } | null {
  const p = pruefeZweiJa(gameState, a);
  if (!p) return null;
  const sperren: string[] = [];
  const hinweise: string[] = [];
  if (!p.spielerJa) sperren.push(ZWEI_JA_SPIELER_NEIN);
  if (!p.klubJa && !a.mensch) sperren.push(ZWEI_JA_KLUB_NEIN);
  if (p.klub.noGo && a.mensch) hinweise.push("zwei_ja_nogo");
  return { sperren, hinweise, anzeige: zweiJaAnzeige(p) };
}

/** So viel Reibung bucht ein Kartensammler je Mitspieler (sichtbar ab -10, verblasst je Saison). */
export const ZWEI_JA_NOGO_REIBUNG = -12;

/** Ein Mensch holt ihn trotz No-Go: die Kabine fremdelt. Reine Buchung in den Spieler-Beziehungen, ohne deren Stand passiert nichts. */
export function verbucheNoGo<T extends GameState>(gameState: T, playerId: string, teamId: string): T {
  const stand = gameState.seasonState.spielerBeziehungen;
  if (!stand) return gameState;
  let neu = stand;
  for (const r of gameState.rosters) {
    if (r.teamId !== teamId || r.playerId === playerId) continue;
    neu = bucheBeziehungPaar(neu, playerId, r.playerId, { laufend: ZWEI_JA_NOGO_REIBUNG }, { laufend: ZWEI_JA_NOGO_REIBUNG });
  }
  return { ...gameState, seasonState: { ...gameState.seasonState, spielerBeziehungen: neu } };
}

/** Nur die Spielerseite, für Klubs ohne Datensatz bei uns (Ausland): was fehlt, zählt nicht. */
export function spielerSagtJa(gameState: GameState, a: ZweiJaAngebot): boolean {
  if (!zweiJaAktiv(gameState)) return true;
  const fakten = spielerFaktenAus(gameState, a);
  return !fakten || entscheideKnapp(spielerUrteil(fakten), `${a.playerId}|${a.teamId}|${gameState.season.id}`);
}
