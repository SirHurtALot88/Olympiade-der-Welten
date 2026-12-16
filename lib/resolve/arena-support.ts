/**
 * SUPPORT (Teamhilfe, 13.12.): wie oft ein Spieler einem Mitspieler geholfen hat (Climbing: am Seil hochgezogen oder angeschoben;
 * TDM, 16.12.: geheilt oder einen Treffer abgefangen), wie oft ihm selbst geholfen wurde und was ihn das an Zeit gekostet hat. Reine Statistik: kein Wert hier fliesst in Wertung, PP oder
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
  /** TDM (Respawn): geheilte Lebenseinheiten und Zahl der Heilungen; abgefangener Schaden und Zahl der Abfang-Treffer. Nur gesetzt, wo es welche gab. */
  geheilt?: number;
  heilZahl?: number;
  abgefangen?: number;
  abfangZahl?: number;
};

export function leereSupportWerte(): SupportWerte {
  return { gegeben: 0, bekommen: 0, gezogen: 0, geschoben: 0, opferSek: 0 };
}

const rund1 = (x: number) => Math.round(x * 10) / 10;

/** Summe zweier Support-Zeilen (Saison, Laufbahn). */
export function addiereSupport(a: SupportWerte, b: Partial<SupportWerte> | null | undefined): SupportWerte {
  if (!b) return a;
  const geheilt = rund1((a.geheilt ?? 0) + (b.geheilt ?? 0));
  const abgefangen = rund1((a.abgefangen ?? 0) + (b.abgefangen ?? 0));
  const heilZahl = (a.heilZahl ?? 0) + (b.heilZahl ?? 0);
  const abfangZahl = (a.abfangZahl ?? 0) + (b.abfangZahl ?? 0);
  return {
    gegeben: a.gegeben + (b.gegeben ?? 0),
    bekommen: a.bekommen + (b.bekommen ?? 0),
    gezogen: a.gezogen + (b.gezogen ?? 0),
    geschoben: a.geschoben + (b.geschoben ?? 0),
    opferSek: rund1(a.opferSek + (b.opferSek ?? 0)),
    ...(heilZahl > 0 ? { geheilt, heilZahl } : {}),
    ...(abfangZahl > 0 ? { abgefangen, abfangZahl } : {}),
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
  const heilZahl = Math.round(zahl(r.heilZahl));
  const abfangZahl = Math.round(zahl(r.abfangZahl));
  if (heilZahl > 0) { w.heilZahl = heilZahl; w.geheilt = rund1(zahl(r.geheilt)); }
  if (abfangZahl > 0) { w.abfangZahl = abfangZahl; w.abgefangen = rund1(zahl(r.abgefangen)); }
  return w.gegeben || w.bekommen ? w : null;
}
