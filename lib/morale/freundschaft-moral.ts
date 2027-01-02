/**
 * FREUNDSCHAFT WIRKT AUF DIE MORAL (26.12., Paket M5 der Spur Menschen; Chris hat die Zahlen am 15.12. freigegeben).
 *
 * Zwei Wirkungen, beide nur aus der Sicht des Spielers auf den anderen (`spielerBeziehungen`, gerichtet):
 *   1. STAND: je Freund im Kader +1, Bund +2, Rivale -1, Erzfeind -2.
 *   2. ABSCHIED: schickt der Klub einen Freund weg (Verkauf oder Aufloesung) -3, einen Bund -6; laeuft ein Vertrag aus oder endet die
 *      Karriere, halb so viel. Klingt ueber `ABSCHIED_DAUER` Spieltage aus.
 * FAMILIE (2.1., Teil `familie`, `lib/beziehungen/familie.ts`): das Band zaehlt VOR der Stufe. Ehe/Partner und Eltern-Kind +4 im
 * Kader und -10 beim Abschied, Geschwister +3 / -8, uebrige Verwandte +2 / -6; zerstritten (Reibung oder schlechter) -3 und kein
 * Abschiedsschmerz. Familie und Freunde stehen in EINER Staffel. Weiche Bremse statt Deckel: was die Familie im Kader ueber
 * `FAMILIE_BREMSE_AB` bringt, zaehlt halb.
 *
 * Je weiterer Freund (oder Rivale, oder Abschied) zaehlt weniger: voll, halb, danach ein Viertel. KEIN Deckel.
 *
 * Der Abschied wird nicht gebucht, sondern aus dem Transferprotokoll (Karriereenden: Vertragsereignisse) GELESEN: so zaehlt jeder Weg
 * (Fenster, Vormerkung, Vermittler, KI, Angebot, Ausland, Aufloesung, Vertragsende) und jeder Abgang genau einmal. Verkaufsfenster (`verkaufTrifft`), KI-Verkaufswert und Moral
 * lesen dieselben Funktionen (gezeigt = gebucht).
 *
 * Gilt nur mit dem Teil "freundschaft-moral" im Stempel `menschenRegel` (neue Spiele) und mit der Regel `spielerBeziehungenRegel`.
 */
import { bandZwischen, familieAktiv, familienWort, familieVon, type FamilienBand } from "@/lib/beziehungen/familie";
import {
  BEZIEHUNG_VERBLASSEN,
  beziehungsWert,
  eintragVon,
  stufeFuerWert,
  type SpielerBeziehungenStand,
} from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState, PlayerMoraleReason, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { aktuelleSaisonId, aktuellerSpieltag } from "@/lib/ereignisse/buch";
import { gemerktJe } from "@/lib/foundation/rechen-merker";
import { istAusgelaufenerVertrag } from "@/lib/market/transfer-sold-cooldown";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { spielerBeziehungenRegelAktivFuer } from "@/lib/resolve/spieler-beziehungen-regel";

export const FREUNDSCHAFT_MORAL_TEIL = "freundschaft-moral";
export const STAND_PUNKTE = { erzfeind: -2, rivale: -1, freund: 1, bund: 2 } as const;
export const ABSCHIED_PUNKTE = { freund: -3, bund: -6 } as const;
/** Familie im selben Kader bzw. Abschied eines Verwandten, je Band. Vorschlaege aus dem Konzept „Die Welt lebt“ (2.1.), ungemessen. */
export const FAMILIE_STAND: Record<FamilienBand, number> = { paar: 4, "eltern-kind": 4, geschwister: 3, verwandt: 2 };
export const FAMILIE_ABSCHIED: Record<FamilienBand, number> = { paar: -10, "eltern-kind": -10, geschwister: -8, verwandt: -6 };
export const FAMILIE_ZERSTRITTEN = -3;
export const FAMILIE_BREMSE_AB = 6;
/** Wechsel: wie viele „Freunde“ ein Verwandter im Zielkader wert ist. */
export const FAMILIE_ZUG: Record<FamilienBand, number> = { paar: 3, "eltern-kind": 3, geschwister: 2, verwandt: 1.5 };

/** Vertragsende und Karriereende wiegen so viel wie dieser Anteil eines Wegschickens. */
export const ABSCHIED_OHNE_ZUTUN = 0.5;
/** Nach so vielen Spieltagen ist ein Abschied verdaut (linear, wie ein Ereignis-Brief). */
export const ABSCHIED_DAUER = 8;
/** Der Erste zaehlt voll, der Zweite halb, jeder weitere ein Viertel. */
export const STAFFEL = [1, 0.5, 0.25] as const;
const NAMEN_IM_GRUND = 3;

const rund = (n: number) => Math.round(n * 10) / 10;

export function freundschaftMoralAktiv(gameState: GameState): boolean {
  return menschenTeilAktiv(gameState, FREUNDSCHAFT_MORAL_TEIL) && spielerBeziehungenRegelAktivFuer(gameState);
}

/** Summe mit Staffel, groesste Betraege zuerst. Alle Werte haben dasselbe Vorzeichen. */
export function staffelSumme(punkte: readonly number[]): number {
  return [...punkte]
    .sort((a, b) => Math.abs(b) - Math.abs(a))
    .reduce((summe, p, i) => summe + p * STAFFEL[Math.min(i, STAFFEL.length - 1)]!, 0);
}

const namenKarten = new WeakMap<object, Map<string, string>>();
function nameVon(gameState: GameState, playerId: string): string {
  let karte = namenKarten.get(gameState.players);
  if (!karte) namenKarten.set(gameState.players, (karte = new Map(gameState.players.map((p) => [p.id, p.name] as const))));
  return karte.get(playerId) ?? playerId;
}

function namenListe(namen: string[]): string {
  if (namen.length <= NAMEN_IM_GRUND) return namen.join(", ");
  return `${namen.slice(0, NAMEN_IM_GRUND).join(", ")} und ${namen.length - NAMEN_IM_GRUND} weitere`;
}

const kaderIds = (gameState: GameState, teamId: string): Set<string> =>
  gemerktJe("freundschaft-kader", gameState, teamId, () => new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId)));

/* ---------------------------------------------------------------- Stand: Freunde und Rivalen im Kader */

export function freundschaftStandZeilen(gameState: GameState, playerId: string, teamId: string): PlayerMoraleReason[] {
  if (!freundschaftMoralAktiv(gameState)) return [];
  const stand = gameState.seasonState.spielerBeziehungen;
  const familie = familieAktiv(gameState) ? familieVon(playerId) : null;
  if (!stand?.von?.[playerId] && !familie?.size) return [];
  type Nahe = { name: string; punkte: number; familie: boolean };
  const freunde: Nahe[] = [];
  const rivalen: Nahe[] = [];
  for (const mate of kaderIds(gameState, teamId)) {
    if (mate === playerId) continue;
    const stufe = stufeFuerWert(beziehungsWert(eintragVon(stand, playerId, mate)));
    const band = familie?.get(mate)?.band;
    if (band) {
      const name = `${nameVon(gameState, mate)} (${familienWort(playerId, mate)})`;
      if (istZerstritten(stufe)) rivalen.push({ name, punkte: FAMILIE_ZERSTRITTEN, familie: true });
      else freunde.push({ name, punkte: FAMILIE_STAND[band], familie: true });
    } else if (stufe === "freund" || stufe === "bund") freunde.push({ name: nameVon(gameState, mate), punkte: STAND_PUNKTE[stufe], familie: false });
    else if (stufe === "rivale" || stufe === "erzfeind") rivalen.push({ name: nameVon(gameState, mate), punkte: STAND_PUNKTE[stufe], familie: false });
  }
  const zeilen = (liste: Nahe[], arten: Array<{ familie: boolean; reasonId: string; titel: string }>): PlayerMoraleReason[] => {
    // EINE Staffel ueber Familie und Freunde (bzw. Zoff und Rivalen), danach je Zeile aufgeteilt.
    const sortiert = [...liste].sort((a, b) => Math.abs(b.punkte) - Math.abs(a.punkte) || a.name.localeCompare(b.name, "de"));
    const gestaffelt = sortiert.map((e, i) => ({ ...e, punkte: e.punkte * STAFFEL[Math.min(i, STAFFEL.length - 1)]! }));
    return arten.flatMap((art) => {
      const teil = gestaffelt.filter((e) => e.familie === art.familie);
      if (teil.length === 0) return [];
      let summe = teil.reduce((s, e) => s + e.punkte, 0);
      if (art.familie && summe > FAMILIE_BREMSE_AB) summe = FAMILIE_BREMSE_AB + (summe - FAMILIE_BREMSE_AB) / 2;
      return [{ reasonId: art.reasonId, label: `${art.titel}: ${namenListe(teil.map((e) => e.name))}`, valueDelta: rund(summe), source: "freundschaft" as const }];
    });
  };
  return [
    ...zeilen(freunde, [
      { familie: true, reasonId: "familie_im_kader", titel: "Familie im Kader" },
      { familie: false, reasonId: "freunde_im_kader", titel: "Freunde im Kader" },
    ]),
    ...zeilen(rivalen, [
      { familie: true, reasonId: "familienzoff", titel: "Zoff in der Familie" },
      { familie: false, reasonId: "rivalen_im_kader", titel: "Rivalen im Kader" },
    ]),
  ];
}

/** Ab Reibung ist ein Verwandter kein Halt mehr, sondern Zoff. */
function istZerstritten(stufe: string): boolean {
  return stufe === "reibung" || stufe === "rivale" || stufe === "erzfeind";
}

/* ---------------------------------------------------------------- Abschied: gegangene Freunde */

type Abgang = { playerId: string; alter: number; zeit: string; vorsaison: boolean; gewicht: number };

const nummer = (id: string | null | undefined): number | null => {
  const treffer = /(\d+)\s*$/.exec(id ?? "");
  return treffer ? Number(treffer[1]) : null;
};

/** Gewertete Spieltage seit dem Abgang; `null` = zaehlt nicht (mehr). Aus der Vorsaison zaehlt nur das Fenster zum Saisonwechsel. */
function alterDesVerkaufs(gameState: GameState, eintrag: TransferHistoryEntry): { alter: number; vorsaison: boolean } | null {
  const saison = aktuelleSaisonId(gameState);
  const heute = aktuellerSpieltag(gameState);
  if (eintrag.seasonId === saison) {
    const index = gameState.season.matchdayIds?.indexOf(eintrag.matchdayId ?? "") ?? -1;
    const spieltag = index >= 0 ? index + 1 : (nummer(eintrag.matchdayId) ?? 1);
    return { alter: Math.max(0, heute - spieltag), vorsaison: false };
  }
  const vorige = nummer(saison);
  const spieltag = nummer(eintrag.matchdayId);
  if (vorige == null || nummer(eintrag.seasonId) !== vorige - 1 || spieltag == null) return null;
  return spieltag >= (gameState.season.matchdayIds?.length ?? 0) ? { alter: heute - 1, vorsaison: true } : null;
}

/** Ein Karriereende traegt keinen Spieltag: es faellt ans Saisonende und wirkt wie ein Abgang im Fenster zum Saisonwechsel. */
function alterDesKarriereEndes(gameState: GameState, saisonId: string): { alter: number; vorsaison: boolean } | null {
  const saison = aktuelleSaisonId(gameState);
  const heute = aktuellerSpieltag(gameState);
  const amSaisonende = heute >= (gameState.season.matchdayIds?.length ?? 0);
  if (saisonId === saison) return { alter: amSaisonende ? 0 : heute - 1, vorsaison: false };
  const vorige = nummer(saison);
  return vorige != null && nummer(saisonId) === vorige - 1 ? { alter: heute - 1, vorsaison: true } : null;
}

/** Wer den Klub verlassen hat und noch nachwirkt; je Spieler einmal (der juengste Abgang). */
function abgaengeVon(gameState: GameState, teamId: string): Abgang[] {
  return gemerktJe("freundschaft-abgaenge", gameState, teamId, () => {
    const kader = kaderIds(gameState, teamId);
    const jeSpieler = new Map<string, Abgang>();
    const merke = (playerId: string, zeit: string, gewicht: number, wann: { alter: number; vorsaison: boolean } | null) => {
      if (kader.has(playerId)) return; // zurueckgeholt
      if (!wann || wann.alter >= ABSCHIED_DAUER) return;
      const vorher = jeSpieler.get(playerId);
      if (!vorher || zeit > vorher.zeit) jeSpieler.set(playerId, { playerId, zeit, gewicht, ...wann });
    };
    for (const eintrag of gameState.transferHistory ?? []) {
      if (eintrag.fromTeamId !== teamId) continue;
      const gewicht = istAusgelaufenerVertrag(eintrag) ? ABSCHIED_OHNE_ZUTUN : 1;
      merke(eintrag.playerId, eintrag.happenedAt, gewicht, alterDesVerkaufs(gameState, eintrag));
    }
    for (const ereignis of gameState.seasonState.contractEvents ?? []) {
      if (ereignis.teamId !== teamId || ereignis.decisionReason !== "karriere_ende") continue;
      merke(ereignis.playerId, ereignis.timestamp, ABSCHIED_OHNE_ZUTUN, alterDesKarriereEndes(gameState, ereignis.seasonId));
    }
    return [...jeSpieler.values()];
  });
}

/** Freund oder Bund aus Sicht von `a` auf `b`; nach dem Saisonwechsel wird das Verblassen der Vorsaison herausgerechnet. */
function freundStufe(stand: SpielerBeziehungenStand, a: string, b: string, vorsaison: boolean): "freund" | "bund" | null {
  const eintrag = eintragVon(stand, a, b);
  if (!eintrag) return null;
  const laufend = vorsaison ? eintrag.laufend / BEZIEHUNG_VERBLASSEN : eintrag.laufend;
  const stufe = stufeFuerWert(beziehungsWert({ laufend, narbe: eintrag.narbe }));
  return stufe === "freund" || stufe === "bund" ? stufe : null;
}

export type NaheStufe = "freund" | "bund" | "familie";

/**
 * Wie nah `a` an `b` steht und was der Abschied von `b` ihn kostet: das Familienband (wenn die Regel gilt) zaehlt vor der Stufe;
 * zerstrittene Familie trauert nicht. `null` = kein Abschiedsschmerz.
 */
function naehe(gameState: GameState, a: string, b: string, vorsaison: boolean): { stufe: NaheStufe; punkte: number } | null {
  const stand = gameState.seasonState.spielerBeziehungen;
  const band = familieAktiv(gameState) ? bandZwischen(a, b)?.band : undefined;
  if (band) return istZerstritten(stufeFuerWert(beziehungsWert(eintragVon(stand, a, b)))) ? null : { stufe: "familie", punkte: FAMILIE_ABSCHIED[band] };
  const stufe = stand ? freundStufe(stand, a, b, vorsaison) : null;
  return stufe ? { stufe, punkte: ABSCHIED_PUNKTE[stufe] } : null;
}

/** Wer aus dem Kader dieses Klubs ist sein Freund, mit ihm im Bund oder mit ihm verwandt? */
export function freundeImKlub(gameState: GameState, playerId: string, teamId: string): Array<{ playerId: string; stufe: NaheStufe; punkte: number }> {
  return gameState.rosters.flatMap((r) => {
    if (r.teamId !== teamId || r.playerId === playerId) return [];
    const nah = naehe(gameState, r.playerId, playerId, false);
    return nah ? [{ playerId: r.playerId, ...nah }] : [];
  });
}

/** Die einzelnen (ausgeklungenen) Abschiede, die einen Spieler noch druecken. */
function abschiede(gameState: GameState, playerId: string, teamId: string): Array<{ playerId: string; punkte: number; stufe: NaheStufe }> {
  const stand = gameState.seasonState.spielerBeziehungen;
  if (!stand?.von?.[playerId] && !(familieAktiv(gameState) && familieVon(playerId).size)) return [];
  const abgaenge = abgaengeVon(gameState, teamId);
  if (abgaenge.length === 0) return [];
  // Wer erst NACH dem Abgang dazukam, hat keinen Abschied erlebt.
  const dazu = (gameState.transferHistory ?? []).reduce<string>(
    (juengste, e) => (e.playerId === playerId && e.toTeamId === teamId && e.happenedAt > juengste ? e.happenedAt : juengste),
    "",
  );
  return abgaenge.flatMap((abgang) => {
    if (abgang.playerId === playerId || dazu > abgang.zeit) return [];
    const nah = naehe(gameState, playerId, abgang.playerId, abgang.vorsaison);
    if (!nah) return [];
    return [{ playerId: abgang.playerId, stufe: nah.stufe, punkte: nah.punkte * abgang.gewicht * (1 - abgang.alter / ABSCHIED_DAUER) }];
  });
}

/** Die Moral-Zeile "Abschied von …" (oder `null`). */
export function abschiedsZeile(gameState: GameState, playerId: string, teamId: string): PlayerMoraleReason | null {
  if (!freundschaftMoralAktiv(gameState)) return null;
  const liste = abschiede(gameState, playerId, teamId).sort((a, b) => a.punkte - b.punkte);
  const punkte = rund(staffelSumme(liste.map((e) => e.punkte)));
  if (punkte === 0) return null;
  return {
    reasonId: "abschied_freund",
    label: `Abschied von ${namenListe(liste.map((e) => nameVon(gameState, e.playerId)))}`,
    valueDelta: punkte,
    source: "freundschaft",
  };
}

/* ---------------------------------------------------------------- Vorschau: wen trifft ein Verkauf? */

export type VerkaufBetroffener = { playerId: string; name: string; stufe: NaheStufe; punkte: number; /** „Tochter“ usw.: was der Verkaufte fuer ihn ist. */ familie?: string };

/**
 * Wen im Kader trifft der Verkauf dieses Spielers, und um wie viele Moralpunkte zusaetzlich (mit Staffel ueber schon
 * laufende Abschiede)? Am staerksten Betroffene zuerst. Ohne Regel leer.
 */
export function verkaufTrifft(gameState: GameState, soldPlayerId: string, teamId: string): VerkaufBetroffener[] {
  if (!freundschaftMoralAktiv(gameState)) return [];
  const kader = kaderIds(gameState, teamId);
  if (!kader.has(soldPlayerId)) return [];
  const treffer: VerkaufBetroffener[] = [];
  for (const mate of kader) {
    if (mate === soldPlayerId) continue;
    const nah = naehe(gameState, mate, soldPlayerId, false);
    if (!nah) continue;
    const bisher = abschiede(gameState, mate, teamId).map((e) => e.punkte);
    const punkte = rund(staffelSumme([...bisher, nah.punkte]) - staffelSumme(bisher));
    const familie = nah.stufe === "familie" ? (familienWort(mate, soldPlayerId) ?? undefined) : undefined;
    treffer.push({ playerId: mate, name: nameVon(gameState, mate), stufe: nah.stufe, punkte, ...(familie ? { familie } : {}) });
  }
  return treffer.sort((a, b) => a.punkte - b.punkte || a.name.localeCompare(b.name, "de"));
}

/** Bei so vielen verlorenen Moralpunkten im Kader ist die halbe Bremse erreicht. */
export const FREUNDSCHAFT_HALB = 9;

/**
 * Wie schwer der Moralverlust eines Verkaufs fuer die KI wiegt, 0 bis fast 1 (weich auslaufend, kein Deckel). EINE Funktion fuer den
 * Verkaufsplan (`ai-composite-sell-score`) und die Forderung an Kaeufer (`angebot-preis`).
 */
export function freundschaftBremse(gameState: GameState, soldPlayerId: string, teamId: string): number {
  const verlust = -verkaufTrifft(gameState, soldPlayerId, teamId).reduce((summe, t) => summe + t.punkte, 0);
  return verlust > 0 ? verlust / (verlust + FREUNDSCHAFT_HALB) : 0;
}
