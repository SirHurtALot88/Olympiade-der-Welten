/**
 * WIE NIMMT ER ES AUF? (22.12., Stempel `listenStimmung`, Doku `docs/regeln/transferliste.md`).
 *
 * Eine Rechenstelle fuer die Vorschau im Fenster und fuer das, was beim Setzen festgehalten wird (gezeigt = gebucht):
 *   1. Wer ohnehin weg will (Moral unter der Unzufrieden-Schwelle) oder kaum zum Einsatz kommt, freut sich.
 *   2. Kapitaen, Liebling, Leistungstraeger und Stammkraefte sind gekraenkt.
 *   3. Am Saisonanfang freut sich auch die reine Ergaenzung; alle dazwischen reagieren kaum.
 * Ehrgeizige, wechsellustige Spieler kraenkt es weniger und freut es mehr, treue umgekehrt (`wechsellustFaktor`).
 * Die Moral-Zeilen dazu liest `lib/morale/listen-stimmung.ts`.
 */
import { lieblingFuerSaison } from "@/lib/board/vorstand-ziele-erweitert";
import type { GameState } from "@/lib/data/olyDataTypes";
import { wechselAusnahmeAusSpielstand } from "@/lib/market/spieler-zustimmung";
import { wichtigkeitFuer } from "@/lib/market/spieler-wichtigkeit";
import { wortfuehrerVon, type Wortfuehrer } from "@/lib/morale/liste-aufstand";
import { listenStimmungAktiv, teamListenStand, unruheFuer, type ListenReaktionArt, type ListenStimmungEintrag } from "@/lib/morale/listen-stimmung";
import { gebuchteSpieltage, wechsellustFaktor } from "@/lib/schatten/auslands-moral";

export type ListenReaktion = { art: ListenReaktionArt; punkte: number; warum: string };

/** Grundwerte vor der Persoenlichkeit, in Moral-Punkten. */
export const LISTEN_REAKTION = {
  kraenkungTraeger: 9,
  kraenkungStamm: 6,
  freudeWillWeg: 6,
  freudeBank: 4,
  freudeErgaenzung: 3,
  schulterzucken: 1,
  /** Erst ab so vielen gebuchten Spieltagen zaehlt allein die Einsatzzeit; vorher auch die Rolle im Kader. */
  einsaetzeAbSpieltagen: 5,
} as const;

const runde1 = (x: number) => Math.round(x * 10) / 10;

/** Wie der Spieler reagiert, wenn er jetzt auf die Liste kommt; `null`, wenn er nicht im Team steht. */
export function listenReaktion(gameState: GameState, teamId: string, playerId: string): ListenReaktion | null {
  const roster = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId);
  const spieler = gameState.players.find((p) => p.id === playerId);
  if (!roster || !spieler) return null;
  const lust = wechsellustFaktor(spieler);
  const freut = (punkte: number, warum: string): ListenReaktion => ({ art: "erfreut", punkte: runde1(punkte * lust), warum });
  const kraenkt = (punkte: number, warum: string): ListenReaktion => ({ art: "gekraenkt", punkte: -runde1(punkte * (2 - lust)), warum });

  const gebucht = gebuchteSpieltage(gameState);
  const ausnahme = wechselAusnahmeAusSpielstand(gameState, { playerId, teamId, gehaltJetzt: roster.salary, mw: 0, gebuchteSpieltage: gebucht });
  if (ausnahme === "unzufrieden") return freut(LISTEN_REAKTION.freudeWillWeg, "will ohnehin weg");
  if (ausnahme === "kaum_einsaetze") return freut(LISTEN_REAKTION.freudeBank, "kommt kaum zum Einsatz");

  if ((gameState.teamCaptains ?? []).some((c) => c.teamId === teamId && c.seasonId === gameState.season.id && c.playerId === playerId)) {
    return kraenkt(LISTEN_REAKTION.kraenkungTraeger, "Kapitän");
  }
  if (lieblingFuerSaison(gameState, teamId)?.playerId === playerId) return kraenkt(LISTEN_REAKTION.kraenkungTraeger, "Liebling im Klub");
  const stufe = wichtigkeitFuer(gameState, { verkaeuferTeamId: teamId, playerId, wechsel: "keiner" })?.stufe ?? "rotation";
  if (stufe === "leistungstraeger") return kraenkt(LISTEN_REAKTION.kraenkungTraeger, "Leistungsträger");
  if (stufe === "stamm") return kraenkt(LISTEN_REAKTION.kraenkungStamm, "Stammkraft");
  if (stufe === "ergaenzung" && gebucht < LISTEN_REAKTION.einsaetzeAbSpieltagen) return freut(LISTEN_REAKTION.freudeErgaenzung, "sieht hier wenig Platz");
  return { art: "gelassen", punkte: -LISTEN_REAKTION.schulterzucken, warum: stufe === "ergaenzung" ? "Ergänzung" : "Rotation" };
}

/**
 * HAELT FEST, was sich an der Liste geaendert hat (von `vorher` nach `nachher`): wer neu draufsteht, bekommt seine Reaktion; wer
 * heruntergenommen wurde, den Zeitpunkt. Wer in derselben Saison erneut gelistet wird, behaelt den ersten Zeitpunkt und die schlechtere
 * der beiden Reaktionen. Ohne aktive Regel oder ohne Aenderung dieselbe Referenz `nachher`.
 */
export function bucheListenStimmung(vorher: GameState, nachher: GameState): GameState {
  if (vorher === nachher || !listenStimmungAktiv(nachher)) return nachher;
  const seasonId = nachher.season.id;
  const jetzt = gebuchteSpieltage(nachher);
  const liste = nachher.seasonState.transferliste ?? [];
  const schluessel = (e: { teamId: string; playerId: string }) => `${e.teamId}|${e.playerId}`;
  const aktuell = new Set(liste.map(schluessel));
  const buch = new Map((nachher.seasonState.listenStimmungen ?? []).map((e) => [schluessel(e), e] as const));
  let geaendert = false;

  for (const [k, eintrag] of buch) {
    if (aktuell.has(k)) continue;
    if (eintrag.seasonId !== seasonId) {
      buch.delete(k);
      geaendert = true;
    } else if (eintrag.weg == null) {
      buch.set(k, { ...eintrag, weg: jetzt });
      geaendert = true;
    }
  }
  for (const e of liste) {
    const k = schluessel(e);
    const bisher = buch.get(k);
    if (bisher && bisher.weg == null) continue;
    const reaktion = listenReaktion(vorher, e.teamId, e.playerId);
    if (!reaktion) continue;
    let neu: ListenStimmungEintrag = { teamId: e.teamId, playerId: e.playerId, seasonId, ab: jetzt, weg: null, ...reaktion };
    if (bisher && bisher.seasonId === seasonId) {
      neu = bisher.punkte <= reaktion.punkte ? { ...bisher, weg: null } : { ...neu, ab: bisher.ab };
    }
    buch.set(k, neu);
    geaendert = true;
  }
  return geaendert ? { ...nachher, seasonState: { ...nachher.seasonState, listenStimmungen: [...buch.values()] } } : nachher;
}

export type ListenVorschau = ListenReaktion & {
  /** So viele des Teams stehen nach diesem Schritt auf der Liste (bzw. heute, wenn er schon draufsteht). */
  gelistet: number;
  kader: number;
  /** Moral-Abzug fuer die uebrigen durch die vielen Gelisteten (0 = Kabine ruhig). */
  unruhe: number;
  /** Wehrt er sich (Teil `liste-aufstand`)? `null` ohne Regel oder wenn er es hinnimmt. */
  aufstand: Wortfuehrer | null;
};

/** Fuer das Fenster: wie nimmt er es auf (bzw. hat er es aufgenommen) und was macht das mit der Kabine? `null` ohne aktive Regel. */
export function listenVorschau(gameState: GameState, teamId: string, playerId: string): ListenVorschau | null {
  if (!listenStimmungAktiv(gameState)) return null;
  const stand = teamListenStand(gameState, teamId);
  const gemerkt = (gameState.seasonState.listenStimmungen ?? []).find((e) => e.teamId === teamId && e.playerId === playerId);
  const drauf = stand.gelistet.has(playerId);
  const frisch = listenReaktion(gameState, teamId, playerId);
  // Gezeigt = gebucht: dieselbe Auswahl wie `bucheListenStimmung` (in dieser Saison zaehlt die schlechtere Reaktion).
  const reaktion = gemerkt && (drauf || (gemerkt.seasonId === gameState.season.id && frisch != null && gemerkt.punkte <= frisch.punkte)) ? gemerkt : frisch;
  if (!reaktion) return null;
  const gelistet = stand.gelistet.size + (drauf ? 0 : 1);
  return { art: reaktion.art, punkte: reaktion.punkte, warum: reaktion.warum, gelistet, kader: stand.kader, unruhe: unruheFuer(gelistet, stand.kader), aufstand: wortfuehrerVon(gameState, teamId, playerId, reaktion) };
}
