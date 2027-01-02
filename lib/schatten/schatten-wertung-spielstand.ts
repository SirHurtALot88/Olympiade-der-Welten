/**
 * SCHNELL-WERTUNG IM SPIELSTAND (T4, 20.12., Stempel `schattenWertung`): bindet den reinen Kern (`schatten-wertung.ts`) an den Spielstand und stellt die Lesefunktionen
 * fuer Tabelle, Ergebnisse und PP je Spieler bereit (Anzeige im Saisonstand, Teamprofil und Spielerprofil lesen nur diese Funktionen: gezeigt = gebucht).
 *
 * Aufruf: `schattenWertungNachSpieltag(gameState, matchdayId)` im Spieltagsabschluss (`lib/season/matchday-progress-service.ts`), IM Speicher und vor dem einen
 * Schreibvorgang des Spieltags, also ohne zusaetzliches Speichern. Ohne Welt, ohne Stempel "neu" oder ohne Spielplan-Eintrag gibt es denselben Spielstand zurueck;
 * ein Fehler kippt nie den Spieltagswechsel.
 */
import { ligaDesKlubs, stammDerWelt } from "@/lib/schatten/ausland-liga";
import { auslandsTrainingsFaktorFuer, auslandsTrainingsVerletzungsRisikoFuer } from "@/lib/verletzung/alters-training-risiko";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { tippAktiv, tippFreundeVon } from "@/lib/ereignisse/tipp-regel";
import { auslandsVerletzungenWirksam } from "@/lib/resolve/auslands-verletzungen";
import { siegPunkteFuer } from "@/lib/resolve/drei-punkte";
import { verletzungsFolgenAktivFuer } from "@/lib/resolve/verletzungs-folgen";
import { verletzungsKatalogFuer } from "@/lib/resolve/verletzungs-katalog";
import { schattenWertungFuer } from "@/lib/resolve/schatten-wertung";
import { buildSeasonFixtureSchedule } from "@/lib/season/season-fixture-schedule";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { referenzUnsererLiga, rechneSchattenSpieltag, plaetzeAusTabelle, type PpAnker, type WertungDisziplin, type WertungPaarung } from "./schatten-wertung";
import { SCHATTEN_KONTINENTE, SCHATTEN_STAMM } from "./schatten-spielstand";
import type { KontinentId, SchattenTeamStamm, SchattenWeltDaten, SchattenWertungDaten } from "./schatten-typen";

/** Eignung eines Spielers in einer Disziplin; fehlt sie, zaehlt die Gesamtstaerke (nie 0 ohne Grund). */
export function eignungVon(spieler: Pick<Player, "disciplineRatings" | "rating"> | undefined, disziplinId: string): number {
  if (!spieler) return 0;
  const e = spieler.disciplineRatings?.[disziplinId];
  if (typeof e === "number" && Number.isFinite(e)) return e;
  return typeof spieler.rating === "number" && Number.isFinite(spieler.rating) ? spieler.rating : 0;
}

const paarungenCache = new Map<string, Map<string, Map<number, WertungPaarung[]>>>();

/** Paarungen aller Spieltage einer Saison fuer ALLE Ligen der Welt; Schluessel `<Kontinent>-<Liga>`, danach der Spieltag (1 bis n). Rein und je Saison gemerkt. */
function paarungenDerSaison(gameState: Pick<GameState, "season">, welt: SchattenWeltDaten): Map<string, Map<number, WertungPaarung[]>> {
  const matchdayIds = gameState.season.matchdayIds ?? [];
  const stamm = stammDerWelt(SCHATTEN_STAMM, welt, parseSeasonNumber(gameState.season.id));
  const cacheKey = `${gameState.season.id}:${welt.teams.length}:${matchdayIds.length}:${welt.aufAbstieg ? stamm.map((s) => s.ligaStufe).join("") : ""}`;
  const gemerkt = paarungenCache.get(cacheKey);
  if (gemerkt) return gemerkt;
  const ergebnis = new Map<string, Map<number, WertungPaarung[]>>();
  const vorhanden = new Set(welt.teams.map((t) => t.id));
  for (const k of SCHATTEN_KONTINENTE.map((x) => x.id)) {
    const ids = (liga: 1 | 2) => stamm.filter((s) => s.kontinent === k && s.ligaStufe === liga && vorhanden.has(s.id)).map((s) => s.id);
    const liga1 = ids(1);
    const liga2 = ids(2);
    const { fixtures } = buildSeasonFixtureSchedule({ saveId: "schatten", seasonId: `${gameState.season.id}:${k}`, matchdayIds, leagueTeamIds: { liga1, liga2 } });
    for (const f of fixtures) {
      const stufe = f.leagueTier === "liga2" ? 2 : 1;
      const schluessel = `${k}-${stufe}`;
      const tage = ergebnis.get(schluessel) ?? new Map<number, WertungPaarung[]>();
      const tag = matchdayIds.indexOf(f.matchdayId) + 1;
      const liste = tage.get(tag) ?? [];
      liste.push({ a: f.homeTeamId, b: f.awayTeamId });
      tage.set(tag, liste);
      ergebnis.set(schluessel, tage);
    }
  }
  if (paarungenCache.size > 8) paarungenCache.clear();
  paarungenCache.set(cacheKey, ergebnis);
  return ergebnis;
}

/**
 * Rechnet den eben gebuchten Spieltag fuer alle Auslandsklubs. Rein; ohne aktive Regel, Welt oder Plan derselbe Spielstand. Idempotent je Spieltag.
 */
export function schattenWertungNachSpieltag(gameState: GameState, matchdayId: string): GameState {
  try {
    const welt = gameState.schattenWelt;
    if (!welt || gameState.scenarioMeta?.gameMode !== "battle") return gameState;
    if (schattenWertungFuer(gameState, matchdayId) !== "neu") return gameState;
    const eintrag = gameState.seasonState.disciplineSchedule?.find((e) => e.matchdayId === matchdayId);
    if (!eintrag) return gameState;
    const spieltag = (gameState.season.matchdayIds ?? []).indexOf(matchdayId) + 1;
    if (spieltag < 1) return gameState;
    const disziplinen: WertungDisziplin[] = [eintrag.discipline1, eintrag.discipline2]
      .filter((d): d is NonNullable<typeof d> => Boolean(d?.disciplineId))
      .map((d) => {
        const slots = d.playerCount ?? d.legacyScorePlayerCount ?? 0;
        return { id: d.disciplineId, slots, siegPunkte: siegPunkteFuer(gameState, matchdayId, slots) };
      })
      .filter((d) => d.slots > 0);
    if (disziplinen.length === 0) return gameState;

    const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
    const saison = parseSeasonNumber(gameState.season.id);
    const seed = `schnell:${gameState.season.id}`;
    // Anker: die Einsatzplaetze UNSERER Teams (Eignung aller Spieler im Kader, die besten je Disziplin zaehlen).
    const jeTeam = new Map<string, string[]>();
    for (const r of gameState.rosters) {
      const liste = jeTeam.get(r.teamId) ?? [];
      liste.push(r.playerId);
      jeTeam.set(r.teamId, liste);
    }
    const eignung = (spielerId: string, disziplinId: string) => eignungVon(spielerVon.get(spielerId), disziplinId);
    const ankerListe = referenzUnsererLiga([...jeTeam.values()], disziplinen, eignung, `${seed}:${spieltag}`);
    const anker = (d: WertungDisziplin): PpAnker | null => ankerListe[disziplinen.findIndex((x) => x.id === d.id)] ?? null;
    const alle = paarungenDerSaison(gameState, welt);
    const paarungen = new Map<string, readonly WertungPaarung[]>();
    for (const [liga, tage] of alle) paarungen.set(liga, tage.get(spieltag) ?? []);

    const neu = rechneSchattenSpieltag({
      welt,
      stamm: stammDerWelt(SCHATTEN_STAMM, welt, saison),
      stammVorsaison: stammDerWelt(SCHATTEN_STAMM, welt, welt.wertung?.saison),
      saison,
      plan: { spieltag, disziplinen },
      eignung,
      anker,
      paarungen,
      seed,
      ...(tippAktiv(gameState) ? { merken: new Set([...jeTeam.keys()].flatMap((teamId) => [...tippFreundeVon(gameState, teamId)])) } : {}),
      ...(auslandsVerletzungenWirksam(gameState, matchdayId) === "neu"
        ? {
            verletzungen: {
              spieltage: (gameState.season.matchdayIds ?? []).length,
              // Echte Verletzungen nur, wenn sie auch bei unseren Teams gelten (Stempel `verletzungsFolgen`): dieselbe Regel, dieselbe Tabelle.
              trainingsRisiko: (spielerId: string) => auslandsTrainingsVerletzungsRisikoFuer(gameState, spielerId, matchdayId),
              ...(verletzungsFolgenAktivFuer(gameState, matchdayId)
                ? { echte: (spielerId: string) => ({ health: spielerVon.get(spielerId)?.attributeSheetStats?.health, alter: alterVonSpieler(gameState, spielerId), trainingsFaktor: auslandsTrainingsFaktorFuer(gameState, spielerId, matchdayId), katalog: verletzungsKatalogFuer(gameState, matchdayId) }) }
                : {}),
            },
          }
        : {}),
    });
    return neu === welt ? gameState : { ...gameState, schattenWelt: neu };
  } catch {
    return gameState;
  }
}

// ---------------------------------------------------------------------------------------------
// Lesen: Tabelle, Ergebnisse, PP (EINE Quelle fuer jede Anzeige)
// ---------------------------------------------------------------------------------------------

export type SchattenTabellenZeile = {
  platz: number;
  klubId: string;
  index: number;
  kuerzel: string;
  name: string;
  /** Gespielte Duelle (zwei je Spieltag). */
  spiele: number;
  punkte: number;
  /** Bilanz wie bei uns: Siege mit 3 Punkten, Siege mit 2 Punkten, Remis, Niederlagen (3P-2P-U-N). */
  siege3: number;
  siege2: number;
  remis: number;
  niederlagen: number;
  verhaeltnis: number;
  /** Platz der Vorsaison in derselben Liga (nur ab Saison 2). */
  platzVorsaison: number | null;
  /** AUF-/ABSTIEG: "aufsteiger"/"absteiger" seit dieser Saison, "steigtAuf"/"steigtAb" nach ihrem Ende. */
  wechsel?: "aufsteiger" | "absteiger" | "steigtAuf" | "steigtAb" | null;
};

export function wechselVon(welt: GameState["schattenWelt"], klubId: string, saison: number): SchattenTabellenZeile["wechsel"] {
  for (const jahr of welt?.aufAbstieg ?? []) {
    if (jahr.saison === saison) {
      if (jahr.auf.includes(klubId)) return "steigtAuf";
      if (jahr.ab.includes(klubId)) return "steigtAb";
    }
  }
  const vorher = welt?.aufAbstieg?.find((j) => j.saison === saison - 1);
  return vorher?.auf.includes(klubId) ? "aufsteiger" : vorher?.ab.includes(klubId) ? "absteiger" : null;
}

/**
 * Die Wertung DIESER Saison. Nach dem Saisonwechsel liegt bis zum ersten gewerteten Spieltag noch die alte im Spielstand; wer anzeigt,
 * darf sie nicht als neue Saison ausgeben (Seiten-Check 22.12.).
 */
export function wertungDieserSaison(gameState: Pick<GameState, "schattenWelt" | "season">): SchattenWertungDaten | null {
  const w = gameState.schattenWelt?.wertung;
  return w && w.saison === parseSeasonNumber(gameState.season.id) ? w : null;
}

/** Tabelle EINER Liga (Kontinent und Stufe 1 oder 2); leer ohne Welt, ohne Stempel oder vor dem ersten gewerteten Spieltag. */
export function schattenTabelle(gameState: Pick<GameState, "schattenWelt" | "season">, kontinent: KontinentId, ligaStufe: 1 | 2): SchattenTabellenZeile[] {
  const w = wertungDieserSaison(gameState);
  if (!w || w.bisSpieltag < 1) return [];
  const saison = parseSeasonNumber(gameState.season.id);
  const zeilen = stammDerWelt(SCHATTEN_STAMM, gameState.schattenWelt, saison)
    .map((s, index) => ({ s, index }))
    .filter(({ s }) => s.kontinent === kontinent && s.ligaStufe === ligaStufe);
  const rohe = zeilen.map(({ s, index }) => {
    const z = w.tabelle[index] ?? [0, 0, 0, 0, 0, 0];
    return { s, index, z };
  });
  rohe.sort((x, y) => y.z[0]! - x.z[0]! || y.z[5]! - x.z[5]! || x.index - y.index);
  return rohe.map(({ s, index, z }, pos) => ({
    platz: pos + 1,
    klubId: s.id,
    index,
    kuerzel: s.kuerzel,
    name: s.name,
    spiele: z[1]! + z[2]! + z[3]! + z[4]!,
    punkte: z[0]!,
    siege3: z[1]!,
    siege2: z[2]!,
    remis: z[3]!,
    niederlagen: z[4]!,
    verhaeltnis: z[5]!,
    // Wer gewechselt ist, hat seinen Vorjahresplatz in der anderen Liga: dann steht statt der Zahl der Wechsel.
    platzVorsaison: ligaDesKlubs(gameState.schattenWelt, SCHATTEN_STAMM[index]!, saison - 1) === s.ligaStufe ? w.vorsaison?.platz[index] || null : null,
    wechsel: wechselVon(gameState.schattenWelt, s.id, saison),
  }));
}

export type SchattenErgebnis = { spieltag: number; disziplinNr: 0 | 1; heim: string; gast: string; verhaeltnis: number; gewinner: "heim" | "gast" | "remis" };

/** Alle Duelle eines Klubs in dieser Saison (Spieltag aufsteigend); `heim`/`gast` sind Klub-Kennungen. */
export function schattenErgebnisse(gameState: Pick<GameState, "schattenWelt" | "season">, klubId: string): SchattenErgebnis[] {
  const w = wertungDieserSaison(gameState);
  const idx = SCHATTEN_STAMM.findIndex((s) => s.id === klubId);
  if (!w || idx < 0) return [];
  const aus: SchattenErgebnis[] = [];
  for (let i = 0; i + 4 < w.duelle.length; i += 5) {
    const [spieltag, nr, a, b, v] = [w.duelle[i]!, w.duelle[i + 1]!, w.duelle[i + 2]!, w.duelle[i + 3]!, w.duelle[i + 4]!];
    if (a !== idx && b !== idx) continue;
    aus.push({ spieltag, disziplinNr: nr === 1 ? 1 : 0, heim: SCHATTEN_STAMM[a]!.id, gast: SCHATTEN_STAMM[b]!.id, verhaeltnis: v, gewinner: v > 0 ? "heim" : v < 0 ? "gast" : "remis" });
  }
  return aus;
}

export type SchattenSpielerPp = { summe: number; einsaetze: number; schnitt: number; bester: number };

/** PP-Saison eines Auslandsspielers auf derselben Skala wie bei uns; `null`, wenn er in dieser Saison noch nicht gespielt hat. */
export function schattenSpielerPp(gameState: Pick<GameState, "schattenWelt" | "season">, spielerId: string): SchattenSpielerPp | null {
  const w = wertungDieserSaison(gameState);
  const z = w?.spieler.find((x) => x[0] === spielerId);
  if (!z || z[2] < 1) return null;
  return { summe: z[1], einsaetze: z[2], schnitt: Math.round((z[1] / z[2]) * 100) / 100, bester: z[3] };
}

/** Plaetze der Klubs in der eigenen Liga (Index wie in `SCHATTEN_STAMM`), z. B. fuer den Vorjahresplatz im Teamprofil. */
export function schattenPlaetze(gameState: Pick<GameState, "schattenWelt" | "season">): number[] | null {
  const w = wertungDieserSaison(gameState);
  return w && w.bisSpieltag > 0 ? plaetzeAusTabelle(w.tabelle, stammDerWelt(SCHATTEN_STAMM, gameState.schattenWelt, w.saison)) : null;
}

/** Paarungen (Heim, Gast als Klub-Kennungen) einer Liga an einem Spieltag; leer ohne Welt. Gleicher Plan wie die Wertung (gezeigt = gebucht). */
export function schattenPaarungen(gameState: Pick<GameState, "season" | "schattenWelt">, kontinent: KontinentId, ligaStufe: 1 | 2, spieltag: number): readonly WertungPaarung[] {
  const welt = gameState.schattenWelt;
  if (!welt) return [];
  try {
    return paarungenDerSaison(gameState, welt).get(`${kontinent}-${ligaStufe}`)?.get(spieltag) ?? [];
  } catch {
    return [];
  }
}

export type { SchattenTeamStamm };
