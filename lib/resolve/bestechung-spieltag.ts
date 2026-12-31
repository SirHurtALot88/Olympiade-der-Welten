/**
 * BESTECHUNG AM SPIELTAG (Schritt 2, Doku `docs/regeln/bestechung.md`): welche Faelle ein Spieltag hat, was davon der Motor bekommt
 * (Umschlag `formatByDisciplineId.bestechung`) und was beim Buchen passiert (Sperre, Strafe in den Liga-Topf).
 *
 * GEZEIGT = GEBUCHT: die Faelle werden aus dem Spielstand gerechnet, nie gewuerfelt. Gelesen werden nur Felder, die auch der Browser
 * fuer fremde Teams hat: die Charakterwerte hier OHNE die Attributboegen (`attributeSheetStats` fehlt im Browser bei fremden Klubs).
 */
import type { BestechungsEintrag, GameState } from "@/lib/data/olyDataTypes";
import { rechneBestechung, BESTECHUNG_DISZIPLINEN, CLIMBING_SCHIRI_AB_TEAMGROESSE, type BestechungsGelegenheit, type BestechungsSpieler, type Bestechungsfall } from "@/lib/bestechung/bestechung";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { persoenlichkeitVon } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { bestechungFuer } from "@/lib/resolve/bestechung";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import { climbingMauersturmUmschlag } from "@/lib/resolve/climbing-mauersturm";
import { DIRTY_SPORT_DISZIPLINEN, dirtySportAktivFuer } from "@/lib/resolve/dirty-sport";
import { verteileTopf, mitKasse } from "@/lib/resolve/karten-strafe-buchung";
import { leeresKartenKonto } from "@/lib/resolve/schiri-karten";
import { SCHIRI_POOL, SCHIRI_POOL_TDM, waehleSchiri } from "@/lib/resolve/schiri-kern";
import { schiriAktivFuer } from "@/lib/resolve/schiri-regel";
import { getLeagueOf } from "@/lib/season/league-split";

export type BestechungsSpieltagFall = Bestechungsfall & { teamId: string; name: string };

/** Ein Eintrag im Umschlag: Disziplin, Name, Ausgang, Zeitpunkt. */
export type BestechungsUmschlagFall = { d: string; n: string; a: Bestechungsfall["ausgang"]; w: Bestechungsfall["zeitpunkt"] };
export type BestechungsUmschlag = { bestechung?: { faelle: BestechungsUmschlagFall[]; schiri?: Record<string, string> } };

/** Disziplinen, deren Schiri der Motor namentlich zeigt: dort reist der Schiri der Rechnung mit. */
const MOTOR_SCHIRI = { tdm: SCHIRI_POOL_TDM, "time-trial": SCHIRI_POOL } as const;

const schiriGiltIn = (gameState: GameState, disziplinId: string, matchdayId: string | null) =>
  disziplinId === "tdm" || disziplinId === "time-trial"
    ? schiriAktivFuer(gameState, matchdayId)
    : DIRTY_SPORT_DISZIPLINEN.has(disziplinId) && dirtySportAktivFuer(gameState, matchdayId);

/** Was die frueheren Antworten an der Neigung eines Spielers aendern (1 zahlen+loben, 2 zahlen+verbieten, 3 nicht zahlen, 4 bestrafen). */
export const BESTECHUNG_NEIGUNG = { 1: 1.5, 2: 0.5, 3: 0.75, 4: 0.4 } as const;

/** Neigung eines Spielers aus dem Buch; eine Antwort zaehlt erst ab dem Spieltag danach (sonst aenderte sie eine schon gerechnete Arena). */
export function neigungAusBuch(buch: readonly BestechungsEintrag[], spielerId: string, seasonId: string, spieltag: number): number {
  return buch.reduce((n, f) => (f.spielerId === spielerId && f.antwort && (f.seasonId !== seasonId || (f.antwortAb ?? 0) < spieltag) ? n * BESTECHUNG_NEIGUNG[f.antwort] : n), 1);
}

/** Alle Faelle eines Spieltags, hoechstens einer je Team. Ohne die Regel (oder ohne Ereignis-Briefe, also ohne Erklaerung) leer. */
export function bestechungsFaelleFuer(gameState: GameState, matchdayId: string | null | undefined): BestechungsSpieltagFall[] {
  if (!matchdayId || !gameState?.seasonState || bestechungFuer(gameState, matchdayId) !== "neu" || !ereignisseAktivFuer(gameState)) return [];
  const seasonId = gameState.season.id;
  const gebucht = gameState.seasonState.bestechungsBuch?.faelle ?? [];
  const spieltagNr = (gameState.season.matchdayIds ?? []).indexOf(matchdayId) + 1;
  const spieler = new Map((gameState.players ?? []).map((p) => [p.id, p] as const));
  const zeilen = new Map((gameState.rosters ?? []).map((r) => [r.id, r] as const));
  const kaderZeile = new Map((gameState.rosters ?? []).map((r) => [r.playerId, r] as const));
  const mauersturm = Boolean(climbingMauersturmUmschlag(gameState, matchdayId).climbingMauersturm);
  const aus: BestechungsSpieltagFall[] = [];

  for (const entwurf of gameState.seasonState.lineupDrafts ?? []) {
    if (entwurf.matchdayId !== matchdayId || (entwurf.seasonId && entwurf.seasonId !== seasonId)) continue;
    const teamId = entwurf.teamId;
    const schonGebucht = gebucht.find((f) => f.seasonId === seasonId && f.matchdayId === matchdayId && f.teamId === teamId);
    if (schonGebucht) {
      aus.push({ ...schonGebucht, name: spieler.get(schonGebucht.spielerId)?.name ?? "" });
      continue;
    }
    const jeDisziplin = new Map<string, BestechungsSpieler[]>();
    for (const eintrag of entwurf.entries) {
      const d = eintrag.disciplineId;
      if (!BESTECHUNG_DISZIPLINEN.has(d) || !schiriGiltIn(gameState, d, matchdayId)) continue;
      const playerId = zeilen.get(eintrag.activePlayerId ?? "")?.playerId ?? eintrag.playerId;
      const p = playerId ? spieler.get(playerId) : undefined;
      if (!p) continue;
      const werte = persoenlichkeitVon({ ...p, attributeSheetStats: null }).werte;
      const gehaltC = resolvePlayerEconomyContract({ player: p, rosterEntry: kaderZeile.get(p.id) ?? null }).salary ?? 0;
      const liste = jeDisziplin.get(d) ?? [];
      liste.push({ id: p.id, fairness: werte.FAI, ehrgeiz: werte.EHR, betruegerisch: (p.traitsNegative ?? []).includes("Cheater"), gehaltC, neigung: neigungAusBuch(gebucht, p.id, seasonId, spieltagNr) });
      jeDisziplin.set(d, liste);
    }
    if (jeDisziplin.size === 0) continue;
    const saat = entwurf.saveId ?? "spiel";
    const gelegenheiten: BestechungsGelegenheit[] = [...jeDisziplin].sort(([a], [b]) => a.localeCompare(b)).map(([disziplinId, liste]) => ({
      disziplinId,
      schiri: waehleSchiri({ saat, disziplinId, spieltagId: matchdayId ?? "", pool: MOTOR_SCHIRI[disziplinId as keyof typeof MOTOR_SCHIRI] }),
      spieler: liste,
    }));
    const fall = rechneBestechung({
      saat,
      teamId,
      seasonId,
      matchdayId,
      bisherInSaison: gebucht.filter((f) => f.seasonId === seasonId && f.teamId === teamId).length,
      zuletztVerloren: false,
      teamGroesse: (d) => jeDisziplin.get(d)?.length ?? 0,
      gelegenheiten,
    });
    if (!fall) continue;
    // Mauersturm hat keine Unterbrechung am Schiri: dort faellt die Bestechung immer vor dem Anpfiff.
    const zeitpunkt = mauersturm && fall.disziplinId === "climbing" ? "vorher" : fall.zeitpunkt;
    aus.push({ ...fall, zeitpunkt, teamId, name: spieler.get(fall.spielerId)?.name ?? "" });
  }
  return aus;
}

/** Umschlag fuer den Motor. Nur Faelle, bei denen er etwas tun muss (Wirkung oder Anlass im Spiel); sonst `{}`. */
export function bestechungUmschlag(gameState: GameState, disziplin: string | null | undefined, matchdayId?: string | null): BestechungsUmschlag {
  if (!disziplin) return {};
  const md = matchdayId ?? gameState?.matchdayState?.matchdayId ?? null;
  const treffer = bestechungsFaelleFuer(gameState, md).filter((f) => (disziplin === "alle" || f.disziplinId === disziplin) && (f.ausgang === "wirkt" || f.zeitpunkt === "im-spiel"));
  if (!treffer.length) return {};
  const faelle = treffer.map((f) => ({ d: f.disziplinId, n: f.name, a: f.ausgang, w: f.zeitpunkt })).sort((a, b) => `${a.d}|${a.n}`.localeCompare(`${b.d}|${b.n}`));
  const schiri = Object.fromEntries(treffer.filter((f) => f.disziplinId in MOTOR_SCHIRI).map((f) => [f.disziplinId, f.schiriId]));
  return { bestechung: { faelle, ...(Object.keys(schiri).length ? { schiri } : {}) } };
}

type Vorschau = { disciplinePreviews: ReadonlyArray<{ disciplineId: string; karten?: ReadonlyArray<{ beutel?: boolean; spielerId: string }> | null }> };

/** Sperre fuer den Folgespieltag und doppelter Preis aus der Klubkasse in den Liga-Topf. */
function bestrafe<T extends GameState>(gameState: T, fall: BestechungsEintrag, matchdayId: string): T {
  const seasonId = gameState.season.id;
  const ids = gameState.season.matchdayIds ?? [];
  const naechster = ids[ids.indexOf(matchdayId) + 1] ?? null;
  const konto = gameState.seasonState.kartenKonto ?? leeresKartenKonto();
  const sperreSaisonId = naechster ? seasonId : null;
  const schon = konto.sperren.some((s) => s.spielerId === fall.spielerId && s.gebuchtSaisonId === seasonId && s.sperreSaisonId === sperreSaisonId && s.sperreMatchdayId === naechster);
  const sperren = schon ? konto.sperren : [...konto.sperren, { spielerId: fall.spielerId, grund: "bestechung" as const, gebuchtSaisonId: seasonId, gebuchtMatchdayId: matchdayId, sperreSaisonId, sperreMatchdayId: naechster }];

  const cent = fall.preisCent * 2;
  const kasse = new Map<string, number>();
  const dazu = (teamId: string, c: number) => kasse.set(teamId, (kasse.get(teamId) ?? 0) + c);
  const ligaVon = (teamId: string) => getLeagueOf(gameState, teamId) ?? "liga";
  const stand = gameState.seasonState.kartenStrafenStand ?? {};
  const topf = [...(stand.topf ?? [])];
  dazu(fall.teamId, -cent);
  verteileTopf(topf, dazu, gameState.teams.map((t) => t.teamId).filter((id) => ligaVon(id) === ligaVon(fall.teamId)), cent, seasonId, matchdayId);
  return {
    ...gameState,
    teams: mitKasse(gameState, kasse),
    seasonState: { ...gameState.seasonState, kartenKonto: { ...konto, sperren }, kartenStrafenStand: { ...stand, topf } },
  };
}

/**
 * NACH EINEM KOMPLETT GEWERTETEN SPIELTAG: die Faelle ins Buch (`seasonState.bestechungsBuch`), Aufgeflogene bestrafen, spaet Auffliegende
 * frueherer Spieltage nachholen. `vorher` ist der Stand vor dem Buchen (Aufstellungen wie im Motor), gebucht wird auf `gameState`.
 * Im Spiel Bestochenes zaehlt nur, wenn der Motor den Anlass gemeldet hat (`beutel` in den Karten der Vorschau). Idempotent.
 */
export function bucheBestechungNachSpieltag<T extends GameState>(gameState: T, vorher: GameState, preview: Vorschau, matchdayId: string): T {
  const seasonId = gameState.season.id;
  const buch = gameState.seasonState.bestechungsBuch?.faelle ?? [];
  const offen = buch.filter((f) => f.offen && !(f.seasonId === seasonId && f.matchdayId === matchdayId));
  const neu: BestechungsEintrag[] = [];
  for (const fall of bestechungsFaelleFuer(vorher, matchdayId)) {
    if (buch.some((f) => f.seasonId === seasonId && f.matchdayId === matchdayId && f.teamId === fall.teamId)) continue;
    const zeile = preview.disciplinePreviews.filter((d) => d.disciplineId === fall.disziplinId);
    if (!zeile.length) continue;
    if (fall.zeitpunkt === "im-spiel" && !zeile.some((d) => (d.karten ?? []).some((k) => k.beutel && k.spielerId === fall.spielerId))) continue;
    const { name: _name, ...rest } = fall;
    const amEnde = (gameState.season.matchdayIds ?? []).at(-1) === matchdayId;
    neu.push({ ...rest, seasonId, matchdayId, ...(fall.spaeterAufgeflogen && !amEnde ? { offen: true } : {}) });
  }
  if (!neu.length && !offen.length) return gameState;

  let stand: T = gameState;
  // Abgelaufene Uebertraege vom Saisonende entfernen, sonst galten sie in jeder Saison erneut.
  const konto = stand.seasonState.kartenKonto;
  if (konto) stand = { ...stand, seasonState: { ...stand.seasonState, kartenKonto: { ...konto, sperren: konto.sperren.filter((s) => !(s.grund === "bestechung" && s.sperreSaisonId === null && s.gebuchtSaisonId !== seasonId)) } } };
  for (const fall of neu) if (fall.ausgang === "auffliegt" || (fall.spaeterAufgeflogen && !fall.offen)) stand = bestrafe(stand, fall, matchdayId);
  for (const fall of offen) stand = bestrafe(stand, fall, matchdayId);
  // Nur die laufende und die vorige Saison behalten (Zaehlung und Kabinenbrief).
  const alle = [...buch.map((f) => (offen.includes(f) ? { ...f, offen: false } : f)), ...neu];
  const saisons = [...new Set(alle.map((f) => f.seasonId))].slice(-2);
  return { ...stand, seasonState: { ...stand.seasonState, bestechungsBuch: { faelle: alle.filter((f) => saisons.includes(f.seasonId)) } } };
}
