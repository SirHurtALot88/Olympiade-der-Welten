/**
 * DIE VERDICHTETE VERSIONSUEBERSICHT (Chris, 18.12.): die Einzeleintraege sind Rohdaten — 400+ Zeilen
 * liest niemand. Der Reiter zeigt je Version hoechstens ein paar Kernpunkte, groesste Wirkung zuerst,
 * ein Satz je Punkt. Gepflegt von Hand in `data/changelog/versionen.json`; die Rohdaten bleiben
 * darunter einklappbar.
 */
export type VersionsPunkt = {
  titel: string;
  text: string;
  gewicht: string | null;
  /** PR-Nummern als Beleg, z. B. "#2532 · #2533". */
  pr: string | null;
};

export type Version = {
  version: string;
  /** ISO-Datum des ersten und letzten Tages der Version. */
  ab: string;
  bis: string;
  titel: string;
  punkte: VersionsPunkt[];
};

function text(wert: unknown): string | null {
  return typeof wert === "string" && wert.trim() ? wert.trim() : null;
}

/** Liest die Datei tolerant: was nicht passt, faellt heraus. Reihenfolge: neueste Version zuerst. */
export function parseVersionen(roh: unknown): Version[] {
  const liste = typeof roh === "object" && roh !== null ? (roh as Record<string, unknown>).versionen : null;
  if (!Array.isArray(liste)) return [];
  const versionen: Version[] = [];
  for (const eintrag of liste) {
    if (typeof eintrag !== "object" || eintrag === null) continue;
    const w = eintrag as Record<string, unknown>;
    const version = text(w.version);
    const titel = text(w.titel);
    const ab = text(w.ab);
    const bis = text(w.bis);
    if (!version || !titel || !ab || !bis || !Array.isArray(w.punkte)) continue;
    const punkte: VersionsPunkt[] = [];
    for (const roh of w.punkte) {
      if (typeof roh !== "object" || roh === null) continue;
      const p = roh as Record<string, unknown>;
      const punktTitel = text(p.titel);
      const punktText = text(p.text);
      if (!punktTitel || !punktText) continue;
      punkte.push({ titel: punktTitel, text: punktText, gewicht: text(p.gewicht), pr: text(p.pr) });
    }
    versionen.push({ version, ab, bis, titel, punkte });
  }
  return versionen.sort((links, rechts) => rechts.ab.localeCompare(links.ab) || rechts.version.localeCompare(links.version, "de", { numeric: true }));
}

/** "2026-12-17".."2026-12-18" → "17.–18. Dez. 2026"; ueber Monatsgrenzen "30. Jul. – 1. Aug. 2026". */
export function formatVersionsZeitraum(ab: string, bis: string): string {
  const teile = (iso: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    return m ? { jahr: Number(m[1]), monat: Number(m[2]) - 1, tag: Number(m[3]) } : null;
  };
  const a = teile(ab);
  const b = teile(bis);
  if (!a || !b) return `${ab} – ${bis}`;
  const monatsname = (monat: number, jahr: number) =>
    new Date(jahr, monat, 1).toLocaleDateString("de-DE", { month: "short" });
  if (a.jahr === b.jahr && a.monat === b.monat) {
    return a.tag === b.tag
      ? `${a.tag}. ${monatsname(a.monat, a.jahr)} ${a.jahr}`
      : `${a.tag}.–${b.tag}. ${monatsname(a.monat, a.jahr)} ${a.jahr}`;
  }
  return `${a.tag}. ${monatsname(a.monat, a.jahr)}${a.jahr === b.jahr ? "" : ` ${a.jahr}`} – ${b.tag}. ${monatsname(b.monat, b.jahr)} ${b.jahr}`;
}
