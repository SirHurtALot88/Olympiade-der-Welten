/**
 * „Zuletzt angesehen“: die Profile, die ein Manager zuletzt geöffnet hat (Chris, 20.12.: Gegner im Netz-Vergleich wählbar aus zuletzt
 * angeklickten Profilen). Rein lokal im Browser, je Manager-Team getrennt (Mehrspieler: nie ein festes Team). Nur Anzeige, nichts im Spielstand.
 */
const SCHLUESSEL = "oly-profil-zuletzt-angesehen";
const MAX = 12;

function schluessel(teamId: string | null | undefined): string {
  return `${SCHLUESSEL}:${teamId ?? "ohne-team"}`;
}

function speicher(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Liste der zuletzt angesehenen Spieler-IDs, der zuletzt geöffnete zuerst. */
export function leseZuletztAngesehen(teamId: string | null | undefined): string[] {
  const roh = speicher()?.getItem(schluessel(teamId));
  if (!roh) return [];
  try {
    const liste: unknown = JSON.parse(roh);
    return Array.isArray(liste) ? liste.filter((id): id is string => typeof id === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
}

/** Trägt ein geöffnetes Profil ein (nach vorn, ohne Doppelte). */
export function merkeAngesehen(teamId: string | null | undefined, spielerId: string): void {
  const s = speicher();
  if (!s || !spielerId) return;
  const neu = [spielerId, ...leseZuletztAngesehen(teamId).filter((id) => id !== spielerId)].slice(0, MAX);
  try {
    s.setItem(schluessel(teamId), JSON.stringify(neu));
  } catch {
    /* Speicher voll oder gesperrt: dann gibt es die Liste eben nicht */
  }
}
