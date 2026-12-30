/**
 * KARTEN-GESPRAECH, Anzeige (Regel `kartenStrafen`, Bauplan 29.12. Schritt 3): Texte und „Worum es geht“ zum Brief auf dem Platz `karte`.
 * Rechnet keine Regel neu: Strafe, Zaehler, Sperre und Haltung kommen aus den gebuchten Staenden und aus den Folgen der Antworten.
 */
import type { GameState, KartenAntwort, KartenHaltung, Player } from "@/lib/data/olyDataTypes";
import type { EreignisEintrag, EreignisFolge } from "@/lib/ereignisse/typen";
import { kartenMoral } from "@/lib/ereignisse/karten-gespraech";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { STRAFE_ANTEIL, STRAFE_AUFSCHLAG_JE_KARTE, STRAFE_MINDEST_JAHRESGEHALT, STRAFE_SPIELTAGE_JE_GEHALT } from "@/lib/resolve/karten-strafe-buchung";
import type { KartenArt } from "@/lib/resolve/schiri-karten";
import { pronomen } from "@/lib/text/pronomen";

export type KarteFolge = Extract<EreignisFolge, { art: "karte" }>;

export const karteVon = (eintrag: EreignisEintrag, optionId?: string): KarteFolge | null => {
  const optionen = eintrag.optionen ?? [];
  const option = optionen.find((o) => o.id === optionId) ?? optionen[0];
  return (option?.folgen.find((f) => f.art === "karte") as KarteFolge | undefined) ?? null;
};

/** Eine Nachkommastelle wie im Kontoauszug; Kleinstbetraege unter 0,05 C mit zwei, damit nie „0 C“ fuer eine echte Strafe steht. */
export const geld = (cent: number) => `${(cent / 100).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: cent > 0 && cent < 5 ? 2 : 1 })} C`;

const zahlText = (x: number) => x.toLocaleString("de-DE", { maximumFractionDigits: 2 });

export const KARTE_NAME: Record<KartenArt, string> = { gelb: "Gelbe Karte", zeit: "Zeitstrafe", rot: "Rote Karte" };

export const HALTUNG_KOPF: Record<KartenHaltung, string> = { einsichtig: "Einsichtig", normal: "Gelassen", stur: "Stur" };

/** Was er oder sie dazu sagt, je Haltung. */
export const ZITAT: Record<KartenHaltung, string> = {
  einsichtig: "Das war mein Fehler. Kommt nicht wieder vor.",
  normal: "Dumm gelaufen. Das war keine Absicht.",
  stur: "Da hat jemand im Weg gestanden!",
};

/** Die Reaktion VOR der Wahl, in Worten (Stärke folgt der Moral-Tabelle in `karten-gespraech.ts`, ohne Zahl). */
export const REAKTION: Record<KartenAntwort, Record<KartenHaltung, string>> = {
  passt: { einsichtig: "ist erleichtert", normal: "freut sich", stur: "fühlt sich bestätigt und freut sich" },
  ruegen: { einsichtig: "hört zu und nimmt es an", normal: "ist ein wenig geknickt", stur: "schaltet auf stur" },
  selbst: { einsichtig: "findet das in Ordnung, auch wenn es wehtut", normal: "ist sauer", stur: "ist richtig sauer" },
  klubstrafe: { einsichtig: "schluckt schwer", normal: "ist tief gekränkt", stur: "kocht" },
};

export function antwortTitel(antwort: KartenAntwort, spieler: Player): string {
  if (antwort === "passt") return "„Passt schon, der Klub zahlt“";
  if (antwort === "ruegen") return "Rügen";
  if (antwort === "selbst") return `${pronomen(spieler).Er} zahlt selbst`;
  return "Klubstrafe obendrauf";
}

export function antwortHinweis(antwort: KartenAntwort, spieler: Player, cent: number): string {
  const p = pronomen(spieler);
  if (antwort === "passt") return "Die Strafe geht aus der Klubkasse, mehr sagst du nicht.";
  if (antwort === "ruegen") return "Die Strafe geht aus der Klubkasse, aber du wirst deutlich.";
  if (antwort === "selbst") return `${geld(cent)} werden von ${p.sein("em")} Gehalt einbehalten.`;
  return `${p.Er} zahlt doppelt: ${geld(2 * cent)} vom Gehalt. Die zweite Hälfte geht in den Topf der Liga.`;
}

export type KartenLage = {
  art: KartenArt;
  strafeCent: number;
  frueher: number;
  kartenSaison: number;
  strafenSaisonCent: number;
  gehalt: number | null;
  gesperrt: boolean;
  moral: number;
  /** Was die Hausregel fuer diese Karte schon gebucht hat. */
  gebucht: "klub" | "spieler";
};

export function kartenLage(gameState: GameState, eintrag: EreignisEintrag, spieler: Player): KartenLage | null {
  const karte = karteVon(eintrag);
  if (!karte) return null;
  const saison = (gameState.seasonState.kartenStrafenStand?.strafen ?? []).filter((z) => z.s === karte.seasonId && z.p === spieler.id);
  const index = saison.findIndex((z) => z.m === karte.matchdayId && z.d === karte.disziplinId && z.art === karte.karte && z.c === karte.cent);
  const zeile = index >= 0 ? saison[index]! : null;
  const konto = gameState.seasonState.kartenKonto;
  const zaehler = konto?.spieler[spieler.id]?.saisons[karte.seasonId];
  const roster = gameState.rosters.find((r) => r.teamId === eintrag.teamId && r.playerId === spieler.id) ?? null;
  return {
    art: karte.karte,
    strafeCent: karte.cent,
    frueher: Math.max(0, index),
    kartenSaison: zaehler ? zaehler.gelb + zaehler.zeit + zaehler.rot : saison.length,
    strafenSaisonCent: saison.reduce((s, z) => s + z.c + (z.k ?? 0), 0),
    gehalt: resolvePlayerEconomyContract({ player: spieler, rosterEntry: roster }).salary ?? null,
    gesperrt: (konto?.sperren ?? []).some((s) => s.spielerId === spieler.id && s.gebuchtSaisonId === karte.seasonId && s.gebuchtMatchdayId === karte.matchdayId),
    moral: kartenMoral(gameState, spieler.id, eintrag.teamId),
    gebucht: zeile?.z ?? "klub",
  };
}

/** „So entsteht die Strafe“, Zeile fuer Zeile (wie in der Skizze). */
export function strafeErklaerung(lage: KartenLage): string[] {
  const anteil = STRAFE_ANTEIL[lage.art];
  const faktor = 1 + STRAFE_AUFSCHLAG_JE_KARTE * lage.frueher;
  const loehne = (x: number) => (x <= 1 ? `${zahlText(x)} Spieltagslohn` : `${zahlText(x)} Spieltagslöhne`);
  return [
    `${KARTE_NAME[lage.art]}: ${loehne(anteil)}`,
    lage.frueher > 0
      ? `${lage.frueher === 1 ? "1 Karte" : `${lage.frueher} Karten`} davor: jede +50 %, also ×${zahlText(faktor)}`
      : "Erste Karte der Saison: kein Aufschlag",
    `Zusammen ${loehne(anteil * faktor)} = ${geld(lage.strafeCent)}`,
    `Spieltagslohn: Jahresgehalt geteilt durch ${STRAFE_SPIELTAGE_JE_GEHALT} (mindestens ${STRAFE_MINDEST_JAHRESGEHALT} C Gehalt)`,
    "Das Geld geht in den Topf der Liga.",
  ];
}
