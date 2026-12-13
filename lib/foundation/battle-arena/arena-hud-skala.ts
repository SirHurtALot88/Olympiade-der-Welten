/**
 * HUD-GROESSE DER ARENA (13.12., Chris: „kannst du das HUD skalierbar machen? dass man es mit nem regler anpassen kann?“).
 *
 * Reine Anzeige-Vorliebe, je Mensch im Browser gemerkt (localStorage, Schluessel mit der Besitzer-Id des Managers; nie hart
 * Chris/`user_local`). Kein Spielstand, keine Prozessvariable, keine Wertung. Die Prozentzahl multipliziert die rem-Basis `--r`
 * des HUD (`--hud-skala` in arena-hud-erlebnis.css); alle HUD-Teile skalieren so gemeinsam und scharf (keine transform-Unschaerfe).
 */

export const HUD_SKALA_MIN = 70;
export const HUD_SKALA_MAX = 140;
export const HUD_SKALA_SCHRITT = 5;
export const HUD_SKALA_STANDARD = 100;
export const HUD_SKALA_SPEICHER = "oly.arena-hud.groesse";

/** Auf Schritt 5 gerundet und in 70..140 gehalten; Unsinn faellt auf 100 zurueck. */
export function normiereHudSkala(wert: unknown): number {
  const zahl = typeof wert === "string" ? Number(wert) : typeof wert === "number" ? wert : Number.NaN;
  if (!Number.isFinite(zahl)) return HUD_SKALA_STANDARD;
  const gerundet = Math.round(zahl / HUD_SKALA_SCHRITT) * HUD_SKALA_SCHRITT;
  return Math.min(HUD_SKALA_MAX, Math.max(HUD_SKALA_MIN, gerundet));
}

/**
 * Die groesste passende Stufe (Obergrenze je Bildschirm, 13.12.): das HUD fuellt bei 100 % die Breite (Karten + Stand + Fussleiste
 * ~ 110 rem), deshalb kann es nicht auf jedem Bildschirm beliebig wachsen. `setze(prozent)` legt die Stufe an, `messe()` liefert die
 * Zahl der Mängel (ueberlappende HUD-Teile + abgeschnittene Texte); eine Stufe passt, wenn sie nicht mehr Maengel hat als 100 %.
 * Sucht von `gewuenscht` in 5er-Schritten abwaerts, nie unter 100; unter 100 wird nie geklemmt (Verkleinern passt immer).
 */
export function groessteHudSkalaDiePasst(gewuenscht: number, setze: (prozent: number) => void, messe: () => number): number {
  const wunsch = normiereHudSkala(gewuenscht);
  if (wunsch <= HUD_SKALA_STANDARD) {
    setze(wunsch);
    return wunsch;
  }
  setze(HUD_SKALA_STANDARD);
  const grundMaengel = messe();
  for (let stufe = wunsch; stufe > HUD_SKALA_STANDARD; stufe -= HUD_SKALA_SCHRITT) {
    setze(stufe);
    if (messe() <= grundMaengel) return stufe;
  }
  setze(HUD_SKALA_STANDARD);
  return HUD_SKALA_STANDARD;
}

export function hudSkalaSchluessel(besitzerId: string | null | undefined): string {
  return `${HUD_SKALA_SPEICHER}.${besitzerId && besitzerId.trim() ? besitzerId.trim() : "ohne-besitzer"}`;
}

type Speicher = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserSpeicher(): Speicher | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function liesHudSkala(besitzerId: string | null | undefined, speicher: Speicher | null = browserSpeicher()): number {
  if (!speicher) return HUD_SKALA_STANDARD;
  try {
    return normiereHudSkala(speicher.getItem(hudSkalaSchluessel(besitzerId)));
  } catch {
    return HUD_SKALA_STANDARD;
  }
}

/** Standard (100 %) loescht den Eintrag, damit der Speicher sauber bleibt. */
export function merkeHudSkala(besitzerId: string | null | undefined, prozent: number, speicher: Speicher | null = browserSpeicher()): void {
  if (!speicher) return;
  try {
    const wert = normiereHudSkala(prozent);
    if (wert === HUD_SKALA_STANDARD) speicher.removeItem(hudSkalaSchluessel(besitzerId));
    else speicher.setItem(hudSkalaSchluessel(besitzerId), String(wert));
  } catch {
    /* privates Fenster o. ae.: gilt dann nur fuer diese Ansicht */
  }
}
