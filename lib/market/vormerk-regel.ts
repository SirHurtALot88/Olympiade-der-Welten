/**
 * TRANSFERS IMMER VORMERKEN (Chris 19.12., Stempel `seasonState.transferImmer`, Regel `lib/resolve/transfer-immer.ts`, Doku `docs/regeln/transfer-immer.md`).
 *
 * Gemeinsame Stelle fuer die drei Vormerk-Arten (Kauf, Verkauf, Verlaengerung): wann die Regel gilt, welches Fenster die naechste Ausfuehrung
 * bringt und wie ein Grund, warum eine Vormerkung nicht ging, in einem Satz klingt. Keine Abhaengigkeit auf die Dienste, die ausfuehren.
 */
import { istFrischVerlaengertGrund } from "@/lib/market/verlaengert-sperre";
import { istSaisonDurchgespielt } from "@/lib/contracts/verlaengerung-in-saison";
import type { GameState } from "@/lib/data/olyDataTypes";
import { mittelSpieltagNummer, transferMitteAktiv } from "@/lib/market/transfer-mitte-fenster";
import { transferWechselAktiv } from "@/lib/market/transfer-wechsel-fenster";
import { transferImmerFuer } from "@/lib/resolve/transfer-immer";

/** Die Regel gilt: „immer vormerken“ braucht den Stempel UND mindestens ein Fenster, in dem ausgefuehrt wird (Mitte oder Wechsel). */
export function transferImmerAktiv(gameState: GameState): boolean {
  return transferImmerFuer(gameState) === "neu" && (transferMitteAktiv(gameState) || transferWechselAktiv(gameState));
}

export type VormerkFenster = "mitte" | "wechsel";

export const VORMERK_FENSTER_NAME: Record<VormerkFenster, string> = {
  mitte: "Saisonmitte",
  wechsel: "Saisonwechsel",
};

/** „zur Saisonmitte“ / „zum Saisonwechsel“ fuer Saetze. */
export const VORMERK_FENSTER_ZU: Record<VormerkFenster, string> = {
  mitte: "zur Saisonmitte",
  wechsel: "zum Saisonwechsel",
};

/** Liegt das Fenster zur Saisonmitte dieser Saison noch vor uns? (Spieltag 1 bis Haelfte, Fenster noch nicht offen.) */
export function mitteFensterVoraus(gameState: GameState): boolean {
  if (!transferMitteAktiv(gameState)) return false;
  const mitte = mittelSpieltagNummer(gameState);
  if (mitte == null) return false;
  if ((gameState.gamePhase ?? "season_active") !== "season_active") return false;
  return (gameState.season.currentMatchday ?? 1) <= mitte;
}

/**
 * Das Fenster, in dem eine jetzt gemachte VERKAUFS-Vormerkung ausgefuehrt wird: erste Haelfte die Saisonmitte, danach das Saisonende
 * (jede Station der Saisonende-Kette ist ein Verkaufsfenster; die Vormerkung laeuft beim Abschluss des letzten Spieltags bzw. beim Schritt
 * `season_end_management`). Gesagt wird dem Spieler „Saisonwechsel“, wie beim Kauf.
 */
export function naechstesVerkaufsFenster(gameState: GameState): VormerkFenster {
  return mitteFensterVoraus(gameState) ? "mitte" : "wechsel";
}

/** Ein Satz je Grund-Code, warum eine Vormerkung nicht gemacht oder nicht ausgefuehrt wurde (Verlauf, Meldungen, Oberflaeche). */
export function vormerkGrundText(grund: string | null | undefined): string {
  const code = (grund ?? "").trim();
  if (!code) return "aus einem unbekannten Grund";
  if (code === "alte_saison") return "die Zusage stammt aus einer früheren Saison";
  if (code === "spieler_nicht_mehr_frei" || code === "spieler_nicht_frei") return "der Spieler ist inzwischen bei einem anderen Team";
  if (code === "spieler_nicht_im_team" || code === "player_not_on_team_roster") return "der Spieler ist nicht mehr im Kader";
  if (code === "budget_reicht_nicht") return "das Budget reicht nicht (abzüglich anderer Zusagen und Pläne)";
  if (code === "vertrag_beendet") return "der Vertrag ist beendet, der Spieler ist schon weg";
  if (code === "schon_vorgemerkt") return "ist schon eingeplant";
  if (code === "player_zugesagt_anderswo") return "er hat bereits bei einem anderen Team zugesagt";
  if (code === "ueberboten") return "ein anderes Team hat für ihn mehr geboten";
  if (code === "einigung_gescheitert") return "der Spieler und das Team haben sich nicht geeinigt";
  if (code === "anderes_team_zuerst") return "ein anderes Team war bei gleichem Gebot zuerst dran";
  if (code === "regel_aus") return "die Vormerk-Regel ist in diesem Spielstand aus";
  if (code === "fenster_offen_direkt_kaufen") return "das Transferfenster ist offen, dann kauft man direkt";
  if (code === "fenster_offen_direkt_verkaufen") return "das Transferfenster ist offen, dann verkauft man direkt";
  if (code === "kein_fenster_mehr_in_dieser_saison" || code === "kein_kauffenster_mehr_in_dieser_saison") return "in dieser Saison kommt kein Fenster mehr";
  if (code === "verkauf_nicht_moeglich") return "der Verkauf ging nicht";
  if (code === "kauf_nicht_moeglich") return "der Kauf ging nicht";
  if (code === "unverkaeuflich") return "der Spieler ist unverkäuflich";
  if (code.endsWith(":fenster")) return "in diesem Transferfenster schon gewechselt";
  if (code.endsWith(":leihe")) return "der Spieler ist gerade verliehen";
  if (istFrischVerlaengertGrund(code)) return "der Vertrag wurde gerade verlängert";
  if (code.startsWith("player_sold_this_season_unavailable")) return "der Spieler ist nach dem Abgang noch gesperrt (bis zum Fenster der nächsten Saison)";
  if (code.startsWith("phase_blocked:")) return "das Fenster war gerade nicht offen";
  if (code.includes("cash") || code.includes("budget") || code.includes("insufficient")) return "die Kasse reicht nicht";
  if (code.includes("roster_full") || code.includes("roster_max")) return "der Kader ist voll";
  if (code.includes("vorstand") || code.includes("freigabe")) return "der Vorstand gibt das Geld nicht frei";
  return code;
}

/** Stationen zwischen dem letzten Spieltag und den Vertraegen, in denen das Verlaengern zu ist. */
const VOR_DEN_VERTRAEGEN = new Set(["season_completed", "season_review", "season_rewards", "player_development", "karriereenden"]);

/** Liegt die Vertragsphase des Saisonendes noch vor uns, waehrend Verlaengern jetzt zu ist? (Letzter Spieltag gespielt, Vertraege noch nicht offen.) */
export function vertragsFensterLiegtVoraus(gameState: GameState): boolean {
  const phase = gameState.gamePhase ?? "season_active";
  if (VOR_DEN_VERTRAEGEN.has(phase)) return true;
  return phase === "season_active" && istSaisonDurchgespielt(gameState);
}

/**
 * Der Satz im Verkaufs-Kasten außerhalb eines Fensters. Bei einer Abgabe ohne Käufer (`marktAbgabeFuer`) ist es kein Verkauf zum Wert von
 * dann, sondern eine Auflösung: kein Erlös, Abfindung. Gezeigt = gebucht.
 */
export function vormerkSatz(input: { vorgemerkt: boolean; fenster: string; aufloesung: boolean }): string {
  if (input.aufloesung) {
    return input.vorgemerkt
      ? `Zugesagt: Der Vertrag wird ${input.fenster} aufgelöst. Kein Erlös, du zahlst die Abfindung.`
      : `Kein Fenster offen: Auflösung ${input.fenster}. Kein Käufer, kein Erlös, du zahlst die Abfindung.`;
  }
  return `${input.vorgemerkt ? "Zugesagt" : "Kein Fenster offen"}: Verkauf ${input.fenster} zum dann gültigen Wert.`;
}

/** Deutliche Warnung, wenn nach einem Abgang weniger als die Mindestzahl Spieler bleibt. Verkaufen bleibt erlaubt (Chris 24.11.). */
export function kaderWarnung(kaderVorher: number | null | undefined, minimum: number | null | undefined): string | null {
  if (kaderVorher == null || minimum == null || kaderVorher - 1 >= minimum) return null;
  return `Achtung: Danach hast du nur noch ${kaderVorher - 1} Spieler, Minimum sind ${minimum}. Kaufe nach, sonst bleiben Plätze in der Aufstellung frei.`;
}
