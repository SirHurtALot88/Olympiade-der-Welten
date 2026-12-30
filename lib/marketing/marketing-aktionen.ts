/**
 * MARKETING-AKTIONEN MIT FOLGEN (26.12., Doku `docs/regeln/marketing-aktionen.md`; Vorlage von Chris freigegeben: "Alle vier Spieltage waehlst du
 * eine Aktion. Jede bringt etwas und kostet woanders. Manche gibt es nur nach einem Anlass.").
 *
 * EINE Rechenstelle: `marketingAngebote` liefert je Aktion die Folgen, die Anzeige zeigt und `waehleMarketingAktion` bucht dieselbe Liste
 * (gezeigt = gebucht). Gebucht wird als Bericht ins Ereignisbuch mit `bucheFolgen`: Kasse, Kontoauszug, GuV, Moral, Vertrauen, Fans und Postfach
 * kommen von dort. Wertung und Spielerwerte bleiben unberuehrt. Betraege gelten fuer Liga 2, Liga 1 x1,75 (nur Geld).
 */
import { aktionsText } from "@/lib/marketing/aktions-texte";
import { gedaechtnisVon, mitGedaechtnis, mitGelesen } from "@/lib/text/textbausteine";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { derbyIntensitaetZwischen, heimSpieltage } from "@/lib/arena/arena-stand";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { bucheFolgen } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, aktuellerSpieltag, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { haltungVon, moralFolge, NUTZEN, wichtigkeitVon, type Haltung } from "@/lib/ereignisse/charakter";
import type { EreignisEintrag, EreignisFolge } from "@/lib/ereignisse/typen";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { ligaStufeFuer } from "@/lib/marketing/marketing-kontext";
import { marketingAktiv } from "@/lib/marketing/marketing-regel";
import { marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import {
  aktionDesBlocks,
  aktionsWahlen,
  blockDesEintrags,
  blockEnde,
  blockStart,
  blockVon,
  GESICHT_GEHALT_AUFSCHLAG,
  TRIKOT_GEHALT_AUFSCHLAG,
  wahlId,
  type MarketingAktionId,
} from "@/lib/marketing/marketing-aktionen-buch";
import { marketingAktionenFuer, marketingAktionenNotbremse } from "@/lib/resolve/marketing-aktionen";
import { getLeagueOf } from "@/lib/season/league-split";

/** ALLE ZAHLEN DER SECHS AKTIONEN (Geld in C je Aktion, Liga 2; keine Deckel). */
export const MARKETING_AKTIONEN = {
  LIGA1_FAKTOR: 1.75,
  /** Fester Betrag plus Anteil am Werbegeld des Spielers je Saison (der Anteil wird nicht nochmal mit dem Ligafaktor genommen). */
  GESICHT: { GELD: 0.5, WERBEGELD_ANTEIL: 0.25, WIEDERHOLUNG: [1, 0.5, 0.25] as const },
  FAMILIENTAG: { KOSTEN: 0.8, FANS: 2, MORAL: 1.5 },
  SPONSORENABEND: { GELD: 1.6, MORAL: -2 },
  SCHULEN: { FANS: 1.5, VERTRAUEN: 0.1, MORAL: -1 },
  /** SENSATION_PP: so viele PP ueber der Erwartung in EINEM Einsatz (etwa ein Klub von fuenf je Block). */
  TRIKOT: { GELD: 2.5, SENSATION_PP: 3.5 },
  DERBYFEST: { KOSTEN: 1.2, FANS: 3, MORAL: 3, AB_INTENSITAET: 2 },
} as const;

export const AKTION_KURZNAME: Record<MarketingAktionId, string> = {
  gesicht: "Gesicht der Stadt",
  familientag: "Familientag im Stadion",
  sponsorenabend: "Sponsorenabend",
  schulen: "Besuch in Schulen",
  trikot: "Sondertrikot",
  derbyfest: "Fest vor dem Derby",
};

const rund = (x: number) => Math.round(x * 100) / 100;
const M = MARKETING_AKTIONEN;

export type GesichtWahl = {
  playerId: string;
  name: string;
  portraitUrl: string | null;
  haltung: Haltung;
  folgen: EreignisFolge[];
  preisZusatz: string;
};

export type MarketingAngebot = {
  /** Nur Derbyfest: der Gegner, fuer die Quittung. */
  gegner?: string;
  id: MarketingAktionId;
  titel: string;
  /** Nur nach einem Anlass angeboten. */
  nurJetzt: boolean;
  spielerId?: string | null;
  portraitUrl?: string | null;
  /** Die Folgen, die beim Waehlen gebucht werden. Bei `gesicht` die des vorgeschlagenen Spielers. */
  folgen: EreignisFolge[];
  /** Folgen ausserhalb der Buchung (nur Anzeige, z. B. die Gehaltsforderung nach dem Trikot). */
  preisZusatz?: string;
  /** Ein Satz, warum es die Aktion gerade gibt. */
  anlass?: string;
  spielerWahl?: GesichtWahl[];
};

export const ligaFaktorFuer = (gameState: GameState, teamId: string) => (ligaStufeFuer(gameState, teamId) === 1 ? M.LIGA1_FAKTOR : 1);

const kaderIds = (gameState: GameState, teamId: string) => gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId);

const spielerName = (gameState: GameState, id: string) => gameState.players.find((p) => p.id === id)?.name ?? id;

/** Der Preis beim Gehalt, als ein Satz (Anzeige; gebucht wird er ueber `marketingGehaltsAufschlagFuer`). */
const gehaltsSatz = (name: string, anteil: number) => `${name} fordert beim nächsten Vertrag bei dir ${Math.round(anteil * 100)} % mehr Gehalt (gilt bis zum ersten Spieltag der nächsten Saison).`;

const geld = (betrag: number, an: string): EreignisFolge => ({ art: "kasse", betrag: rund(-betrag), an });

function kaderMoral(gameState: GameState, teamId: string, punkte: number): EreignisFolge {
  return { art: "moral", spielerIds: kaderIds(gameState, teamId), punkte, wer: "Kader" };
}

/** Fans wirken nur mit aktiver Arena, Vertrauen nur mit Vorstand (wie `wirkungFuer` bei den Briefen). */
function wirksam(gameState: GameState, teamId: string, folgen: EreignisFolge[]): EreignisFolge[] {
  return folgen.filter((f) => {
    if (f.art === "fans") return arenaAktiv(gameState);
    if (f.art === "vertrauen") return Boolean(gameState.seasonState.boardConfidence?.[teamId]);
    return true;
  });
}

/** Wie oft dieser Spieler in dieser Saison schon das Gesicht war. */
export function gesichtWiederholungen(gameState: GameState, teamId: string, playerId: string): number {
  const saison = aktuelleSaisonId(gameState);
  return aktionsWahlen(gameState, teamId).filter((e) => e.seasonId === saison && e.katalogNr === "MA-gesicht" && e.spielerId === playerId).length;
}

function gesichtWahl(gameState: GameState, teamId: string): GesichtWahl[] {
  const uebersicht = marketingTeamUebersicht(gameState, teamId);
  const liga = ligaFaktorFuer(gameState, teamId);
  const spielerJeId = new Map(gameState.players.map((p) => [p.id, p] as const));
  return uebersicht.zeilen
    .flatMap<GesichtWahl & { rangWert: number }>((z) => {
      const player = spielerJeId.get(z.playerId) as Player | undefined;
      if (!player) return [];
      const n = gesichtWiederholungen(gameState, teamId, z.playerId);
      const faktor = M.GESICHT.WIEDERHOLUNG[Math.min(n, M.GESICHT.WIEDERHOLUNG.length - 1)]!;
      const betrag = (M.GESICHT.GELD * liga + M.GESICHT.WERBEGELD_ANTEIL * Math.max(0, z.ergebnis.werbegeld)) * faktor;
      const fans = rund(NUTZEN.auftrittFans[wichtigkeitVon(gameState, teamId, z.playerId)] * faktor);
      const moral = moralFolge(gameState, teamId, { id: z.playerId, name: z.name, player }, "auftritt");
      const folgen = wirksam(gameState, teamId, [geld(betrag, "Werbung"), { art: "fans", prozent: fans }, moral]);
      return [{ playerId: z.playerId, name: z.name, portraitUrl: z.portraitUrl, haltung: haltungVon(player, "auftritt").haltung, folgen, preisZusatz: gehaltsSatz(z.name, GESICHT_GEHALT_AUFSCHLAG), rangWert: betrag + fans + moral.punkte / 2 }];
    })
    .sort((a, b) => b.rangWert - a.rangWert || a.playerId.localeCompare(b.playerId))
    .map(({ playerId, name, portraitUrl, haltung, folgen, preisZusatz }) => ({ playerId, name, portraitUrl, haltung, folgen, preisZusatz }));
}

/** Beste Ueberraschung je Team im Fenster; je Spieltagsstand (Array der Einsatzzeilen) einmal gerechnet. */
const SENSATION_MEMO = new WeakMap<object, Map<string, Array<{ playerId: string; disziplinId: string; spieltag: number; ueber: number }>>>();

function ueberraschungenJeTeam(gameState: GameState) {
  const zeilen = gameState.seasonState.playerDisciplinePerformances;
  if (!zeilen?.length) return new Map<string, Array<{ playerId: string; disziplinId: string; spieltag: number; ueber: number }>>();
  const gemerkt = SENSATION_MEMO.get(zeilen);
  if (gemerkt) return gemerkt;
  const erwartet = new Map(zeilen.flatMap((z) => (z.erwartetePp != null ? [[z.id, z.erwartetePp] as const] : [])));
  const aus = new Map<string, Array<{ playerId: string; disziplinId: string; spieltag: number; ueber: number }>>();
  const ids = gameState.season.matchdayIds ?? [];
  for (const e of buildSeasonPointsLedger(gameState).pointEntries) {
    const erw = erwartet.get(e.performanceId);
    if (erw == null || !e.matchdayId || !Number.isFinite(e.points)) continue;
    const ueber = e.points - erw;
    if (ueber < M.TRIKOT.SENSATION_PP) continue;
    const liste = aus.get(e.teamId) ?? [];
    liste.push({ playerId: e.playerId, disziplinId: e.disciplineId, spieltag: ids.indexOf(e.matchdayId) + 1, ueber: rund(ueber) });
    aus.set(e.teamId, liste);
  }
  SENSATION_MEMO.set(zeilen, aus);
  return aus;
}

/** Die groesste Sensation eines eigenen Spielers im vorigen oder laufenden Block (nicht schon mit Trikot in dieser Saison). */
export function trikotAnlass(gameState: GameState, teamId: string, block: number) {
  const laenge = gameState.season.matchdayIds?.length || 20;
  const von = blockStart(Math.max(1, block - 1));
  const bis = blockEnde(block, laenge);
  const imKader = new Set(kaderIds(gameState, teamId));
  const saison = aktuelleSaisonId(gameState);
  const schon = new Set(aktionsWahlen(gameState, teamId).filter((e) => e.seasonId === saison && e.katalogNr === "MA-trikot").map((e) => e.spielerId));
  return (
    (ueberraschungenJeTeam(gameState).get(teamId) ?? [])
      .filter((s) => s.spieltag >= von && s.spieltag <= bis && imKader.has(s.playerId) && !schon.has(s.playerId))
      .sort((a, b) => b.ueber - a.ueber || a.playerId.localeCompare(b.playerId))[0] ?? null
  );
}

/** Das noch anstehende Derby-Heimspiel im Block (dieselbe Derby-Erkennung wie die Arena). */
export function derbyAnlass(gameState: GameState, teamId: string, block: number, abSpieltag: number) {
  if (!arenaAktiv(gameState)) return null;
  const ids = gameState.season.matchdayIds ?? [];
  const ende = blockEnde(block, ids.length || 20);
  const saison = aktuelleSaisonId(gameState);
  const gebucht = new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === saison).map((r) => r.matchdayId));
  for (const spieltag of heimSpieltage(gameState, teamId)) {
    const matchdayId = ids[spieltag - 1];
    if (!matchdayId || spieltag < abSpieltag || spieltag > ende || gebucht.has(matchdayId)) continue;
    const gegnerId = (gameState.seasonState.schedule ?? []).find((f) => f.matchdayId === matchdayId && f.homeTeamId === teamId)?.awayTeamId;
    if (!gegnerId) continue;
    const intensitaet = derbyIntensitaetZwischen(gameState, teamId, gegnerId);
    if (intensitaet >= M.DERBYFEST.AB_INTENSITAET) return { spieltag, gegnerId, gegner: gameState.teams.find((t) => t.teamId === gegnerId)?.name ?? gegnerId };
  }
  return null;
}

/** ALLE VERFUEGBAREN AKTIONEN eines Teams im Block von `spieltag` (vier feste, Trikot und Derbyfest nur bei Anlass). */
export function marketingAngebote(gameState: GameState, teamId: string, spieltag = aktuellerSpieltag(gameState)): MarketingAngebot[] {
  if (!kaderIds(gameState, teamId).length) return [];
  const block = blockVon(spieltag);
  const liga = ligaFaktorFuer(gameState, teamId);
  const aus: MarketingAngebot[] = [];
  const w = (folgen: EreignisFolge[]) => wirksam(gameState, teamId, folgen);

  const wahl = gesichtWahl(gameState, teamId);
  const vorschlag = wahl.find((x) => x.haltung !== "stoert") ?? wahl[0];
  if (vorschlag) {
    aus.push({ id: "gesicht", titel: `${vorschlag.name} wird das Gesicht der Stadt`, nurJetzt: false, spielerId: vorschlag.playerId, portraitUrl: vorschlag.portraitUrl, folgen: vorschlag.folgen, preisZusatz: vorschlag.preisZusatz, spielerWahl: wahl });
  }
  aus.push({
    id: "familientag",
    titel: AKTION_KURZNAME.familientag,
    nurJetzt: false,
    folgen: w([geld(-M.FAMILIENTAG.KOSTEN * liga, "Familientag"), { art: "fans", prozent: M.FAMILIENTAG.FANS }, kaderMoral(gameState, teamId, M.FAMILIENTAG.MORAL)]),
  });
  aus.push({
    id: "sponsorenabend",
    titel: AKTION_KURZNAME.sponsorenabend,
    nurJetzt: false,
    folgen: w([geld(M.SPONSORENABEND.GELD * liga, "Sponsoren"), kaderMoral(gameState, teamId, M.SPONSORENABEND.MORAL)]),
  });
  aus.push({
    id: "schulen",
    titel: "Die Mannschaft besucht Schulen",
    nurJetzt: false,
    folgen: w([{ art: "fans", prozent: M.SCHULEN.FANS }, { art: "vertrauen", punkte: M.SCHULEN.VERTRAUEN }, kaderMoral(gameState, teamId, M.SCHULEN.MORAL)]),
  });

  const sensation = trikotAnlass(gameState, teamId, block);
  if (sensation) {
    const name = spielerName(gameState, sensation.playerId);
    const disziplin = gameState.disciplines?.find((d) => d.id === sensation.disziplinId)?.name ?? sensation.disziplinId;
    const player = gameState.players.find((p) => p.id === sensation.playerId);
    aus.push({
      id: "trikot",
      titel: `Sondertrikot „${name}, ${disziplin}“`,
      nurJetzt: true,
      spielerId: sensation.playerId,
      portraitUrl: player?.portraitUrl ?? player?.portraitPath ?? null,
      folgen: w([geld(M.TRIKOT.GELD * liga, "Trikotverkauf")]),
      preisZusatz: gehaltsSatz(name, TRIKOT_GEHALT_AUFSCHLAG),
      anlass: `${name} lag am Spieltag ${sensation.spieltag} um ${sensation.ueber.toLocaleString("de-DE", { maximumFractionDigits: 1 })} PP über der Erwartung.`,
    });
  }
  const derby = derbyAnlass(gameState, teamId, block, spieltag);
  if (derby) {
    aus.push({
      id: "derbyfest",
      titel: `Fest vor dem Derby gegen ${derby.gegner}`,
      gegner: derby.gegner,
      nurJetzt: true,
      folgen: w([geld(-M.DERBYFEST.KOSTEN * liga, "Derbyfest"), { art: "fans", prozent: M.DERBYFEST.FANS }, kaderMoral(gameState, teamId, M.DERBYFEST.MORAL)]),
      anlass: `Derby-Heimspiel am Spieltag ${derby.spieltag}.`,
    });
  }
  return aus;
}

/** Gilt die Regel an diesem Spieltag (Stempel, keine Notbremse, Marketing aktiv)? */
export function marketingAktionenAktivFuer(gameState: GameState, spieltag = aktuellerSpieltag(gameState)): boolean {
  if (marketingAktionenNotbremse() || !marketingAktiv(gameState)) return false;
  return marketingAktionenFuer(gameState, gameState.season.matchdayIds?.[spieltag - 1] ?? null) === "neu";
}

export type AktionsLage = {
  block: number;
  /** Letzter Spieltag des Blocks. */
  bis: number;
  gewaehlt: EreignisEintrag | null;
  /** Darf jetzt gewaehlt werden? */
  offen: boolean;
};

/** Was in diesem Block fuer dieses Team gilt; `null`, wenn es die Aktionen nicht gibt. */
export function aktionsLage(gameState: GameState, teamId: string): AktionsLage | null {
  const spieltag = aktuellerSpieltag(gameState);
  if (!marketingAktionenAktivFuer(gameState, spieltag)) return null;
  const laenge = gameState.season.matchdayIds?.length || 20;
  const block = blockVon(spieltag);
  const gewaehlt = aktionDesBlocks(gameState, teamId, block);
  const phase = gameState.gamePhase;
  const laufend = !phase || phase === "season_active" || phase === "preseason_management";
  return { block, bis: blockEnde(block, laenge), gewaehlt, offen: !gewaehlt && laufend && kaderIds(gameState, teamId).length > 0 };
}

const ABSENDER: Record<MarketingAktionId, EreignisEintrag["absender"]> = {
  gesicht: "fanblock",
  familientag: "fanblock",
  sponsorenabend: "vorstand",
  schulen: "fanblock",
  trikot: "fanblock",
  derbyfest: "fanblock",
};

/** Bucht eine Wahl als Bericht ins Ereignisbuch (ohne Pruefungen, die stehen in `waehleMarketingAktion` und im KI-Takt). */
export function bucheAktion(
  gameState: GameState,
  input: { teamId: string; angebot: MarketingAngebot; playerId?: string | null; von: "mensch" | "ki"; spieltag: number; schlank?: boolean },
): GameState {
  const { teamId, angebot, von, spieltag } = input;
  const seasonId = aktuelleSaisonId(gameState);
  const gewaehlter = angebot.id === "gesicht" ? (angebot.spielerWahl?.find((x) => x.playerId === input.playerId) ?? null) : null;
  const folgen = gewaehlter ? gewaehlter.folgen : angebot.folgen;
  const spielerId = gewaehlter?.playerId ?? angebot.spielerId ?? null;
  const preisZusatz = gewaehlter?.preisZusatz ?? angebot.preisZusatz;
  const titel = gewaehlter ? `${gewaehlter.name} wird das Gesicht der Stadt` : angebot.titel;
  const team = gameState.teams.find((t) => t.teamId === teamId)?.name ?? teamId;
  // TEXTBAUSTEINE: nur ein Mensch liest die Quittung, nur fuer ihn wird gewaehlt und gemerkt.
  const quittung = input.schlank
    ? null
    : aktionsText(
        angebot.id,
        { team, name: spielerId ? spielerName(gameState, spielerId) : null, gegner: angebot.gegner ?? null },
        gedaechtnisVon(gameState, teamId),
        `${seasonId}|${spieltag}|${teamId}`,
      );
  const eintrag: EreignisEintrag = {
    id: wahlId(seasonId, blockVon(spieltag), teamId),
    katalogNr: `MA-${angebot.id}`,
    ebene: "team",
    absender: ABSENDER[angebot.id],
    art: "bericht",
    nachtrag: true,
    platz: "nachtrag",
    pflicht: false,
    teamId,
    spielerId,
    seasonId,
    spieltag,
    matchdayId: gameState.season.matchdayIds?.[spieltag - 1] ?? "",
    titel,
    ...(input.schlank
      ? {}
      : {
          text: [quittung?.text ?? `Marketing-Aktion von ${team}: ${titel}.`, ...(preisZusatz ? [preisZusatz] : [])],
        }),
    standardOptionId: null,
    fristSpieltage: null,
    antwort: { optionId: angebot.id, von, spieltag, wirkung: folgen },
  };
  const gebucht = bucheFolgen(gameState, eintrag, folgen);
  // KI-Eintraege bleiben klein: die kurzen Gruende sind nur Anzeige fuer den Manager.
  if (input.schlank) eintrag.antwort!.wirkung = folgen.map((f) => (f.art === "moral" ? { ...f, grund: undefined } : f));
  const stand = mitEreignisBuch(gebucht, [...ereignisEintraege(gebucht), eintrag]);
  return quittung ? mitGedaechtnis(stand, teamId, mitGelesen(gedaechtnisVon(stand, teamId), [quittung.id])) : stand;
}

export type AktionWaehlenErgebnis = { ok: true; gameState: GameState } | { ok: false; fehler: string; gameState: GameState };

/** WAHL DES MANAGERS: je Block und Klub genau eine, sofort gebucht und dann fest. Kosten sind nie gesperrt. */
export function waehleMarketingAktion(gameState: GameState, input: { teamId: string; aktion: string; playerId?: string | null }): AktionWaehlenErgebnis {
  const lage = aktionsLage(gameState, input.teamId);
  if (!lage) return { ok: false, fehler: "Marketing-Aktionen gelten in diesem Spielstand noch nicht.", gameState };
  if (lage.gewaehlt) return { ok: false, fehler: "In diesem Abschnitt ist schon gewählt.", gameState };
  if (!lage.offen) return { ok: false, fehler: "Gerade kann nicht gewählt werden.", gameState };
  const spieltag = aktuellerSpieltag(gameState);
  const angebot = marketingAngebote(gameState, input.teamId, spieltag).find((a) => a.id === input.aktion);
  if (!angebot) return { ok: false, fehler: "Diese Aktion gibt es gerade nicht.", gameState };
  if (angebot.id === "gesicht" && !angebot.spielerWahl?.some((x) => x.playerId === input.playerId)) {
    return { ok: false, fehler: "Wähle einen Spieler aus deinem Kader.", gameState };
  }
  return { ok: true, gameState: bucheAktion(gameState, { teamId: input.teamId, angebot, playerId: input.playerId, von: "mensch", spieltag }) };
}

/**
 * WERBETOPF je Liga fuer einen Block: die Klubs und was jeder von ihnen beim Ausgleich zahlt (in Cent, negativ = bekommt). EINE Rechnung fuer
 * den Ausgleich (`rechneWerbetopfAb`) und die Anzeige „Stand jetzt“.
 */
export function werbetopfJeLiga(gameState: GameState, block: number): Array<{ teamIds: string[]; centJeKlub: number[] }> {
  const saison = aktuelleSaisonId(gameState);
  const wahlen = aktionsWahlen(gameState).filter((e) => e.seasonId === saison && blockDesEintrags(e) === block);
  const ligen = new Map<string, string[]>();
  for (const t of gameState.teams) {
    const liga = getLeagueOf(gameState, t.teamId) ?? "liga";
    ligen.set(liga, [...(ligen.get(liga) ?? []), t.teamId]);
  }
  return [...ligen.values()].map((teamIds) => {
    teamIds.sort();
    const dabei = new Set(teamIds);
    // Netto-Ausgaben der Liga in Cent (Einnahmen sind negativ): genau das zahlen bzw. bekommen alle zurueck.
    const cent = wahlen.filter((e) => dabei.has(e.teamId)).reduce((s, e) => s + (e.antwort?.wirkung ?? []).reduce((x, f) => x + (f.art === "kasse" ? Math.round(f.betrag * 100) : 0), 0), 0);
    const gesamt = 0 - cent;
    const anteil = Math.round(gesamt / teamIds.length);
    // Der Rest der Rundung geht an den letzten Klub, damit die Liga-Summe auf den Cent null ist.
    return { teamIds, centJeKlub: teamIds.map((_, i) => (i === teamIds.length - 1 ? gesamt - anteil * (teamIds.length - 1) : anteil)) };
  });
}
