/**
 * DIE ASSISTENTIN DENKT MIT (27.12.; Chris: „erinnern, vor dem Spieltag warnen, Anfragen sortieren“). Rein, Browser und Server.
 *
 * Sie weiß nur, was der Mensch selbst sehen kann: eigener Kader (Müdigkeit, Verletzung, Disziplinwerte), Spielplan, Tabelle,
 * eigene Zusagen, eigenes Sponsorziel, eigene Verträge und die Anfragen an den eigenen Klub. Nichts über ein Karriereende.
 * Höchstens EIN großer Satz je Woche; „Lass mal“ und „So machen“ lassen sie bis zur nächsten Woche ruhen (außer es brennt).
 */
import { assistentFuer, mitAssistentStand, assistentWocheNr } from "@/lib/assistent/assistent-stand";
import { loeschePausenMarken, pausenMarkenFuer, setzePausenMarke, sollPausieren } from "@/lib/assistent/pausen-marke";
import type { GameState, LineupDraft, Player } from "@/lib/data/olyDataTypes";
import { angeboteAnVerkaeufer, angeboteDerSaison } from "@/lib/market/angebot-lesen";
import { istGelistet } from "@/lib/market/transferliste";
import { einsatzVersprechenFuer } from "@/lib/morale/einsatz-versprechen";
import { getPlayerDisplayMarketValue } from "@/lib/foundation/player-display-market-value";
import { auslandsAngeboteFuerTeam } from "@/lib/schatten/auslands-lesen";
import { getPlayerAvailabilityView } from "@/lib/fatigue/fatigue-injury-service";
import { derbyGegnerAm } from "@/lib/rivalries/derby";
import { getSeasonDisciplineScheduleEntry } from "@/lib/season/season-discipline-schedule";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { sterneKurzstand } from "@/lib/sponsors/sponsor-sterne-uebersicht";
import { UEBERLASTUNG_SCHWELLE } from "@/lib/training/spieltag-training";

/** Tabellenplatz, bis zu dem ein Gegner „stark“ ist (erst nach zwei gewerteten Spieltagen). */
export const STARKER_GEGNER_BIS_RANG = 3;
/** So viele Spieltag-Wochen voraus liest sie. */
export const VORAUS_WOCHEN = 3;
const ERNSTE_ANFRAGEN = 2;

export type HinweisAktion = { art: "pausieren"; playerId: string; matchdayId: string } | { art: "markt" };

export type Hinweis = {
  schluessel: string;
  /** Darf auch in einer Woche kommen, in der schon etwas anderes abgetan wurde. */
  brennt: boolean;
  satz: string;
  /** Der Grund in Zahlen, klein darunter. */
  grund: string;
  aktion: HinweisAktion | null;
  playerId?: string;
  einspringer?: string;
};

export type AnfrageZeile = { angebotId: string; playerId: string; name: string; klub: string; betrag: number; marktwert: number; ausland?: boolean };
export type Anfragen = { gesamt: number; ernste: AnfrageZeile[]; abgesagt: AnfrageZeile[] };
export type Erinnerung = { schluessel: string; text: string; playerId?: string };

type Spieltag = {
  matchdayId: string;
  abstand: number;
  disziplinen: Array<{ id: string; name: string; plaetze: number }>;
  derby: boolean;
  stark: boolean;
};

const komma = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const wann = (abstand: number) => (abstand <= 0 ? "heute" : abstand === 1 ? "nächste Woche" : `in ${["", "", "zwei", "drei", "vier", "fünf"][abstand] ?? abstand} Wochen`);

/** Die nächsten Spieltage ab der laufenden Woche, aus Kalender, Spielplan und Tabelle. */
function kommendeSpieltage(gameState: GameState, teamId: string): Spieltag[] {
  const kalender = kalenderFuer(gameState);
  if (!kalender) return [];
  const gewertet = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === gameState.season.id && r.status === "preview_applied")
      .map((r) => r.matchdayId),
  );
  return kalender.wochen
    .filter((w) => w.art === "spieltag" && w.matchdayId && w.nr >= kalender.aktuell.nr && !gewertet.has(w.matchdayId))
    .slice(0, VORAUS_WOCHEN)
    .map((w) => {
      const matchdayId = w.matchdayId!;
      const plan = getSeasonDisciplineScheduleEntry(gameState, matchdayId);
      const paarung = (gameState.seasonState.schedule ?? []).find((f) => f.matchdayId === matchdayId && (f.homeTeamId === teamId || f.awayTeamId === teamId));
      const gegnerId = paarung ? (paarung.homeTeamId === teamId ? paarung.awayTeamId : paarung.homeTeamId) : null;
      const rang = gegnerId ? gameState.seasonState.standings?.[gegnerId]?.rank : null;
      return {
        matchdayId,
        abstand: w.nr - kalender.aktuell.nr,
        disziplinen: [plan?.discipline1, plan?.discipline2].flatMap((d) =>
          d?.disciplineId
            ? [{ id: d.disciplineId, name: gameState.disciplines.find((x) => x.id === d.disciplineId)?.name ?? d.disciplineId, plaetze: d.playerCount ?? 0 }]
            : [],
        ),
        // Ohne Team-Profile (Minimalstände) gibt es keine Derby-Erkennung.
        derby: gameState.teamIdentities != null && derbyGegnerAm(gameState, teamId, matchdayId) != null,
        stark: gewertet.size >= 2 && rang != null && rang <= STARKER_GEGNER_BIS_RANG,
      };
    });
}

type Mann = { player: Player; fatigue: number; verletztBis: number | null };

function kader(gameState: GameState, teamId: string, matchdayId: string): Mann[] {
  const ids = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const verletzt = new Map<string, number>();
  for (const e of gameState.seasonState.playerAvailabilityState ?? []) {
    if (e.teamId !== teamId || e.injuryStatus !== "injured") continue;
    const bis = gameState.season.matchdayIds.indexOf(e.injuryUntilMatchday ?? "");
    verletzt.set(e.playerId, bis < 0 ? Number.MAX_SAFE_INTEGER : bis);
  }
  return gameState.players
    .filter((p) => ids.has(p.id))
    // Dieselbe Erschöpfung, die die Taktik-Seite zeigt.
    .map((player) => ({
      player,
      fatigue: Math.round(getPlayerAvailabilityView(gameState, player.id, teamId, matchdayId).fatigue ?? player.fatigue ?? 0),
      verletztBis: verletzt.get(player.id) ?? null,
    }));
}

/** Verletzt am Spieltag `matchdayId`? `injuryUntilMatchday` ist der erste Spieltag, an dem er wieder kann. */
function fehltAm(gameState: GameState, mann: Mann, matchdayId: string): boolean {
  return mann.verletztBis != null && gameState.season.matchdayIds.indexOf(matchdayId) < mann.verletztBis;
}

const wert = (m: Mann, disziplinId: string) => m.player.disciplineRatings?.[disziplinId] ?? 0;
const rangfolge = (leute: Mann[], disziplinId: string) =>
  [...leute].sort((a, b) => wert(b, disziplinId) - wert(a, disziplinId) || (a.player.id < b.player.id ? -1 : 1));

export function offeneAufstellung(gameState: GameState, teamId: string, matchdayId: string): LineupDraft | null {
  return (
    (gameState.seasonState.lineupDrafts ?? []).find((d) => d.teamId === teamId && d.seasonId === gameState.season.id && d.matchdayId === matchdayId) ?? null
  );
}

/** Wer am besten einspringt: fit, nicht platt, noch nicht aufgestellt, stärkster in der Disziplin. */
function ersatz(gameState: GameState, leute: Mann[], tag: Spieltag, disziplinId: string, ohne: Set<string>): Mann | null {
  return rangfolge(leute, disziplinId).find((m) => !ohne.has(m.player.id) && !fehltAm(gameState, m, tag.matchdayId) && m.fatigue < UEBERLASTUNG_SCHWELLE) ?? null;
}

function einspringer(gameState: GameState, teamId: string, leute: Mann[], tag: Spieltag, playerId: string): string | undefined {
  const liste = offeneAufstellung(gameState, teamId, tag.matchdayId)?.entries ?? [];
  const eintrag = liste.find((e) => e.playerId === playerId);
  const mann = leute.find((m) => m.player.id === playerId)!;
  const disziplin = eintrag?.disciplineId ?? [...tag.disziplinen].sort((a, b) => wert(mann, b.id) - wert(mann, a.id))[0]?.id;
  if (!disziplin) return undefined;
  const nehmer = ersatz(gameState, leute, tag, disziplin, new Set([playerId, ...liste.map((e) => e.playerId)]));
  return nehmer?.player.name;
}

const springtEin = (name: string | undefined) => (name ? ` Am besten springt ${name} ein.` : "");

/** Alle Hinweise, der wichtigste zuerst; welcher gezeigt wird, entscheidet `grosserHinweis`. */
export function alleHinweise(gameState: GameState, teamId: string): Hinweis[] {
  if (!assistentFuer(gameState, teamId)) return [];
  const tage = kommendeSpieltage(gameState, teamId);
  const heute = tage[0];
  if (!heute) return [];
  const leute = kader(gameState, teamId, heute.matchdayId);
  const aus: Hinweis[] = [];
  const liste = offeneAufstellung(gameState, teamId, heute.matchdayId);
  const aenderbar = !liste || liste.status === "draft" || liste.status === "submitted";

  // 1. Es brennt: ein Verletzter steht in der Aufstellung.
  if (liste && aenderbar) {
    for (const e of liste.entries) {
      const m = leute.find((x) => x.player.id === e.playerId);
      if (!m || !fehltAm(gameState, m, heute.matchdayId)) continue;
      const fuer = einspringer(gameState, teamId, leute, heute, m.player.id);
      aus.push({
        einspringer: fuer,
        schluessel: `verletzt:${heute.matchdayId}:${m.player.id}`,
        brennt: true,
        satz: `${m.player.name} ist verletzt, steht aber noch in der Aufstellung. Ich würde ${m.player.name} rausnehmen.`,
        grund: `Verletzt heißt nicht einsetzbar.${springtEin(fuer)}`,
        aktion: { art: "pausieren", playerId: m.player.id, matchdayId: heute.matchdayId },
        playerId: m.player.id,
      });
    }
  }

  // 2. Es brennt: nicht genug fitte Leute für beide Disziplinen.
  const plaetze = heute.disziplinen.reduce((s, d) => s + d.plaetze, 0);
  const fit = leute.filter((m) => !fehltAm(gameState, m, heute.matchdayId)).length;
  if (plaetze > fit) {
    const n = plaetze - fit;
    aus.push({
      schluessel: `zu_wenig:${heute.matchdayId}`,
      brennt: true,
      satz: `Für ${wann(heute.abstand) === "heute" ? "diesen Spieltag" : wann(heute.abstand)} ${n === 1 ? "fehlt dir ein fitter Spieler" : `fehlen dir ${n} fitte Spieler`}.`,
      grund: `${heute.disziplinen.map((d) => `${d.name} ${d.plaetze}`).join(" und ")} Plätze, ${fit} fit.`,
      aktion: { art: "markt" },
    });
  }

  // 3. Jemand ist platt und wird bald gebraucht: heute draußen lassen.
  if (aenderbar) {
    let beste: (Hinweis & { gewicht: number }) | null = null;
    for (const tag of tage.slice(1)) {
      for (const d of tag.disziplinen) {
        const spitze = rangfolge(leute, d.id).slice(0, tag.derby || tag.stark ? 2 : 1);
        for (const m of spitze) {
          if (m.fatigue < UEBERLASTUNG_SCHWELLE || fehltAm(gameState, m, heute.matchdayId) || wert(m, d.id) <= 0) continue;
          if (sollPausieren(gameState, teamId, m.player.id, heute.matchdayId)) continue;
          // Ist heute selbst so wichtig, gehört er heute aufs Feld.
          const heuteBester = heute.disziplinen.some((h) => rangfolge(leute, h.id)[0]?.player.id === m.player.id);
          const gewichtHeute = heute.derby ? 3 : heute.stark ? 2 : heuteBester ? 1 : 0;
          const gewicht = tag.derby ? 3 : tag.stark ? 2 : 1;
          if (gewicht <= gewichtHeute) continue;
          const rolle = spitze[0] === m ? "dein Bester" : "dein Zweitbester";
          const anlass = tag.derby ? `Derby mit ${d.name}` : tag.stark ? `ein starker Gegner in ${d.name}` : d.name;
          const rang = gewicht * 1000 - tag.abstand * 100 + wert(m, d.id);
          if (beste && beste.gewicht >= rang) continue;
          const fuer = einspringer(gameState, teamId, leute, heute, m.player.id);
          beste = {
            einspringer: fuer,
            gewicht: rang,
            schluessel: `pause:${heute.matchdayId}:${m.player.id}`,
            brennt: false,
            satz: `${m.player.name} ist platt, und ${wann(tag.abstand)} ${tag.derby || tag.stark ? "ist" : "kommt"} ${anlass}. Ich würde ${m.player.name} heute draußen lassen.`,
            grund: `Erschöpfung ${m.fatigue}, in ${d.name} ${rolle} (${komma(wert(m, d.id))}).${springtEin(fuer)}`,
            aktion: { art: "pausieren", playerId: m.player.id, matchdayId: heute.matchdayId },
            playerId: m.player.id,
          };
        }
      }
    }
    if (beste) {
      const { gewicht: _gewicht, ...hinweis } = beste;
      aus.push(hinweis);
    }
  }

  // 4. Dein Bester fehlt verletzt, wenn es darauf ankommt.
  for (const tag of tage.filter((t) => t.derby || t.stark)) {
    for (const d of tag.disziplinen) {
      const m = rangfolge(leute, d.id)[0];
      if (!m || !fehltAm(gameState, m, tag.matchdayId)) continue;
      const nehmer = ersatz(gameState, leute, tag, d.id, new Set([m.player.id]));
      aus.push({
        schluessel: `fehlt:${tag.matchdayId}:${m.player.id}`,
        brennt: false,
        satz: `${tag.abstand <= 0 ? "Heute" : wann(tag.abstand).replace(/^./, (c) => c.toUpperCase())} ${tag.derby ? "ist Derby" : "wartet ein starker Gegner"}, und in ${d.name} fehlt dir ${m.player.name} verletzt.`,
        grund: nehmer ? `Nächstbeste Wahl: ${nehmer.player.name} (${komma(wert(nehmer, d.id))} statt ${komma(wert(m, d.id))}).` : "Es ist niemand Fittes mehr da.",
        aktion: { art: "markt" },
        playerId: m.player.id,
      });
    }
  }
  return aus;
}

/** Der eine große Satz dieser Woche, oder `null`: dann schweigt sie. */
export function grosserHinweis(gameState: GameState, teamId: string): Hinweis | null {
  const assistent = assistentFuer(gameState, teamId);
  if (!assistent) return null;
  const ruht = assistent.stand.ruht;
  const schonAbgetan = ruht?.seasonId === gameState.season.id && ruht.wocheNr === assistentWocheNr(gameState) ? ruht.schluessel : [];
  return alleHinweise(gameState, teamId).find((h) => !schonAbgetan.includes(h.schluessel) && (schonAbgetan.length === 0 || h.brennt)) ?? null;
}

/** „Lass mal“ bzw. „So machen“: in dieser Woche kommt dazu nichts mehr. */
function lassRuhen(gameState: GameState, teamId: string, schluessel: string): GameState {
  const stand = assistentFuer(gameState, teamId)!.stand;
  const wocheNr = assistentWocheNr(gameState)!;
  const bisher = stand.ruht?.seasonId === gameState.season.id && stand.ruht.wocheNr === wocheNr ? stand.ruht.schluessel : [];
  return mitAssistentStand(gameState, teamId, { ...stand, ruht: { seasonId: gameState.season.id, wocheNr, schluessel: [...bisher, schluessel] } });
}

/** Was sie nach „So machen“ sagt, solange die Marke dieses Spieltags steht; sonst `null`. */
export function quittung(gameState: GameState, teamId: string): { satz: string; zurueck: string | null } | null {
  const marken = pausenMarkenFuer(gameState, teamId, gameState.matchdayState.matchdayId);
  const letzte = marken.at(-1);
  if (!letzte) return null;
  const namen = marken.map((m) => gameState.players.find((p) => p.id === m.playerId)?.name ?? m.playerId);
  const ein = letzte.einspringer ? ` ${letzte.einspringer} kann einspringen.` : "";
  return {
    satz: `Erledigt, ${namen.join(" und ")} ${namen.length === 1 ? "pausiert" : "pausieren"} heute.${ein}`,
    zurueck: letzte.hinweis ?? null,
  };
}

export type HinweisAntwort = "so_machen" | "lass_mal" | "doch_nicht";

function mitAufstellung(gameState: GameState, liste: LineupDraft, entries: LineupDraft["entries"]): GameState {
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      lineupDrafts: (gameState.seasonState.lineupDrafts ?? []).map((d) => (d === liste ? { ...d, entries, updatedAt: new Date().toISOString() } : d)),
    },
  };
}

/** „Doch nicht“: Marke weg, der Spieler zurück auf seinen Platz (wenn er noch frei ist), der Hinweis darf wieder kommen. */
function nimmZurueck(gameState: GameState, teamId: string, schluessel: string): GameState | null {
  const matchdayId = gameState.matchdayState.matchdayId;
  const marke = pausenMarkenFuer(gameState, teamId, matchdayId).find((m) => m.hinweis === schluessel);
  const stand = assistentFuer(gameState, teamId)?.stand;
  if (!marke || !stand) return null;
  let neu = loeschePausenMarken(gameState, teamId, matchdayId, [marke.playerId]);
  const liste = offeneAufstellung(neu, teamId, matchdayId);
  if (liste && (liste.status === "draft" || liste.status === "submitted")) {
    const frei = (marke.raus ?? []).filter(
      (alt) =>
        !liste.entries.some(
          (e) => e.playerId === alt.playerId || (e.disciplineId === alt.disciplineId && e.disciplineSide === alt.disciplineSide && e.slotIndex === alt.slotIndex),
        ),
    );
    if (frei.length > 0) neu = mitAufstellung(neu, liste, [...liste.entries, ...frei]);
  }
  if (!stand.ruht) return neu;
  return mitAssistentStand(neu, teamId, { ...stand, ruht: { ...stand.ruht, schluessel: stand.ruht.schluessel.filter((s) => s !== schluessel) } });
}

/**
 * Antwort auf den Hinweis, gegen den frischen Stand gerechnet (gezeigt = gebucht). „So machen“ ändert genau eine Sache: die Marke
 * „Soll pausieren“, und der Spieler verlässt die offene Aufstellung dieses Spieltags. Der Platz bleibt frei, sonst ändert sich nichts.
 * `null`: den Hinweis gibt es so nicht mehr.
 */
export function beantworteHinweis(gameState: GameState, teamId: string, schluessel: string, antwort: HinweisAntwort): GameState | null {
  if (antwort === "doch_nicht") return nimmZurueck(gameState, teamId, schluessel);
  const hinweis = grosserHinweis(gameState, teamId);
  if (!hinweis || hinweis.schluessel !== schluessel) return null;
  if (antwort === "lass_mal" || hinweis.aktion?.art !== "pausieren") return lassRuhen(gameState, teamId, schluessel);
  const { playerId, matchdayId } = hinweis.aktion;
  const liste = offeneAufstellung(gameState, teamId, matchdayId);
  const raus = liste?.entries.filter((e) => e.playerId === playerId) ?? [];
  let stand = setzePausenMarke(gameState, { teamId, matchdayId, playerId, grund: hinweis.grund, hinweis: schluessel, raus, einspringer: hinweis.einspringer });
  if (liste && raus.length > 0) stand = mitAufstellung(stand, offeneAufstellung(stand, teamId, matchdayId)!, liste.entries.filter((e) => e.playerId !== playerId));
  return lassRuhen(stand, teamId, schluessel);
}

/** Die Anfragen an den Klub: die zwei ernsten (höchster Preis gemessen am Marktwert) und was sie abgesagt hat. */
export function sortierteAnfragen(gameState: GameState, teamId: string): Anfragen {
  const zeile = (a: ReturnType<typeof angeboteAnVerkaeufer>[number]): AnfrageZeile => {
    const player = gameState.players.find((p) => p.id === a.playerId);
    return {
      angebotId: a.id,
      playerId: a.playerId,
      name: player?.name ?? a.playerId,
      klub: gameState.teams.find((t) => t.teamId === a.kaeuferTeamId)?.name ?? "",
      betrag: a.betrag,
      // Dieselbe Quelle wie die Seiten (`marketValue` am Spieler ist nur die Abschrift).
      marktwert: getPlayerDisplayMarketValue(player) ?? 0,
    };
  };
  const alle = angeboteAnVerkaeufer(gameState, teamId);
  // Angebote aus dem Ausland zählen mit (28.12.): das Postfach zeigt sie neben denen der Klubs.
  const ausland = auslandsAngeboteFuerTeam(gameState, teamId)
    .filter((a) => a.status === "offen")
    .map((a): AnfrageZeile => {
      const player = gameState.players.find((p) => p.id === a.playerId);
      return { angebotId: a.id, playerId: a.playerId, name: player?.name ?? a.playerId, klub: a.kaeuferName, betrag: a.betrag, marktwert: getPlayerDisplayMarketValue(player) ?? a.mw, ausland: true };
    });
  const offen = [...alle.filter((a) => a.status === "offen" || a.status === "gegenforderung").map(zeile), ...ausland];
  const anteil = (z: AnfrageZeile) => (z.marktwert > 0 ? z.betrag / z.marktwert : 0);
  const abgesagt = alle.filter((a) => a.status === "abgelehnt" && a.grund === "klein_abgesagt").map(zeile);
  return {
    gesamt: offen.length + abgesagt.length,
    ernste: [...offen].sort((a, b) => anteil(b) - anteil(a) || b.betrag - a.betrag).slice(0, ERNSTE_ANFRAGEN),
    abgesagt,
  };
}

/** Liegt die Anfrage unter der Grenze des Menschen? Selbst ausgeschriebene Spieler und laufende Verhandlungen fasst sie nicht an. */
export function unterDerGrenze(gameState: GameState, teamId: string, angebotId: string, prozent: number): boolean {
  const a = angeboteDerSaison(gameState).find((x) => x.id === angebotId);
  if (!a || prozent <= 0 || a.verkaeuferTeamId !== teamId || a.status !== "offen" || (a.runde ?? 1) > 1) return false;
  const eintrag = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === a.playerId);
  if (!eintrag || istGelistet(gameState, teamId, eintrag.id)) return false;
  const mw = getPlayerDisplayMarketValue(gameState.players.find((p) => p.id === a.playerId)) ?? 0;
  return mw > 0 && a.betrag < (mw * prozent) / 100;
}

/** „Nicht vergessen“: kurze Zeilen zu Zusagen, Sponsorziel und Verträgen. */
export function erinnerungen(gameState: GameState, teamId: string): Erinnerung[] {
  if (!assistentFuer(gameState, teamId)) return [];
  const aus: Erinnerung[] = [];
  const name = (id: string) => gameState.players.find((p) => p.id === id)?.name ?? id;
  const kalender = kalenderFuer(gameState)!;
  const spieltag = (kalender.aktuell.spieltag ?? gameState.season.matchdayIds.indexOf(gameState.matchdayState.matchdayId) + 1) || 1;

  const versprechen = [...einsatzVersprechenFuer(gameState, teamId).values()]
    .map((liste) => liste[0]!)
    .filter((v) => !v.satz)
    .sort((a, b) => a.bisSpieltag - a.offen - (b.bisSpieltag - b.offen));
  for (const v of versprechen.slice(0, 2)) {
    const rest = v.bisSpieltag - spieltag + 1;
    aus.push({
      schluessel: `versprechen:${v.playerId}`,
      playerId: v.playerId,
      text: `${name(v.playerId)}: noch ${v.offen} ${v.offen === 1 ? "versprochener Einsatz" : "versprochene Einsätze"}, ${rest} ${rest === 1 ? "Spieltag" : "Spieltage"} übrig${v.erreichbar ? "" : ", nicht mehr ganz zu schaffen"}`,
    });
  }

  const sponsor = sterneKurzstand(gameState, teamId)?.ziel;
  if (sponsor && !sponsor.vorlaeufig && !sponsor.kaderOffen && sponsor.erfuellung < 1) {
    aus.push({ schluessel: "sponsor", text: `Sponsor: ${sponsor.aufgabe.replace(/\.$/, "")}. ${sponsor.standSatz}` });
  }

  // Verträge erst ab der Saisonmitte: vorher ist es kein Anliegen.
  if (spieltag > Math.floor(gameState.season.matchdayIds.length / 2) || kalender.aktuell.art === "winterpause" || kalender.aktuell.art === "postseason") {
    const enden = gameState.rosters
      .filter((r) => r.teamId === teamId && (r.contractLength ?? 0) <= 1 && r.inSaisonVerlaengerung?.seasonId !== gameState.season.id)
      .map((r) => name(r.playerId))
      .sort((a, b) => a.localeCompare(b, "de"));
    if (enden.length > 0) {
      aus.push({
        schluessel: "vertraege",
        text: `${enden.length === 1 ? "Ein Vertrag läuft" : `${enden.length} Verträge laufen`} aus: ${enden.slice(0, 3).join(", ")}${enden.length > 3 ? ` und ${enden.length - 3} weitere` : ""}`,
      });
    }
  }

  for (const r of gameState.rosters.filter((x) => x.teamId === teamId && x.ausstiegsKlausel)) {
    const mw = getPlayerDisplayMarketValue(gameState.players.find((p) => p.id === r.playerId)) ?? 0;
    if (r.ausstiegsKlausel!.betrag < mw) {
      aus.push({ schluessel: `klausel:${r.playerId}`, playerId: r.playerId, text: `${name(r.playerId)}: Ausstiegsklausel ${komma(r.ausstiegsKlausel!.betrag)} C liegt unter dem Marktwert` });
    }
  }
  return aus.slice(0, 4);
}

/** Die Zeile zu den Anfragen, `null` ohne Anfrage. */
export function anfragenZeile(a: Anfragen): string | null {
  if (a.gesamt === 0) return null;
  const teile = [
    a.ernste.length > 0 ? `${a.ernste.length === 1 ? "eine ernste liegt" : "zwei ernste liegen"} bei dir` : null,
    a.abgesagt.length > 0 ? `${a.abgesagt.length} ${a.abgesagt.length === 1 ? "kleine habe" : "kleine habe"} ich abgesagt` : null,
  ].filter(Boolean);
  return `${a.gesamt} ${a.gesamt === 1 ? "Anfrage" : "Anfragen"}: ${teile.join(", ")}`;
}
