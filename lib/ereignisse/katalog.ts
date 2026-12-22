/**
 * EREIGNIS-KATALOG, Probe (22.12.). Nummern und Folgen nach docs/design/ereignis-katalog-21-12.md, nur Ereignisse der Ampel „sicher“.
 * Jede Vorlage findet ihren Anlass im Spielstand (`finde`) und baut daraus den Brief (`baue`). Rein: kein Zufall ausser der festen Saat.
 *
 * Abweichungen vom Katalog (im PR genannt): W01/W02 bieten nur Antworten mit vorhandenen Hebeln (es gibt keinen Marketing- oder Notreserve-Regler
 * fuer den Manager); bei T06 entfaellt „ein offener Streit endet“.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { istVerletzt, kaderEinesTeams } from "@/lib/marketing/marketing-kontext";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import type { EreignisAbsender, EreignisArt, EreignisEbene, EreignisOption } from "@/lib/ereignisse/typen";

export type EreignisKontext = {
  gameState: GameState;
  teamId: string;
  saveId: string;
  seasonId: string;
  /** Der Brief liegt vor diesem Spieltag (1-basiert). */
  spieltag: number;
  halbserie: 1 | 2;
};

export type EreignisBrief = {
  spielerId?: string | null;
  titel: string;
  text: string[];
  kacheln: { label: string; wert: string }[];
  optionen: EreignisOption[];
  standardOptionId: string | null;
};

export type EreignisVorlage = {
  nr: string;
  ebene: EreignisEbene;
  absender: EreignisAbsender;
  art: EreignisArt;
  /** `null` = heute kein Anlass. */
  baue: (ctx: EreignisKontext) => EreignisBrief | null;
};

/** Feste, plattformunabhaengige Saat (FNV-1a). */
export function saat(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/* ---------- Helfer ueber den Spielstand ---------- */

export type KaderSpieler = { id: string; name: string; player: Player };

export function kader(gameState: GameState, teamId: string): KaderSpieler[] {
  return kaderEinesTeams(gameState, teamId).map(({ player }) => ({ id: player.id, name: player.name, player }));
}

function hatZug(player: Player, zuege: string[]): boolean {
  const alle = [...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].map((t) => String(t).toLowerCase().replace(/[^a-z]/g, ""));
  return zuege.some((z) => alle.includes(z));
}

export function moralVon(gameState: GameState, playerId: string): number {
  return gameState.playerMoraleState?.find((m) => m.playerId === playerId)?.morale ?? 50;
}

function schnittMoral(gameState: GameState, teamId: string): number {
  const k = kader(gameState, teamId);
  if (!k.length) return 50;
  return Math.round(k.reduce((s, p) => s + moralVon(gameState, p.id), 0) / k.length);
}

/** Ergebniszeilen eines Teams an einem Spieltag (1-basiert) der laufenden Saison. */
export function ergebnisseAm(gameState: GameState, teamId: string, spieltag: number) {
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  if (!matchdayId) return [];
  const seasonId = gameState.seasonState.seasonId;
  const ids = new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === seasonId && r.matchdayId === matchdayId).map((r) => r.id));
  return (gameState.seasonState.disciplineResults ?? []).filter((r) => r.teamId === teamId && ids.has(r.matchdayResultId));
}

/** Spieler-Ids, die ein Team an einem Spieltag (1-basiert) aufgestellt hatte; `null`, wenn es keine Aufstellung gibt. */
export function aufgestelltAm(gameState: GameState, teamId: string, spieltag: number): Set<string> | null {
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  const seasonId = gameState.seasonState.seasonId;
  const drafts = (gameState.seasonState.lineupDrafts ?? []).filter((d) => d.teamId === teamId && d.seasonId === seasonId && d.matchdayId === matchdayId);
  if (!drafts.length) return null;
  const ids = new Set<string>();
  for (const d of drafts) for (const e of d.entries) ids.add(e.activePlayerId || e.playerId), ids.add(e.playerId);
  return ids;
}

export function teamName(gameState: GameState, teamId: string): string {
  return gameState.teams.find((t) => t.teamId === teamId)?.name ?? teamId;
}

const c = (betrag: number) => `${betrag.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} C`;
const kassenKachel = (gameState: GameState, teamId: string) => ({ label: "Kasse heute", wert: c(gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) });

const STADT = "an die Stadt";

/* ---------- Spieler ---------- */

const S03: EreignisVorlage = {
  nr: "S03",
  ebene: "spieler",
  absender: "kabine",
  art: "brief",
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    if (spieltag < 4) return null;
    const tage = [spieltag - 3, spieltag - 2, spieltag - 1].map((t) => aufgestelltAm(gameState, teamId, t));
    if (tage.some((t) => !t)) return null;
    const bank = kader(gameState, teamId).filter((p) => !istVerletzt(gameState, p.id, teamId) && tage.every((t) => !t!.has(p.id)));
    if (!bank.length) return null;
    const gewicht = (p: KaderSpieler) => (hatZug(p.player, ["ambitious", "diva"]) ? 1000 : 0) + (p.player.rating ?? 0) + (saat(`${ctx.saveId}|${p.id}`) % 100) / 1000;
    const p = [...bank].sort((a, b) => gewicht(b) - gewicht(a))[0]!;
    return {
      spielerId: p.id,
      titel: `${p.name} will spielen`,
      text: [
        `${p.name} stand in den letzten drei Spieltagen nicht in der Aufstellung, obwohl nichts dagegen sprach. Heute nach dem Training kam die klare Ansage: So kann es nicht weitergehen.`,
        "Du kannst Einsätze versprechen, um Geduld bitten oder einen Wechsel anbieten. Ein Versprechen solltest du nur geben, wenn du es halten willst.",
      ],
      kacheln: [
        { label: "Einsätze in 3 Spieltagen", wert: "0" },
        { label: "Moral heute", wert: String(Math.round(moralVon(gameState, p.id))) },
      ],
      optionen: [
        {
          id: "zusagen",
          label: "Einsätze zusagen",
          detail: "Zwei Einsätze in den nächsten drei Spieltagen.",
          folgen: [
            { art: "moral", spielerIds: [p.id], punkte: 5, wer: p.name },
            { art: "zusage", spielerId: p.id, wer: p.name, einsaetze: 2, spieltage: 3, gehalten: 3, gebrochen: -10 },
          ],
        },
        { id: "vertroesten", label: "Vertrösten", detail: "Du bittest um Geduld, ohne etwas zu versprechen.", folgen: [{ art: "moral", spielerIds: [p.id], punkte: -4, wer: p.name }] },
        {
          id: "wechsel",
          label: "Wechsel anbieten",
          detail: `${p.name} wird zum Verkauf vorgemerkt. Verkauft wird erst, wenn du es willst.`,
          folgen: [
            { art: "vormerken", spielerId: p.id, wer: p.name },
            { art: "moral", spielerIds: [p.id], punkte: 2, wer: p.name },
            { art: "fans", prozent: -1 },
          ],
        },
      ],
      standardOptionId: "vertroesten",
    };
  },
};

const S16: EreignisVorlage = {
  nr: "S16",
  ebene: "spieler",
  absender: "vorstand",
  art: "brief",
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    if (!ergebnisseAm(gameState, teamId, spieltag - 1).some((r) => (r.teamPoints ?? 0) >= 2)) return null;
    const wild = kader(gameState, teamId).filter((p) => hatZug(p.player, ["scandalous", "diva", "egomaniac"]) && !istVerletzt(gameState, p.id, teamId));
    if (!wild.length) return null;
    const p = [...wild].sort((a, b) => saat(`${ctx.saveId}|${ctx.seasonId}|${spieltag}|${a.id}`) - saat(`${ctx.saveId}|${ctx.seasonId}|${spieltag}|${b.id}`))[0]!;
    return {
      spielerId: p.id,
      titel: `${p.name} macht Schlagzeilen`,
      text: [
        `Nach dem Sieg wurde lange gefeiert. ${p.name} war bis in den Morgen unterwegs, und heute steht das in allen Blättern.`,
        "Der Vorstand will wissen, wie du damit umgehst.",
      ],
      kacheln: [{ label: "Moral heute", wert: String(Math.round(moralVon(gameState, p.id))) }],
      optionen: [
        { id: "decken", label: "Decken", detail: "Du stellst dich vor deinen Spieler.", geste: "decken", folgen: [{ art: "moral", spielerIds: [p.id], punkte: 5, wer: p.name }, { art: "fans", prozent: -2 }] },
        { id: "ruegen", label: "Intern rügen", detail: "Ein ernstes Wort hinter verschlossener Tür.", folgen: [{ art: "moral", spielerIds: [p.id], punkte: -5, wer: p.name }, { art: "vertrauen", punkte: 0.1 }] },
        { id: "entschuldigen", label: "Öffentlich entschuldigen lassen", detail: `${p.name} entschuldigt sich vor den Fans.`, folgen: [{ art: "fans", prozent: 3 }, { art: "moral", spielerIds: [p.id], punkte: -3, wer: p.name }] },
      ],
      standardOptionId: "ruegen",
    };
  },
};

/* ---------- Team ---------- */

const T05: EreignisVorlage = {
  nr: "T05",
  ebene: "team",
  absender: "kabine",
  art: "brief",
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    const medaille = ergebnisseAm(gameState, teamId, spieltag - 1).find((r) => r.rank >= 1 && r.rank <= 3);
    if (!medaille) return null;
    const k = kader(gameState, teamId);
    if (!k.length) return null;
    const kapitaenId = gameState.teamCaptains?.find((x) => x.teamId === teamId && x.seasonId === ctx.seasonId)?.playerId;
    const kapitaen = k.find((p) => p.id === kapitaenId) ?? [...k].sort((a, b) => moralVon(gameState, b.id) - moralVon(gameState, a.id))[0]!;
    const disziplin = gameState.disciplines.find((d) => d.id === medaille.disciplineId)?.name ?? "der letzten Disziplin";
    return {
      spielerId: kapitaen.id,
      titel: "Die Kabine will feiern",
      text: [
        `Platz ${medaille.rank} in ${disziplin}. In der Kabine wird schon Musik aufgedreht, und ${kapitaen.name} fragt, ob der Abend freigegeben ist.`,
        "Die Rechnung bezahlt der Verein, das Geld geht an die Stadt.",
      ],
      kacheln: [kassenKachel(gameState, teamId), { label: "Stimmung im Schnitt", wert: String(schnittMoral(gameState, teamId)) }],
      optionen: [
        {
          id: "feiern",
          label: "Feiern lassen",
          detail: "Der ganze Kader geht zusammen weg.",
          geste: "feiern",
          folgen: [
            { art: "kasse", betrag: 0.3, an: STADT },
            { art: "moral", spielerIds: k.map((p) => p.id), punkte: 4, wer: "Kader" },
          ],
        },
        { id: "fokus", label: "Fokus halten", detail: `Nur ${kapitaen.name} darf ein paar Worte sagen.`, folgen: [{ art: "moral", spielerIds: [kapitaen.id], punkte: 3, wer: kapitaen.name }] },
      ],
      standardOptionId: "fokus",
    };
  },
};

const T06: EreignisVorlage = {
  nr: "T06",
  ebene: "team",
  absender: "kabine",
  art: "brief",
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    const k = kader(gameState, teamId);
    const schnitt = schnittMoral(gameState, teamId);
    if (!k.length || schnitt >= 45) return null;
    const alle = k.map((p) => p.id);
    const optionen: EreignisOption[] = [
      { id: "abend", label: "Teamabend", detail: "Essen, Kegeln, lange Gespräche.", geste: "teamabend", folgen: [{ art: "kasse", betrag: 0.8, an: STADT }, { art: "moral", spielerIds: alle, punkte: 3, wer: "Kader" }] },
    ];
    const laenge = gameState.season.matchdayIds?.length || 20;
    if (Math.abs(spieltag - (laenge / 2 + 1)) <= 1) {
      optionen.push({ id: "fahrt", label: "Mannschaftsfahrt", detail: "Drei Tage raus aus allem. Geht nur zur Saisonmitte.", geste: "teamabend", folgen: [{ art: "kasse", betrag: 2, an: STADT }, { art: "moral", spielerIds: alle, punkte: 6, wer: "Kader" }] });
    }
    optionen.push({ id: "nichts", label: "Nichts tun", detail: "Ihr macht weiter wie bisher.", folgen: [] });
    return {
      titel: "Die Stimmung ist im Keller",
      text: [
        "In der Kabine wird wenig gesprochen und noch weniger gelacht. Der Teamarzt, der Zeugwart und sogar der Busfahrer haben es schon angemerkt.",
        "Ein Abend außer der Reihe könnte helfen. Er kostet Geld, und beim zweiten Mal wirkt er nur noch halb so stark.",
      ],
      kacheln: [kassenKachel(gameState, teamId), { label: "Stimmung im Schnitt", wert: String(schnitt) }],
      optionen,
      standardOptionId: "nichts",
    };
  },
};

const T07: EreignisVorlage = {
  nr: "T07",
  ebene: "team",
  absender: "kabine",
  art: "bericht",
  baue: (ctx) => {
    const k = kader(ctx.gameState, ctx.teamId);
    if (!k.length) return null;
    return {
      titel: "Eine ruhige Woche",
      text: ["Diese Woche ist nichts passiert, was eine Entscheidung braucht. Das Training lief ordentlich, die Kabine war entspannt."],
      kacheln: [],
      optionen: [{ id: "ruhe", label: "Ruhige Woche", detail: "", folgen: [{ art: "moral", spielerIds: k.map((p) => p.id), punkte: 1, wer: "Kader" }] }],
      standardOptionId: "ruhe",
    };
  },
};

/* ---------- Liga (alle Klubs am selben Spieltag) ---------- */

const L18: EreignisVorlage = {
  nr: "L18",
  ebene: "liga",
  absender: "fanblock",
  art: "brief",
  baue: (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    const k = kader(gameState, teamId).filter((p) => !istVerletzt(gameState, p.id, teamId));
    if (!k.length) return null;
    const einsaetze = new Map<string, number>(k.map((p) => [p.id, 0]));
    for (let t = 1; t < spieltag; t += 1) for (const id of aufgestelltAm(gameState, teamId, t) ?? []) if (einsaetze.has(id)) einsaetze.set(id, einsaetze.get(id)! + 1);
    const zwei = [...k].sort((a, b) => einsaetze.get(a.id)! - einsaetze.get(b.id)! || a.id.localeCompare(b.id)).slice(0, 2);
    const namen = zwei.map((p) => p.name).join(" und ");
    return {
      titel: "Stadtfest am Wochenende",
      text: [
        "Die Stadt lädt alle Klubs zum Stadtfest ein. Die Fans hoffen auf euch, und die anderen Vereine überlegen gerade dasselbe.",
        "Ein eigener Stand kostet Miete. Wer lieber Spieler schickt, spart das Geld, aber die beiden verlieren ihren freien Tag.",
      ],
      kacheln: [kassenKachel(gameState, teamId), { label: "Würden gehen", wert: namen }],
      optionen: [
        { id: "stand", label: "Stand bezahlen", detail: "Ein Stand mit Trikots und Autogrammkarten.", folgen: [{ art: "kasse", betrag: 0.5, an: STADT }, { art: "fans", prozent: 3 }] },
        { id: "zwei", label: "Zwei Spieler schicken", detail: `${namen} geben Autogramme.`, folgen: [{ art: "fans", prozent: 4 }, { art: "moral", spielerIds: zwei.map((p) => p.id), punkte: -2, wer: namen }] },
        { id: "absagen", label: "Absagen", detail: "Ihr kommt nicht.", folgen: [{ art: "fans", prozent: -2 }] },
      ],
      standardOptionId: "absagen",
    };
  },
};

const L12: EreignisVorlage = {
  nr: "L12",
  ebene: "liga",
  absender: "liga_zeitung",
  art: "brief",
  baue: (ctx) => {
    const { gameState, teamId } = ctx;
    const k = kader(gameState, teamId);
    const optionen: EreignisOption[] = [{ id: "mitfeiern", label: "Mitfeiern", detail: "Ihr seid mit dabei und zahlt euren Anteil.", folgen: [{ art: "kasse", betrag: 0.3, an: STADT }, { art: "fans", prozent: 3 }] }];
    if (parseSeasonNumber(ctx.seasonId) >= 3 && k.length) {
      optionen.push({ id: "legenden", label: "Legenden-Spiel ausrichten", detail: "Alte Helden laufen noch einmal auf.", folgen: [{ art: "kasse", betrag: 0.6, an: STADT }, { art: "fans", prozent: 5 }, { art: "moral", spielerIds: k.map((p) => p.id), punkte: 1, wer: "Kader" }] });
    }
    optionen.push({ id: "fern", label: "Fernbleiben", detail: "Ihr lasst die Festwoche aus.", folgen: [{ art: "fans", prozent: -1 }] });
    return {
      titel: "Die Liga feiert eine Festwoche",
      text: ["Die Liga hat eine Festwoche ausgerufen, mit Umzug, Empfang und viel Programm. Jeder Klub entscheidet selbst, ob er mitmacht."],
      kacheln: [kassenKachel(gameState, teamId)],
      optionen,
      standardOptionId: "fern",
    };
  },
};

/* ---------- Welt (Pflicht) ---------- */

/** Ab dieser Aenderung des Weltfaktors zum Saisonwechsel gibt es eine Schlagzeile (Katalog W01/W02). */
export const BOERSEN_SCHWELLE = 0.08;

export function weltfaktorAenderung(gameState: GameState): { vorher: number; jetzt: number } | null {
  const nummer = parseSeasonNumber(gameState.seasonState.seasonId);
  if (nummer < 2) return null;
  const alle = gameState.seasonState.seasonEconomyFactors ?? [];
  const jetzt = alle.find((f) => f.seasonId === gameState.seasonState.seasonId && f.horizonIndex === 0)?.factor;
  const gemerkt = gameState.seasonState.ereignisBuch?.weltfaktorVorsaison;
  const vorher = gemerkt?.seasonId === gameState.seasonState.seasonId ? gemerkt.factor : null;
  if (jetzt == null || vorher == null) return null;
  return { vorher, jetzt };
}

const GEBIETE = { AUR: "Aurelien", SOL: "Solmara", BRU: "Brumeval", VES: "Vesperia" } as const;

/** Das Auslandsgebiet mit den vollsten Klubkassen, aus echten Zahlen der Schatten-Welt. Ohne Schatten-Welt gibt es keine Aussage. */
function reichstesGebiet(gameState: GameState): string | null {
  const summen = new Map<keyof typeof GEBIETE, number>();
  for (const t of gameState.schattenWelt?.teams ?? []) summen.set(t.k, (summen.get(t.k) ?? 0) + t.kasse);
  const erstes = [...summen].sort((a, b) => b[1] - a[1])[0];
  return erstes ? GEBIETE[erstes[0]] : null;
}

function boerse(nr: "W01" | "W02", ctx: EreignisKontext): EreignisBrief | null {
  const a = weltfaktorAenderung(ctx.gameState);
  if (!a) return null;
  const sturz = nr === "W01";
  if (sturz ? a.jetzt - a.vorher > -BOERSEN_SCHWELLE : a.jetzt - a.vorher < BOERSEN_SCHWELLE) return null;
  const zahl = (x: number) => x.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return {
    titel: sturz ? "Die Börse bricht ein" : "Die Welt boomt",
    text: [
      sturz
        ? `Schwarze Woche an den Märkten. Der Weltfaktor ist von ${zahl(a.vorher)} auf ${zahl(a.jetzt)} gefallen, und damit kommt diese Saison bei allen Klubs weniger Geld an.`
        : `Die Geschäfte laufen wie lange nicht. Der Weltfaktor ist von ${zahl(a.vorher)} auf ${zahl(a.jetzt)} gestiegen, und damit kommt diese Saison bei allen Klubs mehr Geld an.`,
      `Die Zahl steht fest und ändert sich durch deine Antwort nicht. Es geht darum, was dein Klub jetzt sagt.`,
    ],
    kacheln: [
      { label: "Weltfaktor vorher", wert: zahl(a.vorher) },
      { label: "Weltfaktor jetzt", wert: zahl(a.jetzt) },
      kassenKachel(ctx.gameState, ctx.teamId),
    ],
    optionen: sturz
      ? [
          { id: "sparen", label: "Sparkurs verkünden", detail: "Der Vorstand hört das gern, die Fans weniger.", folgen: [{ art: "vertrauen", punkte: 0.1 }, { art: "fans", prozent: -1 }] },
          { id: "mut", label: "Den Fans Mut machen", detail: "Ein Fest trotz Krise.", folgen: [{ art: "kasse", betrag: 0.5, an: STADT }, { art: "fans", prozent: 2 }, { art: "vertrauen", punkte: -0.1 }] },
          { id: "abwarten", label: "Abwarten", detail: "Ihr sagt nichts dazu.", folgen: [] },
        ]
      : [
          { id: "ruecklage", label: "Rücklage bilden", detail: "Der Vorstand hört das gern.", folgen: [{ art: "vertrauen", punkte: 0.1 }] },
          {
            id: "feiern",
            label: "Den Aufschwung feiern",
            detail: "Ein Fest für Fans und Kader.",
            geste: "aufschwung",
            folgen: [
              { art: "kasse", betrag: 0.5, an: STADT },
              { art: "fans", prozent: 2 },
              { art: "moral", spielerIds: kader(ctx.gameState, ctx.teamId).map((p) => p.id), punkte: 1, wer: "Kader" },
            ],
          },
          { id: "abwarten", label: "Abwarten", detail: "Ihr sagt nichts dazu.", folgen: [] },
        ],
    standardOptionId: "abwarten",
  };
}

const W01: EreignisVorlage = { nr: "W01", ebene: "welt", absender: "liga_zeitung", art: "schlagzeile", baue: (ctx) => boerse("W01", ctx) };
const W02: EreignisVorlage = { nr: "W02", ebene: "welt", absender: "liga_zeitung", art: "schlagzeile", baue: (ctx) => boerse("W02", ctx) };

const W04: EreignisVorlage = {
  nr: "W04",
  ebene: "welt",
  absender: "liga_zeitung",
  art: "schlagzeile",
  baue: (ctx) => {
    const gebiet = reichstesGebiet(ctx.gameState);
    if (!gebiet) return null;
    return {
      titel: `${gebiet} hat die vollsten Kassen`,
      text: [
        `Die Wirtschaftsseite der Liga-Zeitung hat auf die Konten der vier Gebiete geschaut. Am meisten Geld liegt derzeit bei den Klubs in ${gebiet}.`,
      ],
      kacheln: [{ label: "Vollste Kassen", wert: gebiet }],
      optionen: [{ id: "kenntnis", label: "Zur Kenntnis genommen", detail: "Ihr habt die Nachricht gelesen.", folgen: [] }],
      standardOptionId: "kenntnis",
    };
  },
};

export const EREIGNIS_VORLAGEN = { S03, S16, T05, T06, T07, L12, L18, W01, W02, W04 } as const;
export type EreignisNr = keyof typeof EREIGNIS_VORLAGEN;
