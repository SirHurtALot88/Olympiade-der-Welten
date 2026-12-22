/**
 * MORAL-FOLGEN der Auslandsangebote (T5 bis T7, 19.12.; Chris 18.12.: „Groß-Klub-Angebote senken die Bleibe-Lust, ein verweigerter
 * Wechsel kostet Moral, wie im Football Manager“). Keine neue Strafe: die Moral rechnet diese Zeilen mit, sie stehen als Gruende in der
 * Moral-Aufstellung des Spielers (gezeigt = gebucht). Alles nachrechenbar aus dem Angebot im Spielstand, nie ein Wuerfel.
 *
 *  - LOCKUNG (solange ein Angebot `offen` ist): das Gehalt dort liegt deutlich ueber dem heutigen, der Spieler denkt ans Gehen.
 *  - VERWEIGERUNG (Angebot `abgelehnt` oder unbeantwortet `verfallen`): Moral-Abzug, der sich ueber einige gebuchte Spieltage abbaut.
 *    Hoehe nach Gehaltsabstand und Persoenlichkeit (Ehrgeiz und Rampenlicht verstaerken, Treue daempft), bei jeder weiteren Verweigerung
 *    in derselben Saison staerker.
 *  Liegt das Gehalt dort nicht klar ueber dem heutigen (Verhaeltnis unter `AUSLAND_LOCKUNG_AB_GEHALTSVERHAELTNIS`), kostet nichts etwas:
 *  der Spieler wollte nicht unbedingt weg.
 *
 * Dieses Modul haengt nur an der Persoenlichkeits-Rechnung (rein) und an den Konstanten, damit die Moral und das Postfach es laden koennen.
 */
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { berechnePersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import {
  AUSLAND_LOCKUNG_AB_GEHALTSVERHAELTNIS,
  AUSLAND_LOCKUNG_MAX,
  AUSLAND_VERWEIGERT_MAX,
  AUSLAND_VERWEIGERT_MIN,
  AUSLAND_VERWEIGERT_SPIELTAGE,
  AUSLAND_VERWEIGERT_WIEDERHOLUNG,
} from "@/lib/schatten/schatten-parameter";
import type { AuslandsAngebotRecord } from "@/lib/schatten/schatten-typen";
import { auslandsAngeboteFuer } from "@/lib/resolve/auslands-angebote";

export type AuslandsMoralZeile = { reasonId: "auslandsangebot_lockung" | "auslandsangebot_verweigert"; label: string; valueDelta: number };

const runde1 = (x: number) => Math.round(x * 10) / 10;
const klemme = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Wie viel Gehaltsabstand zaehlt: 0 bis 1 (0 unter dem Schwellenwert, 1 ab dem Zweieinhalbfachen darueber). */
export function gehaltsAbstand(gehaltDort: number, gehaltJetzt: number): number {
  if (!(gehaltJetzt > 0)) return 0;
  return klemme((gehaltDort / gehaltJetzt - AUSLAND_LOCKUNG_AB_GEHALTSVERHAELTNIS) / 1.5, 0, 1);
}

/** Wechsellust-Faktor 0,5 (treu, genuegsam) bis 1,5 (ehrgeizig, laut, wechselwillig) aus den neun Persoenlichkeitswerten. */
export function wechsellustFaktor(spieler: Pick<Player, "traitsPositive" | "traitsNegative"> & Parameters<typeof berechnePersoenlichkeitsWerte>[0]): number {
  const w = berechnePersoenlichkeitsWerte(spieler);
  const lust = ((w.EHR - 50) * 0.5 + (w.RAM - 50) * 0.25 - (w.LOY - 50) * 0.5) / 50;
  return 1 + 0.5 * klemme(lust, -1, 1);
}

/** Moral-Abzug (positive Zahl, vor der Streckung der Moral) bei Verweigerung dieses Angebots; `wiederholung` = frueher verweigerte in der Saison. */
export function verweigerungsFolge(angebot: Pick<AuslandsAngebotRecord, "gehaltDort" | "gehaltJetzt">, faktor: number, wiederholung: number): number {
  const abstand = gehaltsAbstand(angebot.gehaltDort, angebot.gehaltJetzt);
  if (abstand <= 0) return 0;
  const basis = AUSLAND_VERWEIGERT_MIN + (AUSLAND_VERWEIGERT_MAX - AUSLAND_VERWEIGERT_MIN) * abstand;
  return runde1(basis * faktor * AUSLAND_VERWEIGERT_WIEDERHOLUNG ** wiederholung);
}

/** Moral-Abzug durch ein offenes Angebot (positive Zahl). */
export function lockungsFolge(angebot: Pick<AuslandsAngebotRecord, "gehaltDort" | "gehaltJetzt">, faktor: number): number {
  return runde1(AUSLAND_LOCKUNG_MAX * gehaltsAbstand(angebot.gehaltDort, angebot.gehaltJetzt) * faktor);
}

/** Wie viele gebuchte Spieltage die Saison hat (nur Zaehlung, ohne den Moral-Dienst zu laden). */
export function gebuchteSpieltage(gameState: Pick<GameState, "season" | "seasonState">): number {
  return new Set(
    (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === gameState.season.id && r.status === "preview_applied").map((r) => r.matchdayId),
  ).size;
}

/** Die Moral-Zeilen dieses Spielers aus seinen Auslandsangeboten der laufenden Saison. Ohne Stempel „neu“ oder ohne Angebot leer. */
export function auslandsMoralZeilen(gameState: GameState, player: Player, teamId: string): AuslandsMoralZeile[] {
  const liste = gameState.seasonState.auslandsAngebotListe;
  if (!liste || liste.length === 0) return [];
  if (auslandsAngeboteFuer(gameState) !== "neu") return [];
  const eigene = liste.filter((a) => a.seasonId === gameState.season.id && a.playerId === player.id && a.teamId === teamId);
  if (eigene.length === 0) return [];
  const faktor = wechsellustFaktor(player);
  const jetzt = gebuchteSpieltage(gameState);
  const zeilen: AuslandsMoralZeile[] = [];
  // Ein offenes Angebot lockt.
  for (const a of eigene) {
    if (a.status !== "offen") continue;
    const folge = lockungsFolge(a, faktor);
    if (folge > 0) zeilen.push({ reasonId: "auslandsangebot_lockung", label: `Angebot aus dem Ausland lockt (${a.gehaltDort.toFixed(1)} C gegen ${a.gehaltJetzt.toFixed(1)} C bei uns)`, valueDelta: -folge });
  }
  // Jede Verweigerung wirkt, abgebaut ueber die gebuchten Spieltage seit der Entscheidung; die n-te der Saison zaehlt staerker.
  const verweigert = eigene
    .filter((a) => (a.status === "abgelehnt" || a.status === "verfallen") && a.entschiedenSpieltag != null && !a.nachgelegt)
    .sort((x, y) => (x.entschiedenSpieltag ?? 0) - (y.entschiedenSpieltag ?? 0));
  verweigert.forEach((a, index) => {
    const vergangen = jetzt - (a.entschiedenSpieltag ?? jetzt);
    if (vergangen >= AUSLAND_VERWEIGERT_SPIELTAGE) return;
    const rest = 1 - Math.max(0, vergangen) / AUSLAND_VERWEIGERT_SPIELTAGE;
    const folge = runde1(verweigerungsFolge(a, faktor, index) * rest);
    if (folge > 0) zeilen.push({ reasonId: "auslandsangebot_verweigert", label: `Wechsel ins Ausland verweigert (${a.gehaltDort.toFixed(1)} C Angebot)`, valueDelta: -folge });
  });
  return zeilen;
}
