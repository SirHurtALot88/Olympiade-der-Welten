/**
 * SPIELER-BEZIEHUNGEN, SCHEIBE B4 (15.12.): DIE BEZIEHUNGEN FUER DEN MOTOR.
 * Konzept `docs/design/beziehungen-15-12.md` Abschnitt 5 (Weg 1, Entscheidung), Bau `docs/design/beziehungen-b4-tdm-bau-15-12.md`.
 *
 * Der Kampf-Motor (TDM, Zielwahl und Unterstuetzung in `arena-engine/82-01`) liest je Kaempfer eine kleine Zahl je Mitspieler/Gegner: `beziehungen[<Name>]` von -1 (Erzfeind) bis +1 (Bund).
 * Die Zahl ist die STAERKE DER STUFE geteilt durch 0,3 (Konzept: Rivale/Freund 0,1, Erzfeind/Bund 0,3, dazwischen gleitend: 0,1 + 0,2 x (|Wert| - 30) / 30); der Motor multipliziert sie wieder mit
 * hoechstens 0,3 (`KZW_KOERPER.beziehung`, `lage.beziehungMax`). Unter Wert 30 (Reibung, Bekannter, fremd) wirkt nichts auf dem Feld, nur Anzeige und Kommentar.
 *
 * WERTUNGSWIRKSAM, deshalb nur hinter dem Stempel `seasonState.spielerBeziehungenRegel` (Server-Standard aus, Rueckweg `OLY_SPIELER_BEZIEHUNGEN=aus`, Notbremse `aus-sofort`):
 * der Kader-Adapter (`buildArenaTeam`) haengt das Feld nur an, wenn die Regel gilt. Ohne Feld rechnet der Motor Zeichen fuer Zeichen wie vorher.
 * Das Feld liegt am Spielerobjekt der BRUECKE (`ArenaSpieler`), nicht am Laeufer-/Spielerobjekt des Motors; es steht damit auch im Eingabe-Hash und in der Replay-Ablage (gezeigt = gebucht).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { beziehungsWert, spielerBeziehungenVon, type SpielerBeziehungenStand } from "@/lib/beziehungen/spieler-beziehungen";
import { spielerBeziehungenRegelAktivFuer } from "@/lib/resolve/spieler-beziehungen-regel";

/** Ab diesem Betrag (Rivale/Freund) wirkt eine Beziehung auf dem Feld. */
export const BEZIEHUNG_WIRKT_AB = 30;
/** Hoechste Wirkung in Nutzen-Punkten (Konzept Abschnitt 5, Deckel wie `kampfsystem-leicht`). */
export const BEZIEHUNG_WIRKUNG_MAX = 0.3;

/** Wert -100..+100 -> Zahl -1..+1 fuer den Motor (0 unter der Schwelle). */
export function beziehungsStaerkeFuerMotor(wert: number): number {
  const betrag = Math.abs(wert);
  if (!Number.isFinite(wert) || betrag < BEZIEHUNG_WIRKT_AB) return 0;
  const staerke = Math.min(BEZIEHUNG_WIRKUNG_MAX, 0.1 + (0.2 * (betrag - BEZIEHUNG_WIRKT_AB)) / 30);
  return Math.round(Math.sign(wert) * (staerke / BEZIEHUNG_WIRKUNG_MAX) * 1000) / 1000;
}

/**
 * Die Beziehungen EINES Spielers fuer den Motor: Name -> Zahl, nur wirksame (|Wert| >= 30), nur eindeutige Namen (der Motor kennt Spieler nur nach Namen).
 * `undefined`, wenn es keine gibt (dann bleibt das Spielerobjekt wie vorher).
 */
export function beziehungenFuerMotor(
  stand: SpielerBeziehungenStand | null | undefined,
  spielerId: string,
  namenVonId: (id: string) => string | null,
): Record<string, number> | undefined {
  const zeile = stand?.von?.[spielerId];
  if (!zeile) return undefined;
  const aus: Record<string, number> = {};
  for (const [zuId, eintrag] of Object.entries(zeile)) {
    const staerke = beziehungsStaerkeFuerMotor(beziehungsWert(eintrag));
    if (staerke === 0) continue;
    const name = namenVonId(zuId);
    if (name) aus[name] = staerke;
  }
  return Object.keys(aus).length > 0 ? aus : undefined;
}

/** Gilt die Wirkung jetzt (Stempel des Spielstands, Notbremse inklusive) und gibt es einen Stand? Sonst `null`. */
export function beziehungenStandFuerArena(gameState: GameState, matchdayId?: string | null): SpielerBeziehungenStand | null {
  if (!spielerBeziehungenRegelAktivFuer(gameState, matchdayId)) return null;
  const stand = spielerBeziehungenVon(gameState);
  return stand && Object.keys(stand.von).length > 0 ? stand : null;
}
