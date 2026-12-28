import { isAuthEnabled } from "@/lib/auth/config";
import { getSessionUser } from "@/lib/auth/session";

/**
 * Wer greift auf die Kartensammlung zu? Die Sammlung ist bewusst EINE gemeinsame für alle, die sich
 * einloggen können (Chris und Franky spielen Quest zusammen, die Karten gehören der Runde). Der Name
 * wird nur vermerkt, damit man sieht, wer eine Karte zuletzt gespeichert hat.
 * `null` heißt: Login ist an, aber niemand eingeloggt.
 */
export type KartenRolle = "spielleiter" | "spieler";
export type KartenZugriff = { sammlung: string; wer: string | null; rolle: KartenRolle };

/**
 * Spoilerschutz auf dem Server (nicht nur im Browser): Franky und Ramona sind Mitspielende und bekommen nur
 * die Spieleransicht (/kartenschmiede/spieler) mit Heldenkarten. Maps, Szenarien, Gruppen, Spielstände, Audio
 * und Gegnerkarten liefert der Server ihnen nicht aus. Alle anderen (Chris, Prüfer, Login aus) sind Spielleitung.
 */
const SPIELER_KONTEN = new Set(["franky", "ramona"]);
export const rolleVon = (username: string | null | undefined): KartenRolle =>
  username && SPIELER_KONTEN.has(username.trim().toLowerCase()) ? "spieler" : "spielleiter";

export async function kartenZugriff(): Promise<KartenZugriff | null> {
  if (!isAuthEnabled()) return { sammlung: "gemeinsam", wer: null, rolle: "spielleiter" };
  const user = await getSessionUser();
  return user ? { sammlung: "gemeinsam", wer: user.displayName || user.username, rolle: rolleVon(user.username) } : null;
}
