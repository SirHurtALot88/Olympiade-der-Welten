/**
 * SPIELER-EREIGNISSE, zweiter Teil (22.12.). Aufbau, Regeln und Helfer wie in `katalog-spieler.ts`; auch hier nur Typ-Importe aus `katalog.ts`.
 * Nicht gebaut: S13 Beiname (ein Beiname hat im Spiel noch keinen Ort) und S24 Ueber den Berg (das Leiden-System gibt es noch nicht).
 */
import { verletzungsAngabeFuer } from "@/lib/verletzung/verletzungs-anzeige";
import { istFrischVerlaengert } from "@/lib/market/verlaengert-sperre";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { beziehungFuer, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import { normaleGehaltsForderung } from "@/lib/contracts/normale-forderung";
import { ereignisEintraege } from "@/lib/ereignisse/buch";
import { WICHTIGKEIT_WORT, wichtigkeitVon } from "@/lib/ereignisse/charakter";
import { STADT, aufgestelltAm, c, hatZug, kader, kassenKachel, listbar, moralVon, saat, teamName, type KaderSpieler } from "@/lib/ereignisse/helfer";
import type { EreignisKontext } from "@/lib/ereignisse/katalog";
import {
  andererKapitaen,
  gegnerAm,
  kachelnZu,
  kaderMoral,
  moral,
  moralNach,
  paar,
  schonDa,
  spielbereit,
  vorlage,
  w,
  wichtigste,
  type CharakterRegel,
} from "@/lib/ereignisse/katalog-spieler";
import type { EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";
import { istVerletzt } from "@/lib/marketing/marketing-kontext";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { derbyIntensitaetZwischen } from "@/lib/rivalries/derby";
import { auslandsAngebote, sucheAuslandsKaeufer } from "@/lib/schatten/auslands-angebote";

type Stand = EreignisKontext["gameState"];

/** So weit ueber dem Grundwert zaehlt ein Einsatz als „klar ueber Erwartung“ (etwa jeder vierte Einsatz erreicht das). */
export const UEBER_ERWARTUNG = 1.15;

/** Die letzten drei Einsaetze dieser Saison, alle klar ueber dem Grundwert? */
export function serieUeberErwartung(gameState: Stand, teamId: string, spielerId: string): boolean {
  const tage = gameState.season.matchdayIds ?? [];
  const tagVon = new Map((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => [r.id, tage.indexOf(r.matchdayId)]));
  const letzte = (gameState.seasonState.playerDisciplinePerformances ?? [])
    .filter((z) => z.teamId === teamId && z.playerId === spielerId && tagVon.has(z.matchdayResultId))
    .sort((a, b) => tagVon.get(a.matchdayResultId)! - tagVon.get(b.matchdayResultId)! || a.disciplineSide.localeCompare(b.disciplineSide))
    .slice(-3);
  return letzte.length === 3 && letzte.every((z) => z.baseValue > 0 && z.finalPlayerScore >= z.baseValue * UEBER_ERWARTUNG);
}

const alter = (gameState: Stand, p: KaderSpieler): number | null => alterVonSpieler(gameState, p.id);

const vertragDes = (gameState: Stand, teamId: string, spielerId: string) => gameState.rosters.find((r) => r.teamId === teamId && r.playerId === spielerId);

/** Wer dem Spieler im Kader am naechsten steht (ohne Beziehungsstand: feste Saat). */
function naheste(ctx: EreignisKontext, spielerId: string, anzahl: number): KaderSpieler[] {
  const stand = spielerBeziehungenVon(ctx.gameState);
  return kader(ctx.gameState, ctx.teamId)
    .filter((p) => p.id !== spielerId)
    .map((p) => ({ p, w: stand ? beziehungFuer(stand, spielerId, p.id) : 0, s: saat(`${ctx.saveId}|${spielerId}|${p.id}`) }))
    .sort((a, b) => b.w - a.w || a.s - b.s)
    .slice(0, anzahl)
    .map((x) => x.p);
}

const paare = (p: KaderSpieler, andere: KaderSpieler[], punkte: number): EreignisFolge[] =>
  andere.length ? [{ art: "beziehung", paare: andere.map((o) => ({ a: p.id, b: o.id, punkte })), wer: andere.length > 1 ? `${p.name} mit ${andere.map((o) => o.name).join(" und ")}` : `${p.name} und ${andere[0]!.name}` }] : [];

/** Beziehungs-Folgen gibt es nur mit Beziehungsstand; ohne ihn darf der Text auch keine versprechen. */
const mitBeziehungen = (gameState: Stand) => Boolean(spielerBeziehungenVon(gameState));

/* ---------- S04 Praemienwunsch ---------- */

const PRAEMIE = 1;
const KEINE_PRAEMIE: CharakterRegel = {
  neutral: "hatte darauf gehofft",
  mag: { loyal: "spielt nicht für Geld", relaxed: "nimmt es locker", fair: "kennt die Kasse" },
  stoert: { mercenary: "rechnet dir das genau vor", diva: "hält das für eine Frechheit", egomaniac: "fühlt sich unter Wert", vindictive: "merkt sich das" },
};

const S04 = vorlage("S04", "kabine", (ctx) => {
  const { gameState, teamId } = ctx;
  const bewerber = spielbereit(ctx).filter((p) => {
    const r = vertragDes(gameState, teamId, p.id);
    return r && !schonDa(ctx, "S04", p.id) && serieUeberErwartung(gameState, teamId, p.id) && r.salary < normaleGehaltsForderung(gameState, p.player);
  });
  const soeldner = bewerber.filter((p) => hatZug(p.player, ["mercenary"]));
  const p = wichtigste(ctx, soeldner.length ? soeldner : bewerber);
  if (!p) return null;
  return {
    spielerId: p.id,
    titel: `${p.name} bittet um eine Extrazahlung`,
    text: [
      `In den letzten drei Einsätzen hat ${p.name} deutlich mehr gezeigt, als die Grundwerte erwarten lassen.`,
      `Gleichzeitig liegt das Gehalt unter dem, was heute für ${p.name} üblich wäre. ${p.name} fragt nach einer einmaligen Zahlung.`,
    ],
    kacheln: [...kachelnZu(ctx, p), kassenKachel(gameState, teamId)],
    optionen: [
      { id: "zahlen", label: "Einmalig zahlen", detail: "Der Vertrag bleibt, wie er ist.", geste: "praemie", folgen: [{ art: "kasse", betrag: PRAEMIE, an: `an ${p.name}` }, moral(p, 6, "fühlt sich gesehen")] },
      { id: "ablehnen", label: "Ablehnen", detail: "Du verweist auf den laufenden Vertrag.", folgen: [moralNach(ctx, p, KEINE_PRAEMIE, { mag: w(-2, -3, -3), neutral: w(-4, -5, -6), stoert: w(-7, -8, -10) })] },
    ],
    standardOptionId: "ablehnen",
  };
});

/* ---------- S08 Lauf (Bericht) ---------- */

const S08 = vorlage(
  "S08",
  "liga_zeitung",
  (ctx) => {
    const { gameState, teamId } = ctx;
    const p = wichtigste(ctx, spielbereit(ctx).filter((x) => !schonDa(ctx, "S08", x.id) && serieUeberErwartung(gameState, teamId, x.id)));
    if (!p) return null;
    return {
      spielerId: p.id,
      titel: `${p.name} hat einen Lauf`,
      text: [`Drei Einsätze in Folge lag ${p.name} klar über dem, was die Grundwerte erwarten lassen. Auf den Rängen spricht sich das herum.`],
      kacheln: [],
      optionen: [{ id: "lauf", label: "Ein Lauf", detail: "", folgen: [{ art: "fans", prozent: 1 }] }],
      standardOptionId: "lauf",
    };
  },
  "bericht",
);

/* ---------- S10 Meilenstein (Bericht) ---------- */

const RUNDE_ZAHLEN = [50, 100, 200, 300];
const JUBILAEUM_SAISONS = 5;

/** Einsaetze je Saison aus dem Archiv (verdichtete Saisons tragen Summen, volle die Zeilen). */
function archivEinsaetze(gameState: Stand, spielerId: string): { seasonId: string; teamId: string; auftritte: number }[] {
  return (gameState.seasonState.seasonSnapshots ?? [])
    .filter((s) => s.seasonId !== gameState.season.id)
    .flatMap((s) =>
      s.auftrittsSummen
        ? s.auftrittsSummen.filter((a) => a.playerId === spielerId).map((a) => ({ seasonId: s.seasonId, teamId: a.teamId, auftritte: a.auftritte }))
        : (s.playerDisciplinePerformances ?? []).filter((z) => z.playerId === spielerId).map((z) => ({ seasonId: s.seasonId, teamId: z.teamId, auftritte: 1 })),
    );
}

const saisonsIm = (zeilen: { seasonId: string; teamId: string }[], teamId: string) => new Set(zeilen.filter((z) => z.teamId === teamId).map((z) => z.seasonId)).size;

const S10 = vorlage(
  "S10",
  "liga_zeitung",
  (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    const tage = gameState.season.matchdayIds ?? [];
    const zuletzt = tage[spieltag - 2];
    if (!zuletzt) return null;
    const tagVon = new Map((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id).map((r) => [r.id, r.matchdayId]));
    const treffer = new Map<string, { titel: string; satz: string }>();
    for (const p of kader(gameState, teamId)) {
      const jetzt = (gameState.seasonState.playerDisciplinePerformances ?? []).filter((z) => z.playerId === p.id && tagVon.has(z.matchdayResultId));
      const neu = jetzt.filter((z) => tagVon.get(z.matchdayResultId) === zuletzt).length;
      if (!neu) continue;
      const archiv = archivEinsaetze(gameState, p.id);
      const summe = archiv.reduce((s, z) => s + z.auftritte, 0) + jetzt.length;
      const zahl = RUNDE_ZAHLEN.find((n) => summe >= n && summe - neu < n);
      if (zahl) treffer.set(p.id, { titel: `${p.name}: ${zahl}. Einsatz`, satz: `${p.name} hat den ${zahl}. Einsatz der Laufbahn hinter sich.` });
      else if (saisonsIm(archiv, teamId) === JUBILAEUM_SAISONS - 1 && !schonDa(ctx, "S10", p.id)) {
        treffer.set(p.id, { titel: `${p.name}: fünf Saisons im Klub`, satz: `Für ${p.name} läuft die fünfte Saison in diesem Trikot.` });
      }
    }
    const p = wichtigste(ctx, kader(gameState, teamId).filter((x) => treffer.has(x.id)));
    if (!p) return null;
    return {
      spielerId: p.id,
      titel: treffer.get(p.id)!.titel,
      text: [treffer.get(p.id)!.satz],
      kacheln: [],
      optionen: [{ id: "meilenstein", label: "Meilenstein", detail: "", folgen: [moral(p, 2, "ist stolz darauf")] }],
      standardOptionId: "meilenstein",
    };
  },
  "bericht",
);

/* ---------- S12 Eine Legende meldet sich ---------- */

/** Ehemalige mit fuenf Saisons im Klub oder dabei in einer Meistersaison. */
export function legendenVon(gameState: Stand, teamId: string): { id: string; name: string; saisons: number; titel: boolean }[] {
  const archiv = (gameState.seasonState.seasonSnapshots ?? []).filter((s) => s.seasonId !== gameState.season.id);
  if (!archiv.length) return [];
  const jetzt = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const dabei = new Map<string, { saisons: number; titel: boolean }>();
  for (const s of archiv) {
    const meister = (s.finalStandings ?? []).some((t) => t.teamId === teamId && (t as { rank?: number | null }).rank === 1);
    const spieler = new Set([
      ...(s.auftrittsSummen ?? []).filter((a) => a.teamId === teamId).map((a) => a.playerId),
      ...(s.playerDisciplinePerformances ?? []).filter((z) => z.teamId === teamId).map((z) => z.playerId),
    ]);
    for (const id of spieler) {
      const e = dabei.get(id) ?? { saisons: 0, titel: false };
      dabei.set(id, { saisons: e.saisons + 1, titel: e.titel || meister });
    }
  }
  return [...dabei]
    .filter(([id, e]) => !jetzt.has(id) && (e.saisons >= JUBILAEUM_SAISONS || e.titel))
    .flatMap(([id, e]) => {
      const p = gameState.players.find((x) => x.id === id);
      return p ? [{ id, name: p.name, ...e }] : [];
    });
}

const S12 = vorlage("S12", "kabine", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  if (spieltag < 3 || schonDa(ctx, "S12")) return null;
  const liste = legendenVon(gameState, teamId).sort((a, b) => saat(`${ctx.saveId}|${ctx.seasonId}|${a.id}`) - saat(`${ctx.saveId}|${ctx.seasonId}|${b.id}`));
  const alt = liste[0];
  if (!alt) return null;
  const alle = kader(gameState, teamId).map((p) => p.id);
  return {
    spielerId: alt.id,
    titel: `${alt.name} meldet sich`,
    text: [
      alt.titel ? `${alt.name} war dabei, als der Klub Meister wurde, und hat sich heute gemeldet.` : `${alt.name} hat ${alt.saisons} Saisons hier gespielt und sich heute gemeldet.`,
      "Die alte Verbundenheit ist noch da. Ein Zeichen vom Klub würde ankommen.",
    ],
    kacheln: [kassenKachel(gameState, teamId)],
    optionen: [
      { id: "besuch", label: "In die Kabine einladen", detail: "Der Klub bezahlt die Reise.", folgen: [{ art: "kasse", betrag: 0.3, an: STADT }, { art: "moral", spielerIds: alle, punkte: 2, wer: "Kader" }] },
      { id: "ehrenplatz", label: "Ehrenplatz im Stadion", detail: "Ein fester Platz mit Namensschild.", folgen: [{ art: "kasse", betrag: 0.2, an: STADT }, { art: "fans", prozent: 3 }] },
      { id: "absagen", label: "Absagen", detail: "Gerade passt es nicht.", folgen: [{ art: "fans", prozent: -1 }] },
    ],
    standardOptionId: "absagen",
  };
});

/* ---------- S15 Spielschulden ---------- */

const RATEN = 5;

const S15 = vorlage("S15", "kabine", (ctx) => {
  const { gameState, teamId } = ctx;
  const p = wichtigste(ctx, spielbereit(ctx).filter((x) => hatZug(x.player, ["gambler"]) && !schonDa(ctx, "S15", x.id) && (vertragDes(gameState, teamId, x.id)?.salary ?? 0) > 0.5));
  if (!p) return null;
  const betrag = Math.round((vertragDes(gameState, teamId, p.id)!.salary / 5) * 10) / 10;
  return {
    spielerId: p.id,
    titel: `${p.name} hat Spielschulden`,
    text: [
      `${p.name} hat sich verzockt und braucht schnell Geld. Die Frage ist, ob der Klub einen Vorschuss gibt.`,
      `Ein Vorschuss von ${c(betrag)} käme in ${RATEN} Raten aus dem Gehalt zurück, eine je Spieltag.`,
    ],
    kacheln: [...kachelnZu(ctx, p), kassenKachel(gameState, teamId)],
    optionen: [
      {
        id: "vorschuss",
        label: "Vorschuss geben",
        detail: "Zum Saisonende ist ein offener Rest auf einmal fällig.",
        folgen: [{ art: "kasse", betrag, an: `an ${p.name}` }, { art: "vorschuss", spielerId: p.id, wer: p.name, betrag, raten: RATEN }, moral(p, 4, "ist eine Sorge los")],
      },
      { id: "ablehnen", label: "Ablehnen", detail: "Das muss jeder selbst regeln.", folgen: [moral(p, -6, "fühlt sich im Stich gelassen")] },
    ],
    standardOptionId: "ablehnen",
  };
});

/* ---------- S18 Benefiz ---------- */

const S18 = vorlage("S18", "kabine", (ctx) => {
  const { gameState, teamId } = ctx;
  const p = wichtigste(ctx, spielbereit(ctx).filter((x) => hatZug(x.player, ["altruistic", "caring"]) && !schonDa(ctx, "S18", x.id)));
  if (!p) return null;
  return {
    spielerId: p.id,
    titel: `${p.name} sammelt für einen guten Zweck`,
    text: [`${p.name} hat in der Stadt eine Sammlung angestoßen und dafür eigenes Geld gegeben.`, "Du kannst den Betrag aus der Klubkasse verdoppeln oder die Aktion einfach loben."],
    kacheln: [...kachelnZu(ctx, p), kassenKachel(gameState, teamId)],
    optionen: [
      { id: "verdoppeln", label: "Spende verdoppeln", detail: "Der Klub legt denselben Betrag dazu.", geste: "benefiz", folgen: [{ art: "kasse", betrag: 0.5, an: STADT }, { art: "fans", prozent: 3 }, moral(p, 3, "ist gerührt")] },
      { id: "loben", label: "Öffentlich loben", detail: "Ein paar Worte auf der Klubseite.", folgen: [{ art: "fans", prozent: 1 }] },
      { id: "nichts", label: "Nicht reagieren", detail: "Das ist Privatsache.", folgen: [moral(p, -2, "hätte sich ein Wort gewünscht")] },
    ],
    standardOptionId: "nichts",
  };
});

/* ---------- S19 Ritual ---------- */

const S19 = vorlage("S19", "kabine", (ctx) => {
  const { gameState, teamId } = ctx;
  const p = wichtigste(ctx, spielbereit(ctx).filter((x) => hatZug(x.player, ["obsessive"]) && !schonDa(ctx, "S19", x.id)));
  if (!p) return null;
  const kapitaen = andererKapitaen(ctx, p.id);
  const anderer = kader(gameState, teamId)
    .filter((x) => x.id !== p.id && x.id !== kapitaen?.id)
    .sort((a, b) => saat(`${ctx.saveId}|${ctx.seasonId}|${p.id}|${a.id}`) - saat(`${ctx.saveId}|${ctx.seasonId}|${p.id}|${b.id}`))[0];
  if (!anderer) return null;
  const stand = spielerBeziehungenVon(gameState);
  const optionen: EreignisOption[] = [
    { id: "geben", label: `${p.name} bekommt den Platz`, detail: `${anderer.name} muss umziehen.`, folgen: [moral(p, 4, "hat die Ordnung zurück"), moral(anderer, -3, "musste weichen")] },
  ];
  if (kapitaen && stand) {
    // Der Ausgang steht vorher fest und im Brief: der Kapitaen haelt zu dem, der ihm naeher ist.
    const fuerIhn = beziehungFuer(stand, kapitaen.id, p.id) >= beziehungFuer(stand, kapitaen.id, anderer.id);
    optionen.push({
      id: "kapitaen",
      label: "Den Kapitän entscheiden lassen",
      detail: `${kapitaen.name} würde ${fuerIhn ? p.name : anderer.name} recht geben.`,
      folgen: fuerIhn
        ? [moral(p, 4, "hat den Kapitän auf der Seite"), moral(anderer, -1, "fügt sich dem Kapitän"), paar(kapitaen, anderer, -4)]
        : [moral(p, -1, "fügt sich dem Kapitän"), moral(anderer, 1, "behält den Platz"), paar(kapitaen, p, -4)],
    });
  }
  optionen.push({ id: "ablehnen", label: "Ablehnen", detail: "Alles bleibt, wie es ist.", folgen: [moral(p, -3, "kommt nicht zur Ruhe")] });
  return {
    spielerId: p.id,
    titel: `${p.name} will den Platz von ${anderer.name}`,
    text: [`${p.name} besteht auf einem festen Ablauf, und dazu gehört seit heute der Kabinenplatz von ${anderer.name}.`, "Die beiden schauen jetzt zu dir."],
    kacheln: kachelnZu(ctx, p),
    optionen,
    standardOptionId: "ablehnen",
  };
});

/* ---------- S20 Lampenfieber ---------- */

/** Warum dieses Spiel gross ist: Derby, Topspiel (beide unter den ersten vier) oder Abstiegsduell (beide unter den letzten vier). */
export function grossesSpiel(gameState: Stand, teamId: string, gegner: string): string | null {
  const derby = derbyIntensitaetZwischen(gameState as Parameters<typeof derbyIntensitaetZwischen>[0], teamId, gegner) >= 2;
  if (derby) return "Derby";
  const tabelle = gameState.seasonState.standings ?? {};
  const eigen = tabelle[teamId]?.rank;
  const fremd = tabelle[gegner]?.rank;
  if (eigen == null || fremd == null) return null;
  if (eigen <= 4 && fremd <= 4) return "Topspiel";
  const letzter = Math.max(...Object.values(tabelle).map((t) => t.rank ?? 0));
  return letzter >= 12 && eigen > letzter - 4 && fremd > letzter - 4 ? "Abstiegsduell" : null;
}

const S20 = vorlage("S20", "kabine", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  const gegner = gegnerAm(gameState, teamId, spieltag);
  if (!gegner || spieltag < 4) return null;
  const art = grossesSpiel(gameState, teamId, gegner);
  if (!art) return null;
  const p = wichtigste(ctx, spielbereit(ctx).filter((x) => hatZug(x.player, ["fainthearted", "timid"]) && !schonDa(ctx, "S20", x.id)));
  if (!p) return null;
  const klub = teamName(gameState, gegner);
  const kapitaen = andererKapitaen(ctx, p.id);
  const einsatz = { art: "zusage" as const, spielerId: p.id, wer: p.name, einsaetze: 1, spieltage: 1, nurSpieltag: spieltag };
  return {
    spielerId: p.id,
    titel: `${p.name} hat Lampenfieber`,
    fristSpieltage: 1,
    text: [`Am Spieltag ${spieltag} geht es gegen ${klub}, ein ${art}. ${p.name} schläft seit Tagen schlecht.`, "Du entscheidest, wie der Klub damit umgeht."],
    kacheln: kachelnZu(ctx, p),
    optionen: [
      ...(kapitaen
        ? [{ id: "kapitaen", label: "Den Kapitän zur Seite stellen", detail: `${kapitaen.name} weicht ${p.name} nicht von der Seite.`, folgen: [moral(p, 3, "fühlt sich getragen"), moral(kapitaen, -1, "hat jetzt eine Aufgabe mehr"), ...(mitBeziehungen(gameState) ? [paar(p, kapitaen, 5)] : [])] }]
        : []),
      {
        id: "schonen",
        label: "Schonen",
        detail: `${p.name} wird an diesem Spieltag nicht aufgestellt.`,
        folgen: [moral(p, 2, "ist erleichtert"), { ...einsatz, gehalten: 0, gebrochen: -5, bedingung: "pause" as const }],
      },
      {
        id: "reinwerfen",
        label: "Ins kalte Wasser",
        detail: `${p.name} muss ran. Danach zählt, ob die Disziplin gewonnen wird.`,
        folgen: [{ ...einsatz, gehalten: 6, verloren: -6, gebrochen: -4, bedingung: "sieg" as const }],
      },
      { id: "nichts", label: "Nichts sagen", detail: "Du gehst nicht darauf ein.", folgen: [moral(p, -3, "bleibt damit allein")] },
    ],
    standardOptionId: "nichts",
  };
});

/* ---------- S21 Heimweh ---------- */

const S21 = vorlage("S21", "kabine", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  if (spieltag < 4 || spieltag > 6) return null;
  // In der ersten Saison ist der ganze Draft-Kader „neu“: dort zaehlt nur, wer von einem anderen Klub kam.
  const neu = new Set(
    (gameState.transferHistory ?? []).filter((t) => t.toTeamId === teamId && t.transferType === "buy" && t.seasonId === ctx.seasonId && (t.fromTeamId != null || ctx.seasonId !== "season-1")).map((t) => t.playerId),
  );
  if (!neu.size) return null;
  const tage = Array.from({ length: spieltag - 1 }, (_, i) => aufgestelltAm(gameState, teamId, i + 1));
  const p = wichtigste(ctx, spielbereit(ctx).filter((x) => neu.has(x.id) && !schonDa(ctx, "S21", x.id) && tage.filter((t) => t?.has(x.id)).length <= 1));
  if (!p) return null;
  const freund = naheste(ctx, p.id, 1)[0];
  return {
    spielerId: p.id,
    titel: `${p.name} ist noch nicht angekommen`,
    text: [`${p.name} ist neu hier und kam bisher kaum zum Einsatz. In der Kabine sitzt ${p.name} meistens am Rand.`],
    kacheln: kachelnZu(ctx, p),
    optionen: [
      {
        id: "einsatz",
        label: "Einsatz zusagen",
        detail: "Ein Einsatz in den nächsten fünf Spieltagen. Bei Verletzung oder Sperre gilt die Zusage nicht als gebrochen.",
        folgen: [moral(p, 6, "hat wieder ein Ziel"), { art: "zusage", spielerId: p.id, wer: p.name, einsaetze: 1, spieltage: 5, gehalten: 2, gebrochen: -8 }],
      },
      ...(freund
        ? [{ id: "freund", label: "Jemanden zur Seite stellen", detail: `${freund.name} kümmert sich um ${p.name}.`, folgen: [moral(p, 3, "findet Anschluss"), moral(freund, -1, "hat jetzt eine Aufgabe mehr"), ...(mitBeziehungen(gameState) ? [paar(p, freund, 5)] : [])] }]
        : []),
      { id: "abwarten", label: "Abwarten", detail: "Das gibt sich von allein.", folgen: [moral(p, -4, "fühlt sich fremd")] },
    ],
    standardOptionId: "abwarten",
  };
});

/* ---------- S27 Starallueren ---------- */

const JUNG_BIS = 23;

const S27 = vorlage("S27", "kabine", (ctx) => {
  const { gameState, teamId } = ctx;
  const jung = spielbereit(ctx).filter((p) => (alter(gameState, p) ?? 99) <= JUNG_BIS && !schonDa(ctx, "S27", p.id) && serieUeberErwartung(gameState, teamId, p.id));
  const laut = jung.filter((p) => hatZug(p.player, ["egomaniac", "diva"]));
  const p = wichtigste(ctx, laut.length ? laut : jung);
  if (!p) return null;
  const kapitaen = andererKapitaen(ctx, p.id);
  const aeltere = kader(gameState, teamId)
    .filter((x) => x.id !== p.id && x.id !== kapitaen?.id && (alter(gameState, x) ?? 0) > JUNG_BIS)
    .sort((a, b) => (alter(gameState, b) ?? 0) - (alter(gameState, a) ?? 0) || a.id.localeCompare(b.id))
    .slice(0, 2);
  return {
    spielerId: p.id,
    titel: `${p.name} hebt ab`,
    text: [`Nach drei starken Einsätzen redet ${p.name} in der Kabine, als wäre der Klub ohne ${p.name} nichts.`, "Die Älteren rollen schon mit den Augen."],
    kacheln: [...kachelnZu(ctx, p), { label: "Alter", wert: String(alter(gameState, p)) }],
    optionen: [
      ...(kapitaen
        ? [{ id: "kapitaen", label: "Der Kapitän redet Klartext", detail: `${kapitaen.name} nimmt ${p.name} zur Seite.`, folgen: [moral(p, -3, "fühlt sich zurechtgestutzt"), ...(mitBeziehungen(gameState) ? [paar(p, kapitaen, 4)] : []), kaderMoral(ctx, 1, [p.id])] }]
        : []),
      {
        id: "loben",
        label: "Öffentlich loben",
        detail: aeltere.length ? `Das kommt bei ${aeltere.map((x) => x.name).join(" und ")} nicht gut an.` : "Ein paar große Worte vor allen.",
        folgen: [moral(p, 4, "sonnt sich im Lob"), { art: "fans", prozent: 1 }, ...aeltere.map((x) => moral(x, -2, "fühlt sich übergangen"))],
      },
      { id: "laufen", label: "Laufen lassen", detail: "Das legt sich schon.", folgen: [kaderMoral(ctx, -1, [p.id])] },
    ],
    standardOptionId: "laufen",
  };
});

/* ---------- S28 Ein Auslandsklub lockt ---------- */

/** Der erste Spieler, den ein Auslandsklub heute wirklich bezahlen koennte (dieselbe Suche wie beim Spielervermittler). Kein Preis wird gezeigt. */
function beobachtet(ctx: EreignisKontext): { p: KaderSpieler; klub: string } | null {
  const { gameState, teamId } = ctx;
  if (!gameState.schattenWelt) return null;
  const offen = new Set(auslandsAngebote(gameState).filter((a) => a.status === "offen").map((a) => a.playerId));
  const rang = (p: KaderSpieler) => (hatZug(p.player, ["mercenary", "ambitious"]) ? 1 : 0);
  const kandidaten = spielbereit(ctx)
    .filter((p) => !offen.has(p.id) && !istUnverkaeuflich(gameState, p.id) && !istFrischVerlaengert(gameState, p.id) && (rang(p) || wichtigkeitVon(gameState, teamId, p.id) === "star"))
    .sort((a, b) => rang(b) - rang(a) || saat(`${ctx.saveId}|${ctx.seasonId}|${a.id}`) - saat(`${ctx.saveId}|${ctx.seasonId}|${b.id}`))
    .slice(0, 3);
  const treffer = sucheAuslandsKaeufer(gameState, kandidaten.map((p) => ({ playerId: p.id, preisMin: 0, preisMax: Number.MAX_SAFE_INTEGER })));
  for (const p of kandidaten) {
    const klub = treffer.get(p.id)?.[0]?.name;
    if (klub) return { p, klub };
  }
  return null;
}

const S28 = vorlage("S28", "vorstand", (ctx) => {
  const { gameState, teamId } = ctx;
  if (schonDa(ctx, "S28")) return null;
  const fund = beobachtet(ctx);
  if (!fund) return null;
  const { p, klub } = fund;
  const unruhig = hatZug(p.player, ["mercenary", "ambitious"]);
  const stufe = wichtigkeitVon(gameState, teamId, p.id);
  return {
    spielerId: p.id,
    titel: `${klub} beobachtet ${p.name}`,
    text: [`Aus dem Ausland ist zu hören, dass ${klub} ein Auge auf ${p.name} hat. Ein Angebot liegt nicht vor.`, `${p.name} hat davon auch schon gehört.`],
    kacheln: kachelnZu(ctx, p),
    optionen: [
      { id: "reden", label: "Gespräch führen", detail: "Ihr sprecht offen darüber. Das hält die Unruhe weg, mehr nicht.", folgen: [] },
      {
        id: "zusagen",
        label: "Zukunft zusagen",
        detail: `Du versprichst, dass ${p.name} auch nächste Saison hier spielt. Steht ${p.name} dann nicht im Kader, ist das Wort gebrochen.`,
        folgen: [moral(p, 5, "fühlt sich gewollt"), { art: "bleibt", spielerId: p.id, wer: p.name, gebrochen: stufe === "star" ? -12 : -10, fans: -2 }],
      },
      ...(listbar(gameState, teamId, p.id)
        ? [
            {
              id: "liste",
              label: "Auf die Transferliste setzen",
              detail: "Verkauft ist damit noch nichts, über Angebote entscheidest du.",
              folgen: [{ art: "vormerken" as const, spielerId: p.id, wer: p.name }, moral(p, 1, "darf sich umsehen"), { art: "fans" as const, prozent: -1 }],
            },
          ]
        : []),
      { id: "abwarten", label: "Nichts sagen", detail: "Du lässt das Gerücht laufen.", folgen: [moral(p, unruhig ? -3 : -1, "wird unruhig")] },
    ],
    standardOptionId: "abwarten",
  };
});

/* ---------- S29 Verletzt und gelangweilt ---------- */

const LANGE_PAUSE = 4;

/** Wie viele Spieltage der Spieler ab diesem Spieltag noch ausfaellt. */
function ausfallRest(gameState: Stand, teamId: string, spielerId: string, spieltag: number): number {
  const stand = (gameState.seasonState.playerAvailabilityState ?? []).find((a) => a.playerId === spielerId && a.teamId === teamId && a.injuryStatus === "injured");
  const bis = stand?.injuryUntilMatchday ? (gameState.season.matchdayIds ?? []).indexOf(stand.injuryUntilMatchday) : -1;
  return bis < 0 ? 0 : bis - (spieltag - 1) + 1;
}

const S29 = vorlage("S29", "kabine", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  const lang = kader(gameState, teamId).filter((p) => istVerletzt(gameState, p.id, teamId) && ausfallRest(gameState, teamId, p.id, spieltag) >= LANGE_PAUSE && !schonDa(ctx, "S29", p.id));
  const p = wichtigste(ctx, lang);
  if (!p) return null;
  const zwei = naheste(ctx, p.id, 2);
  const bez = mitBeziehungen(gameState);
  return {
    spielerId: p.id,
    titel: `${p.name} fällt die Decke auf den Kopf`,
    text: [`${p.name} fällt ${verletzungsAngabeFuer(gameState, p.id)?.restText ?? `noch ${ausfallRest(gameState, teamId, p.id, spieltag)} Spieltage`} aus und weiß nichts mit sich anzufangen.`, "An der Dauer der Pause ändert keine Antwort etwas."],
    kacheln: kachelnZu(ctx, p),
    optionen: [
      {
        id: "helfer",
        label: "Als Helfer ins Training holen",
        detail: zwei.length ? `${p.name} arbeitet mit ${zwei.map((x) => x.name).join(" und ")}.` : `${p.name} hilft beim Training.`,
        folgen: [moral(p, 3, "wird gebraucht"), ...(bez ? paare(p, zwei, 4) : [])],
      },
      { id: "urlaub", label: "Heimaturlaub geben", detail: "Ein paar Tage weg vom Klub.", folgen: [moral(p, 6, "tankt auf"), ...(bez ? paare(p, zwei, -2) : [])] },
      { id: "nichts", label: "Nichts tun", detail: "Die Pause geht auch so vorbei.", folgen: [moral(p, -3, "fühlt sich vergessen")] },
    ],
    standardOptionId: "nichts",
  };
});

/* ---------- S30 Comeback (Bericht) ---------- */

const COMEBACK_AB = 5;

const S30 = vorlage(
  "S30",
  "liga_zeitung",
  (ctx) => {
    const { gameState, teamId, spieltag } = ctx;
    const tage = gameState.season.matchdayIds ?? [];
    const zuletzt = aufgestelltAm(gameState, teamId, spieltag - 1);
    if (!zuletzt) return null;
    const zurueck = new Set(
      (gameState.seasonState.injuryEvents ?? [])
        .filter((e) => e.seasonId === ctx.seasonId && e.teamId === teamId && e.result === "injured" && (e.unavailableForMatchdays ?? 1) >= COMEBACK_AB)
        .filter((e) => {
          const am = tage.indexOf(e.matchdayId) + 1;
          // Zuletzt dabei, und seit der Verletzung bis dahin kein einziger Einsatz.
          if (am < 1 || spieltag - 1 - am < COMEBACK_AB || !zuletzt.has(e.playerId)) return false;
          for (let t = am + 1; t < spieltag - 1; t += 1) if (aufgestelltAm(gameState, teamId, t)?.has(e.playerId)) return false;
          return true;
        })
        .map((e) => e.playerId),
    );
    const p = wichtigste(ctx, kader(gameState, teamId).filter((x) => zurueck.has(x.id) && !schonDa(ctx, "S30", x.id)));
    if (!p) return null;
    return {
      spielerId: p.id,
      titel: `${p.name} ist zurück`,
      text: [`Nach langer Pause stand ${p.name} wieder in der Aufstellung. Die Ränge haben das mit Beifall quittiert.`],
      kacheln: [],
      optionen: [{ id: "zurueck", label: "Comeback", detail: "", folgen: [moral(p, 3, "ist wieder da"), { art: "fans", prozent: 1 }] }],
      standardOptionId: "zurueck",
    };
  },
  "bericht",
);

/* ---------- S31 Fanpost ---------- */

const S31 = vorlage("S31", "fanblock", (ctx) => {
  const { gameState, teamId, spieltag } = ctx;
  if (spieltag < 3 || schonDa(ctx, "S31")) return null;
  const p = wichtigste(ctx, spielbereit(ctx).filter((x) => hatZug(x.player, ["fanfavorite", "sexy"])));
  if (!p) return null;
  return {
    spielerId: p.id,
    titel: `Post für ${p.name}`,
    text: [`Ein Kind aus der Stadt hat ${p.name} einen Brief geschrieben, mit selbst gemaltem Bild.`],
    kacheln: [{ label: "Wichtigkeit", wert: WICHTIGKEIT_WORT[wichtigkeitVon(gameState, teamId, p.id)] }, kassenKachel(gameState, teamId)],
    optionen: [
      { id: "einladen", label: "Zum Training einladen", detail: "Der Klub bezahlt die Anfahrt der Familie.", folgen: [{ art: "kasse", betrag: 0.1, an: STADT }, { art: "fans", prozent: 2 }, moral(p, 2, "freut sich über den Besuch")] },
      { id: "autogramm", label: "Autogramm schicken", detail: "Eine Karte mit Unterschrift.", folgen: [{ art: "fans", prozent: 1 }] },
      { id: "liegen", label: "Liegen lassen", detail: "Dafür ist gerade keine Zeit.", folgen: [{ art: "fans", prozent: -1 }] },
    ],
    standardOptionId: "liegen",
  };
});

/* ---------- S33 Familienzuwachs (Bericht) ---------- */

const FAMILIE_JEDE = 8;

const S33 = vorlage(
  "S33",
  "kabine",
  (ctx) => {
    const { gameState, teamId } = ctx;
    if (saat(`${ctx.saveId}|${ctx.seasonId}|${teamId}|${ctx.halbserie}|S33`) % FAMILIE_JEDE !== 0) return null;
    const schon = new Set(ereignisEintraege(gameState).filter((e) => e.katalogNr === "S33").map((e) => e.spielerId));
    const kandidaten = kader(gameState, teamId).filter((p) => {
      const jahre = alter(gameState, p);
      return jahre != null && jahre >= 24 && jahre <= 36 && !schon.has(p.id);
    });
    const p = [...kandidaten].sort((a, b) => saat(`${ctx.saveId}|${ctx.seasonId}|${a.id}`) - saat(`${ctx.saveId}|${ctx.seasonId}|${b.id}`))[0];
    if (!p) return null;
    return {
      spielerId: p.id,
      titel: `Nachwuchs bei ${p.name}`,
      text: [`${p.name} hat Nachwuchs bekommen. In der Kabine wurde heute angestoßen.`],
      kacheln: [{ label: "Moral heute", wert: String(Math.round(moralVon(gameState, p.id))) }],
      optionen: [{ id: "glueckwunsch", label: "Glückwunsch", detail: "", folgen: [moral(p, 5, "ist überglücklich"), kaderMoral(ctx, 1, [p.id])] }],
      standardOptionId: "glueckwunsch",
    };
  },
  "bericht",
);

export const SPIELER_VORLAGEN_B = { S04, S08, S10, S12, S15, S18, S19, S20, S21, S27, S28, S29, S30, S31, S33 } as const;
