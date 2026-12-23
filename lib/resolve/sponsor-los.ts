/**
 * REGEL SPONSOR-ANGEBOTE NACH RUF AUSLOSEN (23.12., Stempel `sponsorLos`, Doku `docs/regeln/wirtschaft.md`, Abschnitt „Sponsoren mit Sternen“).
 *
 * Chris, 23.12.: „du bekommst nicht 1 drunter, 1 auf deinem Level und 1 drüber, sondern die 3 sind random in einem gewissen Bereich. Und selbst als
 * kleines Team hast du quasi eine Chance, einen 5-Sterne-Sponsor zu bekommen, die ist aber sehr gering. Die Chance hängt dann ab von deinem Ruf.“
 *
 * Mit `neu` wird jedes der drei Angebote unabhaengig aus der Chancen-Tabelle `SPONSOR_LOS_CHANCEN` (`lib/sponsors/sponsor-sterne-modell.ts`) gezogen.
 * Die Ziehung ist fest je Spiel (`saat`), Saison und Team: Neuladen aendert nichts, jedes neue Spiel zieht anders.
 *
 * Neues Spiel ab Saison 1, laufender Spielstand ab dem NAECHSTEN Saisonwechsel (die Angebote einer Saison stehen schon).
 * Rueckweg `OLY_SPONSOR_LOS=alt`: ab der naechsten Saison wieder sicher / eigene Stufe / Griff nach oben.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.sponsorLos`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SponsorLos = "alt" | "neu";

export type SponsorLosWechsel = RegelWechsel<SponsorLos>;

/** `saat`: der Spiel-Schluessel der Ziehung (die saveId beim ersten Stempeln); wandert in jede weitere Saison mit. */
export type SponsorLosStempel = RegelStempel<SponsorLos> & { saat?: string };

export const SPONSOR_LOS_VORGABE: SponsorLos = "neu";

const kern = definiereRegelStempel<SponsorLos>({
  feld: "sponsorLos",
  envName: "OLY_SPONSOR_LOS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPONSOR_LOS_VORGABE,
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Saisons verlangt. */
export const sponsorLosSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { sponsorLos?: SponsorLosStempel | null } | null };

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function sponsorLosStempelNachLaden(gameState: RegelStempelQuelle, schalter: SponsorLos = sponsorLosSchalter()): SponsorLosStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/**
 * NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.sponsorLos`. Rein und idempotent. `saat` (die saveId) wird nur beim
 * ersten Mal uebernommen; ein vorhandener Schluessel bleibt, sonst zoege ein kopierter Spielstand mitten im Spiel anders.
 */
export function stempleSponsorLos<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(
  gameState: T,
  saat?: string | null,
): T {
  const gestempelt = kern.stemple(gameState);
  const stempel = (gestempelt?.seasonState as { sponsorLos?: SponsorLosStempel | null } | undefined)?.sponsorLos;
  const schluessel = (gameState?.seasonState as { sponsorLos?: SponsorLosStempel | null } | undefined)?.sponsorLos?.saat ?? saat ?? null;
  if (!stempel || !schluessel || stempel.saat === schluessel) return gestempelt;
  return { ...gestempelt, seasonState: { ...gestempelt.seasonState, sponsorLos: { ...stempel, saat: schluessel } } };
}

/** Die Regel der Saison (EINE Quelle fuer Angebote, Vorab-Zusage und Anzeige). */
export function sponsorLosFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): SponsorLos {
  return kern.fuer(gameState, matchdayId);
}

/** Der Spiel-Schluessel der Ziehung ("" ohne Stempel, z. B. in der Vorschau eines neuen Spiels). */
export function sponsorLosSaat(gameState: RegelStempelQuelle): string {
  return (gameState as Quelle)?.seasonState?.sponsorLos?.saat ?? "";
}
