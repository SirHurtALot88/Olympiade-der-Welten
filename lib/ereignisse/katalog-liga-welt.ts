/**
 * LIGA-LAGEN und WELT-MELDUNGEN (Nummern und Folgen nach docs/design/ereignis-katalog-21-12.md, nur Ampel „sicher“).
 * Takt, Zusammenfassen der Welt-Meldungen und Abrechnung stehen in `takt-liga-welt.ts`.
 *
 * Abweichungen vom Katalog:
 * - L08: „Merken“ setzt den Spieler auf die Merkliste (kostenlos) statt einen Scouting-Auftrag anzulegen. Alle Klubs hoeren dasselbe Geruecht.
 * - L11: Statt der Liga-Akte (noch nicht gebaut) kostet der Einspruch Vorstandsvertrauen. Das Geld verteilt die Liga zu gleichen Teilen zurueck.
 * - L13: Der Katalog nennt weniger Zuschauer-Einnahmen; erlaubt ist hier der Weg ueber die Fans.
 * - L19: Gilt als Lage fuer alle, jeder Klub bekommt die Ansage seines naechsten Gegners (nicht nur Erzrivale oder Tabellennachbar).
 */
import { stammDerWelt } from "@/lib/schatten/ausland-liga";
import { ansageBekannt } from "@/lib/alter/abschiedssaison-kern";
import schattenTeamsJson from "@/data/source/schatten-teams.json";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { kalenderFuer } from "@/lib/season/saison-kalender";
import { ligaRaenge } from "@/lib/arena/arena-stand";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { STADT, kader, kassenKachel, saat, teamName } from "@/lib/ereignisse/helfer";
import type { EreignisBrief, EreignisKontext, EreignisVorlage } from "@/lib/ereignisse/katalog";
import type { EreignisOption } from "@/lib/ereignisse/typen";
import { marktwertSichtText, marktwertSichtVon } from "@/lib/marktwert/marktwert-sicht";
import { getPrimaryTeamRivalry } from "@/lib/rivalries/team-rivalries";
import type { SchattenKontinentStamm, SchattenTeamStamm } from "@/lib/schatten/schatten-typen";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";

const LIGA_TOPF = "an die Liga";

const STAMM = (schattenTeamsJson as unknown as { teams: SchattenTeamStamm[] }).teams;
const KONTINENTE = (schattenTeamsJson as unknown as { kontinente: SchattenKontinentStamm[] }).kontinente;
const klubStamm = (id: string) => STAMM.find((s) => s.id === id) ?? null;
export const gebietName = (k: string) => KONTINENTE.find((x) => x.id === k)?.name ?? k;

const aufzaehlung = (teile: string[]) => (teile.length <= 1 ? (teile[0] ?? "") : `${teile.slice(0, -1).join(", ")} und ${teile.at(-1)}`);
const zuKenntnis: EreignisOption = { id: "kenntnis", label: "Gelesen", detail: "Ihr habt die Nachricht gelesen.", folgen: [] };

/* ---------- Liga-Lagen (alle Klubs am selben Spieltag) ---------- */

/** L11 gibt es hoechstens jede zweite Saison; welche, haengt am Spielstand. */
export function buecherpruefungDran(saveId: string, seasonId: string): boolean {
  return parseSeasonNumber(seasonId) % 2 === saat(`${saveId}|buecher`) % 2;
}

const L11: EreignisVorlage = {
  nr: "L11",
  ebene: "liga",
  absender: "liga_zeitung",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    if (!buecherpruefungDran(ctx.saveId, ctx.seasonId)) return null;
    return {
      titel: "Die Liga prüft die Bücher",
      text: [
        "Die Prüfer der Liga waren bei allen Klubs, und bei allen haben sie Kleinigkeiten gefunden. Jeder soll jetzt eine Nachzahlung leisten.",
        "Was die Liga auf diesem Weg einnimmt, verteilt sie zu gleichen Teilen an alle Klubs zurück, sobald alle geantwortet haben.",
      ],
      kacheln: [kassenKachel(ctx.gameState, ctx.teamId)],
      optionen: [
        { id: "sofort", label: "Sofort zahlen", detail: "Die Sache ist heute erledigt.", zwang: true, folgen: [{ art: "kasse", betrag: 1, an: LIGA_TOPF }] },
        {
          id: "raten",
          label: "In zwei Raten zahlen",
          detail: "Die zweite Hälfte wird erst bei der Abrechnung abgebucht.",
          zwang: true,
          folgen: [
            { art: "kasse", betrag: 0.55, an: LIGA_TOPF },
            { art: "rate", betrag: 0.55, an: LIGA_TOPF },
          ],
        },
        {
          id: "einspruch",
          label: "Einspruch einlegen",
          detail: "Die Nachzahlung wird halbiert, dafür kostet es eine Gebühr. Der Vorstand mag keinen Streit mit der Liga.",
          zwang: true,
          folgen: [
            { art: "kasse", betrag: 0.3, an: "Gebühr an die Liga" },
            { art: "kasse", betrag: 0.5, an: LIGA_TOPF },
            { art: "vertrauen", punkte: -0.1 },
          ],
        },
      ],
      standardOptionId: "raten",
    };
  },
};

const L13: EreignisVorlage = {
  nr: "L13",
  ebene: "liga",
  absender: "liga_zeitung",
  art: "brief",
  charakter: [],
  // Ohne Fans (Arena-Regel aus) haette keine Antwort eine Wirkung, also kommt der Brief dann nicht.
  baue: (ctx) => !arenaAktiv(ctx.gameState) ? null : ({
    titel: "Eine Hitzewelle liegt über den Arenen",
    text: [
      "Seit Tagen steht die Luft, und auf den Rängen wird es kaum erträglich. Die Liga empfiehlt allen Klubs, etwas für die Zuschauer zu tun.",
      "Wer Getränke ausgibt, bezahlt sie selbst. Wer nichts tut, verärgert einen Teil der Fans.",
    ],
    kacheln: [kassenKachel(ctx.gameState, ctx.teamId)],
    optionen: [
      { id: "getraenke", label: "Freigetränke ausgeben", detail: "Wasser und Limonade an allen Eingängen.", folgen: [{ art: "kasse", betrag: 0.3, an: STADT }, { art: "fans", prozent: 2 }] },
      { id: "nichts", label: "Nichts tun", detail: "Die Stände verkaufen wie immer.", folgen: [{ art: "fans", prozent: -2 }] },
    ],
    standardOptionId: "nichts",
  }),
};

/** Der Gegner eines Klubs am Spieltag `spieltag` (1-basiert), wenn es eine Paarung gibt. */
export function gegnerAm(gameState: GameState, teamId: string, spieltag: number): string | null {
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  const paarung = (gameState.seasonState.schedule ?? []).find((f) => f.matchdayId === matchdayId && (f.homeTeamId === teamId || f.awayTeamId === teamId));
  if (!paarung) return null;
  const gegner = paarung.homeTeamId === teamId ? paarung.awayTeamId : paarung.homeTeamId;
  return gegner && gegner !== teamId ? gegner : null;
}

const L19: EreignisVorlage = {
  nr: "L19",
  ebene: "liga",
  absender: "fanblock",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    // Die „Kampfansage“ geht in den Herausforderungen der Spieler auf (02.01.).
    if (menschenTeilAktiv(gameState, "herausforderung")) return null;
    const gegnerId = gegnerAm(gameState, teamId, spieltag);
    const k = kader(gameState, teamId);
    if (!gegnerId || !k.length) return null;
    const gegner = teamName(gameState, gegnerId);
    const rivale = gameState.teamIdentities ? getPrimaryTeamRivalry(gameState, teamId) : null;
    const istRivale = !!rivale && (rivale.teamAId === gegnerId || rivale.teamBId === gegnerId);
    const raenge = ligaRaenge(gameState);
    const eigen = raenge.get(teamId)?.rang;
    const fremd = raenge.get(gegnerId)?.rang;
    const nachbar = eigen != null && fremd != null && Math.abs(eigen - fremd) === 1;
    const alle = k.map((p) => p.id);
    return {
      titel: `Kampfansage von ${gegner}`,
      text: [
        `Vor dem direkten Spiel am ${spieltag}. Spieltag kommt aus dem Lager von ${gegner} eine deutliche Ansage: Gegen euch werde das ein ruhiger Nachmittag.`,
        istRivale
          ? "Das ist kein Zufall, die beiden Klubs können sich seit Langem nicht leiden."
          : nachbar
            ? "In der Tabelle stehen die beiden Klubs direkt nebeneinander, entsprechend gereizt ist die Stimmung."
            : "In dieser Woche stichelt in der Liga fast jeder gegen seinen nächsten Gegner.",
        "Am Spiel selbst ändert deine Antwort nichts. Es geht darum, was danach passiert.",
      ],
      kacheln: [
        { label: "Nächster Gegner", wert: gegner },
        ...(eigen != null && fremd != null ? [{ label: "Tabellenplätze", wert: `${eigen}. gegen ${fremd}.` }] : []),
      ],
      optionen: [
        {
          id: "sticheln",
          label: "Zurücksticheln",
          // Nur mit Saisonkalender greift der Arenabote die Antwort auf (`lib/zeitung/bausteine-ereignisse.ts`); sonst verspricht der Brief nichts.
          // Der zweite Satz steht wörtlich in `vor-der-wahl.ts`, deshalb beziehen sich beide ersten Sätze auf ein weibliches Wort.
          detail: `${kalenderFuer(gameState) ? "Deine Antwort steht morgen in allen Blättern." : "Eine große Ansage vor dem Spiel."} Verliert ihr danach das Duell nach Punkten, fällt sie euch auf die Füße.`,
          folgen: [
            { art: "moral", spielerIds: alle, punkte: 2, wer: "Kader" },
            { art: "fans", prozent: 1 },
            { art: "duellwette", spielerIds: alle, gegnerId, gegner, spieltag, moralSieg: 0, fansSieg: 0, moralNiederlage: -3, fansNiederlage: arenaAktiv(gameState) ? -1 : 0 },
          ],
        },
        {
          id: "platz",
          label: "Auf dem Platz antworten",
          detail: "Holt ihr an diesem Spieltag mehr Punkte als der Gegner, feiert die Kabine. Holt ihr weniger, drückt es die Stimmung.",
          folgen: [{ art: "duellwette", spielerIds: alle, gegnerId, gegner, spieltag, moralSieg: 4, fansSieg: arenaAktiv(gameState) ? 2 : 0, moralNiederlage: -2 }],
        },
        { id: "schweigen", label: "Schweigen", detail: "Ihr lasst die Ansage stehen. Das gefällt nicht jedem in der Kabine.", folgen: [{ art: "moral", spielerIds: alle, punkte: -1, wer: "Kader" }] },
      ],
      standardOptionId: "schweigen",
      fristSpieltage: 1,
    };
  },
};

/**
 * Der Name aus dem Geruecht (ohne Vertrag bei uns, hoechstens 19 Jahre), fuer alle Klubs derselbe. Meist ist es das groesste Talent,
 * in etwa jedem dritten Fall (feste Saat) eines aus der unteren Haelfte. Der Brief sieht in beiden Faellen gleich aus.
 */
export function wunderkindDerSaison(gameState: GameState, saatText: string): { player: Player; alter: number; wo: string; echt: boolean } | null {
  const gebunden = new Set(gameState.rosters.map((r) => r.playerId));
  const ausland = new Map((gameState.schattenWelt?.teams ?? []).flatMap((t) => (t.spieler ?? []).map((v) => [v.p, t.k] as const)));
  const potenzial = new Map((gameState.playerPotential ?? []).map((r) => [r.playerId, r.hiddenPotentialScore]));
  const junge: Array<{ player: Player; alter: number; wert: number }> = [];
  for (const player of gameState.players) {
    const wert = potenzial.get(player.id);
    if (gebunden.has(player.id) || wert == null) continue;
    const alter = alterVonSpieler(gameState, player.id);
    if (alter != null && alter <= 19) junge.push({ player, alter, wert });
  }
  if (!junge.length) return null;
  junge.sort((a, b) => b.wert - a.wert || a.player.id.localeCompare(b.player.id));
  const wurf = saat(`${saatText}|geruecht`);
  const echt = junge.length === 1 || wurf % 3 !== 0;
  const mitte = Math.ceil(junge.length / 2);
  const { player, alter } = echt ? junge[0]! : junge[mitte + (Math.floor(wurf / 3) % (junge.length - mitte))]!;
  const k = ausland.get(player.id);
  return { player, alter, echt, wo: k ? `in ${gebietName(k)}` : "unter den Vereinslosen" };
}

const L08: EreignisVorlage = {
  nr: "L08",
  ebene: "liga",
  absender: "liga_zeitung",
  art: "brief",
  charakter: [],
  baue: (ctx) => {
    const w = wunderkindDerSaison(ctx.gameState, `${ctx.saveId}|${ctx.seasonId}`);
    if (!w) return null;
    return {
      spielerId: w.player.id,
      titel: "Ein Wunderkind macht die Runde",
      text: [
        `In den Gerüchten fällt seit Tagen derselbe Name: ${w.player.name}, ${w.alter} Jahre alt und derzeit ${w.wo}. Wer dabei war, spricht von einer Begabung, wie man sie selten sieht.`,
        "Ob das stimmt, weiß noch niemand. Alle Klubs hören heute dieselbe Geschichte.",
      ],
      kacheln: [
        { label: "Alter", wert: String(w.alter) },
        { label: "Zu finden", wert: w.wo },
      ],
      optionen: [
        { id: "merken", label: "Auf die Merkliste setzen", detail: "Ihr behaltet den Namen im Blick. Das kostet nichts.", folgen: [{ art: "merken", spielerIds: [w.player.id], wer: w.player.name }] },
        { id: "ignorieren", label: "Ignorieren", detail: "Gerüchte gibt es viele.", folgen: [] },
      ],
      standardOptionId: "ignorieren",
    };
  },
};

export const LIGA_WELT_VORLAGEN = { L08, L11, L13, L19 } as const;

/* ---------- Welt ---------- */

/** Wann eine Welt-Meldung kommen darf: Saisonstart, nach der Saisonmitte oder bei Anlass. */
export type WeltFenster = "start" | "mitte" | "anlass";
export type WeltMeldung = { nr: string; fenster: WeltFenster[]; baue: (ctx: EreignisKontext) => EreignisBrief | null };

/** Mittel der Prognose fuer die uebernaechste Saison und danach. */
export function ausblickVon(faktoren: ReadonlyArray<{ horizonIndex: number; factor: number }>): number | null {
  const spaeter = faktoren.filter((f) => f.horizonIndex >= 2);
  return spaeter.length ? spaeter.reduce((s, f) => s + f.factor, 0) / spaeter.length : null;
}

/** Weltfaktor als Einnahmen gegenueber der laufenden Saison (grob 1:1, `docs/regeln/welt-boerse.md`). */
const prozentUnterschied = (faktor: number, heute: number) => Math.round((faktor / heute - 1) * 100);
function einnahmenGegenHeute(faktor: number, heute: number): string {
  const p = prozentUnterschied(faktor, heute);
  return p === 0 ? "etwa so hohen Einnahmen wie heute" : `rund ${Math.abs(p)} % ${p > 0 ? "mehr" : "weniger"} Einnahmen als heute`;
}
function prozentGegenHeute(faktor: number, heute: number): string {
  const p = prozentUnterschied(faktor, heute);
  return p === 0 ? "wie heute" : `${p > 0 ? "+" : "−"}${Math.abs(p)} %`;
}

const W03: WeltMeldung = {
  nr: "W03",
  fenster: ["start"],
  baue: ({ gameState }) => {
    const seasonId = gameState.seasonState.seasonId;
    const vorher = gameState.seasonState.ereignisBuch?.ausblickVorsaison;
    const faktoren = (gameState.seasonState.seasonEconomyFactors ?? []).filter((f) => f.seasonId === seasonId);
    const jetzt = ausblickVon(faktoren);
    const heute = faktoren.find((f) => f.horizonIndex === 0)?.factor ?? 1;
    if (jetzt == null || vorher?.seasonId !== seasonId || jetzt >= 1 === vorher.wert >= 1) return null;
    const gut = jetzt >= 1;
    return {
      titel: gut ? "Der Ausblick hellt sich auf" : "Der Ausblick trübt sich ein",
      text: [
        `Die Analysten haben ihre Meinung geändert. Für die Jahre ab der übernächsten Saison rechnen sie für alle Klubs mit ${einnahmenGegenHeute(jetzt, heute)}.`,
        "Das ist eine Prognose. Sie kann sich wieder ändern.",
      ],
      kacheln: [
        { label: "Erwartet bisher", wert: prozentGegenHeute(vorher.wert, heute) },
        { label: "Erwartet jetzt", wert: prozentGegenHeute(jetzt, heute) },
      ],
      optionen: [zuKenntnis],
      standardOptionId: "kenntnis",
    };
  },
};

const W08: WeltMeldung = {
  nr: "W08",
  fenster: ["start"],
  baue: ({ gameState, seasonId }) => {
    const vorsaison = gameState.schattenWelt?.wertung?.vorsaison;
    if (!vorsaison || vorsaison.saison !== parseSeasonNumber(seasonId) - 1) return null;
    const meister = stammDerWelt(STAMM, gameState.schattenWelt, vorsaison.saison).filter((s, i) => s.ligaStufe === 1 && vorsaison.platz[i] === 1);
    if (!meister.length) return null;
    return {
      titel: "Die Meister der Welten stehen fest",
      text: [
        `Auch in den Auslandsligen ist die Saison vorbei: ${aufzaehlung(meister.map((m) => `in ${gebietName(m.kontinent)} holte der Klub ${m.name} den Titel`))}.`,
      ],
      kacheln: meister.slice(0, 3).map((m) => ({ label: `Meister in ${gebietName(m.kontinent)}`, wert: m.name })),
      optionen: [zuKenntnis],
      standardOptionId: "kenntnis",
    };
  },
};

const W09: WeltMeldung = {
  nr: "W09",
  fenster: ["anlass"],
  baue: ({ gameState, seasonId, teamId }) => {
    const saison = parseSeasonNumber(seasonId);
    const schuld = (t: { kredite?: Array<{ rest: number; saison?: number }> }) => (t.kredite ?? []).filter((k) => (k.saison ?? 0) >= saison - 1).reduce((s, k) => s + k.rest, 0);
    const klub = [...(gameState.schattenWelt?.teams ?? [])].filter((t) => schuld(t) > 0).sort((a, b) => schuld(b) - schuld(a) || a.id.localeCompare(b.id))[0];
    const stamm = klub ? klubStamm(klub.id) : null;
    if (!klub || !stamm) return null;
    // Auswahl und Anzeige nur mit dem, was dieser Klub sieht: der Marktwert, bei Fremden als Spanne (sortiert am unteren Rand).
    const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
    const drei = klub.spieler
      .map((v) => spielerVon.get(v.p))
      .filter((p): p is Player => !!p)
      .map((p) => ({ p, sicht: marktwertSichtVon(gameState, teamId, p) }))
      .sort((a, b) => b.sicht.von - a.sicht.von || a.p.id.localeCompare(b.p.id))
      .slice(0, 3);
    if (!drei.length) return null;
    const namen = aufzaehlung(drei.map((x) => x.p.name));
    return {
      titel: `${stamm.name} braucht Geld`,
      text: [
        `Der Klub ${stamm.name} aus ${gebietName(stamm.kontinent)} musste sich Geld von der Bank leihen. In solchen Lagen wird oft auch über die besten Spieler geredet.`,
        `Nach dem, was ihr wisst, dürften ${namen} am meisten wert sein. Über Preise ist nichts bekannt.`,
      ],
      kacheln: drei.map((x) => ({ label: x.p.name, wert: marktwertSichtText(x.sicht) })),
      optionen: [
        { id: "merken", label: drei.length === 3 ? "Alle drei merken" : "Merken", detail: `${namen} kommen auf deine Merkliste.`, folgen: [{ art: "merken", spielerIds: drei.map((x) => x.p.id), wer: namen }] },
        zuKenntnis,
      ],
      standardOptionId: "kenntnis",
    };
  },
};

/** Nur die frische Ankuendigung nach der Saisonmitte: zum Saisonstart ist der Spieler schon wiedergeboren und traegt neue Werte. */
const W12: WeltMeldung = {
  nr: "W12",
  fenster: ["mitte"],
  baue: ({ gameState, seasonId }) => {
    const buch = gameState.seasonState.karriereBuch;
    if (!buch || buch.saison !== parseSeasonNumber(seasonId)) return null;
    const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
    // Nur echte Groessen: unter den besten 100 Spielern der Welt.
    const schwelle = gameState.players.map((p) => p.rating ?? 0).sort((a, b) => b - a)[Math.min(99, gameState.players.length - 1)] ?? 0;
    const legende = buch.entscheidungen
      .filter((e) => e.ende && e.auslandKlubId && klubStamm(e.auslandKlubId) && ansageBekannt(gameState, e) && !gameState.rosters.some((r) => r.playerId === e.playerId))
      .map((e) => ({ e, p: spielerVon.get(e.playerId) }))
      .filter((x) => x.p && (x.p.rating ?? 0) >= schwelle)
      .sort((a, b) => (b.p!.rating ?? 0) - (a.p!.rating ?? 0) || a.p!.id.localeCompare(b.p!.id))[0];
    if (!legende) return null;
    const stamm = klubStamm(legende.e.auslandKlubId!)!;
    const name = legende.p!.name;
    return {
      spielerId: legende.e.playerId,
      titel: `Karriereende nach der Saison: ${name}`,
      text: [`${legende.e.verletzung ? `Nach einer schweren Verletzung ist für ${name} von ${stamm.name} die Karriere vorbei.` : `${name} von ${stamm.name} hat angekündigt, nach dieser Saison die Karriere zu beenden.`} In ${gebietName(stamm.kontinent)} wird man diesen Namen lange nicht vergessen.`],
      kacheln: [
        { label: "Alter", wert: String(legende.e.alter) },
        { label: "Klub", wert: stamm.name },
      ],
      optionen: [zuKenntnis],
      standardOptionId: "kenntnis",
    };
  },
};

export const WELT_MELDUNGEN: Record<string, WeltMeldung> = { W03, W08, W09, W12 };
