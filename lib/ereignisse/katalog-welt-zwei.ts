/**
 * WELT-MELDUNGEN Teil 2 (W07, W10, W11, W13 bis W16) und die BESTEN DER HALBSERIE (L03, L24).
 * Alles ohne Wahl: nur Nachrichten, W10 und die Besten mit etwas Moral. Zahlen kommen aus dem Spielstand, Nebel gilt
 * (keine fremden Kontostaende, keine Werte, keine Gehaelter).
 *
 * Abweichungen vom Katalog:
 * - W15: Als Meilenstein zaehlt nur ein Meistertitel im Ausland.
 * - L03: „groesster Sprung“ fehlt, zur Halbserie gibt es dafuer keine belastbare Zahl.
 * - L03 und L24 stehen in EINEM Bericht je Halbserie; wer mehrfach geehrt wird, bekommt die Moral einmal.
 */
import { ligaRaenge } from "@/lib/arena/arena-stand";
import { halbserieTexte } from "@/lib/ereignisse/halbserie-texte";
import { gedaechtnisVon } from "@/lib/text/textbausteine";
import schattenTeamsJson from "@/data/source/schatten-teams.json";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { kader, teamName } from "@/lib/ereignisse/helfer";
import type { EreignisBrief } from "@/lib/ereignisse/katalog";
import { gebietName, type WeltMeldung } from "@/lib/ereignisse/katalog-liga-welt";
import type { EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";
import { beziehungsWert, eintragVon, spielerBeziehungenVon, stufeFuerWert } from "@/lib/beziehungen/spieler-beziehungen";
import { buildSeasonPointsLedger } from "@/lib/foundation/season-points-ledger";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import type { SchattenKontinentStamm, SchattenTeamStamm } from "@/lib/schatten/schatten-typen";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";

const STAMM = (schattenTeamsJson as unknown as { teams: SchattenTeamStamm[] }).teams;
const KONTINENTE = (schattenTeamsJson as unknown as { kontinente: SchattenKontinentStamm[] }).kontinente;
const AUSLAND = new Map(STAMM.map((s) => [s.id, s] as const));
const klubName = (gameState: GameState, id: string) => AUSLAND.get(id)?.name ?? teamName(gameState, id);
const aufzaehlung = (teile: string[]) => (teile.length <= 1 ? (teile[0] ?? "") : `${teile.slice(0, -1).join(", ")} und ${teile.at(-1)}`);
const spielerKarte = (gameState: GameState) => new Map(gameState.players.map((p) => [p.id, p] as const));
const zuKenntnis: EreignisOption = { id: "kenntnis", label: "Gelesen", detail: "Ihr habt die Nachricht gelesen.", folgen: [] };
const nachricht = (brief: Omit<EreignisBrief, "optionen" | "standardOptionId">): EreignisBrief => ({ ...brief, optionen: [zuKenntnis], standardOptionId: "kenntnis" });

/** Je Spielstand-Spielerliste einmal gerechnet (jeder Klub fragt dasselbe). */
function einmalJeStand<T>(rechne: (gameState: GameState) => T): (gameState: GameState) => T {
  const speicher = new WeakMap<object, T>();
  return (gameState) => {
    let wert = speicher.get(gameState.players);
    if (wert === undefined) {
      wert = rechne(gameState);
      speicher.set(gameState.players, wert);
    }
    return wert;
  };
}

/** Ab diesem Marktwert gehoert ein Spieler zu den 60 wertvollsten der Welt. */
const starSchwelle = einmalJeStand((gameState) => {
  const werte = gameState.players.map((p) => marktwertFuer(gameState, p)).sort((a, b) => b - a);
  return werte[Math.min(59, werte.length - 1)] ?? 0;
});

/** Abgeschlossene Wechsel dieser Saison zwischen unserer Liga und dem Ausland. */
function grenzWechsel(gameState: GameState): Array<{ playerId: string; von: string; zu: string }> {
  const saison = gameState.season.id;
  const angebote = (gameState.seasonState.angebote ?? [])
    .filter((a) => a.seasonId === saison && a.status === "ausgefuehrt" && AUSLAND.has(a.verkaeuferTeamId) !== AUSLAND.has(a.kaeuferTeamId))
    .map((a) => ({ playerId: a.playerId, von: a.verkaeuferTeamId, zu: a.kaeuferTeamId }));
  const verkauft = (gameState.seasonState.auslandsAngebotListe ?? [])
    .filter((a) => a.seasonId === saison && a.status === "vollzogen")
    .map((a) => ({ playerId: a.playerId, von: a.teamId, zu: a.kaeuferId }));
  return [...new Map([...angebote, ...verkauft].map((w) => [w.playerId, w] as const)).values()];
}

const W07: WeltMeldung = {
  nr: "W07",
  fenster: ["start", "mitte", "anlass"],
  baue: ({ gameState }) => {
    const spieler = spielerKarte(gameState);
    const stars = grenzWechsel(gameState)
      .map((w) => ({ ...w, p: spieler.get(w.playerId) }))
      .filter((w): w is typeof w & { p: Player } => !!w.p && marktwertFuer(gameState, w.p) >= starSchwelle(gameState))
      .sort((a, b) => marktwertFuer(gameState, b.p) - marktwertFuer(gameState, a.p) || a.p.id.localeCompare(b.p.id))
      .slice(0, 3);
    if (!stars.length) return null;
    return nachricht({
      spielerId: stars[0]!.p.id,
      titel: stars.length === 1 ? `${stars[0]!.p.name} wechselt über die Grenze` : "Große Namen wechseln über die Grenze",
      text: stars.map((w) => `${w.p.name} wechselt vom Klub ${klubName(gameState, w.von)} zum Klub ${klubName(gameState, w.zu)}.`),
      kacheln: stars.map((w) => ({ label: w.p.name, wert: klubName(gameState, w.zu) })),
    });
  },
};

/** Wer aus dem Ausland in unsere Liga zurueckkommt, hat im Kader dieses Klubs vielleicht alte Freunde. */
const W10: WeltMeldung = {
  nr: "W10",
  fenster: ["start", "mitte", "anlass"],
  baue: ({ gameState, teamId }) => {
    const stand = spielerBeziehungenVon(gameState);
    if (!stand) return null;
    const spieler = spielerKarte(gameState);
    const eigene = kader(gameState, teamId);
    for (const w of grenzWechsel(gameState).filter((x) => AUSLAND.has(x.von) && !AUSLAND.has(x.zu))) {
      const heimkehrer = spieler.get(w.playerId);
      if (!heimkehrer) continue;
      const freunde = eigene.filter((k) => {
        const stufe = stufeFuerWert(beziehungsWert(eintragVon(stand, k.id, w.playerId)));
        return k.id !== w.playerId && (stufe === "freund" || stufe === "bund");
      });
      if (!freunde.length) continue;
      const namen = aufzaehlung(freunde.map((f) => f.name));
      return {
        spielerId: heimkehrer.id,
        titel: `${heimkehrer.name} ist zurück`,
        text: [
          `${heimkehrer.name} kommt vom Klub ${klubName(gameState, w.von)} zurück und spielt jetzt für den Klub ${klubName(gameState, w.zu)}.`,
          `${namen} ${freunde.length === 1 ? "freut sich" : "freuen sich"} über die Rückkehr eines alten Freundes.`,
        ],
        kacheln: [{ label: "Neuer Klub", wert: klubName(gameState, w.zu) }],
        optionen: [{ ...zuKenntnis, folgen: [{ art: "moral", spielerIds: freunde.map((f) => f.id), punkte: 2, wer: namen }] }],
        standardOptionId: "kenntnis",
      };
    }
    return null;
  },
};

/** Ungewoehnlich viele Ausnahmetalente unter den Wiedergeburten dieser Saison (sonst etwa jedes zehnte). Keine Namen, keine Zahlen. */
const W11: WeltMeldung = {
  nr: "W11",
  fenster: ["start"],
  baue: ({ gameState, seasonId }) => {
    const saison = parseSeasonNumber(seasonId);
    // Wiedergeburten und Nachfolger dieser Saison.
    const nachfolger = new Set(gameState.players.filter((p) => p.nachfolge?.saison === saison).map((p) => p.id));
    const neu = (gameState.playerLifecycle ?? []).filter((l) => l.basisSaison === saison && ((l.leben ?? 1) > 1 || nachfolger.has(l.playerId)));
    const talente = neu.filter((l) => l.entwicklung === "wunder" || l.entwicklung === "blitz");
    if (talente.length < 3 || talente.length < neu.length * 0.15) return null;
    const ids = new Set(talente.map((l) => l.playerId));
    const jeGebiet = new Map<string, number>();
    for (const klub of gameState.schattenWelt?.teams ?? []) {
      for (const v of klub.spieler ?? []) if (ids.has(v.p)) jeGebiet.set(klub.k, (jeGebiet.get(klub.k) ?? 0) + 1);
    }
    const gebiet = [...jeGebiet.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
    return nachricht({
      titel: "Ein starker Jahrgang wächst heran",
      text: [
        "Die Scouts sind sich einig: In diesem Jahr sind ungewöhnlich viele junge Leute mit großer Begabung unterwegs.",
        gebiet ? `Besonders oft fällt dabei das Gebiet ${gebietName(gebiet)}.` : "Viele von ihnen sind noch ohne Klub.",
      ],
      kacheln: [],
    });
  },
};

/** Nach einem Boom (Weltfaktor ab 1,05) hat ein Gebiet deutlich mehr Geld in den Kassen als alle anderen. */
const W13: WeltMeldung = {
  nr: "W13",
  fenster: ["start", "mitte"],
  baue: ({ gameState, seasonId }) => {
    const faktor = (gameState.seasonState.seasonEconomyFactors ?? []).find((f) => f.seasonId === seasonId && f.horizonIndex === 0)?.factor;
    if (faktor == null || faktor < 1.05) return null;
    const summen = new Map<string, number>();
    for (const t of gameState.schattenWelt?.teams ?? []) summen.set(t.k, (summen.get(t.k) ?? 0) + t.kasse);
    const [erstes, zweites] = [...summen.entries()].sort((a, b) => b[1] - a[1]);
    if (!erstes || !zweites || erstes[1] <= 0 || erstes[1] < zweites[1] * 1.3) return null;
    const gebiet = KONTINENTE.find((k) => k.id === erstes[0])?.name ?? erstes[0];
    return nachricht({
      titel: `${gebiet} ist im Kaufrausch`,
      text: [
        `In den Kassen der Klubs aus ${gebiet} liegt derzeit deutlich mehr Geld als anderswo. Mit vollen Kassen lässt sich leichter einkaufen.`,
        "Wer gute Spieler hat, sollte damit rechnen, dass dort jemand anfragt.",
      ],
      kacheln: [{ label: "Gebiet", wert: gebiet }],
    });
  },
};

const W14: WeltMeldung = {
  nr: "W14",
  fenster: ["mitte", "anlass"],
  baue: ({ gameState, seasonId }) => {
    const wertung = gameState.schattenWelt?.wertung;
    if (!wertung || wertung.saison !== parseSeasonNumber(seasonId)) return null;
    const spieler = spielerKarte(gameState);
    const schwelle = starSchwelle(gameState);
    const fall = (wertung.verletzungen ?? [])
      // Ab drei Spieltagen Pause: die kurzen Ausdauerausfaelle sind keine Meldung.
      .filter(([, , dauer]) => dauer >= 3)
      .map(([id, , dauer, diagnose]) => ({ p: spieler.get(id), dauer, diagnose }))
      .filter((x): x is typeof x & { p: Player } => !!x.p && marktwertFuer(gameState, x.p) >= schwelle)
      .sort((a, b) => b.dauer - a.dauer || a.p.id.localeCompare(b.p.id))[0];
    if (!fall) return null;
    const klub = gameState.schattenWelt?.teams.find((t) => t.spieler.some((v) => v.p === fall.p.id));
    const stamm = klub ? AUSLAND.get(klub.id) : null;
    if (!stamm) return null;
    return nachricht({
      spielerId: fall.p.id,
      titel: `Sorge um ${fall.p.name}`,
      text: [
        `${fall.p.name} von ${stamm.name} aus ${gebietName(stamm.kontinent)} hat sich schwer verletzt${fall.diagnose ? ` (${fall.diagnose})` : ""} und fehlt ${fall.dauer} Spieltage.`,
        "Wir wünschen eine gute und vollständige Genesung.",
      ],
      kacheln: [
        { label: "Klub", wert: stamm.name },
        { label: "Pause", wert: `${fall.dauer} Spieltage` },
      ],
    });
  },
};

/** Ein frueherer Spieler dieses Klubs ist im Ausland Meister geworden. */
const W15: WeltMeldung = {
  nr: "W15",
  fenster: ["start"],
  baue: ({ gameState, teamId, seasonId }) => {
    const welt = gameState.schattenWelt;
    const vorsaison = welt?.wertung?.vorsaison;
    if (!welt || !vorsaison || vorsaison.saison !== parseSeasonNumber(seasonId) - 1) return null;
    const ehemalige = new Set((gameState.transferHistory ?? []).filter((t) => t.fromTeamId === teamId && t.transferType !== "buy").map((t) => t.playerId));
    const spieler = spielerKarte(gameState);
    for (const [i, stamm] of STAMM.entries()) {
      if (vorsaison.platz[i] !== 1) continue;
      const held = welt.teams.find((t) => t.id === stamm.id)?.spieler.find((v) => ehemalige.has(v.p));
      const p = held ? spieler.get(held.p) : null;
      if (!p) continue;
      return nachricht({
        spielerId: p.id,
        titel: `Was macht eigentlich ${p.name}?`,
        text: [`${p.name}, früher bei euch, hat mit dem Klub ${stamm.name} den Titel in ${gebietName(stamm.kontinent)} geholt.`],
        kacheln: [{ label: "Heute bei", wert: stamm.name }],
      });
    }
    return null;
  },
};

/** Vermoegen = Kasse plus Marktwerte; gezeigt werden nur Raenge und Namen. */
const vermoegensRang = einmalJeStand((gameState) => {
  const spieler = spielerKarte(gameState);
  const wert = (ids: string[]) => ids.reduce((s, id) => s + marktwertFuer(gameState, spieler.get(id)), 0);
  const jeTeam = new Map<string, string[]>();
  for (const r of gameState.rosters) jeTeam.set(r.teamId, [...(jeTeam.get(r.teamId) ?? []), r.playerId]);
  return [
    ...gameState.teams.map((t) => ({ id: t.teamId, summe: (t.cash ?? 0) + wert(jeTeam.get(t.teamId) ?? []) })),
    ...(gameState.schattenWelt?.teams ?? []).map((t) => ({ id: t.id, summe: t.kasse + wert((t.spieler ?? []).map((v) => v.p)) })),
  ].sort((a, b) => b.summe - a.summe || a.id.localeCompare(b.id));
});

const W16: WeltMeldung = {
  nr: "W16",
  fenster: ["start"],
  baue: ({ gameState, teamId, seasonId }) => {
    if (parseSeasonNumber(seasonId) < 2 || !gameState.schattenWelt) return null;
    const rang = vermoegensRang(gameState);
    const eigener = rang.findIndex((r) => r.id === teamId) + 1;
    const beste = rang.slice(0, 3).map((r, i) => `${i + 1}. ${klubName(gameState, r.id)}`);
    return nachricht({
      titel: "Die reichsten Klubs der Welt",
      text: [
        `Die Liga-Zeitung hat Kassen und Kaderwerte zusammengerechnet. Ganz oben stehen: ${rang.slice(0, 5).map((r, i) => `${i + 1}. ${klubName(gameState, r.id)}`).join(", ")}.`,
        ...(eigener > 0 ? [`Ihr steht auf Platz ${eigener} von ${rang.length}.`] : []),
      ],
      kacheln: beste.map((name, i) => ({ label: `Platz ${i + 1}`, wert: name.replace(/^\d+\. /, "") })),
    });
  },
};

export const WELT_MELDUNGEN_ZWEI: Record<string, WeltMeldung> = { W07, W10, W11, W13, W14, W15, W16 };

/* ---------- Die Besten der Halbserie (L03, L24) ---------- */

export type BesteDerHalbserie = {
  /** Die besten sechs der Liga nach PP, beste zuerst. */
  team: Array<{ playerId: string; teamId: string; pp: number }>;
  /** Wer in dieser Halbserie am oeftesten geholfen hat. */
  helfer: { playerId: string; teamId: string; hilfen: number } | null;
};

/** `null`, solange in der Halbserie niemand Punkte hat. */
export function besteDerHalbserie(gameState: GameState, halbserie: 1 | 2): BesteDerHalbserie | null {
  const tage = gameState.season.matchdayIds ?? [];
  const mitte = Math.floor((tage.length || 20) / 2);
  const gewaehlt = new Set(halbserie === 1 ? tage.slice(0, mitte) : tage.slice(mitte));
  const teamVon = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  const punkte = new Map<string, number>();
  for (const e of buildSeasonPointsLedger(gameState).pointEntries) {
    if (e.matchdayId && gewaehlt.has(e.matchdayId) && Number.isFinite(e.points)) punkte.set(e.playerId, (punkte.get(e.playerId) ?? 0) + e.points);
  }
  const team = [...punkte.entries()]
    .filter(([id]) => teamVon.has(id))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([playerId, pp]) => ({ playerId, teamId: teamVon.get(playerId)!, pp }));
  if (!team.length) return null;

  const gewertet = new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.matchdayId && gewaehlt.has(r.matchdayId)).map((r) => r.id));
  const hilfen = new Map<string, number>();
  for (const p of gameState.seasonState.playerDisciplinePerformances ?? []) {
    if (gewertet.has(p.matchdayResultId) && (p.support?.gegeben ?? 0) > 0) hilfen.set(p.playerId, (hilfen.get(p.playerId) ?? 0) + p.support!.gegeben);
  }
  const erster = [...hilfen.entries()].filter(([id]) => teamVon.has(id)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return { team, helfer: erster ? { playerId: erster[0], teamId: teamVon.get(erster[0])!, hilfen: erster[1] } : null };
}

/** Der Bericht fuer EINEN Klub: Text fuer alle gleich, Moral nur fuer die eigenen Geehrten. */
export function besteBericht(gameState: GameState, teamId: string, halbserie: 1 | 2, beste: BesteDerHalbserie, saat: string) {
  const spieler = spielerKarte(gameState);
  const name = (id: string) => spieler.get(id)?.name ?? id;
  const zahl = (x: number) => x.toLocaleString("de-DE", { maximumFractionDigits: 1 });
  const geehrt = [...new Set([...beste.team, ...(beste.helfer ? [beste.helfer] : [])].filter((x) => x.teamId === teamId).map((x) => x.playerId))];
  const folgen: EreignisFolge[] = geehrt.length ? [{ art: "moral", spielerIds: geehrt, punkte: 3, wer: aufzaehlung(geehrt.map(name)) }] : [];
  const erster = beste.team[0]!;
  const texte = halbserieTexte(
    {
      saat,
      halbserie,
      rang: ligaRaenge(gameState).get(teamId)?.rang ?? null,
      liste: beste.team.map((x) => `${name(x.playerId)} (${teamName(gameState, x.teamId)})`),
      beste: { spieler: name(erster.playerId), klub: teamName(gameState, erster.teamId), punkte: zahl(erster.pp), eigen: erster.teamId === teamId },
      helfer: beste.helfer ? { name: name(beste.helfer.playerId), klub: teamName(gameState, beste.helfer.teamId) } : null,
      eigene: geehrt.map(name),
    },
    gedaechtnisVon(gameState, teamId),
  );
  return {
    titel: texte.titel,
    spielerId: erster.playerId,
    text: texte.absaetze,
    textIds: texte.ids,
    kacheln: beste.team.slice(0, 3).map((x, i) => ({ label: `${i + 1}. ${name(x.playerId)}`, wert: `${zahl(x.pp)} PP` })),
    folgen,
  };
}
