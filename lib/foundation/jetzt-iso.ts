/** Wanduhr als Buchhaltungs-Marke (kein Teil der Wertung). `lib/resolve/**` liest die Uhr nicht selbst, sie kommt von hier herein. */
export function jetztIso(): string {
  return new Date().toISOString();
}
