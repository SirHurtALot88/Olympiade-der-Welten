/**
 * HERAUSFORDERUNGEN ZWISCHEN SPIELERN (02.01.2027; Teil „herausforderung“ der Regel `menschenRegel`, nur neue Spiele mit
 * Saisonkalender). Chris: „keine Ansagen […], sondern die Storylines organisch entstehen“. Regeln: docs/regeln/herausforderungen.md.
 *
 * Ein Spieler fordert einen Spieler des Tagesgegners in einer der zwei Disziplinen heraus. Ohne Anlass nichts, und der
 * Charakter entscheidet, ob und wen. Gewertet wird nach dem Spieltag: wer holt in der Disziplin mehr PP. NIE Punkte oder
 * Wertung, nur Fans (`seasonState.arena[team].stimmung`) und die Moral der zwei Spieler. Rein, ohne Zufall (Saat aus Saison,
 * Spieltag und Paarung), damit Anzeige, Buchung und Zeitung dasselbe lesen.
 */
import { istReinerKiKlub } from "@/lib/ai/ki-delegierte-transfers";
import { ergebnisseStehen } from "@/lib/ansage/ansage";
import { eintragVon, beziehungsWert, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState, HerausforderungAnlass, HerausforderungAusgang, HerausforderungEintrag, HerausforderungSeite, Player } from "@/lib/data/olyDataTypes";
import { bucheMoral } from "@/lib/ereignisse/anwenden";
import { isPlayerAvailabilityInjured } from "@/lib/fatigue/fatigue-injury-service";
import { mitGmBericht } from "@/lib/foundation/gm-bericht";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { slotsJeEinsatz } from "@/lib/foundation/siegpunkte-je-einsatz";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { wiedersehenLage } from "@/lib/klub/wiedersehen";
import { optimaleZuteilung } from "@/lib/lineups/einsatzliste-anzeige";
import { traitsVon } from "@/lib/market/kaderrolle";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { derbyGegnerAm } from "@/lib/rivalries/derby";
import { scoutFremdSichtFuer } from "@/lib/scouting/scout-fremd";
import { spanneMitte } from "@/lib/scouting/scout-spanne";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";

export const HERAUSFORDERUNG_TEIL = "herausforderung";

/** Startwerte aus dem freigegebenen Konzept (plan/ansagen-02-01). */
export const HERAUSFORDERUNG = {
  /** Bis so viele Punkte Unterschied in der Disziplin ist es „auf Augenhöhe“. */
  augenhoehe: 8,
  /** Ab so vielen Punkten nach oben ist es David gegen Goliath (nur die Wilden). */
  davidAb: 12,
  /** Ab so vielen Punkten Abstand ist eine Sensation 16 Fans wert. */
  riesenAbstand: 25,
  /** So viel von den PP des Großen ist „gut dagegengehalten“. */
  dagegenAnteil: 0.6,
  /** Anteil der Paarungen mit Anlass, die eine Herausforderung bekommen (Ziel: jeder Klub etwa jedes dritte Spiel). */
  quote: 100,
  /** Davon David gegen Goliath, wenn beides möglich ist. */
  davidQuote: 55,
  /** Nur Formkrise als Anlass: so oft entsteht trotzdem etwas (sonst klingt jede Geschichte gleich). */
  nurKriseQuote: 35,
  /** Derselbe Spieler frühestens nach so vielen Spieltagen wieder. */
  pause: 3,
  /** „Rücken stärken“. */
  staerkenFaktor: 1.5,
  /** „Bremsen“ kostet den eigenen Spieler so viel Moral. */
  bremsenMoral: -2,
} as const;

/** Je höher, desto eher wird dieser Anlass erzählt. Form ist häufig und darum leise. */
const ANLASS_GEWICHT: Record<HerausforderungAnlass, number> = {
  fehde: 7,
  revanche: 7,
  alterklub: 6,
  zeitung: 5,
  derby: 2,
  lauf: 3,
  nachbarn: 3,
  krise: 1,
};

const WILD = new Set(["egomaniac", "ambitious", "fearless", "gambler"]);
const NIE = new Set(["timid", "fainthearted", "relaxed", "lazy"]);

export type Wagemut = "nie" | "wild" | "normal";

/** „Der Charakter entscheidet“: wer ruhig oder bang ist, fordert niemanden, auch wenn er ehrgeizig ist. */
export function wagemut(player: Pick<Player, "traitsPositive" | "traitsNegative">): Wagemut {
  const t = traitsVon(player);
  if (t.some((x) => NIE.has(x))) return "nie";
  return t.some((x) => WILD.has(x)) ? "wild" : "normal";
}

export function saat(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  // Nachmischen: ähnliche Texte (nur die Spieltagsnummer anders) sollen nicht ähnlich würfeln.
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return h >>> 0;
}

export function herausforderungAktiv(gameState: GameState, matchdayId?: string | null): boolean {
  return menschenTeilAktiv(gameState, HERAUSFORDERUNG_TEIL, matchdayId) && kalenderFuer(gameState) != null;
}

export function herausforderungen(gameState: GameState): HerausforderungEintrag[] {
  return (gameState.seasonState.herausforderungen ?? []).filter((e) => e.seasonId === gameState.season.id);
}

export function herausforderungVon(gameState: GameState, teamId: string, matchdayId: string): HerausforderungEintrag | null {
  return herausforderungen(gameState).find((e) => e.matchdayId === matchdayId && (e.forderer.teamId === teamId || e.gefordert.teamId === teamId)) ?? null;
}

const seitenVon = (e: HerausforderungEintrag) => [e.forderer, e.gefordert] as const;

/** Stehen beide noch in ihrem Kader? Sonst ist die Geschichte hinfällig. */
export function herausforderungBesteht(gameState: GameState, e: HerausforderungEintrag): boolean {
  return seitenVon(e).every((s) => gameState.rosters.some((r) => r.teamId === s.teamId && r.playerId === s.playerId));
}

/* ------------------------------------------------------------------ Sicht */

/**
 * Was `sicht` (ein Klub) vom Disziplinwert weiß: eigene und offene Werte genau, Fremde im Scouting-Nebel nur die Mitte der
 * Spanne, `null` wenn gar nichts zu erkennen ist. So verrät „David gegen Goliath“ nie mehr als das eigene Scouting.
 */
export function sichtWert(gameState: GameState, sicht: string | null, player: Player, disciplineId: string): number | null {
  const fremd = sicht ? scoutFremdSichtFuer(gameState, sicht, player) : null;
  if (fremd) {
    const d = fremd.disziplinen[disciplineId];
    return d ? spanneMitte(d) : null;
  }
  const wert = player.disciplineRatings?.[disciplineId];
  return typeof wert === "number" && Number.isFinite(wert) ? wert : null;
}

/* ------------------------------------------------------------------ Anlässe */

type Einsatz = { matchdayId: string | null; playerId: string; disciplineId: string; points: number };

type Disziplin = { id: string; plaetze: number };

type Lage = {
  einsaetze: Einsatz[];
  /** PP je Spieler und Spieltag. */
  form: Map<string, Map<string, number>>;
  /** Platz in der Saison-Bestenliste je Disziplin (`disciplineId|playerId`). */
  platz: Map<string, number>;
};

function baueLage(gameState: GameState): Lage {
  const einsaetze: Einsatz[] = buildSeasonPointsLedger(gameState, gameState.season.id).pointEntries;
  const form = new Map<string, Map<string, number>>();
  const summen = new Map<string, Map<string, number>>();
  for (const e of einsaetze) {
    const tage = form.get(e.playerId) ?? form.set(e.playerId, new Map()).get(e.playerId)!;
    tage.set(e.matchdayId ?? "", (tage.get(e.matchdayId ?? "") ?? 0) + e.points);
    const liste = summen.get(e.disciplineId) ?? summen.set(e.disciplineId, new Map()).get(e.disciplineId)!;
    liste.set(e.playerId, (liste.get(e.playerId) ?? 0) + e.points);
  }
  const platz = new Map<string, number>();
  for (const [d, liste] of summen) {
    [...liste].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).forEach(([id], i) => platz.set(`${d}|${id}`, i + 1));
  }
  return { einsaetze, form, platz };
}

/** Die zwei letzten Auftritte gegen den eigenen Saisonschnitt. */
function formLage(gameState: GameState, lage: Lage, playerId: string): "krise" | "lauf" | null {
  const tage = lage.form.get(playerId);
  if (!tage || tage.size < 3) return null;
  const reihe = gameState.season.matchdayIds;
  const werte = [...tage].sort((a, b) => reihe.indexOf(a[0]) - reihe.indexOf(b[0])).map(([, pp]) => pp);
  const schnitt = werte.reduce((s, x) => s + x, 0) / werte.length;
  const zuletzt = werte.slice(-2);
  if (schnitt >= 0.8 && zuletzt.every((x) => x < schnitt * 0.75)) return "krise";
  return zuletzt.every((x) => x >= 1 && x > schnitt * 1.15) ? "lauf" : null;
}

function anlaesseFuer(gameState: GameState, lage: Lage, matchdayId: string, a: { teamId: string; player: Player }, b: { teamId: string; player: Player }, disciplineId: string): HerausforderungAnlass[] {
  const aus: HerausforderungAnlass[] = [];
  const beziehung = beziehungsWert(eintragVon(spielerBeziehungenVon(gameState), a.player.id, b.player.id));
  if (beziehung <= -10) aus.push("fehde");
  if (
    (gameState.seasonState.herausforderungen ?? []).some(
      (e) =>
        e.ergebnis &&
        ((e.forderer.playerId === a.player.id && e.gefordert.playerId === b.player.id && e.ergebnis.ausgang === "gefordert") ||
          (e.gefordert.playerId === a.player.id && e.forderer.playerId === b.player.id && e.ergebnis.ausgang === "forderer")),
    )
  ) {
    aus.push("revanche");
  }
  if (wiedersehenLage(gameState, a.player.id, b.teamId) || (gameState.transferHistory ?? []).some((t) => t.playerId === a.player.id && t.fromTeamId === b.teamId)) {
    aus.push("alterklub");
  }
  const davor = gameState.season.matchdayIds.indexOf(matchdayId);
  if ((gameState.seasonState.presse ?? []).some((p) => p.seasonId === gameState.season.id && p.playerId === b.player.id && p.spieltag === davor)) aus.push("zeitung");
  if (derbyGegnerAm(gameState, a.teamId, matchdayId) === b.teamId) aus.push("derby");
  const form = formLage(gameState, lage, a.player.id);
  if (form) aus.push(form);
  const pa = lage.platz.get(`${disciplineId}|${a.player.id}`);
  const pb = lage.platz.get(`${disciplineId}|${b.player.id}`);
  if (pa != null && pb != null && pa <= 60 && pb <= 60 && Math.abs(pa - pb) <= 3) aus.push("nachbarn");
  return aus;
}

/* ------------------------------------------------------------------ Entstehen */

type Kandidat = { forderer: { teamId: string; player: Player }; gefordert: { teamId: string; player: Player }; disciplineId: string; art: "augenhoehe" | "david"; abstand: number; anlaesse: HerausforderungAnlass[] };

const verletzteIds = (gameState: GameState) =>
  new Set((gameState.seasonState.playerAvailabilityState ?? []).filter((e) => isPlayerAvailabilityInjured(e)).map((e) => e.playerId));

/**
 * Wer voraussichtlich aufläuft: die beste gemeinsame Zuteilung der gesunden Spieler auf beide Disziplinen (jeder nur einmal,
 * wie die Gegner-Schätzung der Taktik). Wer seit zwei Spieltagen gar nicht lief, sitzt wohl draußen.
 */
function starter(gameState: GameState, lage: Lage, spieler: Map<string, Player>, verletzt: Set<string>, teamId: string, matchdayId: string, disziplinen: Disziplin[]): Map<string, Player[]> {
  const davor = gameState.season.matchdayIds.slice(0, gameState.season.matchdayIds.indexOf(matchdayId)).slice(-2);
  const liefen = (id: string) => davor.some((m) => lage.form.get(id)?.has(m));
  const alle = gameState.rosters.flatMap((r) => (r.teamId === teamId && !verletzt.has(r.playerId) ? (spieler.get(r.playerId) ?? []) : []));
  const aktiv = alle.filter((p) => liefen(p.id));
  const plaetze = disziplinen.reduce((s, d) => s + d.plaetze, 0);
  const kader = aktiv.length >= plaetze ? aktiv : alle;
  const slotKeys = disziplinen.flatMap((d, i) => Array.from({ length: d.plaetze }, (_, n) => `${i}-${n}`));
  const zuteilung = optimaleZuteilung({
    slotKeys,
    slotWerteJeSpieler: kader.map((p) => [p.id, slotKeys.map((slotKey) => ({ slotKey, projectedScore: p.disciplineRatings?.[disziplinen[Number(slotKey.split("-")[0])]!.id] ?? null }))] as const),
    nameVon: (id) => spieler.get(id)?.name ?? id,
  });
  const aus = new Map<string, Player[]>(disziplinen.map((d) => [d.id, []]));
  for (const slotKey of slotKeys) {
    const p = spieler.get(zuteilung.jeSlot.get(slotKey)?.id ?? "");
    if (p) aus.get(disziplinen[Number(slotKey.split("-")[0])]!.id)!.push(p);
  }
  return aus;
}

/** Alle erlaubten Herausforderungen einer Paarung, in beide Richtungen. */
function kandidaten(gameState: GameState, lage: Lage, matchdayId: string, paar: [string, string], ruht: Set<string>, disziplinen: Disziplin[], spieler: Map<string, Player>, verletzt: Set<string>): Kandidat[] {
  const aus: Kandidat[] = [];
  const mensch = paar.filter((id) => !istReinerKiKlub(gameState, id));
  const auf = new Map(paar.map((id) => [id, starter(gameState, lage, spieler, verletzt, id, matchdayId, disziplinen)] as const));
  for (const [a, b] of [paar, [paar[1], paar[0]] as const]) {
    // Gemessen wird mit dem Wissen des Menschen in der Paarung (bei zweien: des Forderers).
    const sicht = mensch.includes(a) ? a : (mensch[0] ?? null);
    for (const d of disziplinen) {
      const gegner = auf.get(b)!.get(d.id)!.filter((p) => !ruht.has(p.id));
      for (const player of auf.get(a)!.get(d.id)!) {
        const mut = wagemut(player);
        if (mut === "nie" || ruht.has(player.id)) continue;
        for (const ziel of gegner) {
          const eigen = sichtWert(gameState, sicht, player, d.id);
          const fremd = sichtWert(gameState, sicht, ziel, d.id);
          if (eigen == null || fremd == null) continue;
          const abstand = Math.round(fremd - eigen);
          const art = Math.abs(abstand) <= HERAUSFORDERUNG.augenhoehe ? "augenhoehe" : mut === "wild" && abstand >= HERAUSFORDERUNG.davidAb ? "david" : null;
          if (!art) continue;
          const forderer = { teamId: a, player };
          const gefordert = { teamId: b, player: ziel };
          const anlaesse = anlaesseFuer(gameState, lage, matchdayId, forderer, gefordert, d.id);
          if (anlaesse.length) aus.push({ forderer, gefordert, disciplineId: d.id, art, abstand: Math.max(0, abstand), anlaesse });
        }
      }
    }
  }
  return aus;
}

/** Erst die Art, dann der Anlass nach Gewicht, dann ein Fall dazu. */
function waehle(liste: Kandidat[], schluessel: string): { k: Kandidat; anlass: HerausforderungAnlass } | null {
  const david = liste.filter((k) => k.art === "david");
  const augen = liste.filter((k) => k.art === "augenhoehe");
  const pool = david.length && (!augen.length || saat(`${schluessel}|art`) % 100 < HERAUSFORDERUNG.davidQuote) ? david : augen;
  const anlaesse = [...new Set(pool.flatMap((k) => k.anlaesse))].sort();
  if (!anlaesse.length) return null;
  if (anlaesse.length === 1 && anlaesse[0] === "krise" && saat(`${schluessel}|krise`) % 100 >= HERAUSFORDERUNG.nurKriseQuote) return null;
  const summe = anlaesse.reduce((s, x) => s + ANLASS_GEWICHT[x], 0);
  let wurf = saat(`${schluessel}|anlass`) % summe;
  const anlass = anlaesse.find((x) => (wurf -= ANLASS_GEWICHT[x]) < 0)!;
  const faelle = pool.filter((k) => k.anlaesse.includes(anlass));
  return { k: faelle[saat(`${schluessel}|fall`) % faelle.length]!, anlass };
}

/** Die Antwort eines KI-Managers (oder des eigenen GM bei abgegebenem Bereich): meist gar keine. */
function gmAntwort(gameState: GameState, teamId: string, david: boolean, forderer: boolean, wurf: number): HerausforderungSeite["antwort"] {
  const gm = getTeamGeneralManager(gameState, teamId)?.profile;
  if (david && forderer && (gm?.harmony ?? 5) >= 7 && wurf % 100 < 40) return "bremsen";
  return (gm?.ambition ?? 5) >= 8 && wurf % 100 < 50 ? "staerken" : undefined;
}

/**
 * Lässt die Herausforderungen eines kommenden Spieltags entstehen, für KI und Menschen gleich. Höchstens eine je Paarung,
 * derselbe Spieler frühestens nach drei Spieltagen wieder. Jeder Spieltag wird nur einmal gezogen.
 */
export function erzeugeHerausforderungen(gameState: GameState, matchdayId: string): GameState {
  if (!herausforderungAktiv(gameState, matchdayId) || ergebnisseStehen(gameState, matchdayId)) return gameState;
  const schluessel = `${gameState.season.id}:${matchdayId}`;
  if (gameState.seasonState.herausforderungGezogen?.includes(schluessel)) return gameState;
  const plan = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
  const disziplinen = [plan?.discipline1, plan?.discipline2].flatMap((d) => {
    const plaetze = d ? (slotsJeEinsatz(gameState, matchdayId, d.disciplineId) ?? 0) : 0;
    return d && plaetze > 0 ? [{ id: d.disciplineId, plaetze }] : [];
  });
  const reihe = gameState.season.matchdayIds;
  const jetzt = reihe.indexOf(matchdayId);
  const ruht = new Set(
    herausforderungen(gameState)
      .filter((e) => jetzt - reihe.indexOf(e.matchdayId) < HERAUSFORDERUNG.pause)
      .flatMap((e) => seitenVon(e).map((s) => s.playerId)),
  );
  const lage = baueLage(gameState);
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const verletzt = verletzteIds(gameState);
  const neu: HerausforderungEintrag[] = [];
  const berichte: Array<{ teamId: string; playerId: string; antwort: NonNullable<HerausforderungSeite["antwort"]> }> = [];
  for (const f of (gameState.seasonState.schedule ?? []).filter((x) => x.matchdayId === matchdayId)) {
    if (f.homeTeamId === f.awayTeamId) continue;
    const paar = [f.homeTeamId, f.awayTeamId].sort() as [string, string];
    const wurfSchluessel = `${schluessel}|${paar.join("|")}`;
    if (saat(wurfSchluessel) % 100 >= HERAUSFORDERUNG.quote) continue;
    const wahl = waehle(kandidaten(gameState, lage, matchdayId, paar, ruht, disziplinen, spieler, verletzt), wurfSchluessel);
    if (!wahl) continue;
    const { k, anlass } = wahl;
    const seite = (s: Kandidat["forderer"], forderer: boolean): HerausforderungSeite => {
      const ki = istReinerKiKlub(gameState, s.teamId);
      const abgegeben = !ki && isBereichDelegiert(getTeamControlSettings(gameState, s.teamId), "ereignisse");
      const antwort = ki || abgegeben ? gmAntwort(gameState, s.teamId, k.art === "david", forderer, saat(`${wurfSchluessel}|${s.teamId}`)) : undefined;
      if (antwort && abgegeben) berichte.push({ teamId: s.teamId, playerId: s.player.id, antwort });
      return { teamId: s.teamId, playerId: s.player.id, ...(antwort ? { antwort } : {}) };
    };
    neu.push({ seasonId: gameState.season.id, matchdayId, disciplineId: k.disciplineId, anlass, art: k.art, abstand: k.abstand, forderer: seite(k.forderer, true), gefordert: seite(k.gefordert, false) });
    ruht.add(k.forderer.player.id);
    ruht.add(k.gefordert.player.id);
  }
  // Nur die laufende Saison merken; Revanchen lesen die alten Einträge, darum bleiben die gewerteten stehen.
  let stand: GameState = {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      herausforderungen: [...(gameState.seasonState.herausforderungen ?? []), ...neu],
      herausforderungGezogen: [...(gameState.seasonState.herausforderungGezogen ?? []).filter((x) => x.startsWith(`${gameState.season.id}:`)), schluessel],
    },
  };
  for (const b of berichte) {
    const name = spieler.get(b.playerId)?.name ?? "Dein Spieler";
    stand = mitGmBericht(stand, {
      teamId: b.teamId,
      matchdayId,
      art: "ansage",
      schluessel: "herausforderung",
      playerId: b.playerId,
      titel: b.antwort === "bremsen" ? `Dein GM hat ${name} gebremst` : `Dein GM stärkt ${name} den Rücken`,
      text: "Es geht um eine Herausforderung am nächsten Spieltag.",
    });
  }
  return stand;
}

/**
 * Wen ein KI-Klub an diesem Spieltag aufstellen will, weil er in einer Herausforderung steht (außer gebremst). Sonst verfielen
 * die meisten Duelle an der Rotation. Nur neue Spiele; die KI-Aufstellung ändert sich nur, wenn der Spieler sonst fehlte.
 */
export function herausforderungPflicht(gameState: GameState | null | undefined, teamId: string, matchdayId: string): { playerId: string; disciplineId: string } | null {
  if (!gameState || !herausforderungAktiv(gameState, matchdayId)) return null;
  const e = herausforderungVon(gameState, teamId, matchdayId);
  if (!e || e.forderer.antwort === "bremsen" || e.gefordert.antwort === "bremsen") return null;
  return { playerId: eigeneSeite(e, teamId).playerId, disciplineId: e.disciplineId };
}

/* ------------------------------------------------------------------ Manager */

function ersetze(gameState: GameState, alt: HerausforderungEintrag, neu: HerausforderungEintrag): GameState {
  return { ...gameState, seasonState: { ...gameState.seasonState, herausforderungen: (gameState.seasonState.herausforderungen ?? []).map((e) => (e === alt ? neu : e)) } };
}

const mitSeite = (e: HerausforderungEintrag, teamId: string, aendere: (s: HerausforderungSeite) => HerausforderungSeite): HerausforderungEintrag =>
  e.forderer.teamId === teamId ? { ...e, forderer: aendere(e.forderer) } : { ...e, gefordert: aendere(e.gefordert) };

const eigeneSeite = (e: HerausforderungEintrag, teamId: string) => (e.forderer.teamId === teamId ? e.forderer : e.gefordert);

/** Darf dieser Klub für den laufenden Spieltag noch eingreifen? Jeder nur beim eigenen Spieler, keiner wartet auf den anderen. */
export function herausforderungOffen(gameState: GameState, teamId: string, matchdayId = gameState.matchdayState?.matchdayId): boolean {
  if (!matchdayId || matchdayId !== gameState.matchdayState?.matchdayId || !herausforderungAktiv(gameState, matchdayId)) return false;
  if (gameState.seasonState.menschenGebucht?.includes(`${gameState.seasonState.seasonId}:${matchdayId}`) || ergebnisseStehen(gameState, matchdayId)) return false;
  const e = herausforderungVon(gameState, teamId, matchdayId);
  return Boolean(e && !eigeneSeite(e, teamId).zu);
}

export type HerausforderungSetzen = { ok: true; gameState: GameState } | { ok: false; fehler: "zu"; meldung: string };

/** „Rücken stärken“, „Bremsen“ oder wieder nichts (`null`). */
export function setzeHerausforderungAntwort(gameState: GameState, input: { teamId: string; matchdayId: string; antwort: "staerken" | "bremsen" | null }): HerausforderungSetzen {
  const e = herausforderungVon(gameState, input.teamId, input.matchdayId);
  if (!e || !herausforderungOffen(gameState, input.teamId, input.matchdayId)) return { ok: false, fehler: "zu", meldung: "Dafür ist es zu spät." };
  const neu = mitSeite(e, input.teamId, (s) => ({ teamId: s.teamId, playerId: s.playerId, ...(input.antwort ? { antwort: input.antwort } : {}) }));
  return { ok: true, gameState: ersetze(gameState, e, neu) };
}

/** Wer die Arena öffnet, sieht das Spiel: ab jetzt steht die Antwort. Ohne offene Herausforderung dieselbe Referenz. */
export function schliesseHerausforderung(gameState: GameState, teamId: string, matchdayId = gameState.matchdayState?.matchdayId): GameState {
  if (!matchdayId || matchdayId !== gameState.matchdayState?.matchdayId || !herausforderungAktiv(gameState, matchdayId)) return gameState;
  const e = herausforderungVon(gameState, teamId, matchdayId);
  if (!e || eigeneSeite(e, teamId).zu) return gameState;
  return ersetze(gameState, e, mitSeite(e, teamId, (s) => ({ ...s, zu: true })));
}

/* ------------------------------------------------------------------ Auswerten */

export type HerausforderungFolge = { fans: number; moral: number };

/** Was ein Ausgang einer Seite bringt (vor dem Spiel und beim Buchen dieselbe Tabelle). */
export function herausforderungFolge(
  e: Pick<HerausforderungEintrag, "art" | "abstand">,
  seite: "forderer" | "gefordert",
  ausgang: HerausforderungAusgang,
  gestaerkt: boolean,
): HerausforderungFolge {
  let fans = 0;
  let moral = 0;
  if (e.art === "augenhoehe") {
    if (ausgang === "forderer" || ausgang === "gefordert") fans = moral = ausgang === seite ? 3 : -3;
  } else if (seite === "forderer") {
    if (ausgang === "forderer") [fans, moral] = [e.abstand >= HERAUSFORDERUNG.riesenAbstand ? 16 : 10, 8];
    else if (ausgang === "dagegen") [fans, moral] = [2, 2];
    else if (ausgang === "gefordert") [fans, moral] = [-3, -3];
  } else if (ausgang === "forderer") {
    [fans, moral] = [-3, -4];
  }
  const f = gestaerkt ? HERAUSFORDERUNG.staerkenFaktor : 1;
  return { fans: fans * f, moral: moral * f };
}

/** Wer hat mehr PP in der Disziplin geholt? `null`, solange der Spieltag nicht gewertet ist. */
export function herausforderungAusgang(gameState: GameState, e: HerausforderungEintrag, einsaetze: readonly Einsatz[]): { ausgang: HerausforderungAusgang; pp: [number, number] } | null {
  if (e.forderer.antwort === "bremsen" || e.gefordert.antwort === "bremsen") return { ausgang: "gebremst", pp: [0, 0] };
  const tag = einsaetze.filter((x) => x.matchdayId === e.matchdayId);
  if (!tag.length) return null;
  const [a, b] = seitenVon(e).map((s) => {
    const eigene = tag.filter((x) => x.playerId === s.playerId && x.disciplineId === e.disciplineId);
    return eigene.length ? eigene.reduce((sum, x) => sum + x.points, 0) : null;
  });
  if (a == null || b == null) return { ausgang: "verfallen", pp: [a ?? 0, b ?? 0] };
  const ausgang: HerausforderungAusgang =
    a > b + 1e-9 ? "forderer" : e.art === "david" ? (a >= b * HERAUSFORDERUNG.dagegenAnteil && a > 0 ? "dagegen" : "gefordert") : b > a + 1e-9 ? "gefordert" : "remis";
  return { ausgang, pp: [a, b] };
}

/** Bucht die Herausforderungen eines gewerteten Spieltags (Fan-Stimmung je Klub, Moral der zwei Spieler). Jede nur einmal. */
export function bucheHerausforderungen(gameState: GameState, matchdayId: string): GameState {
  const offen = herausforderungen(gameState).filter((e) => e.matchdayId === matchdayId && !e.ergebnis);
  if (!offen.length) return gameState;
  const einsaetze: Einsatz[] = buildSeasonPointsLedger(gameState, gameState.season.id).pointEntries;
  let stand = gameState;
  for (const e of offen) {
    const urteil = herausforderungBesteht(gameState, e) ? herausforderungAusgang(gameState, e, einsaetze) : { ausgang: "verfallen" as const, pp: [0, 0] as [number, number] };
    if (!urteil) continue;
    const ergebnis = { ausgang: urteil.ausgang, ppForderer: urteil.pp[0], ppGefordert: urteil.pp[1] };
    for (const [rolle, s] of [["forderer", e.forderer], ["gefordert", e.gefordert]] as const) {
      const folge =
        urteil.ausgang === "gebremst"
          ? { fans: 0, moral: s.antwort === "bremsen" ? HERAUSFORDERUNG.bremsenMoral : 0 }
          : herausforderungFolge(e, rolle, urteil.ausgang, s.antwort === "staerken");
      const arena = stand.seasonState.arena?.[s.teamId];
      if (arena && folge.fans) {
        const neu = Math.min(100, Math.max(0, arena.stimmung + folge.fans));
        stand = { ...stand, seasonState: { ...stand.seasonState, arena: { ...stand.seasonState.arena, [s.teamId]: { ...arena, stimmung: neu } } } };
      }
      if (folge.moral) stand = bucheMoral(stand, [s.playerId], folge.moral);
    }
    stand = ersetze(stand, e, { ...e, ergebnis });
  }
  return stand;
}
