/**
 * VERHANDLUNG MIT GEDULD: die Saetze des Verkaeufers (21.12., Stempel `verhandlungGeduld`). Ohne Wuerfel: die Variante waehlt ein Hash aus Angebots-Id und Runde, dieselbe Lage sagt also immer dasselbe.
 * Ton (Chris): frech und ruppig ist in Ordnung, aber keine Beleidigungen mit Behinderung oder aehnlichem; der Wächter `tests/angebot-verhandlung.test.ts` prueft die Liste.
 */
import type { AngebotVorgangRecord } from "@/lib/data/olyDataTypes";
import { gegenText } from "@/lib/market/angebot-lesen";

export const GEGENANGEBOT_KLEIN = [
  "Da sind wir fast beieinander. Mein Vorschlag: {gegen}.",
  "Das geht in die richtige Richtung, aber so noch nicht. {gegen}.",
  "Hmm. Mit {gegen} reden wir weiter.",
] as const;

export const GEGENANGEBOT_MITTEL = [
  "Das ist deutlich zu wenig. {gegen}, und bitte etwas ernsthafter.",
  "Dafür gebe ich ihn nicht her. Mein Preis: {gegen}.",
  "So wird das nichts. Ich brauche {gegen}.",
] as const;

export const LETZTES_ANGEBOT = [
  "Mein letztes Angebot: {gegen}. Nimm es oder lass es.",
  "Ich sage es nur einmal: {gegen}. Mehr Spielraum gibt es nicht.",
  "Letzte Chance: {gegen}. Danach ist das Gespräch vorbei.",
] as const;

export const ABSAGE = [
  "Das ist ein Witz, oder? Mit so einem Angebot brauchst du dich hier nicht mehr blicken zu lassen.",
  "Für das Geld bekommst du bei uns nicht mal den Kaffee. Das Gespräch ist beendet.",
  "Du verschwendest meine Zeit. Komm wieder, wenn du es ernst meinst.",
  "Rechnen ist offenbar nicht deine Stärke. Wir reden vorerst nicht mehr miteinander.",
] as const;

/** Angedeutete Vorliebe des Klubs (VERHANDLUNG-SPIELRAUM): sagt, wie er Sofortbetrag und Raten sieht, nie wie viel Spielraum er hat. */
export const VORLIEBE_CASH = [
  "Uns wäre Geld jetzt lieber.",
  "Wir wollen investieren, da hilft uns Bargeld.",
  "Raten sind nett, aber wir brauchen das Geld bald.",
] as const;

export const VORLIEBE_RATEN = [
  "Wir planen über mehrere Saisons, Raten sind uns recht.",
  "Verteilt über ein paar Jahre können wir damit rechnen.",
  "Wir haben es nicht eilig, Raten sind in Ordnung.",
] as const;

/** VERHANDLUNG-INTERESSEN: der Verkaeufer verweist auf andere Interessenten, nur wenn es sie wirklich gibt (`verhandlungMitbieter` im Vorgang). */
export const MITBIETER_VERWEIS = [
  "Wir haben ein besseres Angebot auf dem Tisch.",
  "Andere Klubs stehen Schlange, wir müssen nicht verkaufen.",
  "Es gibt Interessenten, die nicht so lange feilschen.",
] as const;

/** VERHANDLUNG-INTERESSEN: der Verkaeufer verweist auf die alte Feindschaft, nur wenn der Kaeufer ein Rivale ist (`verhandlungRivale` im Vorgang). */
export const RIVALE_VERWEIS = ["Ausgerechnet ihr? Das kostet.", "An euch verkaufen wir nicht zum Freundschaftspreis."] as const;

export const VORLIEBE_GELDNOT = "Wir brauchen das Geld sofort, Raten kommen nicht in Frage.";

export const ABGELEHNT_LETZTES = "Schade, dann eben nicht. Melde dich in ein paar Tagen wieder.";
export const GEDULD_KNAPP = " Meine Geduld wird knapp.";

/** Kleiner, stabiler Hash (Summe der Zeichencodes mit Gewicht). */
function hash(text: string): number {
  let h = 7;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) % 1_000_003;
  return h;
}

function waehle<T>(liste: readonly T[], angebot: Pick<AngebotVorgangRecord, "id" | "runde">): T {
  return liste[hash(`${angebot.id}:${angebot.runde ?? 1}`) % liste.length]!;
}

/** Eine Zeile des Verkaeufers zum Stand des Vorgangs, oder `null`, wenn es nichts zu sagen gibt. `zahl` formatiert Zahlen ohne Einheit (wie `gebotText`). */
export function verkaeuferSpruch(
  angebot: Pick<AngebotVorgangRecord, "id" | "runde" | "status" | "grund" | "letztes" | "geduld" | "betrag" | "sofort" | "raten" | "gegenBetrag" | "gegenSofort" | "gegenRaten"> &
    Partial<Pick<AngebotVorgangRecord, "verhandlungMitbieter" | "verhandlungRivale" | "verkaeuferWichtigkeitSatz">>,
  zahl: (wert: number) => string,
): string | null {
  // VERKAEUFER_WICHTIGKEIT: der Klub sagt dazu, warum ihm der Spieler so viel wert ist.
  const warum = angebot.verkaeuferWichtigkeitSatz ? ` ${angebot.verkaeuferWichtigkeitSatz}` : "";
  if (angebot.status === "gegenforderung") {
    const gegen = gegenText(angebot, zahl);
    if (!gegen) return null;
    // VERHANDLUNG-INTERESSEN: ein Verweis auf andere Interessenten bzw. die alte Feindschaft, nur wenn das Geschaeft sie hat (Mitbieter zuerst, sonst Rivale).
    const verweis =
      (angebot.verhandlungMitbieter ?? 0) > 0
        ? ` ${waehle(MITBIETER_VERWEIS, angebot)}`
        : angebot.verhandlungRivale
          ? ` ${waehle(RIVALE_VERWEIS, angebot)}`
          : "";
    if (angebot.letztes) return `${waehle(LETZTES_ANGEBOT, angebot).replace("{gegen}", gegen)}${verweis}${warum}`;
    const mittel = (angebot.geduld ?? 100) < 60;
    const satz = waehle(mittel ? GEGENANGEBOT_MITTEL : GEGENANGEBOT_KLEIN, angebot).replace("{gegen}", gegen);
    return `${(angebot.geduld ?? 100) <= 30 ? `${satz}${GEDULD_KNAPP}` : satz}${verweis}${warum}`;
  }
  if (angebot.status === "abgelehnt" && angebot.grund === "verhandlung_geplatzt") return `${waehle(ABSAGE, angebot)}${warum}`;
  if (angebot.status === "abgelehnt" && angebot.grund === "letztes_abgelehnt") return `${ABGELEHNT_LETZTES}${warum}`;
  return null;
}

/** Der Satz zur Vorliebe des Klubs, oder `null` (neutral). Die Variante waehlt ein Hash aus der Team-Id (ein Klub sagt immer dasselbe). */
export function vorliebeHinweis(vorliebe: "cash" | "raten" | "neutral", geldnot: boolean, teamId: string): string | null {
  if (geldnot) return VORLIEBE_GELDNOT;
  if (vorliebe === "neutral") return null;
  const liste = vorliebe === "cash" ? VORLIEBE_CASH : VORLIEBE_RATEN;
  return liste[hash(`vorliebe:${teamId}`) % liste.length]!;
}

/** Alle Saetze, die der Verkaeufer sagen kann (fuer den Ton-Wächter). */
export function alleVerkaeuferSaetze(): string[] {
  return [...GEGENANGEBOT_KLEIN, ...GEGENANGEBOT_MITTEL, ...LETZTES_ANGEBOT, ...ABSAGE, ABGELEHNT_LETZTES, GEDULD_KNAPP, ...VORLIEBE_CASH, ...VORLIEBE_RATEN, VORLIEBE_GELDNOT, ...MITBIETER_VERWEIS, ...RIVALE_VERWEIS];
}
