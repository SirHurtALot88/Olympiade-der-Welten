/**
 * MITGEBRACHTE BEKANNTE (02.01., Konzept `plan/welt-lebt-02-01`, Schritt 2, Teil `bekannte` der Regel `menschenRegel`).
 * Wer zu einem unserer Klubs wechselt, bringt bis zu zwei alte Mannschaftskameraden als Bekannte mit; die kann er spaeter empfehlen.
 *
 * NUR ECHTE DATEN: der Stand merkt je Spieler, bei welchem Klub er ist und seit wann (`seasonState.bekannte.verein`, je Spieltag
 * fortgeschrieben). Ein Wechsel ist erst erkannt, wenn der alte Klub vorher gesehen wurde; der Startdraft zaehlt nie.
 * „Zwei Saisons zusammen“ zaehlt nur Saisons, in denen beide dort gesehen wurden (nie mehr als wahr).
 */
import type { GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import { bandZwischen } from "@/lib/beziehungen/familie";
import {
  beziehungFuer,
  bucheBeziehungPaar,
  eintragVon,
  spielerBeziehungenVon,
  stempleSpielerBeziehungen,
  type SpielerBeziehungenStand,
  type Zusammen,
} from "@/lib/beziehungen/spieler-beziehungen";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";

export const BEKANNTE_TEIL = "bekannte";

export const BEKANNTE = {
  /** So viele neue Bekannte bringt ein Wechsel hoechstens mit (schon bestehende Beziehungen zaehlen nicht dazu). */
  jeWechsel: 2,
  /** Startwert der Beziehung: 20 − 6/Saisons (eine Saison 14, zwei 17, viele bis 20): „Bekannter“, waechst nie von selbst weiter. */
  wertBasis: 20,
  wertAbschlag: 6,
  /** So viele Spieltage lang gilt jemand als neu (fuer den Tipp beim Neuzugang). */
  frischSpieltage: 3,
} as const;

/** [Klub, erste gesehene Saison, letzte gesehene Saison] */
export type VereinSeit = [string, number, number];
export type Neuzugang = { spielerId: string; teamId: string; seasonId: string; spieltag: number; bekannte: string[] };
export type BekannteStand = { verein: Record<string, VereinSeit>; neu: Neuzugang[] };

const ZAHL = ["", "eine", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn"];

/** „Zwei Saisons zusammen bei “ bzw. „Zusammen bei “: der Klubname kommt dahinter (so kann die Oberflaeche ihn verlinken). */
export function zusammenVorspann(saisons: number): string {
  if (saisons < 2) return "Zusammen bei ";
  const wort = ZAHL[saisons] ?? String(saisons);
  return `${wort.charAt(0).toUpperCase()}${wort.slice(1)} Saisons zusammen bei `;
}

export function zusammenSatz(z: Pick<Zusammen, "klubName" | "saisons">): string {
  return `${zusammenVorspann(z.saisons)}${z.klubName}.`;
}

/** Bei welchem Klub jeder gerade steht, in unseren Ligen und im Ausland. Ein Leihspieler gehoert zum Verleiher. */
export function klubZuordnung(gameState: Pick<GameState, "rosters" | "schattenWelt">): Map<string, string> {
  const aus = new Map<string, string>();
  for (const klub of gameState.schattenWelt?.teams ?? []) for (const v of klub.spieler) aus.set(v.p, klub.id);
  for (const r of gameState.rosters as RosterEntry[]) aus.set(r.playerId, r.leihe?.verleiherTeamId ?? r.teamId);
  return aus;
}

type Wechsel = { spielerId: string; von: VereinSeit; nach: string };

/** Gemeinsame Saisons zweier Eintraege desselben Klubs; 0 = nie gleichzeitig dort gesehen. */
export function gemeinsameSaisons(a: VereinSeit, b: VereinSeit): number {
  return a[0] === b[0] ? Math.max(0, Math.min(a[2], b[2]) - Math.max(a[1], b[1]) + 1) : 0;
}

export type BekannteEingabe = {
  spieltag: number;
  klubName: (klubId: string) => string;
  /** Wie gut zwei zusammenpassen (Punkte); negativ = sie reiben sich und werden keine Bekannten. */
  passung: (a: string, b: string) => number;
};

/** EIN Lauf je Spieltag: Wechsel erkennen, Kameraden als Bekannte buchen, Stand fortschreiben. Rein. */
export function fuehreBekannteFort(gameState: GameState, eingabe: BekannteEingabe): GameState {
  const saison = getCurrentSeasonNumber(gameState);
  const seasonId = gameState.seasonState.seasonId;
  if (saison == null) return gameState;
  const alt = gameState.seasonState.bekannte;
  const verein: Record<string, VereinSeit> = { ...(alt?.verein ?? {}) };
  const ligaKlubs = new Set(gameState.teams.map((t) => t.teamId));
  const wechsel: Wechsel[] = [];
  const jetzt = klubZuordnung(gameState);
  for (const [spielerId, klub] of jetzt) {
    const vorher = verein[spielerId];
    if (vorher && vorher[0] !== klub && ligaKlubs.has(klub)) wechsel.push({ spielerId, von: vorher, nach: klub });
  }

  let stand = stempleSpielerBeziehungen(gameState);
  let beziehungen: SpielerBeziehungenStand | null = spielerBeziehungenVon(stand);
  const neu: Neuzugang[] = (alt?.neu ?? []).filter((n) => n.seasonId === seasonId && eingabe.spieltag - n.spieltag < BEKANNTE.frischSpieltage);

  if (wechsel.length && beziehungen) {
    const jeKlub = new Map<string, string[]>();
    for (const [id, v] of Object.entries(alt?.verein ?? {})) {
      const liste = jeKlub.get(v[0]);
      if (liste) liste.push(id);
      else jeKlub.set(v[0], [id]);
    }
    for (const w of wechsel.sort((a, b) => a.spielerId.localeCompare(b.spielerId))) {
      const klubName = eingabe.klubName(w.von[0]);
      const kameraden = (jeKlub.get(w.von[0]) ?? [])
        .filter((id) => id !== w.spielerId)
        .map((id) => ({ id, saisons: gemeinsameSaisons(w.von, alt!.verein[id]!) }))
        .filter((k) => k.saisons > 0);
      const bekannte: string[] = [];
      const kandidaten: Array<{ id: string; saisons: number; passung: number }> = [];
      for (const k of kameraden) {
        const zusammen: Zusammen = { klubId: w.von[0], klubName, saisons: k.saisons };
        const schon = eintragVon(beziehungen, w.spielerId, k.id) ?? eintragVon(beziehungen, k.id, w.spielerId);
        if (schon) {
          if (beziehungFuer(beziehungen, w.spielerId, k.id) < 0 || beziehungFuer(beziehungen, k.id, w.spielerId) < 0) continue;
          beziehungen = bucheBeziehungPaar(beziehungen, w.spielerId, k.id, { zusammen, begegnet: false }, { zusammen, begegnet: false });
          bekannte.push(k.id);
        } else if (!bandZwischen(w.spielerId, k.id)) {
          const passung = eingabe.passung(w.spielerId, k.id);
          if (passung >= 0) kandidaten.push({ ...k, passung });
        }
      }
      kandidaten.sort((a, b) => b.passung - a.passung || b.saisons - a.saisons || a.id.localeCompare(b.id));
      for (const k of kandidaten.slice(0, BEKANNTE.jeWechsel)) {
        const buchung = {
          laufend: Math.round(BEKANNTE.wertBasis - BEKANNTE.wertAbschlag / k.saisons),
          zusammen: { klubId: w.von[0], klubName, saisons: k.saisons },
        };
        beziehungen = bucheBeziehungPaar(beziehungen, w.spielerId, k.id, buchung, buchung);
        bekannte.push(k.id);
      }
      if (bekannte.length) neu.push({ spielerId: w.spielerId, teamId: w.nach, seasonId, spieltag: eingabe.spieltag, bekannte });
    }
  }

  for (const [spielerId, klub] of jetzt) {
    const vorher = verein[spielerId];
    verein[spielerId] = vorher && vorher[0] === klub ? [klub, vorher[1], saison] : [klub, saison, saison];
  }
  return {
    ...stand,
    seasonState: { ...stand.seasonState, ...(beziehungen ? { spielerBeziehungen: beziehungen } : {}), bekannte: { verein, neu } },
  };
}
