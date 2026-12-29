/**
 * SCHICKSALSTAGE (29.12., Teil `schicksal` der Regel `menschenRegel`; Regel docs/regeln/ereignisse.md, Abschnitt „Schicksalstage“).
 *
 * Grosse Weltereignisse, null- bis zweimal je Saison, mit befristeter Wirkung. Der Zustand steht in `seasonState.schicksal`;
 * HEBEL UND ANZEIGE LESEN DIE FUNKTIONEN HIER (gezeigt = gebucht). Angelegt wird nur auf dem Server (`schicksal-takt.ts`).
 * Diese Datei hat bewusst kaum Abhaengigkeiten: Erschoepfung, Form und Verfuegbarkeit lesen sie.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";

export const SCHICKSAL_TEIL = "schicksal";

/**
 * DER EINE SCHALTER „verschieden hart“ (Chris 28.12.): jeder Klub zieht je Ereignis, wie hart es ihn trifft (halb, normal, anderthalbfach).
 * `false` = alle Klubs gleich (Staerke 1).
 */
export const SCHICKSAL_VERSCHIEDEN_HART = true;

export const SCHICKSAL_ZAHLEN = {
  /** Takt: Spieltage, an denen ein Ereignis ausgerufen werden kann, und Chance je Spieltag. */
  abSpieltag: 3,
  bisSpieltag: 18,
  chance: 1 / 24,
  jeSaison: 2,
  abstandSpieltage: 3,
  /** Dieselbe Art erst wieder nach so vielen Saisons. */
  wiederNachSaisons: 3,
  /** Wirkdauer in Spieltagen (Finsternis: nur ein Tag). */
  dauer: 4,
  finsternisForm: 30,
  wachErschoepfung: 5,
  missernteErholung: 0.3,
  /** Vorraete kosten je essendem Spieler, damit sich Rationieren fuer leicht Getroffene lohnt. */
  missernteKostenJeEsser: 0.3,
  drokonForm: 30,
  drokonErschoepfung: 5,
  drokonFans: 4,
  bergrutschSpieltage: 3,
  bergrutschAufpreis: 0.1,
  bergrutschAufpreisMin: 0.5,
} as const;

export type SchicksalArt = "finsternis" | "missernte" | "drokon" | "bergrutsch";
export const SCHICKSAL_ARTEN: readonly SchicksalArt[] = ["finsternis", "missernte", "drokon", "bergrutsch"];

export const SCHICKSAL_NAME: Record<SchicksalArt, string> = {
  finsternis: "Finsternis",
  missernte: "Missernte",
  drokon: "Das Tor von Drokon",
  bergrutsch: "Bergrutsch",
};

export type SchicksalBau = { facilityId: string; tage: number; kosten: number };

export type SchicksalEreignis = {
  id: string;
  art: SchicksalArt;
  seasonId: string;
  saisonNr: number;
  /** Spieltag, vor dem der Brief kommt (1-basiert). */
  angekuendigt: number;
  von: number;
  bis: number;
  /** Staerke je Klub (1 = normal); bei der Missernte schon mit dem Anteil, der essen muss. */
  staerke: Record<string, number>;
  /** Die vorsichtige Antwort je Klub: sie gilt, solange nichts gewaehlt ist. */
  vorsichtig: Record<string, string>;
  wahl: Record<string, string>;
  /** Drokon: der Kaempfer, der ans Tor ginge. */
  torwache: Record<string, string>;
  /** Bergrutsch: die Bauten, die sich beim Ausrufen verschoben haben. */
  bauten: Record<string, SchicksalBau[]>;
  /** Spieltage, deren Erschoepfung schon gebucht ist. */
  gebucht: number[];
};

export type SchicksalStand = { eintraege: SchicksalEreignis[] };

type Quelle = Pick<GameState, "season" | "seasonState"> & { matchdayState?: GameState["matchdayState"] | null };

/** FNV-1a mit Nachmischung: feste Zahl in [0, 1), kein Wuerfel. */
export function schicksalWurf(schluessel: string): number {
  let h = 2166136261;
  for (let i = 0; i < schluessel.length; i += 1) h = Math.imul(h ^ schluessel.charCodeAt(i), 16777619);
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function staerkeZiehen(saveId: string, seasonId: string, art: SchicksalArt, teamId: string, verschieden: boolean = SCHICKSAL_VERSCHIEDEN_HART): number {
  if (!verschieden) return 1;
  const w = schicksalWurf(`${saveId}|${seasonId}|haerte|${art}|${teamId}`);
  return w < 0.25 ? 0.5 : w < 0.75 ? 1 : 1.5;
}

export function istGoettlich(p: Pick<Player, "race">): boolean {
  return p.race === "Divine";
}
export function istNachtwesen(p: Pick<Player, "race">): boolean {
  return p.race === "Demon" || p.race === "Voidborn";
}
export function istDaemon(p: Pick<Player, "race">): boolean {
  return p.race === "Demon";
}
/** Konstrukte essen nicht, die Missernte geht an ihnen vorbei. */
export function isstMit(p: Pick<Player, "race">): boolean {
  return p.race !== "Construct";
}

export function schicksalEintraege(gameState: Pick<GameState, "seasonState"> | null | undefined): SchicksalEreignis[] {
  return gameState?.seasonState?.schicksal?.eintraege ?? [];
}

function spieltagNr(gameState: Quelle, matchdayId?: string | null): number {
  const id = matchdayId ?? gameState.matchdayState?.matchdayId ?? "";
  return (gameState.season?.matchdayIds?.indexOf(id) ?? -1) + 1;
}

function saisonId(gameState: Quelle): string {
  return gameState.seasonState?.seasonId ?? gameState.season?.id ?? "";
}

/** Die Ereignisse, die an diesem Spieltag wirken. Ohne Teil `schicksal` oder ausserhalb des Fensters leer. */
export function wirksameSchicksale(gameState: Quelle, matchdayId?: string | null): SchicksalEreignis[] {
  const alle = schicksalEintraege(gameState);
  if (!alle.length) return [];
  const nr = spieltagNr(gameState, matchdayId);
  if (nr < 1 || !menschenTeilAktiv(gameState, SCHICKSAL_TEIL, matchdayId ?? gameState.matchdayState?.matchdayId)) return [];
  const saison = saisonId(gameState);
  return alle.filter((e) => e.seasonId === saison && nr >= e.von && nr <= e.bis);
}

export function wahlVon(e: SchicksalEreignis, teamId: string): string {
  return e.wahl[teamId] ?? e.vorsichtig[teamId] ?? "";
}

/** Formpunkte, die ein Spieler durch ein Ereignis dazubekommt oder verliert. */
export function formDelta(e: SchicksalEreignis, teamId: string, spieler: Pick<Player, "race">): number {
  const s = e.staerke[teamId] ?? 1;
  const wahl = wahlVon(e, teamId);
  if (e.art === "finsternis") {
    if (istGoettlich(spieler)) return -SCHICKSAL_ZAHLEN.finsternisForm * s * (wahl === "wache" ? 0.5 : 1);
    if (istNachtwesen(spieler)) return SCHICKSAL_ZAHLEN.finsternisForm * s * (wahl === "ruhig" ? 0.5 : 1);
  }
  if (e.art === "drokon" && istDaemon(spieler)) return SCHICKSAL_ZAHLEN.drokonForm * s * (wahl === "zuegeln" ? 0.5 : 1);
  return 0;
}

/** Zusaetzliche Erschoepfung je gewertetem Spieltag im Fenster. */
export function erschoepfungDelta(e: SchicksalEreignis, teamId: string, spieler: Pick<Player, "race">): number {
  const wahl = wahlVon(e, teamId);
  if (e.art === "finsternis") {
    if (wahl === "wache" && istGoettlich(spieler)) return SCHICKSAL_ZAHLEN.wachErschoepfung;
    if (wahl === "feiern" && istNachtwesen(spieler)) return SCHICKSAL_ZAHLEN.wachErschoepfung;
  }
  if (e.art === "drokon" && istDaemon(spieler)) return SCHICKSAL_ZAHLEN.drokonErschoepfung * (e.staerke[teamId] ?? 1) * (wahl === "zuegeln" ? 0.5 : 1);
  return 0;
}

/** Faktor auf die Erholung eines Klubs (1 = normal). */
export function schicksalErholungFaktor(gameState: Quelle, teamId: string, matchdayId?: string | null): number {
  let faktor = 1;
  for (const e of wirksameSchicksale(gameState, matchdayId)) {
    if (e.art !== "missernte" || wahlVon(e, teamId) === "zukaufen") continue;
    faktor *= Math.max(0, 1 - SCHICKSAL_ZAHLEN.missernteErholung * (e.staerke[teamId] ?? 1));
  }
  return faktor;
}

/** Formzugaben eines Klubs an diesem Spieltag (nur Spieler mit Wirkung). */
export function schicksalFormZugaben(gameState: GameState, teamId: string, matchdayId?: string | null): Map<string, number> {
  const aus = new Map<string, number>();
  const laufend = wirksameSchicksale(gameState, matchdayId).filter((e) => e.art === "finsternis" || e.art === "drokon");
  if (!laufend.length) return aus;
  const kader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  for (const p of gameState.players) {
    if (!kader.has(p.id)) continue;
    const delta = laufend.reduce((summe, e) => summe + formDelta(e, teamId, p), 0);
    if (delta !== 0) aus.set(p.id, delta);
  }
  return aus;
}

/** Steht dieser Spieler am Tor von Drokon und fehlt deshalb? */
export function schicksalAbgestellt(gameState: Quelle, playerId: string, teamId: string, matchdayId: string): boolean {
  return wirksameSchicksale(gameState, matchdayId).some((e) => e.art === "drokon" && wahlVon(e, teamId) === "abstellen" && e.torwache[teamId] === playerId);
}

const prozent = (x: number) => Math.round(x * 100);

export type SchicksalAnzeige = { id: string; titel: string; wert: string; klein: string; erklaerung: string };

/** Laufende und angekuendigte Wirkungen fuer die Anzeige eines Klubs; liest dieselben Funktionen wie die Hebel. */
export function schicksalAnzeigen(gameState: GameState, teamId: string): SchicksalAnzeige[] {
  const jetzt = spieltagNr(gameState);
  const saison = saisonId(gameState);
  if (jetzt < 1 || !menschenTeilAktiv(gameState, SCHICKSAL_TEIL)) return [];
  const kader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const spieler = gameState.players.filter((p) => kader.has(p.id));
  return schicksalEintraege(gameState)
    .filter((e) => e.seasonId === saison && jetzt >= e.angekuendigt && jetzt <= e.bis)
    .map((e) => {
      const zeilen: string[] = [];
      let klein = "trifft euch nicht";
      if (e.art === "missernte") {
        const s = wahlVon(e, teamId) === "zukaufen" ? 0 : SCHICKSAL_ZAHLEN.missernteErholung * (e.staerke[teamId] ?? 1);
        klein = s > 0 ? `Erholung −${prozent(s)} %` : "Vorräte reichen";
        zeilen.push(klein);
      } else if (e.art === "bergrutsch") {
        const bauten = e.bauten[teamId] ?? [];
        if (bauten.length) klein = wahlVon(e, teamId) === "raeumen" ? "Wege geräumt" : `Bauten +${bauten[0]!.tage} Spieltage`;
        zeilen.push(klein);
      } else {
        const deltas = spieler.map((p) => formDelta(e, teamId, p)).filter((d) => d !== 0);
        const plus = deltas.filter((d) => d > 0);
        const minus = deltas.filter((d) => d < 0);
        if (plus.length) zeilen.push(`${plus.length} Spieler Form +${Math.round(plus[0]!)}`);
        if (minus.length) zeilen.push(`${minus.length} Spieler Form ${Math.round(minus[0]!)}`);
        const wache = e.art === "drokon" && wahlVon(e, teamId) === "abstellen" ? gameState.players.find((p) => p.id === e.torwache[teamId]) : null;
        if (wache) zeilen.push(`${wache.name} steht am Tor`);
        if (zeilen.length) klein = zeilen.join(", ");
      }
      const wann = e.von === e.bis ? `Spieltag ${e.von}` : jetzt < e.von ? `ab Spieltag ${e.von}` : `bis Spieltag ${e.bis}`;
      return {
        id: e.id,
        titel: SCHICKSAL_NAME[e.art],
        wert: wann,
        klein,
        erklaerung: `${SCHICKSAL_NAME[e.art]}, ${e.von === e.bis ? `am Spieltag ${e.von}` : `Spieltag ${e.von} bis ${e.bis}`}: ${zeilen.join(", ") || klein}.`,
      };
    });
}
