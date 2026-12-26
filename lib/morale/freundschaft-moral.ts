/**
 * FREUNDSCHAFT WIRKT AUF DIE MORAL (26.12., Paket M5 der Spur Menschen; Chris hat die Zahlen am 15.12. freigegeben).
 *
 * Zwei Wirkungen, beide nur aus der Sicht des Spielers auf den anderen (`spielerBeziehungen`, gerichtet):
 *   1. STAND: je Freund im Kader +1, Bund +2, Rivale -1, Erzfeind -2.
 *   2. ABSCHIED: verkauft der Klub einen Freund -3, einen Bund -6; klingt ueber `ABSCHIED_DAUER` Spieltage aus.
 * Je weiterer Freund (oder Rivale, oder Abschied) zaehlt weniger: voll, halb, danach ein Viertel. KEIN Deckel.
 *
 * Der Abschied wird nicht gebucht, sondern aus dem Transferprotokoll GELESEN: so zaehlt jeder Verkaufsweg (Fenster, Vormerkung,
 * Vermittler, KI, Angebot, Ausland) und jeder Verkauf genau einmal. Verkaufsfenster (`verkaufTrifft`), KI-Verkaufswert und Moral
 * lesen dieselben Funktionen (gezeigt = gebucht).
 *
 * Gilt nur mit dem Teil "freundschaft-moral" im Stempel `menschenRegel` (neue Spiele) und mit der Regel `spielerBeziehungenRegel`.
 */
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
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { spielerBeziehungenRegelAktivFuer } from "@/lib/resolve/spieler-beziehungen-regel";

export const FREUNDSCHAFT_MORAL_TEIL = "freundschaft-moral";
export const STAND_PUNKTE = { erzfeind: -2, rivale: -1, freund: 1, bund: 2 } as const;
export const ABSCHIED_PUNKTE = { freund: -3, bund: -6 } as const;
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
  if (!stand?.von?.[playerId]) return [];
  const freunde: Array<{ name: string; punkte: number }> = [];
  const rivalen: Array<{ name: string; punkte: number }> = [];
  for (const mate of kaderIds(gameState, teamId)) {
    if (mate === playerId) continue;
    const stufe = stufeFuerWert(beziehungsWert(eintragVon(stand, playerId, mate)));
    if (stufe === "freund" || stufe === "bund") freunde.push({ name: nameVon(gameState, mate), punkte: STAND_PUNKTE[stufe] });
    else if (stufe === "rivale" || stufe === "erzfeind") rivalen.push({ name: nameVon(gameState, mate), punkte: STAND_PUNKTE[stufe] });
  }
  const zeile = (liste: typeof freunde, reasonId: string, titel: string): PlayerMoraleReason[] => {
    if (liste.length === 0) return [];
    liste.sort((a, b) => Math.abs(b.punkte) - Math.abs(a.punkte) || a.name.localeCompare(b.name, "de"));
    return [
      {
        reasonId,
        label: `${titel}: ${namenListe(liste.map((e) => e.name))}`,
        valueDelta: rund(staffelSumme(liste.map((e) => e.punkte))),
        source: "freundschaft",
      },
    ];
  };
  return [...zeile(freunde, "freunde_im_kader", "Freunde im Kader"), ...zeile(rivalen, "rivalen_im_kader", "Rivalen im Kader")];
}

/* ---------------------------------------------------------------- Abschied: verkaufte Freunde */

type Abgang = { playerId: string; alter: number; zeit: string; vorsaison: boolean };

const nummer = (id: string | null | undefined): number | null => {
  const treffer = /(\d+)\s*$/.exec(id ?? "");
  return treffer ? Number(treffer[1]) : null;
};

/** Gewertete Spieltage seit dem Verkauf; `null` = zaehlt nicht (mehr). Aus der Vorsaison zaehlt nur das Fenster zum Saisonwechsel. */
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

/** Wer den Klub per Verkauf verlassen hat und noch nachwirkt; je Spieler einmal (der juengste Verkauf). */
function abgaengeVon(gameState: GameState, teamId: string): Abgang[] {
  return gemerktJe("freundschaft-abgaenge", gameState, teamId, () => {
    const kader = kaderIds(gameState, teamId);
    const jeSpieler = new Map<string, Abgang>();
    for (const eintrag of gameState.transferHistory ?? []) {
      if (eintrag.fromTeamId !== teamId || (eintrag.transferType !== "sell" && eintrag.transferType !== "buy")) continue;
      if (kader.has(eintrag.playerId)) continue; // zurueckgeholt
      const wann = alterDesVerkaufs(gameState, eintrag);
      if (!wann || wann.alter >= ABSCHIED_DAUER) continue;
      const vorher = jeSpieler.get(eintrag.playerId);
      if (!vorher || eintrag.happenedAt > vorher.zeit) jeSpieler.set(eintrag.playerId, { playerId: eintrag.playerId, zeit: eintrag.happenedAt, ...wann });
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

/** Die einzelnen (ausgeklungenen) Abschiede, die einen Spieler noch druecken. */
function abschiede(gameState: GameState, playerId: string, teamId: string): Array<{ playerId: string; punkte: number; stufe: "freund" | "bund" }> {
  const stand = gameState.seasonState.spielerBeziehungen;
  if (!stand?.von?.[playerId]) return [];
  const abgaenge = abgaengeVon(gameState, teamId);
  if (abgaenge.length === 0) return [];
  // Wer erst NACH dem Verkauf dazukam, hat keinen Abschied erlebt.
  const dazu = (gameState.transferHistory ?? []).reduce<string>(
    (juengste, e) => (e.playerId === playerId && e.toTeamId === teamId && e.happenedAt > juengste ? e.happenedAt : juengste),
    "",
  );
  return abgaenge.flatMap((abgang) => {
    if (abgang.playerId === playerId || dazu > abgang.zeit) return [];
    const stufe = freundStufe(stand, playerId, abgang.playerId, abgang.vorsaison);
    if (!stufe) return [];
    return [{ playerId: abgang.playerId, stufe, punkte: ABSCHIED_PUNKTE[stufe] * (1 - abgang.alter / ABSCHIED_DAUER) }];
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

export type VerkaufBetroffener = { playerId: string; name: string; stufe: "freund" | "bund"; punkte: number };

/**
 * Wen im Kader trifft der Verkauf dieses Spielers, und um wie viele Moralpunkte zusaetzlich (mit Staffel ueber schon
 * laufende Abschiede)? Am staerksten Betroffene zuerst. Ohne Regel leer.
 */
export function verkaufTrifft(gameState: GameState, soldPlayerId: string, teamId: string): VerkaufBetroffener[] {
  if (!freundschaftMoralAktiv(gameState)) return [];
  const stand = gameState.seasonState.spielerBeziehungen;
  const kader = kaderIds(gameState, teamId);
  if (!stand || !kader.has(soldPlayerId)) return [];
  const treffer: VerkaufBetroffener[] = [];
  for (const mate of kader) {
    if (mate === soldPlayerId) continue;
    const stufe = freundStufe(stand, mate, soldPlayerId, false);
    if (!stufe) continue;
    const bisher = abschiede(gameState, mate, teamId).map((e) => e.punkte);
    const punkte = rund(staffelSumme([...bisher, ABSCHIED_PUNKTE[stufe]]) - staffelSumme(bisher));
    treffer.push({ playerId: mate, name: nameVon(gameState, mate), stufe, punkte });
  }
  return treffer.sort((a, b) => a.punkte - b.punkte || a.name.localeCompare(b.name, "de"));
}
