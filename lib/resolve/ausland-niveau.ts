/**
 * REGEL AUSLAND_NIVEAU (20.12., Doku `docs/regeln/schatten-welt.md`, Abschnitt „Auslandsstaerke nach Kontinent“).
 *
 * 20.12. eingebaut: jeder Auslandsklub hat ein WEICHES Zielniveau (Kontinent, Liga, Ruf); ueber dem Niveau wird ein Spieler nur noch mit sinkender Wahrscheinlichkeit
 * genommen, er bleibt dann frei. "alt" = ohne Zielband (Geld ist die einzige Bremse), "neu" = mit Zielband.
 *
 * 21.12. ENTFERNT (Chris, Scheibe S1 der freien Stars, `transferwelt/freie-stars-21-12/konzept-freie-stars-fassung-2.md`): Das Zielband liess nach dem Draft rund 450 Stars
 * ohne Klub zurueck (Top 100: 46 frei). Chris: Das Ausland soll NICHT gebremst werden, die reichen Laender sollen staerker werden als unsere Liga und die Stars nach dem Draft
 * wegkaufen, uebrig bleibt die Resterampe. Die Staerke steuert kuenftig das Geld (Scheibe S2), nicht ein Band im Pool. STANDARD ist deshalb `alt`.
 *
 * NUR NEUE SPIELE: Ein Spielstand, der schon mit `neu` gestempelt ist (Vorsaison oder laufende Saison), behaelt `neu`, solange der Schalter nichts Ausdrueckliches sagt.
 * Neue Spiele starten `alt`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.auslandNiveau`);
 * gebuchte Spieltage behalten ihren Wert. Neues Spiel und Saisonwechsel stempeln, die Lade-Migration holt Alt-Staende nach.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_AUSLAND_NIVEAU` (Server):
 *   nicht gesetzt                     neue Spiele `alt` (ohne Zielband), alte `neu`-Staende bleiben `neu`
 *   "neu" | "an"                      RUECKWEG: Zielband wieder an (ab dem naechsten gewerteten Spieltag; ein laufender Spielstand erst ab dem Saisonwechsel)
 *   "alt" | "aus" | "0" | "false"     auch alte `neu`-Staende ab dem naechsten gewerteten Spieltag ohne Zielband
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandNiveau = "alt" | "neu";

export type AuslandNiveauWechsel = RegelWechsel<AuslandNiveau>;

export type AuslandNiveauStempel = RegelStempel<AuslandNiveau>;

export const AUSLAND_NIVEAU_VORGABE: AuslandNiveau = "alt";

const kern = definiereRegelStempel<AuslandNiveau>({
  feld: "auslandNiveau",
  envName: "OLY_AUSLAND_NIVEAU",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_NIVEAU_VORGABE,
  nurBattle: true,
  neuErstAbSaisonwechsel: true,
  neuWoerter: ["neu", "an"],
});

/** Das ausdrueckliche Wort des Servers (`null` = nichts gesetzt). */
function ausdruecklich(): AuslandNiveau | null {
  return kern.leseSchalter(process.env.NEXT_PUBLIC_OLY_AUSLAND_NIVEAU) ?? kern.leseSchalter(process.env.OLY_AUSLAND_NIVEAU);
}

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt (ohne Wort: Standard `alt`). */
export function auslandNiveauSchalter(): AuslandNiveau {
  return ausdruecklich() ?? AUSLAND_NIVEAU_VORGABE;
}

/** Letzter Wert eines vorhandenen Stempels, auch aus der Vorsaison (`null` = nie gestempelt). */
function letzterWert(gameState: RegelStempelQuelle): AuslandNiveau | null {
  const wechsel = (gameState?.seasonState as { auslandNiveau?: AuslandNiveauStempel | null } | undefined)?.auslandNiveau?.wechsel;
  return Array.isArray(wechsel) && wechsel.length > 0 ? wechsel[wechsel.length - 1].format : null;
}

/** Was der Schalter fuer DIESEN Spielstand verlangt: ein altes `neu`-Spiel bleibt ohne ausdrueckliches Wort bei `neu` (nur neue Spiele ohne Zielband). */
function wirksamerSchalter(gameState: RegelStempelQuelle): AuslandNiveau {
  return ausdruecklich() ?? (letzterWert(gameState) === "neu" ? "neu" : AUSLAND_NIVEAU_VORGABE);
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function auslandNiveauStempelNachLaden(gameState: RegelStempelQuelle, schalter: AuslandNiveau = wirksamerSchalter(gameState)): AuslandNiveauStempel | null {
  return kern.stempelNachLaden(gameState, schalter);
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.auslandNiveau`. Rein und idempotent. */
export function stempleAuslandNiveau<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as RegelStempelQuelle;
  if (quelle?.scenarioMeta?.gameMode !== "battle") return kern.stemple(gameState); // Regel gilt nur im Battle-Modus ("gilt nicht"-Stempel)
  const stempel = kern.stempelNachLaden(quelle, wirksamerSchalter(quelle));
  if (!stempel) return gameState;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandNiveau;
  if (alt && JSON.stringify(alt) === JSON.stringify(stempel)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandNiveau: stempel } };
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). */
export function auslandNiveauFuer(gameState: RegelStempelQuelle, matchdayId?: string | null): AuslandNiveau {
  const stempel = (gameState?.seasonState as { auslandNiveau?: AuslandNiveauStempel | null } | undefined)?.auslandNiveau;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  const gueltig = Boolean(stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length);
  // Ohne gueltigen Stempel der Saison: der Wert, den die Lade-Migration setzen wuerde (mit dem Stand dieses Spielstands, nie der nackte Schalter).
  return kern.fuer(gueltig ? gameState : stempleAuslandNiveau(gameState as Parameters<typeof stempleAuslandNiveau>[0]), matchdayId);
}
