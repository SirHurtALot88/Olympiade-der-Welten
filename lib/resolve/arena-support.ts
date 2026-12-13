/**
 * SUPPORT (Teamhilfe, 13.12.): wie oft ein Spieler einem Mitspieler geholfen hat (Climbing: am Seil hochgezogen oder angeschoben),
 * wie oft ihm selbst geholfen wurde und was ihn das an Zeit gekostet hat. Reine Statistik: kein Wert hier fliesst in Wertung, PP oder
 * Rang, die Zahlen kommen als eigenes Feld aus dem Motor (`spieleBahn().boxscore[].support`) und werden nur abgelegt und angezeigt.
 * Die Abnahme (rho, Pp, Fingerabdruck) kennt dieses Feld nicht.
 */
export type SupportWerte = {
  /** Hilfen gegeben (hochgezogen + angeschoben). */
  gegeben: number;
  /** Hilfen bekommen. */
  bekommen: number;
  gezogen: number;
  geschoben: number;
  /** Zeit, die der Helfer beim Hochziehen still stand, in Zuschauzeit. */
  opferSek: number;
};

export function leereSupportWerte(): SupportWerte {
  return { gegeben: 0, bekommen: 0, gezogen: 0, geschoben: 0, opferSek: 0 };
}

/** Summe zweier Support-Zeilen (Saison, Laufbahn). */
export function addiereSupport(a: SupportWerte, b: Partial<SupportWerte> | null | undefined): SupportWerte {
  if (!b) return a;
  return {
    gegeben: a.gegeben + (b.gegeben ?? 0),
    bekommen: a.bekommen + (b.bekommen ?? 0),
    gezogen: a.gezogen + (b.gezogen ?? 0),
    geschoben: a.geschoben + (b.geschoben ?? 0),
    opferSek: Math.round((a.opferSek + (b.opferSek ?? 0)) * 10) / 10,
  };
}

/** Rohform aus dem Motor pruefen; `null`, wenn nichts Brauchbares drinsteht oder nichts passiert ist. */
export function leseSupport(roh: unknown): SupportWerte | null {
  if (!roh || typeof roh !== "object") return null;
  const r = roh as Record<string, unknown>;
  const zahl = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : 0);
  const w: SupportWerte = {
    gegeben: Math.round(zahl(r.gegeben)),
    bekommen: Math.round(zahl(r.bekommen)),
    gezogen: Math.round(zahl(r.gezogen)),
    geschoben: Math.round(zahl(r.geschoben)),
    opferSek: Math.round(zahl(r.opferSek) * 10) / 10,
  };
  return w.gegeben || w.bekommen ? w : null;
}
